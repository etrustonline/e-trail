// Server-only adapter for the official public FASHN VTON v1.5 Gradio Space.
// No paid inference endpoint or automatic paid fallback is used.
const BASE = 'https://fashn-ai-fashn-vton-1-5.hf.space';
const CAP = 10 * 1024 * 1024;
export const hfTrialEnabled = () => process.env.HF_TRIAL_ENABLED === 'true';
export type TrialCategory = 'tops' | 'bottoms' | 'one-pieces';
export type PhotoType = 'flat-lay' | 'model';
export class TrialError extends Error {}
async function bounded(res: Response, cap: number): Promise<Uint8Array> {
  if (!res.body) throw new TrialError('Hugging Face returned an empty response.');
  const reader = res.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try { while (true) { const {done,value} = await reader.read(); if (done) break;
    size += value.length; if (size > cap) { await reader.cancel(); throw new TrialError('Hugging Face response exceeded size limit.'); } chunks.push(value);
  }} finally { reader.releaseLock(); }
  const out = new Uint8Array(size); let pos=0; for(const chunk of chunks){out.set(chunk,pos);pos+=chunk.length;} return out;
}
function failure(detail: string, status?: number): TrialError {
  if (status===429 || /quota|rate.limit|gpu time|exceeded.*limit/i.test(detail)) return new TrialError('Free GPU quota or rate limit reached. Try again when Hugging Face quota resets.');
  if (status===401 || status===403) return new TrialError('Hugging Face authentication failed. Ask the administrator to check HF_TOKEN.');
  return new TrialError('Hugging Face trial is temporarily unavailable or could not generate this image. No paid credits were used.');
}
export async function hfTryOn(person: string, garment: string, category: TrialCategory, photoType: PhotoType, fetcher: typeof fetch = fetch): Promise<Uint8Array> {
  const token = process.env.HF_TOKEN?.trim(); const auth: Record<string,string> = token ? {Authorization:`Bearer ${token}`} : {};
  const signal = AbortSignal.timeout(300_000);
  const call = async (path: string, init: RequestInit = {}) => {
    const target = new URL(path, BASE);
    if (target.origin !== BASE || target.username || target.password) throw new TrialError('Invalid Hugging Face output URL.');
    const res = await fetcher(target, {...init, headers:{...auth,...init.headers}, redirect:'error',signal});
    if (!res.ok) { const detail = new TextDecoder().decode(await bounded(res, 65536).catch(()=>new Uint8Array())); throw failure(detail,res.status); }
    return res;
  };
  const form = new FormData();
  for(const [name,data] of [['person',person],['garment',garment]]) {
    const m=data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if(!m) throw new TrialError('Invalid image.');
    const bytes = Buffer.from(m[2],'base64'); if(bytes.length>CAP) throw new TrialError('Image too large.');
    form.append('files',new Blob([new Uint8Array(bytes)],{type:m[1]}),`${name}.${m[1].split('/')[1].replace('jpeg','jpg')}`);
  }
  const parse = async (res:Response) => JSON.parse(new TextDecoder().decode(await bounded(res,65536)));
  const paths = await parse(await call('/gradio_api/upload',{method:'POST',body:form}));
  if(!Array.isArray(paths)||paths.length!==2||paths.some(x=>typeof x!=='string'||!x.startsWith('/')||x.length>4096)) throw new TrialError('Unexpected Hugging Face upload response.');
  const files=paths.map(path=>({path,meta:{_type:'gradio.FileData'}}));
  // Source app.py: person, garment, category, photo type, steps, guidance, seed, segmentation_free.
  const job=await parse(await call('/gradio_api/call/try_on',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:[...files,category,photoType,50,1.5,42,true]})}));
  if(typeof job.event_id!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(job.event_id)) throw new TrialError('Unexpected Hugging Face job response.');
  const stream=await call('/gradio_api/call/try_on/'+job.event_id);
  // This endpoint emits SSE heartbeats, then complete/error. Cap stream and stop on completion.
  if(!stream.body) throw new TrialError('Missing Hugging Face result stream.');
  const reader=stream.body.getReader(), decoder=new TextDecoder(); let pending='',total=0,output:any;
  try { outer: while(true){const {value,done}=await reader.read();if(done)break;
    total+=value.length;if(total>1024*1024)throw new TrialError('Hugging Face event stream exceeded limit.');
    pending+=decoder.decode(value,{stream:true});let split:RegExpExecArray|null;
    while((split=/\r?\n\r?\n/.exec(pending))){const frame=pending.slice(0,split.index);pending=pending.slice(split.index+split[0].length);
      const lines=frame.split(/\r?\n/);const event=lines.find(x=>x.startsWith('event:'))?.slice(6).trim();const data=lines.filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trim()).join('\n');
      if(event==='error')throw failure(data);if(event==='complete'){output=JSON.parse(data);break outer;}
    }
  }} finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
  const file=Array.isArray(output)?output[0]:null;
  if(!file||typeof file.url!=='string')throw new TrialError('Hugging Face returned no generated photo.');
  const url=new URL(file.url,BASE);if(url.origin!==BASE||!/^\/(gradio_api|c|api)\/file=/.test(url.pathname))throw new TrialError('Unexpected Hugging Face output location.');
  return bounded(await call(url.href),CAP);
}

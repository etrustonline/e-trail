import {test,expect} from 'bun:test';
import {hfTryOn} from '../server/src/huggingface';
const image='data:image/png;base64,iVBORw0KGgo=';
const host='https://fashn-ai-fashn-vton-1-5.hf.space';
const response=(v:unknown)=>Response.json(v);
test('uploads two private inputs, submits documented parameters, parses SSE and downloads result',async()=>{
 const calls:string[]=[];const fetcher=async(input:URL|RequestInfo,init?:RequestInit)=>{
  const path=new URL(String(input)).pathname;calls.push(path);
  if(path.endsWith('/upload')){expect((init?.body as FormData).getAll('files').length).toBe(2);return response(['/tmp/a.png','/tmp/b.png']);}
  if(path.endsWith('/try_on')){const {data}=JSON.parse(String(init?.body));expect(data.slice(2)).toEqual(['tops','flat-lay',50,1.5,42,true]);return response({event_id:'id123'});}
  if(path.endsWith('/id123'))return new Response(`event: heartbeat\ndata: null\n\nevent: complete\ndata: [{"url":"${host}/gradio_api/file=/tmp/result.png"}]\n\n`);
  return new Response(new Uint8Array([137,80,78,71,13,10,26,10]));
 };
 const out=await hfTryOn(image,image,'tops','flat-lay',fetcher as typeof fetch);expect(out[0]).toBe(137);expect(calls.length).toBe(4);
});
test('returns clear quota failure and never retries',async()=>{let calls=0;const mock=async()=>{calls++;return new Response('GPU quota exceeded',{status:429});};await expect(hfTryOn(image,image,'tops','flat-lay',mock as unknown as typeof fetch)).rejects.toThrow('quota');expect(calls).toBe(1);});
test('rejects external output URL without downloading it',async()=>{let calls=0;const mock=async()=>{calls++;if(calls===1)return response(['/tmp/a.png','/tmp/b.png']);if(calls===2)return response({event_id:'id123'});return new Response('event: complete\ndata: [{"url":"https://example.com/image.png"}]\n\n');};await expect(hfTryOn(image,image,'tops','model',mock as unknown as typeof fetch)).rejects.toThrow('output location');expect(calls).toBe(3);});

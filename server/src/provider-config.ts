import { createCipheriv,createDecipheriv,randomBytes } from 'node:crypto';
import { mkdirSync,readFileSync,writeFileSync,renameSync,rmSync,existsSync } from 'node:fs';
import { resolve,join } from 'node:path';
const root=resolve(process.env.DATA_DIR||'data');
const keyPath=join(root,'provider-master.key'), secretPath=join(root,'fashn-secret.json');
function master(){mkdirSync(root,{recursive:true,mode:0o700});if(!existsSync(keyPath)){try{writeFileSync(keyPath,randomBytes(32),{mode:0o600,flag:'wx'});}catch(e){if(!existsSync(keyPath))throw e;}}const k=readFileSync(keyPath);if(k.length!==32)throw Error('Invalid provider master key');return k;}
export function fashnKey(){if(existsSync(secretPath)){try{const s=JSON.parse(readFileSync(secretPath,'utf8'));const d=createDecipheriv('aes-256-gcm',master(),Buffer.from(s.iv,'base64'));d.setAuthTag(Buffer.from(s.tag,'base64'));return Buffer.concat([d.update(Buffer.from(s.cipher,'base64')),d.final()]).toString('utf8');}catch{return '';}}return process.env.FASHN_API_KEY?.trim()||'';}
export function keySource(){return existsSync(secretPath)?'saved':process.env.FASHN_API_KEY?.trim()?'environment':'none';}
export function saveFashnKey(key:string){const iv=randomBytes(12);const c=createCipheriv('aes-256-gcm',master(),iv);const cipher=Buffer.concat([c.update(key,'utf8'),c.final()]);const tmp=secretPath+'.'+randomBytes(8).toString('hex');writeFileSync(tmp,JSON.stringify({iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),cipher:cipher.toString('base64')}),{mode:0o600,flag:'wx'});renameSync(tmp,secretPath);}
export function removeFashnKey(){rmSync(secretPath,{force:true});}
export async function verifyFashnKey(key:string, fetcher:typeof fetch=fetch){if(!key||key.length>300||/\s/.test(key))throw Error('Enter a valid API key.');const r=await fetcher('https://api.fashn.ai/v1/credits',{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(15000),redirect:'error'});if(!r.ok)throw Error(`FASHN balance check failed (HTTP ${r.status}). Check your key and account.`);const b=await r.json() as any;if(!Number.isFinite(b?.credits?.total))throw Error('Unexpected FASHN balance response.');return Number(b.credits.total);}
export const clothingModel=()=>process.env.FASHN_CLOTHING_MODEL==='tryon-max'?'tryon-max':'tryon-v1.6';
export const maxMode=()=>process.env.FASHN_MAX_MODE==='quality'?'quality':process.env.FASHN_MAX_MODE==='balanced'?'balanced':'fast';
export const maxUnits=()=>maxMode()==='quality'?3:maxMode()==='balanced'?2:1;
export function paidUnits(model:string){return model==='tryon-max'||clothingModel()==='tryon-max'?maxUnits():1;}
export function fashnInputs(person:string,garment:string,model:string,category:string,photoType:string){return model==='tryon-max'?{model_image:person,product_image:garment,resolution:'1k',generation_mode:maxMode(),num_images:1,return_base64:true,output_format:'jpeg'}:{model_image:person,garment_image:garment,category,garment_photo_type:photoType,mode:'quality',moderation_level:'conservative',num_samples:1,return_base64:true,output_format:'jpeg'};}

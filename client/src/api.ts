import type { Actions } from '../../server/src/actions';
import type { z } from 'zod';
type A=typeof Actions;
type Client={ [K in keyof A]:(args:z.input<A[K]['request']>)=>Promise<z.output<A[K]['response']>>};
export async function request<T=any>(path:string, body?:unknown, method?:string):Promise<T>{
 const res=await fetch(path,{method:method??(body===undefined?'GET':'POST'),credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await res.json().catch(()=>({error:'Server unavailable'}));
 if(!res.ok) throw new Error(data.error??'Request failed');
 return data;
}
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
export const api=new Proxy({} as Client,{get(_target,action:string){return async (args:unknown)=>{
 if(action==='generateTryOn'){
  const {id}=await request('/api/jobs',{args,consent:true,idempotencyKey:crypto.randomUUID()});
  for(let i=0;i<240;i++){const job=await request(`/api/jobs/${id}`);if(job.status==='done')return job.result;if(job.status==='failed'||job.status==='interrupted')return {ok:false,errorCode:job.status,message:job.error??'Job interrupted. Check usage before retrying.',item:null};await sleep(1500);}
  return {ok:false,errorCode:'timeout',message:'Job is still queued or processing. Check dashboard before trying again.',item:null};
 }
 return request('/api/actions',{action,args});
};}});
export type ApiResponse<C,K extends keyof C>=C[K] extends (...args:any[])=>infer R?Awaited<R>:never;
export type ApiRequest<C,K extends keyof C>=C[K] extends (args:infer R)=>any?R:never;

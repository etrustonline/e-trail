import { z } from 'zod';
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite';
export { z };
export interface Ctx {
  db<T extends Record<string,unknown>>(): BunSQLiteDatabase<T>;
  blobs: {getUrl(key:string):Promise<string>; put(key:string, bytes:Uint8Array, opts:{contentType:string}):Promise<void>; delete(key:string):Promise<void>};
  invalidateQueries():void;
  provider: 'fashn'|'gateway'|'huggingface';
}
export function defineAction<I extends z.ZodType,O extends z.ZodType>(def:{description:string;request:I;response:O;handler:(ctx:Ctx,args:z.output<I>)=>Promise<z.input<O>>}) {return def;}
export type ActionsModule = Record<string,unknown>;

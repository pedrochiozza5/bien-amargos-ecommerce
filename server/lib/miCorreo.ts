import { request } from 'node:https';
import { z } from 'zod';

export const MI_CORREO_URLS = { test:'https://apitest.correoargentino.com.ar/micorreo/v1', production:'https://api.correoargentino.com.ar/micorreo/v1' } as const;
export type CorreoMode = keyof typeof MI_CORREO_URLS;
export type CorreoConfig = { mode:CorreoMode; user:string; password:string; customerId:string; originPostalCode:string };
export type HttpRequest = { url:string; method:'GET'|'POST'; headers:Record<string,string>; body?:string };
export type CorreoTransport = (options:HttpRequest)=>Promise<{status:number; data:unknown}>;
export class CorreoError extends Error {
  constructor(public readonly status:number, message='No se pudo consultar MiCorreo.') { super(message); this.name='CorreoError'; }
}
const cp=z.string().regex(/^\d{4}$/);
const dimensions=z.object({weight:z.number().int().min(1).max(50000),height:z.number().int().min(1).max(200),width:z.number().int().min(1).max(200),length:z.number().int().min(1).max(200)}).refine(d=>d.height+d.width+d.length<=300,'La suma de los lados no puede superar 300 cm.');
export const quoteInput=z.object({postalCodeDestination:cp,dimensions,deliveredType:z.enum(['D','S']).optional()});
const tokenSchema=z.object({token:z.string().min(1),expires:z.string()});
const ratesSchema=z.object({customerId:z.string(),validTo:z.string(),rates:z.array(z.object({deliveredType:z.enum(['D','S']),productType:z.string().min(1),productName:z.string(),price:z.number().finite().nonnegative(),deliveryTimeMin:z.string(),deliveryTimeMax:z.string()}))});
const agencySchema=z.array(z.object({code:z.string(),name:z.string(),status:z.string(),services:z.object({packageReception:z.boolean(),pickupAvailability:z.boolean()}),location:z.object({address:z.object({streetName:z.string(),streetNumber:z.string(),city:z.string(),postalCode:z.string()})})}));
const trackingEntry=z.object({id:z.string().nullable().optional(),trackingNumber:z.string(),events:z.array(z.object({event:z.string(),date:z.string(),branch:z.string(),status:z.string().optional()}))});
export type QuoteInput=z.infer<typeof quoteInput>;
export function correoConfig(env:NodeJS.ProcessEnv=process.env):CorreoConfig|null {
  if(env.MICORREO_ENABLED!=='true')return null;
  const mode=env.MICORREO_MODE||'test';
  if(mode!=='test'&&mode!=='production')return null;
  const user=env.MICORREO_API_USER?.trim(),password=env.MICORREO_API_PASSWORD,customerId=env.MICORREO_CUSTOMER_ID?.trim(),originPostalCode=env.MICORREO_ORIGIN_CP?.trim();
  if(!user||!password||!customerId||!/^\d+$/.test(customerId)||!originPostalCode||!cp.safeParse(originPostalCode).success)return null;
  return {mode,user,password,customerId,originPostalCode};
}
// node:https supports the GET body documented by MiCorreo. No redirects,
// bounded response size and timeout; never return/log provider secrets or raw errors.
export const httpsTransport:CorreoTransport=({url,method,headers,body})=>new Promise((resolve,reject)=>{
  const req=request(url,{method,headers:{...headers,...(body!==undefined?{'Content-Length':String(Buffer.byteLength(body))}:{})}},res=>{
    let size=0;const chunks:Buffer[]=[];
    res.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>1024*1024){res.destroy();reject(new CorreoError(502));return;}chunks.push(chunk);});
    res.on('error',()=>reject(new CorreoError(502)));
    res.on('end',()=>{try{resolve({status:res.statusCode||502,data:JSON.parse(Buffer.concat(chunks).toString('utf8'))});}catch{reject(new CorreoError(502));}});
  });
  const timer=setTimeout(()=>req.destroy(),10000);
  req.on('close',()=>clearTimeout(timer));
  req.on('error',()=>reject(new CorreoError(502)));
  req.end(body);
});
export class MiCorreoClient {
  private token:string|null=null;
  private validUntil=0;
  private pendingToken:Promise<string>|null=null;
  constructor(private readonly config:CorreoConfig,private readonly transport:CorreoTransport=httpsTransport){}
  private async authenticate():Promise<string>{
    if(this.token&&Date.now()<this.validUntil)return this.token;
    if(this.pendingToken)return this.pendingToken;
    this.pendingToken=(async()=>{
      const response=await this.transport({url:MI_CORREO_URLS[this.config.mode]+'/token',method:'POST',headers:{Authorization:'Basic '+Buffer.from(this.config.user+':'+this.config.password).toString('base64')}});
      if(response.status!==200)throw new CorreoError(response.status);
      const parsed=tokenSchema.safeParse(response.data);if(!parsed.success)throw new CorreoError(502);
      this.token=parsed.data.token;
      // Documented expiry is local Argentina time, sometimes returned with offset.
      const raw=parsed.data.expires.replace(' ','T');
      const expires=Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/.test(raw)?raw:raw+'-03:00');
      this.validUntil=Number.isFinite(expires)?Math.min(expires-30000,Date.now()+10*60_000):0;
      return this.token;
    })();
    try{return await this.pendingToken;}finally{this.pendingToken=null;}
  }
  private async call(path:string,method:'GET'|'POST',body?:unknown,retry=true):Promise<unknown>{
    const token=await this.authenticate();
    const response=await this.transport({url:MI_CORREO_URLS[this.config.mode]+path,method,headers:{Authorization:'Bearer '+token,...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    if(response.status===401&&retry){this.token=null;this.validUntil=0;return this.call(path,method,body,false);}
    if(response.status!==200)throw new CorreoError(response.status);
    return response.data;
  }
  async check(){await this.authenticate();return {authenticated:true};}
  async quote(input:QuoteInput){
    const parsed=quoteInput.parse(input);
    const response=ratesSchema.safeParse(await this.call('/rates','POST',{customerId:this.config.customerId,postalCodeOrigin:this.config.originPostalCode,...parsed}));
    if(!response.success||response.data.customerId!==this.config.customerId||!Number.isFinite(Date.parse(response.data.validTo))||Date.parse(response.data.validTo)<=Date.now())throw new CorreoError(502);
    return response.data;
  }
  async agencies(provinceCode:string){
    if(!/^[A-Z]$/.test(provinceCode))throw new CorreoError(400);
    const query=new URLSearchParams({customerId:this.config.customerId,provinceCode});
    const result=agencySchema.safeParse(await this.call('/agencies?'+query.toString(),'GET'));
    if(!result.success)throw new CorreoError(502);
    return result.data.filter(a=>a.status==='ACTIVE'&&a.services.pickupAvailability);
  }
  async tracking(shippingId:string){
    if(!/^[A-Za-z0-9-]{5,80}$/.test(shippingId))throw new CorreoError(400);
    const raw=await this.call('/shipping/tracking','GET',{shippingId});
    const result=z.array(trackingEntry).safeParse(Array.isArray(raw)?raw:[raw]);
    if(!result.success||result.data.some(x=>x.trackingNumber!==shippingId))throw new CorreoError(502);
    return result.data;
  }
}

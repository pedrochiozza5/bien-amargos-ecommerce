import test from 'node:test';
import assert from 'node:assert/strict';
import { MiCorreoClient, correoConfig, type CorreoTransport, type CorreoConfig, type HttpRequest } from '../server/lib/miCorreo.js';
const config:CorreoConfig={mode:'test',user:'fake-user',password:'fake-password',customerId:'000123',originPostalCode:'7109'};
const token={token:'fake-token',expires:'2099-01-01T00:00:00-03:00'};
const input={postalCodeDestination:'1900',dimensions:{weight:1000,height:20,width:20,length:30}};
test('disabled by default and requires complete config',()=>{
 assert.equal(correoConfig({}),null);assert.equal(correoConfig({MICORREO_ENABLED:'true'}),null);
});
test('quotes use test base, customer ID, integer dimensions and bearer auth',async()=>{
 const calls:HttpRequest[]=[];
 const transport:CorreoTransport=async req=>{calls.push(req);return {status:200,data:req.url.endsWith('/token')?token:{customerId:'000123',validTo:'2099-01-01T00:00:00-03:00',rates:[{deliveredType:'D',productType:'CP',productName:'Clásico',price:1000,deliveryTimeMin:'2',deliveryTimeMax:'5'}]}}};
 const client=new MiCorreoClient(config,transport);
 await client.quote(input);await client.quote(input);
 assert.equal(calls.length,3);assert.ok(calls[0].url.includes('apitest.'));
 assert.equal(calls[1].headers.Authorization,'Bearer fake-token');
 assert.equal(JSON.parse(calls[1].body!).customerId,'000123');
 await assert.rejects(client.quote({...input,dimensions:{...input.dimensions,length:300}}));
});
test('tracking sends GET with JSON body and refuses unexpected response',async()=>{
 const calls:HttpRequest[]=[];const transport:CorreoTransport=async req=>{calls.push(req);return {status:200,data:req.url.endsWith('/token')?token:{trackingNumber:'ABC12345',events:[]}}};
 const client=new MiCorreoClient(config,transport);
 assert.deepEqual(await client.tracking('ABC12345'),[{trackingNumber:'ABC12345',events:[]}]);
 assert.equal(calls[1].method,'GET');assert.equal(JSON.parse(calls[1].body!).shippingId,'ABC12345');
 await assert.rejects(client.tracking('XYZ12345'));
});
test('200 with error or expired quote is rejected',async()=>{
 const client=new MiCorreoClient(config,async req=>({status:200,data:req.url.endsWith('/token')?token:{error:'No existe el cliente o pedido',code:'0'}}));
 await assert.rejects(client.tracking('ABC12345'));await assert.rejects(client.quote(input));
});

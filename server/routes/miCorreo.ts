import type { FastifyPluginAsync } from 'fastify';
import { requirePermission } from '../auth.js';
import { correoConfig, MiCorreoClient, CorreoError, quoteInput } from '../lib/miCorreo.js';
import { z } from 'zod';

export const miCorreoRoutes:FastifyPluginAsync=async app=>{
  const config=correoConfig();
  const client=config?new MiCorreoClient(config):null;
  const gate=requirePermission('settings.manage');
  app.get('/api/admin/micorreo/status',{preHandler:gate},async(_request,reply)=>{
    reply.header('Cache-Control','no-store');
    return {configured:!!client,mode:config?.mode||null,originPostalCode:config?.originPostalCode||null};
  });
  app.post('/api/admin/micorreo/check',{preHandler:gate,config:{rateLimit:{max:5,timeWindow:'1 minute'}}},async(_request,reply)=>{
    if(!client)return reply.code(503).send({error:'MiCorreo no está configurado.'});
    try{return await client.check();}catch(error){return reply.code(502).send({error:error instanceof CorreoError&&[401,403].includes(error.status)?'Correo rechazó las credenciales.':'No pudimos autenticar con MiCorreo.'});}
  });
  app.post('/api/admin/micorreo/quote',{preHandler:gate,config:{rateLimit:{max:10,timeWindow:'1 minute'}}},async(request,reply)=>{
    if(!client)return reply.code(503).send({error:'MiCorreo no está configurado.'});
    const parsed=quoteInput.safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({error:'Revisá el CP, peso y dimensiones del paquete.'});
    try{const result=await client.quote(parsed.data);return {mode:config!.mode,validTo:result.validTo,rates:result.rates};}catch{return reply.code(502).send({error:'No pudimos obtener una cotización válida de MiCorreo.'});}
  });
  app.post('/api/admin/micorreo/tracking',{preHandler:requirePermission('orders.view'),config:{rateLimit:{max:10,timeWindow:'1 minute'}}},async(request,reply)=>{
    // Restrict arbitrary carrier lookups to global settings managers, not scoped operators.
    await gate(request,reply);if(reply.sent)return;
    if(request.user.brandScope)return reply.code(403).send({error:'Se requiere acceso global.'});
    if(!client)return reply.code(503).send({error:'MiCorreo no está configurado.'});
    const parsed=z.object({shippingId:z.string().regex(/^[A-Za-z0-9-]{5,80}$/)}).safeParse(request.body);
    if(!parsed.success)return reply.code(400).send({error:'Número de seguimiento inválido.'});
    try{return {shipments:await client.tracking(parsed.data.shippingId)};}catch{return reply.code(502).send({error:'No pudimos consultar el seguimiento.'});}
  });
};

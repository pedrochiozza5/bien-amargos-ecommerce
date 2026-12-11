import 'dotenv/config';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { catalogRoutes } from './routes/catalog.js';
import { miCorreoRoutes } from './routes/miCorreo.js';
import { orderRoutes } from './routes/orders.js';
import { adminRoutes } from './routes/admin.js';
import { marketingRoutes } from './routes/marketing.js';
import { systemRoutes } from './routes/system.js';
import { uploadRoutes } from './routes/upload.js';
import { cronRoutes } from './routes/cron.js';
import { reviewRoutes } from './routes/reviews.js';
import { worldRoutes } from './routes/world.js';
import { notificationCenterRoutes } from './routes/notificationCenter.js';
import { pushDeviceRoutes } from './routes/pushDevices.js';
import { startNotificationWorker } from './lib/notificationPushWorker.js';
import { dbHealth, ensureV9Schema, ensureV30MarketingSchema } from './db.js';
import { renderSeoDocument, seoRoutes } from './seo.js';
import { legacyRedirect } from './seoFallback.js';
import { getLegacyUploadRoot, getUploadRoot } from './uploads.js';

async function legacyUploadRoots(primaryLegacyRoot: string) {
  const roots = new Set<string>([primaryLegacyRoot]);
  if (process.env.NODE_ENV !== 'production') return [...roots];

  // Hostinger conserva releases anteriores dentro de ~/hbuilds/versions.
  // Si una versión vieja guardó imágenes dentro del release, las recuperamos
  // de forma no destructiva hacia el directorio persistente.
  const home = process.env.HOME?.trim();
  if (!home) return [...roots];

  const hbuilds = path.join(home, 'hbuilds');
  roots.add(path.join(hbuilds, 'current', 'uploads'));
  roots.add(path.join(hbuilds, 'last-source', 'uploads'));

  try {
    const versionsRoot = path.join(hbuilds, 'versions');
    const versions = await fs.readdir(versionsRoot, { withFileTypes: true });
    for (const version of versions) {
      if (version.isDirectory()) roots.add(path.join(versionsRoot, version.name, 'uploads'));
    }
  } catch (error: any) {
    if (error?.code !== 'ENOENT') throw error;
  }

  return [...roots];
}

async function migrateLegacyUploads(legacyRoots: string[], persistentRoot: string, log: { info: (...args: any[]) => void; warn: (...args: any[]) => void }) {
  await fs.mkdir(persistentRoot, { recursive: true });
  let copied = 0;

  for (const legacyRoot of legacyRoots) {
    if (path.resolve(legacyRoot) === path.resolve(persistentRoot)) continue;
    try {
      const entries = await fs.readdir(legacyRoot, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const source = path.join(legacyRoot, entry.name);
        const target = path.join(persistentRoot, entry.name);
        try {
          await fs.access(target);
        } catch {
          await fs.copyFile(source, target);
          copied++;
        }
      }
    } catch (error: any) {
      if (error?.code !== 'ENOENT') log.warn({ err: error, legacyRoot }, 'no se pudieron revisar uploads heredados');
    }
  }

  if (copied) log.info({ copied }, 'uploads heredados recuperados al almacenamiento persistente');
}

async function start() {
  // Hostinger is commonly behind a proxy, but trusting arbitrary forwarded
  // headers lets clients forge their apparent address. Enable this only when
  // the hosting setup explicitly requires it.
  const app = Fastify({ logger: true, trustProxy: process.env.TRUST_PROXY === 'true' });

  await app.register(cookie);
  const jwtSecret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && (!jwtSecret || jwtSecret.length < 32)) {
    throw new Error('JWT_SECRET debe tener al menos 32 caracteres en producción. Configuralo en Hostinger.');
  }
  await app.register(jwt, {
    secret: jwtSecret || 'dev-only-change-me',
    cookie: { cookieName: 'ba_admin', signed: false },
  });
  await app.register(multipart, { limits: { fileSize: 8 * 1024 * 1024, files: 8 } });
  await app.register(rateLimit, { global: false, max: 120, timeWindow: '1 minute' });

  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'SAMEORIGIN');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    return payload;
  });

  // State-changing administration requests authenticate with an httpOnly
  // cookie. In production, require the configured same-site origin as a
  // defence in depth layer against cross-site form and fetch requests.
  app.addHook('onRequest', async (request, reply) => {
    const isAdminMutation = /^\/api\/admin\//.test(request.url)
      && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
    if (!isAdminMutation || process.env.NODE_ENV !== 'production') return;
    const origin = request.headers.origin;
    if (!origin) return;
    let expectedOrigin = 'https://bienamargos.com.ar';
    try { expectedOrigin = new URL(process.env.PUBLIC_URL || expectedOrigin).origin; } catch { /* env is validated in deploy preflight */ }
    if (origin !== expectedOrigin) {
      return reply.code(403).send({ error: 'Origen no autorizado.' });
    }
  });

  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, 'error no controlado');
    if (reply.sent) return;
    const statusCode = Number((error as any).statusCode);
    const clientError = statusCode >= 400 && statusCode < 500;
    return reply.code(clientError ? statusCode : 500).send({
      error: clientError ? ((error as Error).message || 'La solicitud no es válida.') : 'Ocurrió un error inesperado. Intentá nuevamente.',
    });
  });

  await ensureV9Schema();
  // Production schema changes are applied through the versioned migration and
  // its MySQL ledger before the process is restarted. Local development keeps
  // the additive bootstrap for a frictionless first run.
  if (process.env.NODE_ENV !== 'production' || process.env.AUTO_MIGRATE_SCHEMA === 'true') {
    await ensureV30MarketingSchema();
  }

  // Resolve runtime paths from this compiled file instead of relying on cwd.
  // Hostinger starts Node through its own LiteSpeed wrapper, so cwd is not
  // guaranteed to be the project directory.
  const currentFile = fileURLToPath(import.meta.url);
  const serverDir = path.dirname(currentFile);
  const projectRoot = path.resolve(serverDir, '..');
  const uploadRoot = getUploadRoot();
  const legacyUploadRoot = getLegacyUploadRoot();
  const clientRoot = path.join(projectRoot, 'dist', 'client');

  // @fastify/static requires the root to exist. Empty directories can be
  // dropped by deployment pipelines, so recreate it at runtime if needed.
  await fs.mkdir(uploadRoot, { recursive: true });
  await migrateLegacyUploads(await legacyUploadRoots(legacyUploadRoot), uploadRoot, app.log);

  await app.register(fastifyStatic, {
    root: uploadRoot,
    prefix: '/uploads/',
    decorateReply: false,
    cacheControl: true,
    maxAge: '30d',
    immutable: true,
  });

  await app.register(catalogRoutes);
  await app.register(orderRoutes);
  await app.register(miCorreoRoutes);
  await app.register(adminRoutes);
  await app.register(marketingRoutes);
  await app.register(systemRoutes);
  await app.register(uploadRoutes);
  await app.register(cronRoutes);
  await app.register(worldRoutes);
  await app.register(reviewRoutes);
  await app.register(notificationCenterRoutes);
  await app.register(pushDeviceRoutes);
  await app.register(seoRoutes);

  app.get('/api/health', async (_request, reply) => {
    try {
      await dbHealth();
      await fs.access(uploadRoot);
      return {
        ok: true,
        db: true,
        uploads: true,
        version: '3.0.13-notification-center',
        time: new Date().toISOString(),
      };
    } catch (error: any) {
      requestLogHealthFailure(app, error);
      return reply.code(503).send({ ok: false, db: false, uploads: false, error: 'El sistema no está listo.' });
    }
  });

  try {
    await fs.access(clientRoot);
    await app.register(fastifyStatic, {
      root: clientRoot,
      prefix: '/',
      wildcard: false,
      index: false,
      cacheControl: true,
      maxAge: '30d',
    });

    app.setNotFoundHandler(async (request, reply) => {
      if (request.method === 'GET' && (request.headers.accept?.includes('text/html') || request.headers.accept?.includes('*/*'))) {
        const requestUrl=request.raw.url||request.url;
        const parsed=new URL(requestUrl,'https://bienamargos.com.ar');
        const oldPath=legacyRedirect(parsed);
        if(oldPath)return reply.redirect(oldPath,301);
        if(parsed.pathname==='/enyerbados')return reply.redirect('/yerbados',301);
        if(parsed.pathname==='/tienda')return reply.redirect('/catalogo',301);
        if(parsed.pathname==='/colecciones'||(parsed.pathname==='/catalogo'&&parsed.searchParams.get('collection')==='1')){
          const brand=parsed.searchParams.get('brand');
          return reply.redirect(brand==='enyerbados'?'/catalogo?brand=enyerbados':'/catalogo',301);
        }
        const template=await fs.readFile(path.join(clientRoot,'index.html'),'utf8');
        const rendered=await renderSeoDocument(template,requestUrl);
        const responseHtml=parsed.pathname.startsWith('/admin')
          ?rendered.html.replace('href="/manifest.webmanifest"','href="/admin-manifest.webmanifest"')
             .replace('content="Bien Amargos"','content="Ronda Admin"')
          :rendered.html;
        if(rendered.seo.robots.includes('noindex'))reply.header('X-Robots-Tag',rendered.seo.robots);
        if(rendered.seo.statusCode)reply.code(rendered.seo.statusCode);
        return reply.type('text/html; charset=utf-8').header('Cache-Control',parsed.pathname.startsWith('/producto/')?'public, max-age=20, stale-while-revalidate=60':'public, max-age=300').send(responseHtml);
      }
      return reply.code(404).send({ error: 'Ruta no encontrada.' });
    });
  } catch {
    app.log.warn({ clientRoot }, 'dist/client no existe: ejecutá npm run build para producción.');
  }

  let stopPushWorker=()=>{};
  app.addHook('onClose',async()=>stopPushWorker());
  const port = Number(process.env.PORT || 3000);
  await app.listen({ port, host: '0.0.0.0' });
  stopPushWorker=startNotificationWorker(app.log);
  app.log.info({ port, projectRoot }, 'Bien Amargos V3.0.13 Notification Center iniciada.');
}

function requestLogHealthFailure(app: { log: { error: (value: unknown, message: string) => void } }, error: unknown) {
  // Keep diagnostics in the server log, not in a public health response.
  app.log.error({ err: error }, 'healthcheck falló');
}

// IMPORTANT for Hostinger/LiteSpeed:
// Do not use top-level await in the entry module graph. Hostinger loads
// server.js with require(), and Node 22 rejects require() of an ESM graph
// containing top-level await (ERR_REQUIRE_ASYNC_MODULE).
start().catch((error) => {
  console.error('FATAL_STARTUP_ERROR', error);
  process.exitCode = 1;
});

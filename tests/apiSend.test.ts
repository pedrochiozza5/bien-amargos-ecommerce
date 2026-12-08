import test from 'node:test';
import assert from 'node:assert/strict';
import { apiSend } from '../src/lib/api.ts';

// Pruebas aisladas de transporte: la API Fastify rechaza JSON sin cuerpo.
// No requieren conexión a Hostinger ni a MySQL.
async function captureRequest(method: string, body?: unknown) {
  const original = globalThis.fetch;
  let captured: { url: string; options: RequestInit } | undefined;
  globalThis.fetch = async (input, init) => {
    captured = { url: String(input), options: init ?? {} };
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const result = await apiSend<{ ok: boolean }>('/api/admin/banners/7', method, body);
    assert.equal(result.ok, true);
    assert.ok(captured);
    return captured;
  } finally {
    globalThis.fetch = original;
  }
}

test('DELETE sin body no envía Content-Type ni contenido', async () => {
  const { url, options } = await captureRequest('DELETE');
  assert.equal(url, '/api/admin/banners/7');
  assert.equal(options.method, 'DELETE');
  assert.equal(options.credentials, 'include');
  assert.equal(options.headers, undefined);
  assert.equal(options.body, undefined);
});

test('POST de banner conserva JSON y su encabezado', async () => {
  const payload = { title: 'Nuevo banner', brandId: null };
  const { options } = await captureRequest('POST', payload);
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' });
  assert.equal(options.body, JSON.stringify(payload));
});

test('PUT con JSON conserva la actualización', async () => {
  const { options } = await captureRequest('PUT', { active: false });
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' });
  assert.equal(options.body, '{"active":false}');
});

test('FormData delega el Content-Type al navegador para el boundary', async () => {
  const body = new FormData();
  body.append('title', 'Portada');
  const { options } = await captureRequest('POST', body);
  assert.equal(options.headers, undefined);
  assert.equal(options.body, body);
});

test('null explícito sigue siendo un cuerpo JSON válido', async () => {
  const { options } = await captureRequest('POST', null);
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' });
  assert.equal(options.body, 'null');
});

test('DELETE con cuerpo explícito sí incluye JSON', async () => {
  const { options } = await captureRequest('DELETE', { reason: 'duplicate' });
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' });
  assert.equal(options.body, '{"reason":"duplicate"}');
});

test('propaga mensaje de error que devuelve API', async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Sin permiso.' }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  });
  try {
    await assert.rejects(apiSend('/api/admin/banners/7', 'DELETE'), /Sin permiso\./);
  } finally {
    globalThis.fetch = previous;
  }
});

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { introVideoCandidates, shouldShowAmargosIntro } from '../src/lib/brandIntro.ts';
import { INTRO_MAX_VISIBLE_MS, remainingIntroMilliseconds } from '../src/lib/introTiming.ts';

const defaults = { pathname: '/', alreadySeen: false, reducedMotion: false, saveData: false };
test('la portada de Bien Amargos muestra la intro una vez', () => {
  assert.equal(shouldShowAmargosIntro(defaults), true);
  assert.equal(shouldShowAmargosIntro({ ...defaults, alreadySeen: true }), false);
});
test('no aparece en Bien Yerbados, catálogo, producto ni administrador', () => {
  for (const pathname of ['/yerbados', '/catalogo', '/producto/mate', '/admin', '/checkout']) {
    assert.equal(shouldShowAmargosIntro({ ...defaults, pathname }), false);
  }
});
test('respeta movimiento reducido, ahorro de datos y exclusión manual', () => {
  assert.equal(shouldShowAmargosIntro({ ...defaults, reducedMotion: true }), false);
  assert.equal(shouldShowAmargosIntro({ ...defaults, saveData: true }), false);
  assert.equal(shouldShowAmargosIntro({ ...defaults, disabled: true }), false);
});
test('permite volver a probarla explícitamente sin borrar datos de sesión', () => {
  assert.equal(shouldShowAmargosIntro({ ...defaults, alreadySeen: true, forcePreview: true }), true);
  assert.equal(shouldShowAmargosIntro({ ...defaults, alreadySeen: true, forcePreview: true, reducedMotion: true }), true);
});

test('fin prematuro del video no hace desaparecer la intro al instante', () => {
  assert.equal(remainingIntroMilliseconds(0), 3300);
  assert.equal(remainingIntroMilliseconds(120), 3180);
  assert.equal(remainingIntroMilliseconds(3400), 0);
});
test('si falla la carga se mantiene la imagen de respaldo', () => {
  assert.equal(remainingIntroMilliseconds(0, true), 3900);
  assert.equal(remainingIntroMilliseconds(900, true), 3000);
  assert.equal(remainingIntroMilliseconds(5000, true), 0);
  assert.ok(INTRO_MAX_VISIBLE_MS > 3900);
});

test('La intro está desactivada en PC incluso con enlace de prueba', () => {
  assert.equal(shouldShowAmargosIntro({ ...defaults, desktop: true }), false);
  assert.equal(shouldShowAmargosIntro({ ...defaults, desktop: true, forcePreview: true }), false);
  assert.deepEqual(introVideoCandidates(true), []);
  assert.deepEqual(introVideoCandidates(false), ['/intro/mate-cebandose-mobile.mp4']);
});
test('prueba explícita supera restricciones de movimiento/ahorro en modo diagnóstico', () => {
  assert.equal(shouldShowAmargosIntro({ ...defaults, reducedMotion: true, saveData: true, forcePreview: true }), true);
  assert.equal(shouldShowAmargosIntro({ ...defaults, disabled: true, forcePreview: true }), false);
});

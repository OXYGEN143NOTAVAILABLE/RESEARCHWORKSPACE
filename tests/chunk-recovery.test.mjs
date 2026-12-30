import assert from 'node:assert/strict';
import test from 'node:test';
import { isChunkLoadError, tryReloadOnceForChunkError } from '../src/app/utils/chunkRecovery.ts';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.get(key) ?? null;
    },
    setItem(key, value) {
      store.set(key, value);
    },
  };
}

test('isChunkLoadError detects dynamic import failures across browsers', () => {
  assert.equal(
    isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: http://localhost:3000/assets/ProjectWorkspace-abc.js')),
    true,
  );
  assert.equal(
    isChunkLoadError(new TypeError('Importing a module script failed.')),
    true,
  );
  assert.equal(
    isChunkLoadError(new Error('error loading dynamically imported module')),
    true,
  );
  assert.equal(isChunkLoadError(new Error('Unable to preload CSS for /assets/app.css')), true);
  assert.equal(isChunkLoadError({ name: 'ChunkLoadError', message: 'Loading chunk 42 failed' }), false);
  const namedErr = new Error('Loading chunk 42 failed');
  namedErr.name = 'ChunkLoadError';
  assert.equal(isChunkLoadError(namedErr), true);
});

test('isChunkLoadError ignores unrelated runtime errors', () => {
  assert.equal(isChunkLoadError(new Error('Not found')), false);
  assert.equal(isChunkLoadError(new TypeError('NetworkError when attempting to fetch resource.')), false);
  assert.equal(isChunkLoadError(null), false);
  assert.equal(isChunkLoadError(undefined), false);
});

test('tryReloadOnceForChunkError reloads once and respects 15s cooldown', () => {
  const storage = createMemoryStorage();
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };

  assert.equal(tryReloadOnceForChunkError(storage, reload, 10_000), true);
  assert.equal(reloads, 1);

  assert.equal(tryReloadOnceForChunkError(storage, reload, 15_000), false);
  assert.equal(reloads, 1);

  assert.equal(tryReloadOnceForChunkError(storage, reload, 25_000), true);
  assert.equal(reloads, 2);

  assert.equal(tryReloadOnceForChunkError(storage, undefined, 50_000), false);
});

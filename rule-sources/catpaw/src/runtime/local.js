'use strict';

// Pure in-memory key-value store matching Yingxia/TVBox `local.get / local.set / local.delete`.
// Intentionally kept in-memory so non-credential spider caches (resolved mirror hosts, ephemeral device IDs)
// never pollute the repository or fail in read-only mobile sandboxes.
const store = new Map();

function makeKey(namespace, key) {
  return `${String(namespace || 'default')}::${String(key || '')}`;
}

const local = {
  get(namespace, key) {
    const val = store.get(makeKey(namespace, key));
    return val === undefined ? '' : val;
  },
  set(namespace, key, value) {
    store.set(makeKey(namespace, key), value === undefined || value === null ? '' : String(value));
  },
  delete(namespace, key) {
    store.delete(makeKey(namespace, key));
  },
  remove(namespace, key) {
    store.delete(makeKey(namespace, key));
  },
  clear() {
    store.clear();
  },
};

module.exports = { local };

/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

const listeners = new Set();

export function onTrace(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function emitTrace(source, target, action, payload = null) {
  if (listeners.size === 0) return;
  const packet = {
    source,
    target,
    action,
    payload,
    ts: Date.now(),
  };
  for (const fn of listeners) {
    try {
      fn(packet);
    } catch (_) {
      // Ignore inspector errors so gameplay is never interrupted
    }
  }
}

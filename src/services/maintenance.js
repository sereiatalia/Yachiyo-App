export function sweepChatState(windows, warnings, questions, now = Date.now()) {
  for (const [key, times] of windows) {
    if (!times.length || now - times.at(-1) >= 1000) windows.delete(key);
  }
  for (const [key, at] of warnings) if (now - at >= 1000) warnings.delete(key);
  for (const [key, question] of questions) if (question.expiresAt <= now) questions.delete(key);
}

export function profileCacheWithExpiry(ttl) {
  const cache = new Map();
  setInterval(() => {
    const cutoff = Date.now() - ttl;
    for (const [key, entry] of cache) if (entry.savedAt <= cutoff) cache.delete(key);
  }, ttl).unref();
  return cache;
}

// Periodic jobs only. Manual requests must still run independently.
export function skipOverlap(run) {
  let busy = false;
  return async () => {
    if (busy) return;
    busy = true;
    try { await run(); } finally { busy = false; }
  };
}

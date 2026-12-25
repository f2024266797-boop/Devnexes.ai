/**
 * Devnexes AI — Browser Internet Speed Check
 * ------------------------------------------------------------------
 * Measures the real connection from the user's own browser: round-trip
 * latency (ping) and actual download throughput. Uses Cloudflare's public
 * speed-test endpoint (CORS-enabled, no key) and reports only measured results. Numbers are never invented: on failure the caller gets a
 * clear error or an explicitly-labelled estimate.
 */

const DOWN_URL = 'https://speed.cloudflare.com/__down';

function toMbps(bytes, ms) {
  if (!bytes || !ms) return 0;
  return (bytes * 8) / (ms / 1000) / 1e6;
}

/** Compact, human-readable Mbps value. */
export function formatMbps(mbps) {
  const n = Number(mbps);
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 100) return n.toFixed(0);
  if (n >= 10) return n.toFixed(1);
  return n.toFixed(2);
}

/** Network Information API snapshot (coarse estimate, not a measurement). */
export function getNetworkInfo() {
  if (typeof navigator === 'undefined') return null;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return null;
  return {
    effectiveType: conn.effectiveType || '',
    downlinkMbps: Number(conn.downlink) || null,
    rttMs: Number(conn.rtt) || null,
    saveData: Boolean(conn.saveData)
  };
}

async function measurePing({ signal, attempts = 4 } = {}) {
  const samples = [];
  for (let i = 0; i < attempts; i++) {
    if (signal?.aborted) throw signal.reason || new DOMException('Aborted', 'AbortError');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort);
    const started = performance.now();
    try {
      const res = await fetch(`${DOWN_URL}?bytes=0&r=${Math.random()}`, {
        cache: 'no-store',
        signal: controller.signal
      });
      if(!res.ok)break;
      await res.arrayBuffer();
      samples.push(performance.now() - started);
    } catch {
      break;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }
  if (!samples.length) return null;
  samples.sort((a, b) => a - b);
  return Math.round(samples[Math.floor(samples.length / 2)]);
}

async function measureDownload({ signal, onProgress, budgetMs = 7000, maxBytes = 25_000_000 } = {}) {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  const watchdog = setTimeout(() => controller.abort(), budgetMs + 3000);
  const started = performance.now();
  const deadline = started + budgetMs;
  let received = 0;

  try {
    const res = await fetch(`${DOWN_URL}?bytes=${maxBytes}&r=${Math.random()}`, {
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`Speed test server returned HTTP ${res.status}`);

    if (/text\/|application\/json/i.test(res.headers?.get?.('content-type')||''))throw Error('Unexpected speed test response.');
    if (!res.body?.getReader) {
      const buffer = await res.arrayBuffer();
      received = buffer.byteLength;
    } else {
      const reader = res.body.getReader();
      let lastEmit = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          received += value?.byteLength || 0;
          const now = performance.now();
          if (now - lastEmit > 250) {
            lastEmit = now;
            onProgress?.({ mbps: toMbps(received, now - started), received, elapsedMs: now - started });
          }
          if (now >= deadline) {
            try { await reader.cancel(); } catch { /* stream already closed */ }
            break;
          }
        }
      } catch (error) {
        // A watchdog abort mid-download still leaves a valid partial measurement.
        if (!received) throw error;
      }
    }
  } finally {
    clearTimeout(watchdog);
    signal?.removeEventListener('abort', onAbort);
  }

  signal?.throwIfAborted();
  const elapsedMs = performance.now() - started;
  if (received<1024||elapsedMs<=0) throw new Error('Insufficient speed test data.');
  return { mbps: toMbps(received, elapsedMs), bytes: received, elapsedMs };
}

/**
 * Run a live speed check. Resolves with measured values:
 * { pingMs, downloadMbps, bytes, durationMs, totalMs, effectiveType, ... }
 */
export async function measureInternetSpeed({ signal, onProgress } = {}) {
  const started = performance.now();
  const info = getNetworkInfo();
  const pingMs = await measurePing({ signal });
  const download = await measureDownload({ signal, onProgress });
  return {
    pingMs,
    downloadMbps: download.mbps,
    bytes: download.bytes,
    durationMs: download.elapsedMs,
    totalMs: performance.now() - started,
    effectiveType: info?.effectiveType || '',
    downlinkHintMbps: info?.downlinkMbps || null,
    rttHintMs: info?.rttMs || null
  };
}

/**
 * Devnexes AI — JavaScript Sandbox
 * ------------------------------------------------------------------
 * Runs a short JS snippet inside a sandboxed iframe (opaque origin, no
 * same-origin access, CSP blocks all network requests) and returns its
 * console output. The iframe is removed after the run or the timeout, so
 * nothing keeps running in the background.
 */

const DEFAULT_TIMEOUT_MS = 4000;

function escapeForScript(code = '') {
  // Keep "</script>" from closing the srcdoc script, and quote safely.
  return JSON.stringify(String(code)).replace(/</g, '\\u003c');
}

export function runJsSandbox(code = '', { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve({ logs: [], error: 'The sandbox only runs in the browser.' });
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.display = 'none';

    const source = escapeForScript(code);
    iframe.srcdoc = `<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'">
</head><body><script>
(async function () {
  const send = function (payload) { try { parent.postMessage(Object.assign({ __dvxSandbox: true }, payload), '*'); } catch (e) {} };
  const logs = [];
  const format = function (value) {
    try { return typeof value === 'string' ? value : JSON.stringify(value); }
    catch (e) { return String(value); }
  };
  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    console[level] = function () {
      const args = Array.prototype.slice.call(arguments).map(format);
      logs.push((level === 'log' ? '' : level.toUpperCase() + ': ') + args.join(' '));
    };
  });
  try {
    const code = ${source};
    let result;
    try {
      result = eval(code);
    } catch (error) {
      // Top-level await is not a Script feature: retry inside an async wrapper.
      if (!/await/i.test(String(error && error.message))) throw error;
      const runner = new Function('console', 'return (async () => {\\n' + code + '\\n})();');
      result = runner(console);
    }
    if (result && typeof result.then === 'function') result = await result;
    if (result !== undefined) logs.push('Return: ' + format(result));
    send({ logs: logs });
  } catch (error) {
    send({ logs: logs, error: String(error && error.stack ? error.stack : error) });
  }
})();
</script></body></html>`;

    let settled = false;
    const cleanup = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      iframe.remove();
    };
    const finish = (payload) => {
      cleanup();
      resolve(payload);
    };
    const onMessage = (event) => {
      if (!iframe.contentWindow || event.source !== iframe.contentWindow) return;
      const data = event.data;
      if (!data || data.__dvxSandbox !== true) return;
      finish({
        logs: Array.isArray(data.logs) ? data.logs.map(String).slice(0, 80) : [],
        error: data.error ? String(data.error).slice(0, 1200) : ''
      });
    };
    const timer = setTimeout(() => {
      finish({ logs: [], error: `Timed out after ${timeoutMs} ms (infinite loop or long-running code).` });
    }, timeoutMs);

    window.addEventListener('message', onMessage);
    document.body.appendChild(iframe);
  });
}

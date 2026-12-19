/**
 * Devnexes AI — Document Reader
 * ------------------------------------------------------------------
 * Turns an uploaded file into plain text for the pipeline:
 *   text-like files  read directly
 *   PDF              pdf.js (worker bundled by Vite)
 *   DOCX             mammoth
 * Text is capped so a huge document cannot blow the prompt budget.
 */

const MAX_CHARS = 24000;
const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'xml', 'yaml', 'yml', 'log',
  'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'cpp', 'c', 'cs', 'sql', 'html',
  'css', 'sh', 'ps1'
]);

function clampText(value) {
  const text = String(value || '').split(String.fromCharCode(0)).join('').trim();
  return { text: text.slice(0, MAX_CHARS), truncated: text.length > MAX_CHARS };
}

export function isSupportedDocument(file) {
  if (!file) return false;
  const ext = String(file.name || '').includes('.') ? file.name.split('.').pop().toLowerCase() : '';
  const type = String(file.type || '');
  return TEXT_EXTENSIONS.has(ext)
    || type.startsWith('text/')
    || type === 'application/json'
    || ext === 'pdf' || type === 'application/pdf'
    || ext === 'docx' || type.includes('wordprocessingml');
}

export async function readDocumentFile(file) {
  if (!file) throw new Error('No file was provided.');
  const name = file.name || 'document';
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const type = String(file.type || '');

  if (TEXT_EXTENSIONS.has(ext) || type.startsWith('text/') || type === 'application/json') {
    const { text, truncated } = clampText(await file.text());
    return { name, kind: ext || 'text', text, truncated, pages: null };
  }

  if (ext === 'pdf' || type === 'application/pdf') {
    const [pdfjs, workerModule] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    ]);
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjs.getDocument({ data }).promise;
    const pageCount = Math.min(pdf.numPages, 40);
    const pages = [];
    for (let index = 1; index <= pageCount; index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => ('str' in item ? item.str : '')).join(' '));
    }
    const { text, truncated } = clampText(pages.join('\n\n'));
    return { name, kind: 'pdf', text, truncated, pages: pdf.numPages };
  }

  if (ext === 'docx' || type.includes('wordprocessingml')) {
    const mammoth = (await import('mammoth')).default;
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    const { text, truncated } = clampText(result.value);
    return { name, kind: 'docx', text, truncated, pages: null };
  }

  throw new Error(`Unsupported file: ${name}. Use PDF, DOCX, TXT, MD, CSV or JSON.`);
}

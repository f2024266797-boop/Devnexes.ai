/**
 * Devnexes AI — Image Generation (Pollinations AI)
 * ------------------------------------------------------------------
 * Builds a deterministic image URL from a text prompt. Pollinations
 * renders the image server-side and returns it over HTTPS, so the app
 * needs no image API key. The URL is stable for a given prompt + seed,
 * which makes it cacheable and shareable.
 */

export const IMAGE_SIZES = {
  square: { width: 1024, height: 1024 },
  landscape: { width: 1280, height: 768 },
  portrait: { width: 768, height: 1280 }
};

/** Remove a leading "make an image of…" instruction, keeping the subject. */
export function cleanImagePrompt(text = '') {
  const source = String(text || '').trim();
  const stripped = source
    .replace(/^\s*(?:please\s+)?(?:generate|create|make|draw|design|render)\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|photo|illustration|drawing|artwork|logo|wallpaper|avatar|icon|poster)?\s*(?:of|for|showing|with)?\s*/i, '')
    .replace(/^\s*(?:image|picture|photo|pic)\s*(?:of|banao|bana do)?\s*/i, '')
    .replace(/\s*(?:banao|bana do|bana|draw karo|ki image|ka image)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length >= 3 ? stripped : source;
}

export function buildImageUrl(prompt = '', { aspect = 'square', seed } = {}) {
  const clean = String(prompt || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!clean) throw new Error('No image prompt was provided.');
  const size = IMAGE_SIZES[aspect] || IMAGE_SIZES.square;
  const params = new URLSearchParams({
    width: String(size.width),
    height: String(size.height),
    nologo: 'true',
    seed: String(seed ?? Math.floor(Math.random() * 1_000_000))
  });
  return {
    prompt: clean,
    aspect: IMAGE_SIZES[aspect] ? aspect : 'square',
    url: `https://image.pollinations.ai/prompt/${encodeURIComponent(clean)}?${params}`
  };
}

export function imageGenReport({ prompt, url }) {
  const alt = String(prompt || 'Generated image').replace(/["[\]\n]/g, ' ').slice(0, 160);
  return [
    `**Image prompt:** ${prompt}`,
    '',
    `![${alt}](${url})`,
    '',
    `[Open full size](${url})`,
    '',
    '_Pollinations image link · availability depends on the provider._'
  ].join('\n');
}

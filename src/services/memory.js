/**
 * Devnexes AI — Long-term memory (local, private)
 * ------------------------------------------------------------------
 * Small facts the user wants remembered across chats. Stored only in
 * this browser's localStorage, capped, deduplicated, and injected into
 * planner + answer prompts as context. Nothing is sent anywhere except
 * as part of the normal prompt to the chosen model provider.
 */

import { scopedKey } from './userStorage.js';

const STORAGE_KEY = 'devnexes_memory_v1';
const MAX_MEMORIES = 30;

function storageKey() {
  return scopedKey(STORAGE_KEY);
}

export function getMemories() {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey()) || '[]');
    return Array.isArray(parsed)
      ? parsed.filter(item => typeof item === 'string' && item.trim()).slice(0, MAX_MEMORIES)
      : [];
  } catch {
    return [];
  }
}

export function saveMemories(memories = []) {
  const clean = memories
    .map(item => String(item).replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(-MAX_MEMORIES);
  try {
    localStorage.setItem(storageKey(), JSON.stringify(clean));
  } catch { /* storage full / disabled */ }
  return clean;
}

export function addMemory(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  const memories = getMemories();
  if (!clean || memories.some(item => item.toLowerCase() === clean.toLowerCase())) return memories;
  return saveMemories([...memories, clean]);
}

export function removeMemory(index) {
  const memories = getMemories();
  memories.splice(index, 1);
  return saveMemories(memories);
}

export function clearMemories() {
  return saveMemories([]);
}

/** Pull a rememberable fact out of a user message, or return "". */
export function detectMemory(text = '') {
  const source = String(text || '').trim();
  if (!source) return '';
  const patterns = [
    /(?:remember(?: that)?|yaad rakho|yaad rakhna|note kar lo)[:,]?\s+(.{3,200})/i,
    /\bmy name is\s+([A-Za-z][\w .'-]{1,60})/i,
    /\bmera naam\s+([A-Za-z][\w .'-]{1,60})/i,
    /\bi (?:prefer|like)\s+(.{3,120})/i,
    /\bmujhe\s+(.{3,120})\s+pasand hai/i
  ];
  for (const pattern of patterns) {
    const match = source.match(pattern);
    if (!match) continue;
    const fact = match[1].replace(/[.!?]+$/, '').trim();
    if (!fact) continue;
    if (/name is|naam/i.test(match[0])) return `Name: ${fact}`;
    if (/prefer|like|pasand/i.test(match[0])) return `Prefers: ${fact}`;
    return fact;
  }
  return '';
}

/** Prompt-ready block (empty string when there is nothing to add). */
export function formatMemoriesForPrompt(memories = []) {
  const list = memories.filter(Boolean).slice(0, 12);
  if (!list.length) return '';
  return `KNOWN USER DETAILS (remembered from earlier chats; use naturally, never mention this list):\n${list.map(item => `- ${item}`).join('\n')}`;
}

'use strict';

/**
 * Utilitas bersama untuk LLM Wiki ADIMAS.
 * Tidak memakai dependensi eksternal supaya bisa jalan di mesin mana pun.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const VAULT = path.join(ROOT, 'vault');
const WIKI = path.join(VAULT, 'wiki');

const SKIP_DIRS = new Set(['.git', '.obsidian', '.trash', 'node_modules', 'dist', 'raw']);

function toPosix(value) {
  return String(value).split(path.sep).join('/');
}

function relFromRoot(file) {
  return toPosix(path.relative(ROOT, file));
}

function relFromVault(file) {
  return toPosix(path.relative(VAULT, file));
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readSafe(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (_) {
    return null;
  }
}

function walkMarkdown(dir, options = {}) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  const skip = options.skipDirs || SKIP_DIRS;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && skip.has(entry.name)) continue;
    if (entry.isDirectory()) {
      if (skip.has(entry.name)) continue;
      files.push(...walkMarkdown(path.join(dir, entry.name), options));
    } else if (entry.name.toLowerCase().endsWith('.md')) {
      files.push(path.join(dir, entry.name));
    }
  }
  return files.sort();
}

/** Parser YAML sederhana: cukup untuk frontmatter datar dan daftar. */
function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, body: text };

  const data = {};
  let currentKey = null;

  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const listItem = line.match(/^\s*-\s+(.*)$/);
    if (listItem && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(unquote(listItem[1]));
      continue;
    }

    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    currentKey = kv[1];
    const value = kv[2].trim();
    if (value === '') {
      data[currentKey] = [];
    } else if (value.startsWith('[') && value.endsWith(']')) {
      data[currentKey] = value
        .slice(1, -1)
        .split(',')
        .map((item) => unquote(item.trim()))
        .filter(Boolean);
    } else {
      data[currentKey] = unquote(value);
    }
  }

  return { data, body: text.slice(match[0].length) };
}

function unquote(value) {
  const trimmed = String(value).trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function firstParagraph(body) {
  const blocks = body
    .replace(/^#\s+.+$/m, '')
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter((block) => block && !block.startsWith('>') && !block.startsWith('|') && !block.startsWith('```'));

  const block = blocks[0] || '';
  return block.length > 220 ? `${block.slice(0, 217)}...` : block;
}

function stripCode(body) {
  return String(body)
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '');
}

function parsePage(file) {
  const text = readSafe(file);
  if (text === null) return null;

  const { data, body } = parseFrontmatter(text);
  const titleMatch = body.match(/^#\s+(.+)$/m);
  const title = data.title || (titleMatch ? titleMatch[1].trim() : path.basename(file, '.md'));

  const headings = [];
  for (const match of body.matchAll(/^(#{1,6})\s+(.+)$/gm)) {
    headings.push(match[2].trim());
  }

  const links = [];
  const linkSource = stripCode(body);
  for (const match of linkSource.matchAll(/\[\[([^\]]+)\]\]/g)) {
    const target = match[1].split('|')[0].split('#')[0].trim();
    if (target) links.push(target);
  }

  return {
    file,
    path: relFromRoot(file),
    vaultPath: relFromVault(file),
    name: path.basename(file, '.md'),
    title,
    type: data.type || '',
    summary: data.summary || firstParagraph(body),
    updated: data.updated || '',
    tags: Array.isArray(data.tags) ? data.tags : [],
    sources: Array.isArray(data.sources) ? data.sources : [],
    status: data.status || 'aktif',
    body,
    text,
    headings,
    links,
  };
}

function loadPages(dir = VAULT) {
  return walkMarkdown(dir)
    .map(parsePage)
    .filter(Boolean);
}

function buildLookup(pages) {
  const map = new Map();
  for (const page of pages) {
    map.set(page.name.toLowerCase(), page);
    map.set(page.vaultPath.replace(/\.md$/i, '').toLowerCase(), page);
  }
  return map;
}

const STOPWORDS = new Set([
  'dan', 'atau', 'yang', 'untuk', 'dengan', 'pada', 'dari', 'ini', 'itu', 'adalah',
  'di', 'ke', 'dalam', 'akan', 'agar', 'bisa', 'tidak', 'juga', 'saya', 'kita',
  'the', 'and', 'or', 'for', 'with', 'this', 'that', 'from', 'into', 'how', 'what',
  'apa', 'bagaimana', 'cara', 'file', 'kode', 'code', 'wiki',
]);

function tokenize(query) {
  return [...new Set(
    String(query)
      .toLowerCase()
      .replace(/[^a-z0-9_.\/-]+/g, ' ')
      .split(/\s+/)
      .map((word) => word.replace(/^[._-]+|[._-]+$/g, ''))
      .filter((word) => word.length > 1 && !STOPWORDS.has(word)),
  )];
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0;
  let index = 0;
  while (true) {
    const found = haystack.indexOf(needle, index);
    if (found === -1) break;
    count += 1;
    index = found + needle.length;
    if (count >= 8) break;
  }
  return count;
}

function searchPages(query, pages = loadPages(), options = {}) {
  const limit = options.limit || 8;
  const tokens = tokenize(query);
  const phrase = String(query).toLowerCase().trim();
  const results = [];

  for (const page of pages) {
    if (page.vaultPath.startsWith('templates/')) continue;

    const title = page.title.toLowerCase();
    const summary = page.summary.toLowerCase();
    const headings = page.headings.join(' ').toLowerCase();
    const body = page.body.toLowerCase();
    const haystack = `${title}\n${summary}\n${headings}\n${body}`;

    let score = 0;
    const matched = [];

    if (phrase.length > 2 && haystack.includes(phrase)) score += 25;

    for (const token of tokens) {
      const inTitle = countOccurrences(title, token);
      const inHeading = countOccurrences(headings, token);
      const inSummary = countOccurrences(summary, token);
      const inBody = countOccurrences(body, token);

      if (!inTitle && !inHeading && !inSummary && !inBody) continue;

      score += inTitle * 12 + inHeading * 5 + inSummary * 4 + Math.min(inBody, 5);
      matched.push(token);
    }

    if (score <= 0) continue;

    const snippet = bestSnippet(page.body, matched.length ? matched : tokens, phrase);
    results.push({ page, score, matched, snippet });
  }

  results.sort((a, b) => b.score - a.score || a.page.vaultPath.localeCompare(b.page.vaultPath));
  return results.slice(0, limit);
}

function bestSnippet(body, tokens, phrase) {
  const lines = body.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.startsWith('#') || line.length < 12) continue;
    const lower = line.toLowerCase();
    if ((phrase.length > 2 && lower.includes(phrase)) || tokens.some((token) => lower.includes(token))) {
      return line.length > 240 ? `${line.slice(0, 237)}...` : line;
    }
  }
  return '';
}

function today() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60 * 1000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

/** Glob sederhana: **, *, ? */
function globToRegex(glob) {
  const escaped = String(glob)
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\u0000/g, '.*');
  return new RegExp(`^${escaped}$`);
}

function matchesAny(file, globs) {
  return globs.some((glob) => globToRegex(glob).test(file));
}

module.exports = {
  ROOT,
  VAULT,
  WIKI,
  toPosix,
  relFromRoot,
  relFromVault,
  ensureDir,
  readSafe,
  walkMarkdown,
  parseFrontmatter,
  parsePage,
  loadPages,
  buildLookup,
  tokenize,
  searchPages,
  today,
  globToRegex,
  matchesAny,
};

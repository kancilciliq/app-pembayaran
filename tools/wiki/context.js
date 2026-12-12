#!/usr/bin/env node
'use strict';

/**
 * Ambil paket konteks dari vault Obsidian.
 *
 * Contoh:
 *   node tools/wiki/context.js "alur scan presensi"
 *   node tools/wiki/context.js --file backend/src/modules/presensi/presensi.service.js
 *   node tools/wiki/context.js --all
 *   node tools/wiki/context.js "pembayaran" --json
 *
 * Dipakai agen AI sebelum mengubah kode. Tanpa dependensi eksternal.
 */

const fs = require('fs');
const path = require('path');
const {
  ROOT,
  VAULT,
  loadPages,
  searchPages,
  readSafe,
  matchesAny,
} = require('./lib');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const all = args.includes('--all');
const fileIndex = args.indexOf('--file');
const fileTarget = fileIndex >= 0 ? args[fileIndex + 1] : '';
const query = args
  .filter((arg, index) => {
    if (arg === '--json' || arg === '--all') return false;
    if (arg === '--file') return false;
    if (index > 0 && args[index - 1] === '--file') return false;
    return true;
  })
  .join(' ')
  .trim();

function mappedPagesForFile(file) {
  const raw = readSafe(path.join(VAULT, 'wiki-map.json'));
  if (!raw) return [];
  let map;
  try {
    map = JSON.parse(raw);
  } catch (_) {
    return [];
  }
  const pages = new Set();
  for (const rule of map.rules || []) {
    const globs = Array.isArray(rule.match) ? rule.match : [rule.match].filter(Boolean);
    if (matchesAny(file, globs)) {
      for (const page of rule.pages || []) pages.add(page);
    }
  }
  return [...pages];
}

function topLogEntries(limit = 6) {
  const log = readSafe(path.join(VAULT, 'log.md')) || '';
  return log
    .split(/\r?\n/)
    .filter((line) => /^## \[/.test(line.trim()))
    .slice(-limit)
    .map((line) => line.trim());
}

function pendingInbox() {
  const inbox = readSafe(path.join(VAULT, 'wiki', 'inbox.md'));
  if (!inbox) return null;
  if (/Tidak ada perubahan tertunda/i.test(inbox)) return null;
  const tableRows = inbox
    .split(/\r?\n/)
    .filter((line) => line.startsWith('| `'))
    .slice(0, 12);
  if (!tableRows.length) return null;
  return tableRows;
}

function formatText(result) {
  const lines = [];
  lines.push('# Konteks Wiki ADIMAS');
  lines.push('');

  if (result.query) {
    lines.push(`Kueri: **${result.query}**`);
    lines.push('');
  }

  if (result.pending) {
    lines.push('## Perubahan kode tertunda');
    lines.push('Vault mencatat perubahan yang belum didokumentasikan:');
    lines.push(...result.pending);
    lines.push('Setelah memperbarui halaman terkait, jalankan `npm run wiki:done`.');
    lines.push('');
  }

  lines.push('## Halaman paling relevan');
  if (!result.results.length) {
    lines.push('Tidak ada halaman yang cocok. Baca `vault/index.md` lalu buat halaman baru bila perlu.');
  } else {
    result.results.forEach((item, index) => {
      lines.push(`${index + 1}. **${item.page.title}** (${item.page.vaultPath})${item.mapped ? ' - dipetakan dari wiki-map' : ` - skor ${item.score}`}`);
      if (item.page.summary) lines.push(`   ${item.page.summary}`);
      if (item.snippet) lines.push(`   > ${item.snippet}`);
      if (item.page.sources.length) lines.push(`   Sumber: ${item.page.sources.slice(0, 4).join(', ')}`);
    });
  }
  lines.push('');

  if (result.overview && (all || !result.results.length || result.query)) {
    lines.push('## Ringkasan proyek');
    lines.push(result.overview);
    lines.push('');
  }

  lines.push('## Log terbaru');
  lines.push(...(result.log.length ? result.log.map((entry) => `- ${entry}`) : ['- (kosong)']));
  lines.push('');

  lines.push('## Langkah berikutnya');
  lines.push('1. Baca halaman di atas yang relevan sebelum menyentuh kode.');
  lines.push('2. Jika kode dan wiki berbeda, kode adalah sumber kebenaran: perbarui wiki.');
  lines.push('3. Setelah perubahan kode, perbarui halaman terkait + `vault/log.md`, lalu `npm run wiki:done`.');
  lines.push('4. Jalankan `npm run wiki:lint` untuk memeriksa tautan dan indeks.');

  return lines.join('\n');
}

function main() {
  let effectiveQuery = query;
  if (!effectiveQuery && fileTarget) {
    effectiveQuery = fileTarget
      .replace(/\\/g, '/')
      .replace(/\.[a-z0-9]+$/i, '')
      .split('/')
      .slice(-3)
      .join(' ');
  }

  const pages = loadPages();

  if (!effectiveQuery && !all) {
    console.error('Pemakaian: node tools/wiki/context.js "<kueri>" | --file <path> | --all');
    process.exit(2);
  }

  const baseResults = all
    ? pages
        .filter((page) => !page.vaultPath.startsWith('templates/'))
        .slice(0, 40)
        .map((page) => ({ page, score: 0, matched: [], snippet: page.summary }))
    : searchPages(effectiveQuery, pages, { limit: 8 });

  let results = baseResults;
  if (fileTarget) {
    const byPath = new Map(pages.map((page) => [page.vaultPath, page]));
    const mapped = mappedPagesForFile(fileTarget.replace(/\\/g, '/'))
      .map((vaultPath) => byPath.get(vaultPath))
      .filter(Boolean)
      .map((page) => ({ page, score: 1000, matched: [], snippet: page.summary, mapped: true }));
    const seen = new Set(mapped.map((item) => item.page.vaultPath));
    results = [...mapped, ...baseResults.filter((item) => !seen.has(item.page.vaultPath))].slice(0, 10);
  }

  const result = {
    query: effectiveQuery,
    generatedAt: new Date().toISOString(),
    vault: VAULT,
    results,
    pending: pendingInbox(),
    log: topLogEntries(),
    overview: null,
  };

  const overviewFile = path.join(VAULT, 'overview.md');
  if (fs.existsSync(overviewFile)) {
    const text = readSafe(overviewFile) || '';
    const body = text.replace(/^---[\s\S]*?---\s*/, '');
    result.overview = body
      .replace(/^#\s+.+$/m, '')
      .split(/\n\s*\n/)
      .slice(0, 3)
      .join('\n\n')
      .trim()
      .slice(0, 1200);
  }

  if (asJson) {
    console.log(JSON.stringify({
      ...result,
      results: result.results.map((item) => ({
        path: item.page.vaultPath,
        title: item.page.title,
        summary: item.page.summary,
        score: item.score,
        snippet: item.snippet,
        sources: item.page.sources,
      })),
    }, null, 2));
  } else {
    console.log(formatText(result));
  }
}

main();

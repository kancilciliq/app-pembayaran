#!/usr/bin/env node
'use strict';

/**
 * Sinkronisasi perubahan kode ke vault.
 *
 *   node tools/wiki/sync.js            # tulis vault/wiki/inbox.md
 *   node tools/wiki/sync.js --status   # sama, ringkas
 *   node tools/wiki/sync.js --mark-done# tandai sudah didokumentasikan
 *   node tools/wiki/sync.js --hook     # mode hook git (diam)
 *
 * Sumber perubahan: commit sejak sinkron terakhir + working tree (git status).
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { ROOT, VAULT, ensureDir, readSafe, relFromRoot, today } = require('./lib');

const STATE_FILE = path.join(VAULT, '.state.json');
const MAP_FILE = path.join(VAULT, 'wiki-map.json');
const INBOX_FILE = path.join(VAULT, 'wiki', 'inbox.md');

const args = process.argv.slice(2);
const markDone = args.includes('--mark-done');
const quiet = args.includes('--hook');
const statusOnly = args.includes('--status');

const EXCLUDE_GLOBS = [
  'vault/',
  'tools/wiki/',
  '.githooks/',
  '.github/',
  '.cursor/',
  'node_modules/',
  'dist/',
  '.git/',
  '.DS_Store',
  'package-lock.json',
  '.env',
  '.env.local',
  'backend/server.log',
  'frontend/vite.log',
  'AGENTS.md',
  'CLAUDE.md',
  '.gitignore',
  'package.json',
];

const DEFAULT_MAP = {
  rules: [
    {
      match: ['backend/src/modules/presensi/**', 'backend/src/modules/mapel/**'],
      pages: ['wiki/concepts/alur-presensi-scan.md', 'wiki/concepts/presensi-mapel.md', 'wiki/entities/backend-express.md'],
    },
    {
      match: ['backend/src/modules/auth/**', 'backend/src/middleware/auth.js', 'backend/src/db/schema.sql'],
      pages: ['wiki/entities/auth-jwt.md', 'wiki/entities/database-mysql.md', 'wiki/analyses/matriks-akses-peran.md'],
    },
    {
      match: ['backend/src/modules/students/**'],
      pages: ['wiki/entities/database-mysql.md', 'wiki/analyses/matriks-akses-peran.md'],
    },
    {
      match: ['backend/src/modules/bills/**', 'backend/src/modules/payments/**', 'backend/src/modules/bill-types/**'],
      pages: ['wiki/concepts/alur-pembayaran.md', 'wiki/entities/database-mysql.md'],
    },
    {
      match: ['backend/src/modules/reports/**', 'backend/src/modules/dashboard/**'],
      pages: ['wiki/concepts/alur-pembayaran.md', 'wiki/analyses/peta-kode.md'],
    },
    {
      match: ['backend/src/modules/users/**', 'backend/src/modules/wa/**'],
      pages: ['wiki/analyses/matriks-akses-peran.md', 'wiki/entities/whatsapp-fonnte.md'],
    },
    {
      match: ['backend/src/app.js', 'backend/src/server.js', 'backend/src/config/**', 'backend/package.json'],
      pages: ['wiki/entities/backend-express.md', 'wiki/runbooks/development.md'],
    },
    {
      match: ['backend/scripts/**', 'docker-compose.yml', 'backend/Dockerfile', 'frontend/Dockerfile'],
      pages: ['wiki/runbooks/database-migration.md', 'wiki/runbooks/deploy.md'],
    },
    {
      match: ['frontend/src/App.jsx', 'frontend/src/utils/roles.js', 'frontend/src/components/ProtectedRoute.jsx', 'frontend/src/contexts/AuthContext.jsx'],
      pages: ['wiki/analyses/matriks-akses-peran.md', 'wiki/entities/frontend-react.md'],
    },
    {
      match: ['frontend/src/components/Sidebar.jsx', 'frontend/src/components/AppLayout.jsx'],
      pages: ['wiki/analyses/matriks-akses-peran.md'],
    },
    {
      match: ['frontend/src/pages/**', 'frontend/src/components/**'],
      pages: ['wiki/analyses/peta-kode.md', 'wiki/entities/frontend-react.md'],
    },
    {
      match: ['frontend/src/styles/**'],
      pages: ['wiki/entities/frontend-react.md'],
    },
    {
      match: ['docs/API.md'],
      pages: ['wiki/sources/docs-api.md'],
    },
    {
      match: ['docs/DATABASE.md', 'backend/src/db/schema.sql'],
      pages: ['wiki/sources/docs-database.md', 'wiki/entities/database-mysql.md'],
    },
    {
      match: ['docs/ARCHITECTURE.md'],
      pages: ['wiki/sources/docs-architecture.md'],
    },
    {
      match: ['docs/DEPLOYMENT.md'],
      pages: ['wiki/sources/docs-deployment.md', 'wiki/runbooks/deploy.md'],
    },
    {
      match: ['docs/MIGRASI-APP-PRESENSI.md'],
      pages: ['wiki/sources/docs-migrasi-app-presensi.md', 'wiki/concepts/migrasi-data.md'],
    },
    {
      match: ['README.md'],
      pages: ['wiki/sources/readme-adimas.md', 'wiki/overview.md'],
    },
  ],
  defaultPages: ['wiki/overview.md'],
};

function git(argsList) {
  try {
    return execFileSync('git', argsList, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).replace(/\s+$/, '');
  } catch (_) {
    return '';
  }
}

function isGitRepo() {
  return git(['rev-parse', '--git-dir']) !== '';
}

function headCommit() {
  return git(['rev-parse', 'HEAD']);
}

function readState() {
  const raw = readSafe(STATE_FILE);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (_) {
    return {};
  }
}

function writeState(state) {
  ensureDir(VAULT);
  fs.writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
}

function loadMap() {
  const raw = readSafe(MAP_FILE);
  if (!raw) return DEFAULT_MAP;
  try {
    const parsed = JSON.parse(raw);
    return {
      rules: Array.isArray(parsed.rules) ? parsed.rules : DEFAULT_MAP.rules,
      defaultPages: Array.isArray(parsed.defaultPages) ? parsed.defaultPages : DEFAULT_MAP.defaultPages,
    };
  } catch (_) {
    return DEFAULT_MAP;
  }
}

function isExcluded(file) {
  return EXCLUDE_GLOBS.some((prefix) => file === prefix || file.startsWith(prefix));
}

function parseStatus() {
  const output = git(['status', '--porcelain', '-uall']);
  if (!output) return [];

  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const code = line.slice(0, 2).trim() || 'M';
      let file = line.slice(3).trim();
      if (file.includes(' -> ')) file = file.split(' -> ').pop().trim();
      return { file, code };
    })
    .filter((item) => item.file && !isExcluded(item.file));
}

function commitsSince(commit) {
  if (!commit) return [];
  return git(['diff', '--name-only', `${commit}..HEAD`])
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((file) => !isExcluded(file))
    .map((file) => ({ file, code: 'commit' }));
}

function matchRules(file, map) {
  const pages = new Set();
  for (const rule of map.rules) {
    const globs = Array.isArray(rule.match) ? rule.match : [rule.match].filter(Boolean);
    if (require('./lib').matchesAny(file, globs)) {
      for (const page of rule.pages || []) pages.add(page);
    }
  }
  if (!pages.size) {
    for (const page of map.defaultPages) pages.add(page);
  }
  return [...pages];
}

function pageExists(vaultPath) {
  return fs.existsSync(path.join(VAULT, vaultPath));
}

function pageTitle(vaultPath) {
  const raw = readSafe(path.join(VAULT, vaultPath));
  if (!raw) return '';
  const match = raw.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : '';
}

function writeInbox(changes, state) {
  ensureDir(path.join(VAULT, 'wiki'));

  if (!changes.length) {
    const body = `---
title: Inbox Perubahan Kode
type: inbox
updated: ${today()}
---

# Inbox Perubahan Kode

> Dikelola otomatis oleh \`tools/wiki/sync.js\`. Jangan menyimpan catatan permanen di halaman ini.

Tidak ada perubahan tertunda. Wiki dianggap sinkron dengan kode.

Terakhir dihitung: ${new Date().toISOString()}
`;
    fs.writeFileSync(INBOX_FILE, body);
    return;
  }

  const map = loadMap();
  const rows = changes.map((item) => {
    const pages = matchRules(item.file, map);
    const links = pages
      .map((page) => {
        const name = path.basename(page, '.md');
        const title = pageTitle(page);
        if (pageExists(page)) return `[[${name}|${title || name}]]`;
        return `\`${page}\` (belum ada)`;
      })
      .join('<br>');
    return `| \`${item.file}\` | ${item.code} | ${links} |`;
  });

  const fileList = changes
    .map((item) => `- \`${item.file}\` (${item.code})`)
    .join('\n');

  const body = `---
title: Inbox Perubahan Kode
type: inbox
updated: ${today()}
---

# Inbox Perubahan Kode

> Dikelola otomatis oleh \`tools/wiki/sync.js\`. Jangan menyimpan catatan permanen di halaman ini.

Status: **${changes.length} file berubah** sejak sinkron terakhir${state.lastSyncCommit ? ` (\`${state.lastSyncCommit.slice(0, 7)}\`)` : ''}.

## Perlu diperbarui

| File berubah | Status | Halaman wiki terkait |
|---|---|---|
${rows.join('\n')}

## Daftar file

${fileList}

## Langkah agen

1. Baca file yang berubah dan halaman wiki terkait.
2. Perbarui halaman wiki yang terdampak (termasuk frontmatter \`updated\`).
3. Tambahkan entri baru di \`vault/log.md\`.
4. Jalankan \`npm run wiki:done\` setelah selesai.
5. Jalankan \`npm run wiki:lint\` untuk memeriksa tautan dan indeks.

Terakhir dihitung: ${new Date().toISOString()}
`;

  fs.writeFileSync(INBOX_FILE, body);
}

function main() {
  const state = readState();
  const map = loadMap();
  const changes = [];
  const seen = new Set();

  for (const item of commitsSince(state.lastSyncCommit)) {
    if (seen.has(item.file)) continue;
    seen.add(item.file);
    changes.push(item);
  }
  for (const item of parseStatus()) {
    if (seen.has(item.file)) continue;
    seen.add(item.file);
    changes.push(item);
  }

  if (markDone) {
    const commit = isGitRepo() ? headCommit() : '';
    writeState({
      lastSyncCommit: commit || state.lastSyncCommit || '',
      lastSyncAt: new Date().toISOString(),
    });
    writeInbox([], { ...state, lastSyncCommit: commit });
    if (!quiet) {
      console.log(`Wiki ditandai selesai${commit ? ` pada commit ${commit.slice(0, 7)}` : ''}.`);
      console.log('Inbox dibersihkan.');
    }
    return;
  }

  writeInbox(changes, state);

  if (quiet) return;

  if (!changes.length) {
    console.log('Tidak ada perubahan kode tertunda. Wiki sinkron.');
    return;
  }

  console.log(`Ada ${changes.length} file berubah yang belum didokumentasikan:\n`);
  for (const item of changes) {
    const pages = matchRules(item.file, map);
    console.log(`- ${item.file} (${item.code})`);
    for (const page of pages) {
      const exists = pageExists(page);
      console.log(`    -> vault/${page}${exists ? '' : ' (belum ada)'}`);
    }
  }
  console.log('\nInbox ditulis ke vault/wiki/inbox.md.');
  console.log('Setelah halaman wiki diperbarui, jalankan: npm run wiki:done');
  if (statusOnly) console.log('(mode --status: tidak ada aksi lain)');
}

main();

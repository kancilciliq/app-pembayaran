#!/usr/bin/env node
'use strict';

/**
 * Pemeriksa kesehatan vault LLM Wiki ADIMAS.
 *
 *   node tools/wiki/lint.js
 *   node tools/wiki/lint.js --json
 *
 * Memeriksa: tautan [[...]] rusak, halaman tanpa frontmatter, halaman
 * yang tidak terdaftar di index.md, halaman yatim, judul ganda, dan
 * format log.
 */

const fs = require('fs');
const path = require('path');
const { VAULT, loadPages, readSafe, buildLookup } = require('./lib');

const asJson = process.argv.includes('--json');

const ROOT_FILES = new Set([
  'README.md',
  'SCHEMA.md',
  'index.md',
  'log.md',
  'overview.md',
  'conventions.md',
  'wiki/inbox.md',
  'raw/README.md',
]);

function isTemplate(page) {
  return page.vaultPath.startsWith('templates/');
}

const SKIP_LINK_CHECK = new Set(['README.md', 'SCHEMA.md', 'conventions.md']);

function skipLinkCheck(page) {
  return isTemplate(page) || SKIP_LINK_CHECK.has(page.vaultPath);
}

function isIgnoredForCoverage(page) {
  return ROOT_FILES.has(page.vaultPath) || isTemplate(page);
}

function resolveLink(link, lookup) {
  const clean = link.split('|')[0].split('#')[0].trim().toLowerCase();
  if (!clean) return true;
  if (lookup.has(clean)) return true;
  if (lookup.has(clean.replace(/\.md$/, ''))) return true;
  return false;
}

function main() {
  const pages = loadPages();
  const lookup = buildLookup(pages);
  const errors = [];
  const warnings = [];

  const indexText = readSafe(path.join(VAULT, 'index.md')) || '';
  const indexLower = indexText.toLowerCase();

  const inbound = new Map();
  for (const page of pages) {
    inbound.set(page.vaultPath, 0);
  }

  const titles = new Map();

  for (const page of pages) {
    if (!isTemplate(page) && !ROOT_FILES.has(page.vaultPath)) {
      const required = ['title', 'type', 'updated'];
      const text = readSafe(page.file) || '';
      if (!/^---\r?\n/.test(text)) {
        errors.push(`${page.vaultPath}: tidak punya frontmatter YAML`);
      } else {
        for (const key of required) {
          const value = page[key === 'title' ? 'title' : key] || '';
          if (!value) warnings.push(`${page.vaultPath}: frontmatter \`${key}\` kosong`);
        }
        if (page.updated && !/^\d{4}-\d{2}-\d{2}$/.test(page.updated)) {
          warnings.push(`${page.vaultPath}: \`updated\` bukan format YYYY-MM-DD`);
        }
      }
    }

    if (!isTemplate(page)) {
      const key = page.title.toLowerCase();
      if (titles.has(key)) {
        warnings.push(`Judul ganda "${page.title}": ${titles.get(key)} dan ${page.vaultPath}`);
      } else {
        titles.set(key, page.vaultPath);
      }
    }

    for (const link of page.links) {
      if (skipLinkCheck(page)) break;
      const clean = link.split('|')[0].split('#')[0].trim().toLowerCase();
      if (!resolveLink(link, lookup)) {
        errors.push(`${page.vaultPath}: tautan rusak [[${link}]]`);
        continue;
      }
      const target = lookup.get(clean) || lookup.get(clean.replace(/\.md$/, ''));
      if (target && target.vaultPath !== page.vaultPath) {
        inbound.set(target.vaultPath, (inbound.get(target.vaultPath) || 0) + 1);
      }
    }

    if (!isIgnoredForCoverage(page)) {
      const name = page.name.toLowerCase();
      if (!indexLower.includes(`[[${name}`) && !indexLower.includes(`/${page.vaultPath.replace(/\.md$/, '')}`)) {
        warnings.push(`${page.vaultPath}: belum terdaftar di index.md`);
      }
    }
  }

  for (const page of pages) {
    if (isIgnoredForCoverage(page)) continue;
    if ((inbound.get(page.vaultPath) || 0) === 0) {
      warnings.push(`${page.vaultPath}: halaman yatim (tidak ada tautan masuk)`);
    }
  }

  const log = readSafe(path.join(VAULT, 'log.md')) || '';
  const logEntries = log.split(/\r?\n/).filter((line) => line.startsWith('## ['));
  for (const entry of logEntries) {
    if (!/^## \[\d{4}-\d{2}-\d{2}\] .+ \| .+/.test(entry)) {
      warnings.push(`log.md: format entri tidak standar -> ${entry}`);
    }
  }

  const stats = {
    pages: pages.length,
    wikiPages: pages.filter((page) => page.vaultPath.startsWith('wiki/') && !isTemplate(page)).length,
    errors: errors.length,
    warnings: warnings.length,
  };

  if (asJson) {
    console.log(JSON.stringify({ stats, errors, warnings }, null, 2));
  } else {
    console.log(`Vault: ${VAULT}`);
    console.log(`Halaman: ${stats.pages} (wiki: ${stats.wikiPages})`);
    console.log('');

    if (errors.length) {
      console.log(`ERROR (${errors.length})`);
      for (const item of errors) console.log(`- ${item}`);
      console.log('');
    } else {
      console.log('ERROR: tidak ada');
    }

    if (warnings.length) {
      console.log(`PERINGATAN (${warnings.length})`);
      for (const item of warnings) console.log(`- ${item}`);
    } else {
      console.log('PERINGATAN: tidak ada');
    }
  }

  process.exit(errors.length ? 1 : 0);
}

main();

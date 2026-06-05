#!/usr/bin/env node
import { readdir, readFile, writeFile } from 'fs/promises';
import { join, relative, extname } from 'path';

const ROOT       = process.cwd();
const PAGINE_DIR = join(ROOT, 'src/content/pagine');
const FROZEN_FILE = join(ROOT, 'frozen-slugs.json');

// ── frontmatter parser (minimo, sufficiente per questo schema) ────────────────
function parse(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { fm: {}, body: raw };

  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    let   val = line.slice(colon + 1).trim().replace(/^["']|["']$/g, '');
    if (val === 'true')  val = true;
    if (val === 'false') val = false;
    fm[key] = val;
  }
  return { fm, body: m[2] };
}

function normalize(body) {
  return body.trim().replace(/\s+/g, ' ');
}

// ── raccoglie tutti i .md ricorsivamente ──────────────────────────────────────
async function collect(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory())                       files.push(...await collect(full));
    else if (extname(e.name) === '.md')        files.push(full);
  }
  return files;
}

function slug(filePath) {
  return relative(PAGINE_DIR, filePath).replace(/\\/g, '/').replace(/\.md$/, '');
}

// ── main ──────────────────────────────────────────────────────────────────────
let errors = 0;
function fail(msg) { console.error(`  ✖  ${msg}`); errors++; }

const files = await collect(PAGINE_DIR);
const pages = await Promise.all(
  files.map(async fp => {
    const raw = await readFile(fp, 'utf-8');
    const { fm, body } = parse(raw);
    return { path: fp, slug: slug(fp), fm, body: normalize(body) };
  })
);

// ── CHECK 1 · ANTI-DUPLICATO ─────────────────────────────────────────────────
console.log('\n[1/2] Anti-duplicato — corpi identici per stesso translationKey');

const byKey = Map.groupBy(pages, p => p.fm.translationKey);
for (const [key, group] of byKey) {
  for (let i = 0; i < group.length; i++) {
    for (let j = i + 1; j < group.length; j++) {
      const a = group[i], b = group[j];
      if (a.fm.country !== b.fm.country && a.body === b.body) {
        fail(
          `translationKey="${key}": corpo identico in due paesi diversi\n` +
          `       ${a.path}  (country: ${a.fm.country})\n` +
          `       ${b.path}  (country: ${b.fm.country})`
        );
      }
    }
  }
}
if (errors === 0) console.log('  ✔  Nessun duplicato trovato.');

// ── CHECK 2 · SLUG CONGELATI ─────────────────────────────────────────────────
console.log('\n[2/2] Slug congelati — slug protetti ancora presenti');

let frozen;
try {
  frozen = JSON.parse(await readFile(FROZEN_FILE, 'utf-8'));
} catch {
  frozen = ['prodotto-demo'];
  await writeFile(FROZEN_FILE, JSON.stringify(frozen, null, 2) + '\n');
  console.log(`  frozen-slugs.json non trovato — creato con valori predefiniti.`);
}

const currentSlugs = new Set(pages.map(p => p.slug));
const errsBefore = errors;

for (const s of frozen) {
  if (!currentSlugs.has(s)) {
    fail(
      `slug protetto "${s}" non esiste più nella collection.\n` +
      `       Se hai rinominato il file, aggiorna frozen-slugs.json.`
    );
  }
}
if (errors === errsBefore) console.log('  ✔  Tutti gli slug protetti sono presenti.');

// ── esito finale ──────────────────────────────────────────────────────────────
if (errors > 0) {
  console.error(`\n✖  check fallito: ${errors} errore/i trovato/i.\n`);
  process.exit(1);
} else {
  console.log('\n✔  Tutti i controlli superati.\n');
}

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + '/' + name, 'utf8'));

// Trie of key paths. Each node caches its full dotted name and, once seen
// as a leaf, its column index, so repeated rows never rebuild or re-hash
// a dotted name -- only the single key segment. Maps have no prototype,
// so keys like __proto__ and constructor behave as ordinary names. A
// dotted key and the same nested path are different trie nodes but share
// one column through colByName, checked once per distinct path.
const root = { k: Object.create(null), n: '', c: -1 };
const columns = [];
const colByName = Object.create(null);
const special = /[",\n\r]/;
const rowIdx = new Array(rows.length);
const rowCell = new Array(rows.length);

function walk(obj, node, idxs, cells) {
  const kids = node.k;
  for (const key in obj) {
    let child = kids[key];
    if (child === undefined) {
      child = { k: Object.create(null), n: node.n === '' ? key : node.n + '.' + key, c: -1 };
      kids[key] = child;
    }
    const v = obj[key];
    const t = typeof v;
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      walk(v, child, idxs, cells);
    } else {
      let col = child.c;
      if (col < 0) {
        col = colByName[child.n];
        if (col === undefined) {
          col = columns.length;
          colByName[child.n] = col;
          columns.push(child.n);
        }
        child.c = col;
      }
      idxs.push(col);
      if (t === 'string') {
        cells.push(special.test(v)
          ? '"' + (v.includes('"') ? v.replace(/"/g, '""') : v) + '"'
          : v);
      } else if (t === 'number') cells.push('' + v);
      else if (t === 'object') {
        if (v === null) cells.push('');
        else {
          const s = JSON.stringify(v); // array, kept compact
          cells.push(special.test(s)
            ? '"' + (s.includes('"') ? s.replace(/"/g, '""') : s) + '"'
            : s);
        }
      } else cells.push(v ? 'true' : 'false');
    }
  }
}

for (let r = 0; r < rows.length; r++) {
  const idxs = [];
  const cells = [];
  walk(rows[r], root, idxs, cells);
  rowIdx[r] = idxs;
  rowCell[r] = cells;
}

const C = columns.length;
columns.sort(); // JavaScript default order: UTF-16 code units
const pos = new Array(C);
const header = new Array(C);
for (let i = 0; i < C; i++) {
  pos[colByName[columns[i]]] = i;
  const nm = columns[i];
  header[i] = special.test(nm)
    ? '"' + (nm.includes('"') ? nm.replace(/"/g, '""') : nm) + '"'
    : nm;
}

const parts = [header.join(',') + '\n'];
const scratch = new Array(C).fill('');
for (let r = 0; r < rows.length; r++) {
  const idxs = rowIdx[r];
  const cells = rowCell[r];
  const k = idxs.length;
  if (k === 0) {
    parts.push(C === 0 ? '\n' : ','.repeat(C - 1) + '\n');
  } else if (C <= k * 8) {
    // Dense row: place cells in a reused scratch row and join.
    for (let j = 0; j < k; j++) scratch[pos[idxs[j]]] = cells[j];
    parts.push(scratch.join(',') + '\n');
    for (let j = 0; j < k; j++) scratch[pos[idxs[j]]] = '';
  } else {
    // Sparse row: insertion-sort the few cells by sorted position, then
    // emit comma runs for the empty stretches instead of scanning C cells.
    const ps = new Array(k);
    for (let j = 0; j < k; j++) ps[j] = pos[idxs[j]];
    for (let j = 1; j < k; j++) {
      const p = ps[j];
      const c = cells[j];
      let m = j - 1;
      while (m >= 0 && ps[m] > p) {
        ps[m + 1] = ps[m];
        cells[m + 1] = cells[m];
        m--;
      }
      ps[m + 1] = p;
      cells[m + 1] = c;
    }
    let s = ','.repeat(ps[0]) + cells[0];
    for (let j = 1; j < k; j++) s += ','.repeat(ps[j] - ps[j - 1]) + cells[j];
    parts.push(s + ','.repeat(C - 1 - ps[k - 1]) + '\n');
  }
}

writeFileSync(
  outDir + '/' + (name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out'),
  parts.join('')
);

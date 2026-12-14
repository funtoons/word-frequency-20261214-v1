const fs = require('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;

// Open-addressing hash table over word bytes in buf: no string is
// allocated per token. Entries are (hash, start, length, count);
// a probe hit is only accepted after a full byte comparison, so
// hash collisions (crafted or not) never merge distinct words.
let cap = 1 << 16;
let mask = cap - 1;
let hashes = new Int32Array(cap);
let starts = new Int32Array(cap);
let lens = new Int32Array(cap);
let counts = new Int32Array(cap);
let distinct = 0;

function grow() {
  const oldHashes = hashes, oldStarts = starts, oldLens = lens, oldCounts = counts;
  cap <<= 1;
  mask = cap - 1;
  hashes = new Int32Array(cap);
  starts = new Int32Array(cap);
  lens = new Int32Array(cap);
  counts = new Int32Array(cap);
  for (let i = 0; i < oldLens.length; i++) {
    const len = oldLens[i];
    if (len === 0) continue;
    const h = oldHashes[i];
    let idx = (h ^ (h >>> 16)) & mask;
    while (lens[idx] !== 0) idx = (idx + 1) & mask;
    hashes[idx] = h;
    starts[idx] = oldStarts[i];
    lens[idx] = len;
    counts[idx] = oldCounts[i];
  }
}

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; }
  const start = i;
  let h = 0;
  do {
    h = (h * 37 + c) | 0;
    i++;
    if (i >= n) break;
    c = buf[i];
  } while (c >= 97 && c <= 122);
  const len = i - start;

  let idx = (h ^ (h >>> 16)) & mask;
  for (;;) {
    const elen = lens[idx];
    if (elen === 0) {
      hashes[idx] = h;
      starts[idx] = start;
      lens[idx] = len;
      counts[idx] = 1;
      distinct++;
      if (distinct * 10 > cap * 7) grow();
      break;
    }
    if (elen === len && hashes[idx] === h) {
      const es = starts[idx];
      let eq;
      if (len > 24) {
        // Long words (families sharing a long prefix) compare in C++.
        eq = buf.compare(buf, es, es + len, start, start + len) === 0;
      } else {
        let j = 0;
        while (j < len && buf[es + j] === buf[start + j]) j++;
        eq = j === len;
      }
      if (eq) { counts[idx]++; break; }
    }
    idx = (idx + 1) & mask;
  }
}

// Compare the word at table slot a with the word at slot b, byte order.
function wordCmp(a, b) {
  const as = starts[a], bs = starts[b];
  const al = lens[a], bl = lens[b];
  const m = al < bl ? al : bl;
  if (m > 24) return buf.compare(buf, bs, bs + bl, as, as + al);
  for (let j = 0; j < m; j++) {
    const d = buf[as + j] - buf[bs + j];
    if (d !== 0) return d;
  }
  return al - bl;
}

// Keep the best ten slots sorted by count desc, then word asc.
const top = [];
for (let idx = 0; idx < cap; idx++) {
  if (lens[idx] === 0) continue;
  const cnt = counts[idx];
  if (top.length === 10) {
    const last = top[9];
    const lc = counts[last];
    if (cnt < lc) continue;
    if (cnt === lc && wordCmp(idx, last) > 0) continue;
  }
  let pos = top.length;
  while (pos > 0) {
    const other = top[pos - 1];
    const oc = counts[other];
    if (cnt < oc) break;
    if (cnt === oc && wordCmp(idx, other) > 0) break;
    pos--;
  }
  top.splice(pos, 0, idx);
  if (top.length > 10) top.length = 10;
}

let out = '';
for (let k = 0; k < top.length; k++) {
  const idx = top[k];
  out += buf.toString('latin1', starts[idx], starts[idx] + lens[idx]) + ' ' + counts[idx] + '\n';
}
fs.writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out);

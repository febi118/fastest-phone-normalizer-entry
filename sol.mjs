// Fastest Phone Normalizer: one pass over the input bytes, following the
// kit's seven steps exactly (extension, characters, prefix, calling code,
// trunk, national length/first digit, answer).
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// Table of the 46 calling codes from the kit: [code, trunk0, lengths...]
const TABLE = [
  [1, 0, 10], [20, 1, 8, 9, 10], [27, 1, 9], [30, 0, 10], [31, 1, 9],
  [32, 1, 8, 9], [33, 1, 9], [34, 0, 9], [39, 0, 6, 7, 8, 9, 10, 11],
  [40, 1, 9], [41, 1, 9], [44, 1, 9, 10], [45, 0, 8], [46, 1, 7, 8, 9],
  [47, 0, 8], [48, 0, 9], [49, 1, 6, 7, 8, 9, 10, 11], [51, 1, 8, 9],
  [52, 0, 10], [55, 1, 10, 11], [56, 0, 9], [60, 1, 8, 9, 10],
  [61, 1, 9], [64, 1, 8, 9, 10], [65, 0, 8], [66, 1, 8, 9],
  [81, 1, 9, 10], [82, 1, 8, 9, 10], [84, 1, 9, 10], [86, 1, 10, 11],
  [90, 1, 10], [91, 1, 10], [92, 1, 9, 10], [94, 1, 9],
  [212, 1, 9], [234, 1, 8, 10], [254, 1, 9], [351, 0, 9], [353, 1, 7, 8, 9],
  [380, 1, 9], [420, 0, 9], [852, 0, 8], [886, 1, 8, 9], [966, 1, 9],
  [971, 1, 8, 9], [972, 1, 8, 9],
];
// Indexed by code value: length bitmask (bit L set = length L allowed),
// trunk flag. Two-digit-and-under codes live in the small arrays.
const LEN2 = new Int32Array(100), TRUNK2 = new Uint8Array(100);
const LEN3 = new Int32Array(1000), TRUNK3 = new Uint8Array(1000);
for (const row of TABLE) {
  let mask = 0;
  for (let i = 2; i < row.length; i++) mask |= 1 << row[i];
  if (row[0] >= 10 && row[0] < 100) { LEN2[row[0]] = mask; TRUNK2[row[0]] = row[1]; }
  else if (row[0] >= 100) { LEN3[row[0]] = mask; TRUNK3[row[0]] = row[1]; }
}

const name = readdirSync('/input')[0];
const buf = readFileSync('/input/' + name);
const n = buf.length;

// Count lines (a final line without LF still counts; empty file = none).
let lines = 0;
for (let i = 0; i < n; i++) if (buf[i] === 10) lines++;
if (n > 0 && buf[n - 1] !== 10) lines++;
const out = Buffer.allocUnsafe(lines * 16 + 16);
let op = 0;
const digits = new Uint8Array(64);
const INVALID = [73, 78, 86, 65, 76, 73, 68, 10]; // "INVALID\n"

function writeInvalid() {
  for (let i = 0; i < 8; i++) out[op++] = INVALID[i];
}

// Is buf[p..e) a valid extension tail? Markers: x, ext, ext., extension, #
// (any case), then optional spaces/tabs, 1-6 digits, optional spaces/tabs.
function extensionOk(p, e) {
  const c = buf[p] | 32; // lowercase (only letters/# reach here; #|32 = #)
  if (buf[p] === 35 || c === 120) p++; // '#' or 'x'
  else if (c === 101) { // 'e': ext / ext. / extension
    if (p + 2 >= e || (buf[p + 1] | 32) !== 120 || (buf[p + 2] | 32) !== 116) return false;
    p += 3;
    if (p < e && buf[p] === 46) p++; // "ext."
    else if (p + 5 < e + 1 && p + 6 <= e &&
             (buf[p] | 32) === 101 && (buf[p + 1] | 32) === 110 &&
             (buf[p + 2] | 32) === 115 && (buf[p + 3] | 32) === 105 &&
             (buf[p + 4] | 32) === 111 && (buf[p + 5] | 32) === 110) p += 6;
    // note: "extension" = ext + ension; checked above from p
  } else return false;
  while (p < e && (buf[p] === 32 || buf[p] === 9)) p++;
  let d = 0;
  while (p < e && buf[p] >= 48 && buf[p] <= 57) { p++; d++; }
  if (d < 1 || d > 6) return false;
  while (p < e && (buf[p] === 32 || buf[p] === 9)) p++;
  return p === e;
}

let s = 0;
while (s < n) {
  let e = s;
  while (e < n && buf[e] !== 10) e++;
  let end = e;
  if (end > s && buf[end - 1] === 13) end--; // CR of CRLF is not part of line

  // Step 1: extension tail starting at first letter or '#'.
  let numEnd = end, bad = false;
  for (let i = s; i < end; i++) {
    const c = buf[i];
    if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
      if (extensionOk(i, end)) numEnd = i; else bad = true;
      break;
    }
  }

  // Step 2: characters; collect digits, track '+'.
  let nd = 0, plus = false;
  if (!bad) {
    for (let i = s; i < numEnd; i++) {
      const c = buf[i];
      if (c >= 48 && c <= 57) digits[nd++] = c - 48;
      else if (c === 43) { // '+'
        if (plus || nd > 0) { bad = true; break; }
        plus = true;
      } else if (c === 32 || c === 9 || c === 45 || c === 46 ||
                 c === 47 || c === 40 || c === 41) { /* noise */ }
      else { bad = true; break; }
    }
    if (nd === 0) bad = true;
  }
  if (bad) { writeInvalid(); s = e + 1; continue; }

  // Step 3: international prefix.
  let off = 0;
  if (!plus) {
    if (digits[0] === 0 && digits[1] === 0) off = 2;
    else if (digits[0] === 0 && digits[1] === 1 && digits[2] === 1) off = 3;
    else if (digits[0] === 0) { writeInvalid(); s = e + 1; continue; }
    else if (nd === 10 && digits[0] >= 2) { // North American national
      out[op++] = 43; out[op++] = 49;
      for (let i = 0; i < 10; i++) out[op++] = digits[i] + 48;
      out[op++] = 10; s = e + 1; continue;
    }
  }

  // Step 4: calling code (no code is a prefix of another).
  const rem = nd - off;
  let clen = 0, code = 0, mask = 0, trunk = 0;
  if (rem >= 1 && digits[off] === 1) {
    clen = 1; code = 1; mask = 1 << 10; trunk = 0;
  } else if (rem >= 2) {
    code = digits[off] * 10 + digits[off + 1];
    if (LEN2[code]) { clen = 2; mask = LEN2[code]; trunk = TRUNK2[code]; }
    else if (rem >= 3) {
      code = code * 10 + digits[off + 2];
      if (LEN3[code]) { clen = 3; mask = LEN3[code]; trunk = TRUNK3[code]; }
    }
  }
  if (!clen) { writeInvalid(); s = e + 1; continue; }

  // Steps 5-6: drop one trunk 0, check national length and first digit.
  let nat = off + clen;
  if (trunk && nat < nd && digits[nat] === 0) nat++;
  const nlen = nd - nat;
  if (nlen < 1 || nlen > 11 || !(mask & (1 << nlen)) ||
      (code === 1 ? digits[nat] < 2
                  : code !== 39 && digits[nat] === 0)) {
    writeInvalid(); s = e + 1; continue;
  }

  // Step 7: answer.
  out[op++] = 43;
  for (let i = off; i < off + clen; i++) out[op++] = digits[i] + 48;
  for (let i = nat; i < nd; i++) out[op++] = digits[i] + 48;
  out[op++] = 10;
  s = e + 1;
}

mkdirSync('/output', { recursive: true });
writeFileSync('/output/' + name.replace(/\.in$/, '') + '.out', out.subarray(0, op));

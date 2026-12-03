#!/usr/bin/env node
// Word-level anti-slop check for a draft. Prints each hit as file:line:col.
// Exit codes: 0 no hits, 1 hits found, 2 usage or read error.
// Fenced code blocks and inline code are skipped.
// Usage: node slop-check.mjs <file> [<file> ...]
import { readFileSync } from 'node:fs';

// Apostrophe: ASCII or the typographic U+2019 that editors and models emit.
const A = "['’]";

const RULES = [
  ['throat-clearing', new RegExp(`\\bin today${A}?s (fast-paced|digital|ever-changing) world\\b`, 'i')],
  ['throat-clearing', new RegExp(`\\bit${A}?s no secret that\\b`, 'i')],
  ['signposting', new RegExp(`\\blet${A}?s dive (in|into)\\b`, 'i')],
  ['signposting', new RegExp(`\\bin this (post|article|blog post),? (we|i)(${A}ll| will) (explore|discuss|look at)\\b`, 'i')],
  ['closing summary', /^\s*(in conclusion|to sum up|ultimately),/i],
  ['inflated word', /\b(delv(e|es|ed|ing)|tapestry|testament|realm|pivotal|seamless(ly)?|game-?changer|unlock(s|ed|ing)?|elevat(e|es|ed|ing))\b/i],
  ['inflated word', /\blandscape\b/i],
  ['figurative navigate', /\bnavigat(e|es|ing) (the|this|these|complex|challenges)\b/i],
  ['stacked hedge', /\b(may|might|could) (potentially|possibly)\b/i],
  ['vague attribution', /\b(experts|studies|research) (say|says|show|shows|suggest|suggests)\b/i],
];

// CommonMark fence: up to 3 spaces of indent, then 3+ backticks or tildes.
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

function check(file, text) {
  const hits = [];
  let fence = null; // the opening marker while inside a fenced block
  text.split(/\r?\n/).forEach((raw, i) => {
    const marker = FENCE.exec(raw);
    if (fence) {
      // A closing fence repeats the opening character, is at least as long, and has no info string.
      const closes = marker && marker[1][0] === fence[0] && marker[1].length >= fence.length
        && raw.slice(marker[0].length).trim() === '';
      if (closes) fence = null;
      return;
    }
    if (marker) {
      fence = marker[1];
      return;
    }
    const line = raw.replace(/`[^`]*`/g, (m) => ' '.repeat(m.length));
    for (const [rule, re] of RULES) {
      const global = new RegExp(re.source, re.flags + 'g');
      for (const m of line.matchAll(global)) {
        hits.push(file + ':' + (i + 1) + ':' + (m.index + 1) + ' ' + rule + ': "' + m[0] + '"');
      }
    }
  });
  return hits;
}

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('usage: node slop-check.mjs <file> [<file> ...]');
  process.exit(2);
}
const hits = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (err) {
    console.error(`cannot read ${file}: ${err.message}`);
    process.exit(2);
  }
  hits.push(...check(file, text));
}
for (const h of hits) console.log(h);
console.log(hits.length ? hits.length + ' hit(s)' : 'no hits');
process.exit(hits.length ? 1 : 0);

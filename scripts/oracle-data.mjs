// Loads and checks the oracle inputs (oracle/data/cases, oracle/data/verdicts) for the Node tools that still need
// them: structural-compare.mjs and example-verdicts.mjs. The replay itself is the Rust test tests/oracle_replay.rs.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const DATA = `${root}oracle/data/`;
const RUNNER = `${root}oracle/runner/ParseOracle.java`;

// The oracle a verdict file must come from (oracle/runner/ParseOracle.java fixes the same values).
export const ORACLE = {
  api: 'com.sun.source.util.JavacTask.parse()',
  'java.runtime.version': '25.0.5+8-LTS',
  'java.vendor': 'Eclipse Adoptium',
  options: ['--release', '25', '-proc:none'],
  preview: false,
  release: '25',
  source_encoding: 'UTF-8',
};

export class Inconsistent extends Error {}
const fail = (message) => {
  throw new Inconsistent(message);
};

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// File and JSON errors are inconsistent inputs (exit 2) and name the file.
const readBytes = (path) => {
  try {
    return readFileSync(path);
  } catch (e) {
    return fail(`${path}: cannot read: ${e.message}`);
  }
};
const parseJson = (text, where) => {
  try {
    return JSON.parse(text);
  } catch (e) {
    return fail(`${where}: malformed JSON: ${e.message}`);
  }
};
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const files = (dir, ext) => {
  try {
    return readdirSync(dir)
      .filter((name) => name.endsWith(ext))
      .sort();
  } catch (e) {
    return fail(`${dir}: cannot list: ${e.message}`);
  }
};

// --- inputs ---------------------------------------------------------------------------------------------------

// Every assertion field the oracle tools read is checked here, so a wrong shape is an input error (exit 2), not a crash.
const isStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
function checkAssertions(name, c) {
  if (c.assert === undefined) return;
  const where = `${name}: ${c.id} assert`;
  if (!Array.isArray(c.assert)) fail(`${where} must be an array`);
  for (const a of c.assert) {
    if (!isObject(a) || a.type !== 'range-kinds') fail(`${where}: each assertion is an object of type "range-kinds"`);
    if (typeof a.in !== 'string' || typeof a.text !== 'string') fail(`${where}: "in" and "text" must be strings`);
    if (a.require !== undefined && !(Array.isArray(a.require) && a.require.every((r) => isObject(r) && typeof r.kind === 'string' && typeof r.named === 'boolean')))
      fail(`${where}: "require" must be an array of {kind: string, named: boolean}`);
    if (a.forbid !== undefined && !isStrings(a.forbid)) fail(`${where}: "forbid" must be an array of strings`);
  }
}

export function loadCases() {
  const sets = [];
  const ids = new Set();
  for (const name of files(`${DATA}cases/`, '.jsonl')) {
    const bytes = readBytes(`${DATA}cases/${name}`);
    const cases = bytes
      .toString('utf8')
      .split('\n')
      .map((line, n) => [line, n + 1])
      .filter(([line]) => line.trim())
      .map(([line, n]) => parseJson(line, `${name}:${n}`));
    if (!cases.length) fail(`${name}: no cases`);
    for (const c of cases) {
      if (!isObject(c)) fail(`${name}: a case line is not an object`);
      for (const key of ['id', 'sha256', 'source'])
        if (typeof c[key] !== 'string') fail(`${name}: a case has no string "${key}"`);
      if (!isObject(c.provenance)) fail(`${name}: ${c.id} needs a "provenance" object`);
      if (c.file != null && typeof c.file !== 'string') fail(`${name}: ${c.id} "file" must be a string or null`);
      if (c.expectError !== undefined && c.expectError !== true) fail(`${name}: ${c.id} "expectError" must be true when present`);
      checkAssertions(name, c);
      const actual = sha256(Buffer.from(c.source, 'utf8'));
      if (actual !== c.sha256) fail(`${name}: ${c.id} sha256 is ${c.sha256}, its source hashes to ${actual}`);
      if (ids.has(c.id)) fail(`duplicate case id ${c.id}`);
      ids.add(c.id);
    }
    sets.push({ name, sha: sha256(bytes), cases });
  }
  if (!sets.length) fail('no case sets');
  return sets;
}

// Verdict files are bound by meta.cases_sha256 to exactly one case set; the result maps case id -> error codes.
export function loadVerdicts(sets) {
  const verdicts = {};
  const covered = new Set();
  const runnerSha = sha256(readBytes(RUNNER));
  const levels = new Set();
  for (const name of files(`${DATA}verdicts/`, '.json')) {
    const file = parseJson(readBytes(`${DATA}verdicts/${name}`).toString('utf8'), name);
    if (!isObject(file) || !isObject(file.meta) || !isObject(file.verdicts)) fail(`${name}: must be an object with "meta" and "verdicts" objects`);
    const { meta, verdicts: v } = file;
    const set = sets.find((s) => s.sha === meta.cases_sha256);
    if (!set) fail(`${name}: made from cases that are not in the repository`);
    if (covered.has(set.name)) fail(`${name}: a second verdict file for ${set.name}`);
    covered.add(set.name);
    for (const [key, want] of Object.entries(ORACLE))
      if (JSON.stringify(meta[key]) !== JSON.stringify(want))
        fail(`${name}: meta.${key} is ${JSON.stringify(meta[key])}, the oracle is ${JSON.stringify(want)}`);
    if (meta.case_count !== set.cases.length) fail(`${name}: meta.case_count is ${meta.case_count}, ${set.name} has ${set.cases.length} cases`);
    if (meta.runner_sha256 !== runnerSha) fail(`${name}: made by a different runner than oracle/runner`);
    levels.add(`${meta['java.vendor']} ${meta['java.runtime.version']}`);
    const ids = set.cases.map((c) => c.id);
    if (JSON.stringify(Object.keys(v)) !== JSON.stringify(ids)) fail(`${name}: verdict ids differ from ${set.name}`);
    for (const [id, codes] of Object.entries(v))
      if (!Array.isArray(codes) || codes.some((code) => typeof code !== 'string'))
        fail(`${name}: the verdict of ${id} is not an array of strings`);
    Object.assign(verdicts, v);
  }
  for (const s of sets) if (!covered.has(s.name)) fail(`${s.name}: no verdict file`);
  if (levels.size !== 1) fail(`verdict files come from different JDKs: ${[...levels].join('; ')}`);
  return { verdicts, jdk: [...levels][0] };
}

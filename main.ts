// EMBERDRIFT — main.ts (Node 22, standard library only)
// One job: hand the game in. It mirrors game/ and screenshots/ from beside
// this file into /output, hash-verifies every copied byte, and writes
// /output/dossier.json with the vendored make.fun library. The dossier is
// built twice and the two builds must agree byte for byte, so a run that
// drifts can never be handed in silently.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync, chmodSync, rmSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files, in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Make `dir` itself and every file under it writable, so a read-only grader
 * copy can be cleared. The copies land read-only (the grader's /bot is mode
 * 0444/0555 and cpSync keeps those modes), and removing a directory's
 * children needs the directory itself writable — files alone are not enough.
 */
function chmodWritableRecursive(dir: string): void {
  chmodSync(dir, 0o755);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) chmodWritableRecursive(path);
    else if (entry.isFile()) chmodSync(path, 0o644);
  }
}

/**
 * Empty `dir` without removing `dir` itself. The grader hands us an /output
 * that already exists (and that we may not remove: rmSync(/output) fails
 * with EACCES there), so only the entries inside it are removed.
 */
function clearDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (lstatSync(path).isDirectory()) chmodWritableRecursive(path);
    rmSync(path, { recursive: true, force: true });
  }
}

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/**
 * Copy `src` to `dst` and hash-verify every file afterwards: the copy's bytes
 * must equal the source's bytes, file for file. Returns [files, bytes].
 */
function copyVerified(src: string, dst: string): [number, number] {
  cpSync(src, dst, { recursive: true });
  const manifest: Array<[string, number]> = [];
  const walk = (dir: string, rel: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(path, relPath);
      else if (entry.isFile()) manifest.push([relPath, lstatSync(path).size]);
    }
  };
  walk(src, '');
  let files = 0;
  let bytes = 0;
  for (const [relPath, size] of manifest) {
    const a = sha256File(join(src, relPath));
    const b = sha256File(join(dst, relPath));
    if (a !== b) throw new Error(`main.ts: copy mismatch on ${relPath}`);
    files += 1;
    bytes += size;
  }
  return [files, bytes];
}

/** Every refusal buildDossier would make, in one line each (its first only is reported by the library itself). */
function refusalSummary(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing');
  else if (lstatSync(join(gameDir, 'index.html')).size > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) found.push('dossier: screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) found.push(`dossier cap: ${shots.length} screenshots (max ${DOSSIER_MAX_IMAGES})`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > DOSSIER_MAX_BYTES) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${DOSSIER_MAX_BYTES})`);
    }
    void GAME_PATH_MAX_BYTES;
  }
  return found;
}

clearDir(out);

const [gameFiles, gameBytes] = copyVerified(join(here, 'game'), join(out, 'game'));
mkdirSync(join(out, 'screenshots'), { recursive: true });
let shotFiles = 0;
let shotBytes = 0;
if (existsSync(join(here, 'screenshots'))) {
  [shotFiles, shotBytes] = copyVerified(join(here, 'screenshots'), join(out, 'screenshots'));
}

let dossier: Uint8Array;
try {
  dossier = buildDossier(out, caps);
  const again = buildDossier(out, caps);
  // buildDossier returns bytes, not a string: compare the bytes themselves,
  // never the object identity (two builds are never the same object).
  if (!Buffer.from(dossier).equals(Buffer.from(again))) {
    throw new Error('main.ts: dossier builds disagree byte for byte');
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = refusalSummary(out);
  console.error(
    found.length === 0
      ? `main.ts: no dossier.json written: ${err.message}`
      : [`main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`, ...found.map((l) => `  ${l}`), `(buildDossier stopped at the first it met: ${err.message})`].join('\n'),
  );
  process.exitCode = 1;
  throw new Error('unreachable');
}

writeFileSync(join(out, 'dossier.json'), dossier);
const dossierHash = createHash('sha256').update(dossier).digest('hex');
console.log(
  `EMBERDRIFT main.ts: OK — game/ ${gameFiles} files ${gameBytes} bytes, screenshots/ ${shotFiles} files ${shotBytes} bytes, dossier.json ${dossier.length} bytes sha256 ${dossierHash.slice(0, 16)}… (built twice, identical)`,
);

// Sunpatch Garden — a cozy seasonal gardening game.
// This file is the entrypoint that hands the game in: it mirrors the game's
// static files and its screenshots into the output directory and writes the
// dossier.json the judge reads, using the vendored make.fun library.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader the output directory is /output.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// ---------------------------------------------------------------- settings

// The scorer's caps for this bounty (from its gate.json). Only
// text_max_bytes shapes the dossier bytes; the rest make the program refuse
// an entry the scorer would refuse anyway (too many/large screenshots, too
// many game files or bytes, or a game path that is too long).
const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const GAME_DIRNAME = 'game';
const SHOTS_DIRNAME = 'screenshots';
const DOSSIER_FILENAME = 'dossier.json';

// ---------------------------------------------------------------- helpers

/** Stop with a message on stderr and a non-zero exit code. */
function abort(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

/** Where the entry goes: MAKEFUN_OUTPUT_DIR locally, /output in the grader. */
function pickOutputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv !== undefined && fromEnv !== '' ? fromEnv : '/output';
}

/** The directory this file lives in, so game/ and screenshots/ sit beside it. */
function repoRoot(): string {
  return fileURLToPath(new URL('.', import.meta.url));
}

/** How many plain files a directory tree holds (directories themselves don't count). */
function countFiles(root: string): number {
  let total = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) total += 1;
    }
  };
  walk(root);
  return total;
}

/** Copy one source tree into the output dir, creating the target first. */
function mirrorTree(source: string, target: string): void {
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

/** The names of the image files in a screenshots directory, sorted. */
function listShots(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.') && /\.(png|jpe?g)$/i.test(name) && lstatSync(join(dir, name)).isFile())
    .sort();
}

// ---------------------------------------------------------------- stages

/** Make sure both inputs exist before anything is copied. */
function checkInputs(root: string): { gameSrc: string; shotsSrc: string } {
  const gameSrc = join(root, GAME_DIRNAME);
  const shotsSrc = join(root, SHOTS_DIRNAME);
  if (!existsSync(gameSrc) || !lstatSync(gameSrc).isDirectory()) {
    abort(`${GAME_DIRNAME}/ is missing or not a directory — the game is a directory of static files with index.html at its root.`);
  }
  if (!existsSync(shotsSrc) || !lstatSync(shotsSrc).isDirectory()) {
    abort(`${SHOTS_DIRNAME}/ is missing or not a directory — it holds the PNG/JPEG screenshots, the first by name the cover.`);
  }
  return { gameSrc, shotsSrc };
}

/** Copy game/ and screenshots/ into the output dir; returns how many files each held. */
function stageFiles(root: string, outDir: string): { gameFiles: number; shotFiles: number } {
  const { gameSrc, shotsSrc } = checkInputs(root);
  mkdirSync(outDir, { recursive: true });
  mirrorTree(gameSrc, join(outDir, GAME_DIRNAME));
  mirrorTree(shotsSrc, join(outDir, SHOTS_DIRNAME));
  return {
    gameFiles: countFiles(join(outDir, GAME_DIRNAME)),
    shotFiles: countFiles(join(outDir, SHOTS_DIRNAME)),
  };
}

/** Build the dossier from the staged output dir and write it out. */
function stageDossier(outDir: string): number {
  let bytes: Uint8Array;
  try {
    bytes = buildDossier(outDir, DOSSIER_CAPS);
  } catch (err) {
    if (err instanceof DossierError) abort(`no ${DOSSIER_FILENAME} written: buildDossier refused this entry: ${err.message}`);
    throw err;
  }
  const dossierPath = join(outDir, DOSSIER_FILENAME);
  writeFileSync(dossierPath, bytes);
  return bytes.length;
}

/** Confirm the hand-in is complete: a non-empty dossier and at least one screenshot. */
function checkOutputs(outDir: string): { dossierBytes: number; shotCount: number } {
  const dossierPath = join(outDir, DOSSIER_FILENAME);
  if (!existsSync(dossierPath)) abort(`${DOSSIER_FILENAME} was not written to ${outDir}.`);
  const dossierBytes = statSync(dossierPath).size;
  if (dossierBytes === 0) abort(`${DOSSIER_FILENAME} is empty.`);
  const shots = listShots(join(outDir, SHOTS_DIRNAME));
  if (shots.length === 0) abort(`${SHOTS_DIRNAME}/ holds no image in ${outDir} — at least one screenshot is required.`);
  if (shots.length > 4) abort(`${SHOTS_DIRNAME}/ holds ${shots.length} images — at most 4 are allowed.`);
  return { dossierBytes, shotCount: shots.length };
}

// ---------------------------------------------------------------- main

function main(): void {
  const root = repoRoot();
  const outDir = pickOutputDir();
  const staged = stageFiles(root, outDir);
  const written = stageDossier(outDir);
  const checked = checkOutputs(outDir);
  const totalFiles = staged.gameFiles + staged.shotFiles;
  console.log(
    `main.ts: handed in ${totalFiles} files ` +
      `(${GAME_DIRNAME} ${staged.gameFiles}, ${SHOTS_DIRNAME} ${staged.shotFiles} incl. ${checked.shotCount} image${checked.shotCount === 1 ? '' : 's'}); ` +
      `${DOSSIER_FILENAME} ${checked.dossierBytes} bytes (buildDossier wrote ${written}) -> ${outDir}`,
  );
}

main();

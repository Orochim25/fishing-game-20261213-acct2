// Lantern Lake hand-in program (Node 22, standard library only).
// Copies the playable game and its screenshots into the output directory
// and writes dossier.json with the vendored make.fun library, so the
// judge sees exactly the files in this repository.
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the bounty gate: 4 screenshots of at most 256 KiB,
// game/ within 993 entries / 48 MiB, dossier text within 160 KiB.
const gateCaps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

/** Recursively copy a tree, skipping dotfiles so editor droppings never ship. */
function copyTree(fromDir: string, toDir: string): number {
  let copied = 0;
  mkdirSync(toDir, { recursive: true });
  for (const entry of readdirSync(fromDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const from = join(fromDir, entry.name);
    const to = join(toDir, entry.name);
    if (entry.isDirectory()) copied += copyTree(from, to);
    else if (entry.isFile()) {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

function requireDir(path: string, what: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    console.error(`main.ts: ${what} is missing at ${path}`);
    process.exitCode = 1;
    throw new Error(`missing ${what}`);
  }
}

try {
  requireDir(join(repoRoot, 'game'), 'game/');
  requireDir(join(repoRoot, 'screenshots'), 'screenshots/');
  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  const shots = copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
  if (shots < 3 || shots > 4) {
    throw new Error(`screenshots/ holds ${shots} images; the gate wants 3 or 4`);
  }
  const dossier = buildDossier(outputDir, gateCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lantern Lake handed in: ${gameFiles} game files, ${shots} screenshots, dossier ${dossier.length} bytes.`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
  }
  process.exitCode = 1;
}

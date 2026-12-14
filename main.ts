// Quiet Cast hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — plain HTML, CSS and ES
// modules that a desktop browser plays offline. This program's only job is
// delivery: copy game/ and screenshots/ beside it into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR anywhere else) and write
// dossier.json there with the vendored make.fun library, so the judge reads
// exactly the screenshots and source outline the library builds.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces; passing them here means a local run refuses
// the same entries the grader would, with the reason printed below.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) {
    throw new Error(`Quiet Cast hand-in: ${name}/ is missing beside main.ts`);
  }
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
copyIntoOutput('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Quiet Cast: game, screenshots and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Quiet Cast hand-in refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

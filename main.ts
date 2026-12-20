// Meridian Mail — hand-in program (Node 22, standard library only).
//
// The entry is the static game under game/ plus its screenshots. This
// program's whole job is to carry those two folders into the output
// directory (the grader's /output, or MAKEFUN_OUTPUT_DIR when run locally)
// and then ask the vendored make.fun library to summarise them into
// dossier.json, the file the judge's view is built from.
//
// Two runs must produce identical bytes, so nothing here depends on the
// clock, the network, or anything outside this repository. The output
// directory is only ever created and filled — never deleted — because in
// the grader it arrives as a mounted folder that must stay standing.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

// Where this repository sits, and where the hand-in should land.
const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's ceilings, restated so a local run refuses exactly what the
// grader would: at most four screenshots of 256 KiB each, a game tree of at
// most 993 entries and 48 MiB, paths up to 1000 bytes, and 160 KiB of
// source text inside the dossier.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  // Both trees are part of the entry; a missing one is a packaging bug,
  // and handing in a half-empty output would only fail later and quieter.
  if (!existsSync(from)) {
    throw new Error(`main.ts: required entry folder "${name}" is missing from the repository`);
  }
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

// Fill the output first; the dossier is built from what actually landed
// there, so it can never describe files the grader will not see.
mkdirSync(outputDir, { recursive: true });
copyTree("game");
copyTree("screenshots");

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`Meridian Mail handed in: dossier.json (${dossier.length} bytes) in ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    // A refusal names the file and the cap it broke; surface it plainly and
    // fail the run so the problem is fixed before submitting, not after.
    console.error(`main.ts: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

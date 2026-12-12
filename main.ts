/*
 * Offline make.fun hand-in: copy game/ and available screenshots/ beside this
 * file to /output (or MAKEFUN_OUTPUT_DIR), then write the kit's dossier.json.
 * Caps: 163840 source-text bytes; 4 screenshots of at most 262144 bytes each;
 * 993 game entries, 50331648 game bytes, and 1000 UTF-8 bytes per game path.
 * Run with Node 22.18 or later; no packages or network access are required.
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const source = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  if (output === resolve(source)) throw new Error('Output must not be the repository root.');
  mkdirSync(output, { recursive: true });
  // Replace only our own deliverables so repeated builds cannot retain stale files.
  rmSync(join(output, 'dossier.json'), { force: true });
  for (const directory of ['game', 'screenshots']) {
    const from = join(source, directory);
    const to = join(output, directory);
    rmSync(to, { recursive: true, force: true });
    if (directory === 'screenshots' && !existsSync(from)) continue;
    cpSync(from, to, { recursive: true });
  }
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
  console.log(`Hand-in ready: ${output}/game, screenshots, dossier.json`);
} catch (error) {
  if (error instanceof DossierError) {
    // Preserve buildDossier's own refusal wording, including multiline details.
    console.error(error.message);
    if (error.limit) console.error(`Refused cap: ${error.limit}`);
    console.error(`Kit caps:\n${JSON.stringify(caps, null, 2)}`);
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exitCode = 1;
}

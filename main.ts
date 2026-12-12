// Offline make.fun hand-in builder. Run with Node 22.18 or later.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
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
    rmSync(join(output, directory), { recursive: true, force: true });
    cpSync(join(source, directory), join(output, directory), { recursive: true });
  }
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
  console.log(`Hand-in ready: ${output}/game, screenshots, dossier.json`);
} catch (error) {
  if (error instanceof DossierError) {
    // The unchanged kit reports one refusal per exception; print every line.
    for (const refusal of error.message.split('\n')) {
      console.error(`Dossier refused${error.limit ? ` [${error.limit}]` : ''}: ${refusal}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exitCode = 1;
}

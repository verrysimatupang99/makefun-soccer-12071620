import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repositoryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputRoot, { recursive: true });
for (const entry of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(outputRoot, entry), { recursive: true, force: true });
}

cpSync(join(repositoryRoot, 'game'), join(outputRoot, 'game'), { recursive: true });
mkdirSync(join(outputRoot, 'screenshots'), { recursive: true });
if (existsSync(join(repositoryRoot, 'screenshots'))) {
  cpSync(join(repositoryRoot, 'screenshots'), join(outputRoot, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(outputRoot, caps);
writeFileSync(join(outputRoot, 'dossier.json'), dossier);
console.log(`Monsoon Liga entry written to ${outputRoot} (${dossier.length} dossier bytes)`);

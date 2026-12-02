import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Locate the submitted garden beside this entrypoint, independently of the caller's directory.
const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const reasons = describeRefusals(out);
  console.error([
    `main.ts: no dossier.json written: ${error.message}`,
    ...reasons.map((reason) => `  ${reason}`),
  ].join('\n'));
  process.exitCode = 1;
}

// Explain every local cap violation rather than hiding later errors behind the first refusal.
function describeRefusals(root: string): string[] {
  const reasons: string[] = [];
  const game = join(root, 'game');
  let entries = 0;
  let bytes = 0;
  const visit = (directory: string, prefix = ''): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const name = prefix ? `${prefix}/${entry.name}` : entry.name;
      const path = join(directory, entry.name);
      const stat = lstatSync(path);
      entries++;
      if (Buffer.byteLength(name) > 1000) reasons.push(`game/${name}: path exceeds 1000 bytes`);
      if (stat.isDirectory()) visit(path, name);
      else if (stat.isFile()) bytes += stat.size;
      else reasons.push(`game/${name}: only regular files and directories are allowed`);
    }
  };
  if (!existsSync(game) || !lstatSync(game).isDirectory()) reasons.push('game/: missing directory');
  else {
    visit(game);
    if (entries > 993) reasons.push(`game/: ${entries} entries exceeds 993`);
    if (bytes > 50331648) reasons.push(`game/: ${bytes} bytes exceeds 50331648`);
    const index = join(game, 'index.html');
    if (!existsSync(index) || !lstatSync(index).isFile()) reasons.push('game/index.html: missing regular file');
    else if (lstatSync(index).size > 1048576) reasons.push('game/index.html: exceeds 1048576 bytes');
  }
  const shots = join(root, 'screenshots');
  if (!existsSync(shots) || !lstatSync(shots).isDirectory()) reasons.push('screenshots/: missing directory');
  else {
    const names = readdirSync(shots, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name).sort();
    if (names.length === 0 || names.length > 4) reasons.push(`screenshots/: expected 1–4 images, found ${names.length}`);
    for (const name of names) {
      const path = join(shots, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) reasons.push(`screenshots/${name}: invalid filename`);
      if (lstatSync(path).size > 262144) reasons.push(`screenshots/${name}: exceeds 262144 bytes`);
      const head = readFileSync(path).subarray(0, 8);
      const png = head.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const jpeg = head[0] === 255 && head[1] === 216 && head[2] === 255;
      if (!png && !jpeg) reasons.push(`screenshots/${name}: expected PNG or JPEG`);
    }
  }
  return reasons;
}

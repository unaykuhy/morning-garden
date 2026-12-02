import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildDossier, sourceImports } from '../vendor/makefun-game.ts';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const verification = join(repo, '.verification');
const caps = { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000 };
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const files = (directory, prefix = '') => readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => {
  const name = prefix ? `${prefix}/${entry.name}` : entry.name;
  assert(!entry.isSymbolicLink(), `${name} must not be a symlink`);
  return entry.isDirectory() ? files(join(directory, entry.name), name) : [name];
});
mkdirSync(verification, { recursive: true });
const allowIncomplete = process.argv.includes('--allow-incomplete');
const screenshotDirectory = join(repo, 'screenshots');
const availableShots = existsSync(screenshotDirectory) ? files(screenshotDirectory).filter(name => !name.startsWith('.')) : [];
const completeScreenshots = availableShots.length >= 3 && availableShots.length <= 4;

// Regular file descriptors let child output be captured without IPC sockets.
let processNumber = 0;
function run(command, args, options = {}) {
  const log = join(verification, `process-${++processNumber}`);
  const stdout = openSync(log + '.out', 'w'), stderr = openSync(log + '.err', 'w');
  let result;
  try { result = spawnSync(command, args, { ...options, stdio: ['ignore', stdout, stderr] }); }
  finally { closeSync(stdout); closeSync(stderr); }
  if (result.error) throw result.error;
  return { ...result, stdout: readFileSync(log + '.out', 'utf8'), stderr: readFileSync(log + '.err', 'utf8') };
}
// Mount namespaces and chroot were denied in this build session. Do not claim
// a literal /bot mount: the portable fallback below enforces source read-only.
const isolationChecks = { method: 'Node permission model', exactReadonlyBotMount: false };

const runs = ['run-a', 'run-b'].map((name) => join(verification, name));
for (const output of runs) {
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  const allowed = ['--permission', `--allow-fs-read=${repo}`, `--allow-fs-write=${output}`];
  const denied = run(process.execPath, [...allowed, '--input-type=module', '-e', `import { writeFileSync } from 'node:fs'; try { writeFileSync(${JSON.stringify(join(repo, '.verification-denied'))}, 'unexpected'); process.exit(9); } catch(error) { if(error.code !== 'ERR_ACCESS_DENIED') throw error; }`], { cwd: '/' });
  assert.equal(denied.status, 0, `source writes must be denied: ${denied.stderr}`);
  assert(!existsSync(join(repo, '.verification-denied')));
  const result = run(process.execPath, [...allowed, join(repo, 'main.ts')], {
    cwd: '/', env: { ...process.env, MAKEFUN_OUTPUT_DIR: output }, timeout: 10000,
  });
  if (!completeScreenshots && allowIncomplete) {
    assert.equal(result.status, 1);
    assert(result.stderr.includes('screenshots/ holds no image'), `Unexpected main.ts failure: ${result.stderr}`);
  } else assert.equal(result.status, 0, `main.ts failed: ${result.stderr}`);
}

const first = files(runs[0]);
assert.deepEqual(first, files(runs[1]), 'both runs must produce identical filenames');
for (const name of first) assert(readFileSync(join(runs[0], name)).equals(readFileSync(join(runs[1], name))), `output differs: ${name}`);
if (!completeScreenshots && allowIncomplete) {
  const sourceFiles = files(join(repo, 'game'));
  for (const name of sourceFiles) {
    const path = join(repo, 'game', name);
    const source = readFileSync(path, 'utf8');
    assert(readFileSync(path).equals(readFileSync(join(runs[0], 'game', name))));
    assert(!/\b(?:https?:\/\/|wss?:\/\/|fetch\s*\(|XMLHttpRequest|WebSocket)/.test(source), `network reference in ${name}`);
    if (/\.(?:js|mjs)$/.test(name)) {
      const check = run(process.execPath, ['--check', path]);
      assert.equal(check.status, 0, check.stderr);
      for (const specifier of sourceImports(source)) {
        assert(specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('data:'));
        if (!specifier.startsWith('data:')) {
          const target = resolve(dirname(path), specifier);
          assert(target.startsWith(join(repo, 'game') + '/'));
          assert(lstatSync(target).isFile());
        }
      }
    }
  }
  const kit = resolve(repo, '../best-gardening-game-20261201-2200-kit/best-gardening-game-20261201-2200-kit/starter/vendor/makefun-game.ts');
  assert(readFileSync(join(repo, 'vendor/makefun-game.ts')).equals(readFileSync(kit)));
  assert(!existsSync(join(runs[0], 'dossier.json')));
  const report = {
    result: 'BLOCKED', runs: 2, cwd: '/', identicalCopiedBytes: true, outputFiles: first.length,
    sourceChecks: 'PASS: syntax, local references, copied bytes, unchanged kit vendor',
    exactReadonlyBotMount: false, sourceWritesDenied: true, isolationChecks,
    dossier: { exists: false, complete: false, reason: 'No real browser screenshots: Chromium startup denied by host socket policy.' },
    screenshots: [], mainExitCodes: [1, 1],
  };
  writeFileSync(join(verification, 'output-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}
const dossierBytes = readFileSync(join(runs[0], 'dossier.json'));
assert(dossierBytes.equals(Buffer.from(buildDossier(runs[0], caps))), 'dossier must match kit buildDossier byte for byte');
assert(dossierBytes.length <= 1572864, 'dossier exceeds competition cap');
const dossier = JSON.parse(dossierBytes);
assert.equal(dossier.schema, 'makefun/dossier/v1');
assert.equal(dossier.cover, 0);
assert(dossier.images.length >= 3 && dossier.images.length <= 4);
assert(!dossier.text.includes('[Cut at'), 'all game source must fit in the dossier');
const gameFiles = files(join(repo, 'game'));
const screenshotNames = files(join(repo, 'screenshots'));
assert.equal(dossier.images.length, screenshotNames.length);
const screenshots = dossier.images.map((image, index) => {
  const raw = readFileSync(join(repo, 'screenshots', screenshotNames[index]));
  assert.equal(image.name, screenshotNames[index]);
  assert.equal(image.sha256, hash(raw));
  assert(Buffer.from(image.base64, 'base64').equals(raw));
  assert(raw.length <= 262144);
  return { name: image.name, bytes: raw.length, sha256: image.sha256 };
});

for (const name of gameFiles) {
  const source = readFileSync(join(repo, 'game', name));
  assert(readFileSync(join(runs[0], 'game', name)).equals(source), `copied game bytes differ: ${name}`);
  if (/\.(?:html|css|js|mjs)$/.test(name)) {
    assert(dossier.text.includes(`### game/${name} (`), `dossier omitted ${name}`);
    assert(!/\b(?:https?:\/\/|wss?:\/\/|fetch\s*\(|XMLHttpRequest|WebSocket)/.test(source.toString()), `network reference found in ${name}`);
  }
  if (/\.(?:js|mjs)$/.test(name)) {
    const check = run(process.execPath, ['--check', join(repo, 'game', name)]);
    assert.equal(check.status, 0, `JavaScript does not parse: ${name}: ${check.stderr}`);
    for (const specifier of sourceImports(source.toString())) {
      assert(specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('data:'), `nonlocal import in ${name}: ${specifier}`);
      if (!specifier.startsWith('data:')) {
        const path = resolve(join(repo, 'game', dirname(name)), specifier);
        assert(path.startsWith(join(repo, 'game') + '/'), `import escapes game/: ${specifier}`);
        assert(lstatSync(path).isFile(), `missing import: ${specifier}`);
      }
    }
  }
}
const kitVendor = resolve(repo, '../best-gardening-game-20261201-2200-kit/best-gardening-game-20261201-2200-kit/starter/vendor/makefun-game.ts');
assert(readFileSync(join(repo, 'vendor/makefun-game.ts')).equals(readFileSync(kitVendor)), 'vendor kit copy changed');
const report = {
  result: 'PASS', runs: 2, cwd: '/', identicalBytes: true, outputFiles: first.length,
  isolation: 'Node permission model: source readable, only each output directory writable',
  exactReadonlyBotMount: false, isolationChecks,
  dossier: { bytes: dossierBytes.length, sha256: hash(dossierBytes), complete: true, images: dossier.images.length },
  game: { files: gameFiles.length, allJavaScriptParses: true, localReferencesOnly: true }, screenshots,
};
writeFileSync(join(verification, 'output-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));

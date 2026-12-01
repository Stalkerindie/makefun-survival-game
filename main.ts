import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function assertSafeOutputDir(dir: string): void {
  const root = resolve(sep);
  if (dir === root) throw new Error('Refusing to write the entry to the filesystem root.');
  if (dir === repoRoot) throw new Error('Refusing to overwrite the repository root.');
  const rel = relative(dir, repoRoot);
  if (rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..')) {
    throw new Error('Refusing to use an output directory that contains the repository.');
  }
}

function copyTree(sourceDir: string, targetDir: string): void {
  const sourceStat = lstatSync(sourceDir);
  if (!sourceStat.isDirectory()) throw new Error(`Expected a directory: ${sourceDir}`);
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const sourcePath = join(sourceDir, entry.name);
    const targetPath = join(targetDir, entry.name);
    const stat = lstatSync(sourcePath);
    if (stat.isSymbolicLink()) throw new Error(`Refusing to copy a symbolic link: ${sourcePath}`);
    if (stat.isDirectory()) copyTree(sourcePath, targetPath);
    else if (stat.isFile()) copyFileSync(sourcePath, targetPath);
    else throw new Error(`Refusing to copy a special file: ${sourcePath}`);
  }
}

function main(): void {
  assertSafeOutputDir(outputDir);
  mkdirSync(outputDir, { recursive: true });
  for (const entry of readdirSync(outputDir)) {
    rmSync(join(outputDir, entry), { recursive: true, force: true });
  }

  copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

main();

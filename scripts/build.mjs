#!/usr/bin/env node
import { build } from 'esbuild';
import { zipSync } from 'fflate';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const TARGETS = ['chromium', 'firefox'];
const GECKO_ID = 'no-ia-chats@roalvesrj.github.io';

const args = process.argv.slice(2);
const targetArg = args.find((arg) => arg.startsWith('--target='))?.split('=')[1];
const shouldZip = args.includes('--zip');
const isDev = args.includes('--dev');
const targets = targetArg ? [targetArg] : TARGETS;
// Local 1980-01-01 00:00 keeps the DOS timestamp identical in every timezone.
const ZIP_MTIME = new Date(1980, 0, 1, 0, 0, 0);

if (targets.some((target) => !TARGETS.includes(target))) {
  console.error(`Unknown target. Use one of: ${TARGETS.join(', ')}`);
  process.exit(1);
}

const { version } = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));

async function copyRecursive(from, to) {
  await fs.mkdir(to, { recursive: true });
  for (const entry of await fs.readdir(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const destination = path.join(to, entry.name);
    if (entry.isDirectory()) await copyRecursive(source, destination);
    else await fs.copyFile(source, destination);
  }
}

async function collectFiles(directory, base = directory) {
  const files = {};
  const entries = (await fs.readdir(directory, { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      Object.assign(files, await collectFiles(full, base));
    } else {
      files[path.relative(base, full).split(path.sep).join('/')] = new Uint8Array(
        await fs.readFile(full),
      );
    }
  }
  return files;
}

function browserTarget(target) {
  return target === 'firefox' ? ['firefox121'] : ['chrome109'];
}

async function writeManifest(target, outDir) {
  const manifest = JSON.parse(await fs.readFile(path.join(SRC, 'manifest.json'), 'utf8'));
  manifest.version = version;

  if (target === 'firefox') {
    delete manifest.minimum_chrome_version;
    manifest.background = { scripts: ['background.js'] };
    manifest.browser_specific_settings = {
      gecko: {
        id: GECKO_ID,
        strict_min_version: '140.0',
        data_collection_permissions: { required: ['none'] },
      },
      // data_collection_permissions needs Firefox for Android 142; the
      // desktop minimum stays 140.
      gecko_android: {
        strict_min_version: '142.0',
      },
    };
  } else {
    manifest.background = { service_worker: 'background.js' };
    delete manifest.browser_specific_settings;
  }

  await fs.writeFile(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

async function buildTarget(target) {
  const outDir = path.join(DIST, target);
  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(outDir, { recursive: true });

  await build({
    entryPoints: {
      content: path.join(SRC, 'content/content.js'),
      background: path.join(SRC, 'background.js'),
      'popup/popup': path.join(SRC, 'popup/popup.js'),
      'options/options': path.join(SRC, 'options/options.js'),
    },
    outdir: outDir,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: browserTarget(target),
    minify: !isDev,
    sourcemap: isDev ? 'inline' : false,
    logLevel: 'warning',
    legalComments: 'none',
  });

  await Promise.all([
    fs.copyFile(path.join(SRC, 'content/content.css'), path.join(outDir, 'content.css')),
    fs.copyFile(path.join(SRC, 'popup/popup.html'), path.join(outDir, 'popup/popup.html')),
    fs.copyFile(path.join(SRC, 'popup/popup.css'), path.join(outDir, 'popup/popup.css')),
    fs.copyFile(path.join(SRC, 'options/options.html'), path.join(outDir, 'options/options.html')),
    fs.copyFile(path.join(SRC, 'options/options.css'), path.join(outDir, 'options/options.css')),
    copyRecursive(path.join(SRC, 'icons'), path.join(outDir, 'icons')),
    copyRecursive(path.join(SRC, '_locales'), path.join(outDir, '_locales')),
    fs.copyFile(path.join(ROOT, 'LICENSE'), path.join(outDir, 'LICENSE')),
    fs.copyFile(path.join(ROOT, 'NOTICE'), path.join(outDir, 'NOTICE')),
  ]);

  await writeManifest(target, outDir);

  const files = await collectFiles(outDir);
  let bytes = 0;
  for (const file of Object.values(files)) bytes += file.byteLength;

  console.log(
    `built dist/${target} (${(bytes / 1024).toFixed(1)} KiB, ${Object.keys(files).length} files)`,
  );

  if (shouldZip) {
    const zipName = `no-ia-chats-${version}-${target}.zip`;
    const zipped = zipSync(await collectFiles(outDir), { level: 9, mtime: ZIP_MTIME });
    await fs.writeFile(path.join(DIST, zipName), zipped);
    console.log(`packaged dist/${zipName} (${(zipped.byteLength / 1024).toFixed(1)} KiB)`);
  }
}

await fs.mkdir(DIST, { recursive: true });
for (const target of targets) await buildTarget(target);

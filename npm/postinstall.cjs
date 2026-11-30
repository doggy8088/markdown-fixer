#!/usr/bin/env node
'use strict';

const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { chmodSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const manifest = require('../package.json');
const BINARY_NAME = 'markdown-fixer';
const VERSION = manifest.nativeVersion ?? manifest.version;
const BIN_DIR = join(__dirname, `${BINARY_NAME}-bin`);
const BIN_NAME = process.platform === 'win32' ? `${BINARY_NAME}.exe` : BINARY_NAME;

const TARGETS = {
  'darwin-arm64': 'aarch64-apple-darwin',
  'darwin-x64': 'x86_64-apple-darwin',
  'linux-x64-gnu': 'x86_64-unknown-linux-gnu',
  'linux-arm64-gnu': 'aarch64-unknown-linux-gnu',
  'linux-x64-musl': 'x86_64-unknown-linux-musl',
  'linux-arm64-musl': 'aarch64-unknown-linux-musl',
  'win32-arm64': 'aarch64-pc-windows-msvc',
  'win32-x64': 'x86_64-pc-windows-msvc',
};

function cargoTarget(platform = process.platform, arch = process.arch, glibcVersion) {
  let key = `${platform}-${arch}`;
  if (platform === 'linux') {
    const glibc = glibcVersion ?? process.report.getReport().header.glibcVersionRuntime;
    key += glibc ? '-gnu' : '-musl';
  }
  const target = TARGETS[key];
  if (!target) throw new Error(`Unsupported platform: ${key}. Build markdown-fixer-cli with Cargo.`);
  return target;
}

function artifactName(target, version = VERSION) {
  const ext = target.includes('windows') ? 'zip' : 'tar.gz';
  return `${BINARY_NAME}-${version}-${target}.${ext}`;
}

function releaseBaseUrl(version = VERSION) {
  return `https://github.com/doggy8088/markdown-fixer/releases/download/v${version}`;
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function verifyChecksum(filePath, checksumText) {
  const expected = checksumText.trim().split(/\s+/)[0].toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(expected)) {
    throw new Error('Invalid checksum file format');
  }
  const actual = sha256(filePath);
  if (actual !== expected) {
    throw new Error(`Checksum mismatch for ${filePath}: expected ${expected}, got ${actual}`);
  }
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (HTTP ${response.status}): ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

async function install() {
  const target = cargoTarget();
  const archive = artifactName(target);
  const url = `${releaseBaseUrl()}/${archive}`;
  mkdirSync(BIN_DIR, { recursive: true });
  const temp = mkdtempSync(join(BIN_DIR, '.install-'));
  try {
    const file = join(temp, archive);
    writeFileSync(file, await download(url));
    verifyChecksum(file, (await download(`${url}.sha256`)).toString('utf8'));
    const member = `${BINARY_NAME}-${VERSION}-${target}/${BIN_NAME}`;
    const result = spawnSync('tar', ['-xf', file, '-C', temp, member], { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Could not extract ${member} from ${archive}`);
    const binary = join(temp, member);
    chmodSync(binary, 0o755);
    renameSync(binary, join(BIN_DIR, BIN_NAME));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (require.main === module) {
  install().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = {
  nativeVersion: VERSION,
  binaryPath: join(BIN_DIR, BIN_NAME),
  install,
  TARGETS,
  artifactName,
  cargoTarget,
  releaseBaseUrl,
  sha256,
  verifyChecksum,
};

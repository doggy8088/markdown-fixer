#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { binaryPath, install } = require('./postinstall.cjs');

async function main() {
  // 有些套件管理器預設會略過 postinstall，第一次執行時再補裝。
  if (!existsSync(binaryPath)) await install();
  const result = spawnSync(binaryPath, process.argv.slice(2), { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.signal) process.kill(process.pid, result.signal);
  else process.exitCode = result.status ?? 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

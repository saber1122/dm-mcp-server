import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ConfigSchema } from '../dist/config.js';
import { resolveDriver, resolveJava } from '../dist/runtime.js';

const root = mkdtempSync(path.join(tmpdir(), 'dm-runtime-'));
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
const driver = path.join(root, 'driver.jar');
writeFileSync(driver, 'fixture');
const javaHome = path.join(root, 'java');
mkdirSync(path.join(javaHome, 'lib', 'server'), { recursive: true });
writeFileSync(path.join(javaHome, 'release'), 'JAVA_VERSION="17.0.18"\n');
writeFileSync(path.join(javaHome, 'lib', 'server', process.platform === 'darwin' ? 'libjvm.dylib' : process.platform === 'win32' ? 'jvm.dll' : 'libjvm.so'), 'fixture');

test('配置允许省略驱动路径', () => {
  assert.equal(ConfigSchema.safeParse({ dm: { username: 'a', password: 'b' }, permission: {} }).success, true);
});
test('显式驱动优先，错误路径不回退', () => {
  assert.equal(resolveDriver(driver, { localCandidates: [], bundledPath: '/missing' }).path, driver);
  assert.throws(() => resolveDriver('/missing', { localCandidates: [driver] }), /不存在|不可用/);
});
test('未指定时优先本地驱动，之后使用内置驱动', () => {
  assert.equal(resolveDriver(undefined, { localCandidates: [driver], bundledPath: '/missing' }).path, driver);
  assert.equal(resolveDriver(undefined, { localCandidates: ['/missing'], bundledPath: driver }).path, driver);
});
test('显式 Java 优先，错误路径不回退', () => {
  assert.equal(resolveJava(javaHome, { envJavaHome: '/missing', pathJavaHome: '/missing' }).home, javaHome);
  assert.throws(() => resolveJava('/missing', { envJavaHome: javaHome }), /不存在|不可用|找不到/);
});
test('Java 环境变量优先于系统 PATH 和内置运行时', () => {
  assert.equal(resolveJava(undefined, { envJavaHome: javaHome, pathJavaHome: '/missing' }).home, javaHome);
});

test('配置合并只覆盖指定字段，并按配置文件位置解析相对路径', async () => {
  const { loadConfig } = await import('../dist/config.js');
  const configFile = path.join(root, 'config.json');
  writeFileSync(configFile, JSON.stringify({ dm: { jarPath: './driver.jar', username: 'original', password: 'secret', host: 'original-host' }, permission: { mode: 'readonly' } }));
  const config = loadConfig(configFile, { dm: { host: 'new-host' } });
  assert.equal(config.dm.jarPath, driver);
  assert.equal(config.dm.username, 'original');
  assert.equal(config.dm.host, 'new-host');
});

test('没有本地 Java 时选择随包运行时', () => {
  const previous = process.env.JAVA_HOME;
  delete process.env.JAVA_HOME;
  try {
    assert.equal(resolveJava(undefined, { pathJavaHome: '/missing', bundledHome: javaHome }).home, javaHome);
  } finally {
    if (previous !== undefined) process.env.JAVA_HOME = previous;
  }
});

test('自动发现的 Java 8 不可用时选择兼容的运行时', () => {
  const old = path.join(root, 'old-java');
  mkdirSync(path.join(old, 'lib', 'server'), { recursive: true });
  const jvm = process.platform === 'darwin' ? 'libjvm.dylib' : process.platform === 'win32' ? 'jvm.dll' : 'libjvm.so';
  writeFileSync(path.join(old, 'lib', 'server', jvm), 'fixture');
  writeFileSync(path.join(old, 'release'), 'JAVA_VERSION="1.8.0_312"\n');
  const previous = process.env.JAVA_HOME;
  delete process.env.JAVA_HOME;
  try {
    assert.equal(resolveJava(undefined, { pathJavaHome: old, bundledHome: javaHome }).home, javaHome);
    assert.throws(() => resolveJava(old), /Java 9|不兼容/);
  } finally {
    if (previous !== undefined) process.env.JAVA_HOME = previous;
  }
});

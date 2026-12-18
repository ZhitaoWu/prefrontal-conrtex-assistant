import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const local = resolve('.android-local');
const sdk = resolve(process.env.ANDROID_HOME || join(local, 'sdk'));
const tools = join(sdk, 'build-tools', '35.0.0');
const android = join(sdk, 'platforms', 'android-35', 'android.jar');
if (!existsSync(android) || !existsSync(tools)) {
  throw new Error(`需要 Android SDK Platform 35 和 Build Tools 35.0.0，请检查 ANDROID_HOME：${sdk}`);
}
mkdirSync(local, { recursive: true });
const work = mkdtempSync(join(local, 'build-'));
const tool = name => join(tools, name + (process.platform === 'win32' ? '.exe' : ''));
const run = (cmd, args, options) => execFileSync(cmd, args, { cwd: work, stdio: 'inherit', ...options });
const capture = (cmd, args) => run(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
const sha256 = (data, format) => createHash('sha256').update(data).digest(format);

async function offlinePage() {
  const [bundle] = await build({
    mode: 'android', configFile: false, publicDir: false,
    build: {
      write: false, target: 'chrome80',
      lib: { entry: resolve('src/main.ts'), name: 'FocusLadder', formats: ['iife'] },
    },
  });
  const js = bundle.output.find(item => item.type === 'chunk');
  const css = bundle.output.find(item => item.fileName.endsWith('.css'));
  if (!js || !css || bundle.output.length !== 2) throw new Error('预期仅有内嵌脚本和样式');
  const script = js.code.replace(/<\/script/gi, '<\\/script').replace(/\r\n?/g, '\n');
  const policy = `default-src 'none'; script-src 'sha256-${sha256(script, 'base64')}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="${policy}">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>专注阶梯</title><style>${css.source}</style></head>
    <body><div id="app">正在启动专注阶梯。如果长时间停留在此页，请更新 Android 系统 WebView 后重试。</div>
    <script>${script}</script></body></html>`;
}

for (const dir of ['assets', 'res/mipmap-xxxhdpi', 'classes', 'dex']) {
  mkdirSync(join(work, dir), { recursive: true });
}
writeFileSync(join(work, 'assets/index.html'), await offlinePage());
cpSync('android/res', join(work, 'res'), { recursive: true });
copyFileSync('public/icon-192.png', join(work, 'res/mipmap-xxxhdpi/ic_launcher.png'));
run(tool('aapt2'), ['compile', '--dir', 'res', '-o', 'resources.zip']);
run(tool('aapt2'), ['link', '-o', 'base.apk', '-I', android, '--manifest', resolve('android/AndroidManifest.xml'),
  '-A', 'assets', '--version-name', version, 'resources.zip']);
run('javac', ['-encoding', 'UTF-8', '--release', '8', '-classpath', android,
  '-d', 'classes', resolve('android/MainActivity.java')]);
const classes = readdirSync(join(work, 'classes'), { recursive: true })
  .filter(file => file.endsWith('.class')).map(file => join('classes', file));
run('java', ['-cp', join(tools, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--lib', android,
  '--min-api', '26', '--output', 'dex', ...classes]);
run(tool('aapt'), ['add', join(work, 'base.apk'), 'classes.dex'], { cwd: join(work, 'dex') });
run(tool('zipalign'), ['-f', '4', 'base.apk', 'aligned.apk']);

const signing = join(local, 'signing');
const key = join(signing, 'focusladder.p12');
const passwordFile = join(signing, 'password');
const output = resolve('release/android');
const signer = join(tools, 'lib/apksigner.jar');
if (!existsSync(signing)) {
  if (existsSync(output) && readdirSync(output).some(file => file.endsWith('.apk'))) {
    throw new Error('已有发布包，请先恢复原来的 .android-local/signing 目录。');
  }
  mkdirSync(signing, { mode: 0o700 });
  const password = randomBytes(32).toString('hex');
  writeFileSync(passwordFile, password, { flag: 'wx', mode: 0o600 });
  run('keytool', ['-genkeypair', '-storetype', 'PKCS12', '-keystore', key, '-alias', 'focusladder',
    '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-dname', 'CN=FocusLadder Offline',
    '-storepass:env', 'FOCUSLADDER_PASS'], { env: { ...process.env, FOCUSLADDER_PASS: password } });
}
if (!existsSync(key) || !existsSync(passwordFile)) throw new Error('签名文件不完整，请从备份恢复。');
run('java', ['-jar', signer, 'sign', '--ks', key, '--ks-key-alias', 'focusladder',
  '--ks-pass', 'file:' + passwordFile, '--v4-signing-enabled', 'false', '--out', 'signed.apk', 'aligned.apk']);
run('java', ['-jar', signer, 'verify', '--verbose', '--print-certs', 'signed.apk']);
run(tool('zipalign'), ['-c', '4', 'signed.apk']);
const badging = capture(tool('aapt'), ['dump', 'badging', 'signed.apk']);
if (!badging.includes("package: name='app.focusladder.offline'") || !badging.includes(`versionName='${version}'`)
    || !badging.includes("launchable-activity: name='app.focusladder.offline.MainActivity'")
    || /uses-permission/.test(capture(tool('aapt'), ['dump', 'permissions', 'signed.apk']))) {
  throw new Error(`APK 信息或权限不符合预期：${badging}`);
}
mkdirSync(output, { recursive: true });
const apk = join(output, `FocusLadder-${version}.apk`);
copyFileSync(join(work, 'signed.apk'), apk);
copyFileSync('android/试用说明.txt', join(output, '试用说明.txt'));
const bytes = readFileSync(apk);
console.log(`${apk} (${bytes.length} bytes)\nSHA-256: ${sha256(bytes, 'hex')}`);

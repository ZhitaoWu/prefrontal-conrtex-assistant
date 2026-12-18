import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const tag = 'v' + version;
if (!/^v\d+\.\d+\.\d+$/.test(tag) || !existsSync('docs/releases/' + tag + '.md')) {
  throw new Error('请检查版本号及对应的更新说明。');
}
if (!existsSync('.android-local/signing/focusladder.p12')) {
  throw new Error('请先恢复原签名目录。');
}
execFileSync(process.execPath, ['scripts/build-android.mjs'], { stdio: 'inherit' });
const dir = 'release/android';
const apk = join(dir, 'FocusLadder-' + version + '.apk');
const sdk = process.env.ANDROID_HOME || '.android-local/sdk';
const signer = join(sdk, 'build-tools/35.0.0/lib/apksigner.jar');
const certs = execFileSync('java', ['-jar', signer, 'verify', '--print-certs', apk], { encoding: 'utf8' });
const fingerprint = 'fdb6d190f7958db1beb30aef397e99b47b1a1d5377fbc26a0fe0c07e4a321da6';
if (!certs.includes('Signer #1 certificate SHA-256 digest: ' + fingerprint)) {
  throw new Error('签名与公开版本不一致，无法覆盖升级。');
}
execFileSync(process.execPath, ['scripts/verify-android.mjs'], { stdio: 'inherit' });
const bytes = readFileSync(apk);
const digest = createHash('sha256').update(bytes).digest('hex');
writeFileSync(join(dir, 'FocusLadder.apk'), bytes);
writeFileSync(join(dir, 'SHA256SUMS.txt'), digest + '  FocusLadder.apk\n');
console.log(tag + ' 发布文件已生成于 ' + dir);

# 专注阶梯 Android 离线版

向安卓测试用户发送 `release/android/FocusLadder-<版本>.apk` 和同目录的《试用说明.txt》。不需要域名、托管或后台服务。目标为 Android 8.0 及以上，需较新的系统 WebView。APK 不是 iOS 安装包。

## 本地打包

在项目根目录使用 Node.js 20、JDK 11（`java`、`javac`、`jar`、`keytool` 在 PATH 中）。Android SDK 需要 `platforms;android-35` 和 `build-tools;35.0.0`，通过 `ANDROID_HOME` 指定 SDK 根目录，默认使用 `.android-local/sdk/`。已在 Windows 环境构建。

```sh
npm ci
npm run build:android
node scripts/verify-android.mjs
```

构建从现有 TypeScript 入口生成一份包含样式和脚本的 HTML，由 WebView 直接加载。固定的 HTTPS 基址仅用于划分本机存储空间，不发起访问。应用没有联网权限，关闭系统备份，不注册 Service Worker。导入导出由用户通过系统文件选择器选定本地文件，无需整个存储空间的读写权限。

首次打包会自动生成本机测试签名。将 `.android-local/signing/` 目录（含密钥和密码文件）单独加密备份，不要提交、转发或放入发布目录。换开发机时先恢复该目录。再次发布时递增 `android/AndroidManifest.xml` 的 `versionCode`，并更新 `package.json` 的版本及锁文件。保持包名和签名一致，才能覆盖升级。若丢失签名，先让用户导出数据，再卸载重装并导入。

构建脚本验证签名、对齐、包名、版本、启动入口和权限。验证脚本用系统 Edge 在断网模式下运行 APK 内的 HTML，模拟文件接口，检查首次引导、重开和备份恢复。它不能代替 [真机验收](../docs/TRIAL-PLAN.md)。

## 发布到 GitHub Releases

每版递增版本号和 versionCode，在 `docs/releases/v版本号.md` 中写明改动与安装方法。提交并推送源码后，确认 GitHub Actions 通过。在对应提交的干净工作区中，用原签名和已安装 Edge 的电脑运行以下命令。示例版本为 v0.2.3，发布下一版时替换版本号。

```sh
npm run release:android
git tag v0.2.3
git push origin v0.2.3
gh release create v0.2.3 release/android/FocusLadder.apk release/android/SHA256SUMS.txt --verify-tag --title "专注阶梯 v0.2.3" --notes-file docs/releases/v0.2.3.md --latest
```

`release:android` 只在本机生成发布文件，会检查签名证书指纹和离线运行情况。GitHub Actions 使用临时签名验证构建。每版保留相同的附件名，使 [最新版下载链接](https://github.com/ZhitaoWu/prefrontal-conrtex-assistant/releases/latest/download/FocusLadder.apk) 始终指向最新的正式版。发布后下载并比对 SHA256SUMS.txt。

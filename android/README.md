# 《风雪山神庙》Android 离线试玩版

APK 将第一回本体和触控界面装在一起，使用设备上的 Android System WebView 运行。支持 Android 8.0（API 26）及以上，图形设备需支持 OpenGL ES 3.0、WebGL 2，建议使用已更新的系统 WebView。独立技术演示不随此 APK 打包。

## 在手机上玩

1. 从项目发行页下载 `SnowShrine-v0.3.0-android.apk`。核对发行页附带的 SHA-256，确认文件来源后用系统安装程序打开。
2. 横屏打开游戏。左下摇杆控制移动，拉到外圈可疾跑。滑动空白处转动视角，按「正」回正，按「切」换目标。
3. 右侧用「枪」轻击，长按「重」蓄力，「挡」格挡或弹反。「闪」可单独后闪，也能配合方向侧闪。演武场第四式在提示亮起时按「闪」练习完美闪避。
4. 「交」负责互动与追击，「回」使用回马枪，「酒」恢复气血。右上角暂停或按系统返回键。题页按返回键退出。

进度保存在应用内，与手机浏览器和电脑版的进度分开。换设备或卸载前可在题页进入「游戏设置 → 存档管理」，通过系统文件选择器导出 JSON 存档。导入后检查进度并确认。若游戏卡顿，保留默认流畅画质，关闭实时阴影和光影增强。

## 构建与签名

需要 Python 3.9+、JDK 21、Android SDK Platform 36 和 Build Tools 36.0.0。设置 `JAVA_HOME` 和 `ANDROID_HOME` 指向已安装的 JDK、SDK，或使用本机工作目录中的独立工具。脚本无需下载依赖或使用 Gradle。所有命令在含有 `index.html` 的游戏工程根目录执行。

仅在为全新应用生成第一把签名密钥时使用下列命令。`--work` 必须指定仓库以外、只有自己能够访问的目录。

~~~powershell
python -X utf8 .\android\build.py --work ..\..\安卓构建 --init-key
~~~

后续重新打包时沿用同一把密钥。默认工作目录为游戏工程上两级的「安卓构建」文件夹。

~~~powershell
python -X utf8 .\android\build.py
~~~

- 发布文件仅取 `dist/` 下的 APK 和 SHA-256 文件。
- `private/` 保存私钥和口令。请用受保护的存储单独备份，禁止放进仓库或发行包。密钥丢失后无法给已安装的同包名应用做原签名的覆盖升级。
- 升级时在 `AndroidManifest.xml` 提高 `android:versionCode`，同步更新 `android:versionName`，保留包名与签名。
- 构建时逐字节核对内置网页资源并验证 APK 签名、对齐、版本、入口与权限。应用使用[本地资源的 HTTPS 地址](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)，不申请网络或存储权限。只通过用户选定的文件导入、导出存档。

## 回归测试

有 Node.js、Playwright 和 Chrome 时可执行以下检查。非标准 Chrome 路径可设置 `CHROME_PATH`。

~~~powershell
node .\tests\mobile.cjs
node .\android\smoke.cjs ..\..\安卓构建\dist\SnowShrine-v0.3.0-android.apk
~~~

第一项使用 844 × 390 的浏览器触摸模拟，覆盖多指移动与转向、闪避时机、暂停、演武和剧情入口。第二项从 APK 读取已打包的网页内容，在离线 Chromium 会话中模拟本地资源、安全策略与存档桥接。安装兼容性、系统文件选择器、发热与图形性能仍需在目标安卓设备上验证。


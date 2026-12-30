# 福满屏

> **English summary.** 福满屏 (*Fú Mǎn Píng*, "good fortune all over the screen") is an offline Android app that fills the phone with Chinese New Year effects: red lanterns, red envelope rain, a Fu character to colour in, fireworks, snow, and kids lighting firecrackers. It runs fullscreen or as a touch-through overlay on top of other apps, and has a home-screen widget with the lunar date and a countdown. All art is drawn in code and the background music is synthesised in code; there are no bitmap or audio files, no network permission and no ads. Kotlin shell + Canvas / WebAudio in a WebView, minSdk 26. Chinese (Simplified, Traditional) is on by default, Japanese and Korean packs can be switched on in settings.

让福字、红包、灯笼和烟花铺满手机屏幕。一个纯离线的 Android 春节特效应用。

<p>
  <img src="promo/screenshots/02-firecracker-light.jpg" width="24%" alt="小朋友点鞭炮">
  <img src="promo/screenshots/04-lantern.jpg" width="24%" alt="红灯笼">
  <img src="promo/screenshots/05-envelope.jpg" width="24%" alt="红包雨和累计金额">
  <img src="promo/screenshots/07-fireworks.jpg" width="24%" alt="烟花爆竹">
</p>

▶ [演示视频（MP4，约 26 秒，无声）](promo/fumanping-promo.mp4)

## 功能

**特效**

- **小朋友放鞭炮**：点燃引信，四散躲开，噼里啪啦，最后一支冲天炮。偶尔会遇到哑炮。
- **红灯笼**：划过灯笼，流光沿着灯绳传开。
- **红包雨**：点按或划过拆红包，得到吉利数和祝福，屏幕上方显示累计（仅为吉利数，非真实金额）。
- **福字上色**：手指划过，点亮福字和小羊，完成时金光扫过。
- **烟花爆竹**：满天烟花连续绽放，点夜空再放一枚，点两侧鞭炮听响。
- **瑞雪**：划动卷起风雪，倾斜手机改变风向。

**显示方式**

- **全屏互动**：所有特效都能触摸。
- **桌面悬浮**：透明显示在其他应用上层，触摸穿透，用悬浮球和通知栏控制。打开“互动模式”可以直接触摸特效，点悬浮球或 30 秒不操作即退出。
- **桌面小组件**：公历、农历、春节倒计时、每日祝福，适配浅色和深色。

**其他**

- **背景音乐**：原创五声音阶曲调，春节期间欢快，平时舒缓。全屏和桌面悬浮都默认开启，可分别关闭。
- **节日日历**：腊八、小年、除夕、春节、元宵等日期和倒计时，节日期间自动推荐特效。
- **跨年**：12 月 31 日 23:59 倒计时，零点放烟花；设置里有 10 秒彩排。
- **分享图**：一键生成 1080×1440 的贺年图。
- **省电**：熄屏即停；悬浮时最高 30 帧，电量低于 15% 自动暂停。

| 设置（节日在最上面） | 福字上色 | 桌面小组件（示意） | 悬浮面板（示意） |
|---|---|---|---|
| ![设置](promo/screenshots/01-main.jpg) | ![福字上色](promo/screenshots/06-fu.jpg) | ![小组件](promo/screenshots/08-widget.jpg) | ![悬浮面板](promo/screenshots/09-overlay-panel.jpg) |

特效和设置的截图来自应用的真实网页层，在桌面浏览器里渲染。小组件、悬浮球和悬浮面板是 Android 原生界面，图中按源码里的尺寸、颜色和文案绘制，壁纸为示意，实机外观会略有不同。

## 项目来源

这个项目最初的灵感来自微软 Bing 搜索首页的节日特效——每逢节假日，首页会飘雪、放烟花、挂装饰，整个页面一下子就有了节日气氛。我想把这种氛围搬到手机上，而且不只是打开某个 App 时才有，而是让它铺满整个屏幕、悬浮在其他应用之上。

最初的版本是西方圣诞/新年主题（圣诞树、雪花、水晶、跨年时钟）。后来做了完整的中国本地化改造：

- **特效全部重做**：红灯笼、红包雨、福字上色、小朋友放鞭炮，保留并重绘了烟花和瑞雪；所有画面由代码绘制，不使用任何第三方素材。
- **农历与节日体系**：内置 1900–2100 年离线农历，腊八、小年、除夕、春节、元宵自动倒计时并推荐当季特效。
- **背景音乐**：程序生成的五声音阶喜庆小调，拨弦、鼓、木鱼、小锣，无音频文件。
- **多地区包**：简体中文、繁体中文默认开启，日本（正月）、韩国（설날）包可在设置中打开。

## 怎么用

1. **安装**：到 [Releases](https://github.com/ykchenh/fumanping/releases) 下载 APK 安装（Android 8.0 以上），或按下面「构建」一节自己编译。
2. **全屏玩**：打开 App 就是全屏特效，左右滑动底部名字条切换特效；点红包拆开、划福字上色、点夜空放烟花、小朋友点鞭炮时点屏幕帮他点引线。底部按钮可暂停、开关音乐、进设置、生成分享图。
3. **悬浮氛围**：在设置里开启悬浮模式并授予悬浮窗权限，特效会透明地显示在其他应用上层，触摸穿透不挡操作；悬浮球点开可换特效、调透明度，打开「互动模式」可以直接触摸特效（30 秒不操作自动退出）。
4. **桌面小组件**：长按桌面添加「福满屏」小组件，看农历日期和春节倒计时。
5. **设置**：节日（倒计时与推荐）→ 特效 → 背景音乐 → 显示（透明度默认 80%）→ 地区与语言（最底部可显示日本、韩国包）。

<p>
  <img src="promo/screenshots/03-firecracker-rocket.jpg" width="24%" alt="冲天炮">
  <img src="promo/screenshots/06-fu.jpg" width="24%" alt="福字上色">
  <img src="promo/screenshots/01-main.jpg" width="24%" alt="设置界面">
  <img src="promo/screenshots/08-widget.jpg" width="24%" alt="桌面小组件（示意图）">
</p>

## 构建

### Gradle（推荐）

需要 JDK 17、Android SDK 35、Gradle 8.9 以上（工程不带 Gradle Wrapper）：

```
gradle :app:assembleDebug
```

产物在 `app/build/outputs/apk/debug/`。Windows 可直接运行 `build.ps1`。工程只使用调试签名，不含密钥库和密码；正式发布请换成自己的签名，并在 `app/build.gradle.kts` 里设置版本号。

### 不用 Gradle 的手动流程

适合没有 Gradle 的环境，用到 SDK build-tools 和 `kotlinc`。这里只列步骤和容易踩的坑，不是现成脚本：

1. 准备 `core-ktx`、`webkit` 及其传递依赖（AAR/JAR，版本见 `app/build.gradle.kts`），解出 AAR 里的 `classes.jar` 和 `res/`。
2. `aapt2 compile` 编译本工程和各 AAR 的资源，`aapt2 link` 时加 `-A app/src/main/assets`、`--java` 和 `--extra-packages`。
3. `javac` 编译生成的 `R.java`，`kotlinc` 编译 `app/src/main/java`，类路径为 `android.jar` 加上各依赖。
4. `d8 --min-api 26` 把以上类文件、依赖和 Kotlin 标准库转成 dex，放进 APK。
5. 先 `zipalign`，再用 `apksigner` 签名，顺序不能反。

Gradle 会自动做、手动时要自己补的两件事：

- 清单里的 `${applicationId}` 要替换成实际包名，并给 `<manifest>` 加上 `package`、版本号和 min/target SDK。
- 要合并各 AAR 的清单。`androidx.core` 会声明 `<包名>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`，漏掉的话，Android 12 及更早的系统在注册广播时会崩溃。

`tests/aapt_check.sh` 可以单独检查本工程的资源和清单能否通过 aapt2。

## 技术说明

- **完全离线**：不申请网络权限，没有 CDN、统计或广告。
- **画面全部由代码绘制**：Canvas 2D，没有位图素材。光晕是预渲染精灵加叠加混合，不用 `shadowBlur`；引擎按实际耗时自动升降画质。
- **音乐由代码合成**：WebAudio 启动时生成一段循环，没有音频文件。全屏页和悬浮页共用一把锁，切换时不会同时出声。
- **离线农历**：内置 1900–2100 年数据，网页和 Kotlin 各有一份，自测保证一致。韩国历法单独一张表（2027 年韩国春节比中国晚一天）。
- **地区包**：文案、配色、节日规则和特效列表都在 `packs/<地区>/pack.json`，网页和原生界面共用。日本、韩国包默认隐藏，在设置最底部打开“显示更多国家包”后可选。
- **权限**：悬浮窗、通知、前台服务、振动。

### 目录

```
app/src/main/assets/web/
  packs/<地区>/pack.json   文案、配色、节日规则、特效列表
  core/                    农历、节日、渲染引擎、跨年、分享、音乐、界面
  effects/                 各特效
app/src/main/java/com/eastasia/festivalwidget/   Android 外壳
app/src/main/res/          原生文案（四种语言）、图标、小组件布局
promo/                     截图和演示视频
tools/                     农历表、图标、宣传素材的生成脚本
tests/                     自测脚本
```

**新增地区包**：加 `packs/<id>/pack.json`，在 `packs.js` 和 `PackRepo.kt` 的 `IDS` 里登记（默认隐藏的包还要加进 `EXTRA` / `EXTRA_IDS`）并补语言映射，再加对应的 `values-*/strings.xml`。如需新特效，写 `effects/*.js`，在 `tools/gen_icons.mjs` 里加图标，并在 `PackRepo.iconFor` 登记。

### 测试

需要 Node.js 22 以上和 Python 3，浏览器测试另需 headless Chrome：

```
node tests/lunar_test.mjs
python3 tests/static_check.py
node tests/music_test.mjs [目录]                       # 给出目录则导出 WAV 试听
node tests/panel_layout_test.mjs                       # 悬浮面板布局推算
BT=<build-tools 目录> JAR=<android.jar> sh tests/aapt_check.sh
CHROME=<chrome 路径> node tests/web_test.mjs effects   # 另有 fireworks、kids、overlay、shell、music、packs、cost
```

### 重新生成宣传素材

时间和随机数都是模拟的，每次结果一致，不会掉帧：

```
CHROME=<chrome 路径> node tools/promo.mjs stills promo/screenshots
for s in kids lantern envelope finale; do CHROME=<chrome 路径> node tools/promo.mjs frames <临时目录> $s; done
FFMPEG=<ffmpeg 路径> sh tools/promo_video.sh <临时目录> promo/fumanping-promo.mp4
```

## 隐私与安全

- **不联网**：清单中不申请 `INTERNET` 权限，应用无法访问网络。没有统计、广告或崩溃上报，依赖只有 AndroidX 官方库（core-ktx、webkit）。
- **权限最小化**：仅悬浮窗、前台服务、通知、振动，均为功能必需；不申请定位、通讯录、相册、麦克风等敏感权限。悬浮窗权限只在用户主动开启悬浮模式时才引导授予。
- **WebView 只加载包内素材**：关闭了文件与内容访问（`allowFileAccess` / `allowContentAccess` 均为 false），没有远程页面入口。JS 桥只暴露设置读写、振动、陀螺仪开关、悬浮开关和分享图片六个方法，写入的设置逐项做白名单校验与数值钳制。
- **分享走私有缓存**：分享图写在应用私有 cache 目录，经 FileProvider 以只读 URI 授权给接收应用，开放路径仅 `share/` 一个目录。
- **组件不对外暴露**：除主界面外，服务、广播接收器与 FileProvider 均 `exported=false`；通知的 PendingIntent 均为不可变（IMMUTABLE）。
- **无动态代码**：不动态加载 dex、不执行 shell 命令、不反射调用隐藏 API；JS 侧不使用 `eval` / `innerHTML`。
- 设置（透明度、语言包等）保存在本机 SharedPreferences，并随系统备份（`allowBackup`）；不含账号或个人数据。Release APK 目前为调试签名，正式分发请换用自己的发布密钥。

## 许可证

MIT，见 [LICENSE](LICENSE)。

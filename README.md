# 樱花消消乐 · 小萝的樱花小镇

一个**全离线**的休闲三消小游戏：樱花小镇、猫娘小萝、柔和的配色。支持 Windows、Android 和浏览器（网页单文件）三端。

![樱花消消乐 · 电脑版](docs/preview-desktop.png)

| 手机竖屏 | 樱花爆发 |
| --- | --- |
| ![手机竖屏](docs/preview-mobile.png) | ![樱花爆发](docs/preview-burst.png) |

## 下载

到 **[Releases · v1.0.0](https://github.com/Yu-Qirui/sakura-town/releases/latest)** 下载：

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows + Android | `SakuraTown-v1.0.0-windows-android.zip` | 双端包（原「樱花消消乐-电脑和安卓双端版.zip」）：解压后按里面的「先读我.txt」选对应版本 |
| Windows 电脑 | `SakuraTown-v1.0.0-windows.exe` | Windows 10 / 11，需要 .NET Framework 4.6.2+ 和 Microsoft Edge WebView2 运行时 |
| 安卓手机 / 平板 | `SakuraTown-v1.0.0-android.apk` | Android 8.0+（minSdk 26），约 1.6 MB，v2/v3 签名 |
| 网页 | `SakuraTown-v1.0.0-web.html` | 单个 HTML 文件，双击就能在浏览器里玩，完全离线 |
| 手机扫码 | `SakuraTown-v1.0.0-scan-qr-windows.exe` | 电脑开个窗口显示二维码，同一 Wi-Fi 下手机扫码就玩（局域网） |
| 源码 | `SakuraTown-v1.0.0-source.zip` | 可编辑的 JS 源码、美术素材和提示词 |

> Release 里的文件名是 ASCII（GitHub 会丢掉资源文件名里的中文），内容与原版一致。
> `SakuraTown-v1.0.0-windows.exe` 没有商业代码签名（个人项目），Windows 可能提示「未知发布者」。
> APK 使用自签名证书（APK Signature Scheme v2 / v3）。

## 玩法

- **滑动三消**：拖动或依次点选相邻的两颗点心，让三颗以上同色点心横竖相连即可消除。
- **点按爆破**：直接点两颗以上横竖相连的同色点心，点哪里消哪里。
- 两种玩法都没有倒计时、步数和失败。棋盘与最高连消自动保存。
- 消除 70 颗点心后「樱花爆发」点亮，点击即可清屏。连消时按住棋盘可以加速。
- 棋盘上有彩虹球、火箭、炸弹等特殊棋子；点皇冠可以查看最高连消纪录与回放。
- 点小萝会说话；设置里可以调音效、震屏和特效。

**键盘**：方向键移动光标，空格选中；`H` 提示，`R` 洗牌，`F` 释放樱花爆发；Windows 下 `F11` 切换全屏。  
**安卓**：返回键关闭菜单、结束回放或取消选择；在棋盘上再按一次返回键回到桌面。  
**手机扫码版**：电脑和手机连到同一个局域网，用手机相机扫窗口里的二维码，再用浏览器打开。

## 特性

- **真正的离线**：整个游戏就是一个 HTML 文件，图片以 base64 WebP 内嵌，音效和配乐用 Web Audio 实时合成，不发出任何网络请求。
- 棋盘 8×8，每局用带种子的随机数生成（回放可复现），洗牌后保证还有可行解。
- 三端（电脑、安卓、网页）各有独立的本地存档；卸载 / 清数据会丢存档。
- 自适应布局：从 320×480 的小屏到桌面宽屏都能正常显示。
- 安卓端不申请任何权限（不需要网络、存储权限）。

## 目录结构

```
.
├── 使用说明.txt          # 游戏玩法与构建说明
├── 美术提示词.txt        # 美术素材的提示词
├── work/                 # 网页版源码（核心）
│   ├── logic.js          # 棋盘规则：消除、重力、特殊棋子、死局检测
│   ├── game.js           # 对局状态、计分、连消
│   ├── art.js            # 用 Canvas 画的图标与边框
│   ├── layout.js         # 响应式布局
│   ├── audio.js          # Web Audio 音效与配乐
│   ├── motion.js         # 动画
│   ├── controls.js       # 鼠标 / 触屏 / 键盘操作
│   ├── session.js        # 存档
│   ├── start.js          # 启动
│   ├── page.html         # 页面模板
│   ├── theme.css         # 样式
│   ├── *.png / *.webp    # 美术素材（town / mobile / sweets / luo 等）
│   ├── build.cjs         # 打包网页版：生成 outputs/樱花消消乐.html
│   ├── build-all.cjs     # 网页版 + Windows 手机扫码版
│   ├── check-logic.cjs   # 棋盘规则测试
│   ├── marathon.cjs      # 长局 / 回放测试
│   ├── SakuraQr.cs       # 手机扫码版的 C# 源码
│   ├── LanGame.cs
│   ├── ScanWindow.cs
│   └── native/
│       ├── build-windows.cjs   # 用 .NET 4.x csc 编译 Windows WebView2 壳
│       ├── build-android.cjs   # aapt2 + d8 + apksigner 构建 APK
│       ├── prepare.cjs         # 生成注入平台适配的页面
│       ├── host.js / host.css  # 原生壳的适配脚本
│       ├── windows/            # Windows 壳 C# 源码 + 图标
│       └── android/            # Android 壳（AndroidManifest.xml、GameActivity.java、res/）
└── docs/                 # README 用截图
```

## 从源码构建

### 网页版（零依赖）

需要 Node.js。在仓库根目录：

```bat
node work\build.cjs        :: 生成 outputs\樱花消消乐.html
node work\check-logic.cjs  :: 棋盘规则测试（全部通过）
node work\marathon.cjs     :: 长局 / 回放测试
```

`work\build.cjs` 会把 `page.html` 里的占位符替换成样式、脚本和 base64 素材，产物是单个 HTML 文件。

### Windows 电脑版

`work\native\build-windows.cjs` 用 .NET Framework 4.x 的 `csc.exe` 编译 `Program.cs` / `GameWindow.cs`（WebView2 壳），并把页面和 WebView2 DLL 嵌进 exe。需要：

- Microsoft.Web.WebView2 SDK 1.0.4402.50（放到 `work/native/deps/webview2/`）
- 先跑 `node work\native\prepare.cjs` 生成平台适配后的页面

### 安卓版

`work\native\build-android.cjs` 用 Android SDK build-tools（aapt2、d8、apksigner）和 javac 打包：

- Android SDK platform-36 的 android.jar、build-tools 36（`aapt2` / `zipalign` 等）
- JDK 25
- 签名 keystore 路径在脚本里（`work/native/private/release.p12`，**没有提交到仓库**，换成你自己的即可）

## 备注

- 存档：三端各自保存在本机；换浏览器、清缓存或卸载会丢。
- 扫码版只在局域网内使用，不经过公网服务器。
- 本项目是个人制作的小游戏，没有附开源许可证；如需转载请先联系。

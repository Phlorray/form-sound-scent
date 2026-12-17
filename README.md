# 色声香 · Form Sound Scent

[打开 V1.3 展厅预览](https://6b242360749be3183d249f9b--form-sound-scent-nocturne.netlify.app/) · [私有仓库](https://github.com/Phlorray/form-sound-scent)

![展厅全景](docs/gallery.jpg)

一间可漫游的虚拟展厅。左墙是群体肖像，中央为悬浮声场和调香台，右侧座椅上方有一块识别示意屏。浏览器允许时配乐自动响起。如未听到声音，点一下画面即可。点右上角声波图标可静音，按 M 也能切换。

## 打开

在装有 Node.js 18 或更新版本的 Windows 电脑上，双击「启动展厅.cmd」。其他系统在此目录执行 `node serve.mjs`，浏览器打开 http://127.0.0.1:4819/ 。保留服务窗口。无需安装 npm 包，不能用 file 协议直接打开 HTML。使用开启硬件加速、支持 WebGL 2 的浏览器。

默认仅本机访问。确需手机实测时，在可信局域网中单独用 `node serve.mjs --lan` 启动，在手机浏览器使用电脑局域网地址和端口 4819。这个选项会把展厅静态文件开放给同网段设备。结束后用 Ctrl+C 停止。

## 展厅设置

右上角齿轮可切换主标题的出版体和原海报艺术字。加载页与主标题默认使用海报艺术字，隐藏薄膜牵引绳和墙面题字，显示肖像上方的镜头、座椅上方的识别屏与肖像边缘碎片悬浮。各项可独立开关，同时显示题字和识别屏时，题字会自动上移。展厅内的题字始终使用静态艺术字。

点「查看座椅一侧」看整面墙，再点小屏看近景。两件识别装置均为模型，不采集影像。香料瓶数可以在这里或「香」的近景中切换。恢复默认仅重置这组设置，保留当前语言、配乐、情绪和已加入的头像。刷新后展陈回到初始配置。

## 游览

- 拖动环视，点地面前进，点展品或底栏切换视角。双指或滚轮可改变视野。可用 WASD、方向键、0 到 3、Esc、H 隐藏、M 声音、F 全屏。隐藏后轻点画面恢复。
- 右上角地球图标切换中英文，浏览器记住语言。标题保持双语，展台香料刻字跟随界面切换。链接可指定 `?lang=en` 或 `?lang=zh`。
- 右下角选择快乐、忧伤、愤怒、恐惧。打开混合会加入第二种情绪，继续点选可增减情绪。两种时拖动比例，三种或四种时沿雷达轴拖动发光节点，或聚焦节点后用方向键调整。每条轴代表独立强度，百分比是所有已选强度归一化后的占比，合计 100%。关闭混合保留比重较大的情绪。
- 同一组权重驱动配器、光、投影、悬膜形态和气味配方。
- 「色」中点「模拟加入」，再点「下一位」。约半秒显影一次，第六位加入后拼满整张脸。之后循环替换较早的投影。点「恢复白模」回到自动显隐。系统开启减少动画时，肖像边缘碎片保持固定。
- 「香」默认十二瓶。八路沿用原项目的配方逻辑，十二、十六路为虚拟展陈扩展。灯光、管口与雾气仅供演示，未接入硬件，未经工程或气味测试。
- 可在地址末尾加 `?view=scent&bottles=16`、`?view=face`、`?view=bench`、`?view=reader`、`?view=sound&mood=fear` 或 `?clean`。情绪名为 joy、sadness、anger、fear。

## 文件结构

- `index.html` 是入口，`src/` 放界面、展品、光影、漫游和实时配乐的源代码。
- `assets/` 包含标题、加载图、肖像模型、头像图集、采样与授权说明。`vendor/` 放本地运行需要的 Three.js。
- `docs/` 存放预览图、链接及版本说明。无需联网即可在本机启动展厅。
- `serve.mjs` 启动本地服务。`preview.mjs` 生成可上传的网页目录，默认不发布。

## 调整与来源

- main.js、language.js、palette.js、style.css、index.html 负责交互与排版。assets/sign.svg 参照 A01B 片头重绘，网页标题单独驱动笔锋，墙字保持静态。中文优先用本机的 MiSans、HarmonyOS Sans SC、Noto Sans SC、思源黑体等，英文优先用 Bahnschrift 和 Avenir Next。不同平台字形会有差别。
- walk.js 设置路线和机位，world.js 设置画质与交互区域，hall.js 处理照明、接触阴影与反射。veil.js 是天幕，membrane.js 是吊索与动态薄膜。加载过渡图是本场景的横竖屏截图。
- face.js 配合 assets/face 目录的模型与虚构头像图集。原始底模、许可与重建步骤见 assets/face/README.md。scent.js 中的 shoulder 控制玻璃瓶肩圆角，essences 控制配方。
- score.js 为展厅编写了 6/8 拍的《折返》。音轨由 Web Audio 实时调度，使用合成音及 VSCO 2 Community Edition 弦乐、圆号录音。Sam Gossner、Simon Dalzell 录制，Elan Hickler 切片，Versilian Studios / Ivy Audio，CC0。assets/samples 保留原始采样清单，实际随包提供并在进入展厅时载入其中 18 个采样。
- 参考 [原项目](https://github.com/bybybye317-source/emotion-exhibition/tree/c295de0) 的底模、头像、采样与八路配方。渲染用 Three.js r180，许可见 vendor/three/LICENSE。本地标签 `gallery-v1.0` 对应 09da481，`gallery-v1.1` 对应设置面板加入前的 1948b5d。V1.2 对应 219f05f。

## 预览打包

运行 `node preview.mjs`，脚本校验采样，并输出本次静态预览目录。只将这个目录上传为草稿，保留文件中的许可。预览不会调用摄像头、麦克风或定位。持有预览链接的访客可查看展厅及其网页运行资源。

# 群体肖像

墙面原点在浮雕背部中心，正面朝 +Z，尺寸约 1.73 × 2.40 × 0.85 米。后盖和固定盘用于表达安装方式，未作实物结构验算。墙面与凸起间应留出通行距离。

运行时加载 `relief.bin` 与 `fictional-faces.png`。人像投影取自原项目的 20 张虚构成年面孔，详见 [seeds.md](seeds.md)。肖像的呈现与选择的情绪相连，无摄像头、身份识别或现场数据。

`createFace().receive(index)` 以图集编号 0 至 19 模拟一次加入。浮雕的所有拼片分为六组，第一组覆盖双眼、鼻梁、面颊与嘴唇周围，后续逐步补齐。每组的投影在约 0.52 秒内显现，加入时暂停默认的随机显隐。第七次加入起依序替换较早的面孔。调用 `reset()` 或刷新页面清空。面部外缘的拼片按各自的中心轻微浮动，加入时短暂散开，可单独关闭。

原项目的 `sculpture-head.glb` 由 Niels J. 的 [Face Cap 示例模型](https://github.com/hizzlehoff/FaceCapCustomAvatarExporter/tree/86a89d247624e7b5e393e4336709e490db717382) 细分而成，保留 [MIT 许可](sculpture-head-LICENSE.txt)。本版沿用中性表情，重塑眼睑、嘴唇与前额比例，沿曲面分割成约 280 个不规则拼片并加入侧壁。后盖、支座和投影材质由 `../../src/face.js` 实时生成。

仅重建几何时需要 Python 3.10+、NumPy 以及上游素材。运行 `python bake.py` 默认读取同一项目中的 `work/exhibition-source/static/`，也可通过 `python bake.py 路径/sculpture-head.glb 路径/portrait-seeds/` 指定两个输入。模型目录需包含原许可，头像目录需包含原说明与图集。重建将更新本目录下的模型、许可、头像和来源说明。

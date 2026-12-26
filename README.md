<!-- bip:project:start -->
# 鲸落 · Sky Whalefall

[English](README.en.md) · 56 秒 · Three.js / ThreeRT

从湿漉漉的港口升上云海，跟随一头老鲸和十头同行的鲸。等夜幕降临，再去街边的积水里找它。

<p align="center">
  <a href="docs/still.jpg"><img src="docs/preview.gif" width="100%" alt="鲸群掠过云海，镜头贴着鲸背的树林飞行"></a>
</p>

<p align="center">
  <a href="docs/frame-377.jpg"><img src="docs/frame-377.jpg" width="32%" alt="冲出云层"></a>
  <a href="docs/frame-627.jpg"><img src="docs/frame-627.jpg" width="32%" alt="鲸背的树林"></a>
  <a href="docs/frame-786.jpg"><img src="docs/frame-786.jpg" width="32%" alt="云海迁徙"></a>
</p>

<p align="center"><sub>ThreeRT 原生渲染 · 3840 × 1608 · 24 fps · 点击剧照查看 4K 原图</sub></p>

## 放映

推荐使用 Node.js 24 和支持 WebGPU 的 Chrome。运行 `npm ci` 和 `npm run dev`，打开终端给出的地址。点击播放并开启声音，空格暂停或继续，M 静音，方向键前后跳三秒，Home 回片头。按 1 到 5 跳到 0 / 8 / 16 / 30 / 53 秒。地址加 `?t=16` 可停在指定秒，`?detail=low` 可降低几何密度。

按身体截面生成鲸体，用两组形态目标传递摆尾波形。消散段从表面取样，发光粒子受建筑遮挡。近景单独绘制小型发光体，体积云采用三维噪声步进。运动为动画设计。

## 0.2 版镜头

13.5 秒时，视野还埋在云里。镜头出云后紧贴鲸眼，在 22 秒左右潜到胸鳍下面，26 秒切到鲸背，再慢慢退到鲸群之外。

[立体云场](src/convection.js)分别储存向阳与向上的光学深度，鲸影以脊背轮廓估算。鲸眼有独立的[眼睑和角膜](src/orbit.js)，鲸背树林仍用简化几何。

逐帧导出用[快门着色器](src/shutter.js)根据相机位移与深度做最多 13 次采样。硬切时关闭，独立运动的物体没有单独的速度场。浏览器和单张取样保留清晰画面。新混音加入本地拟音分轨 `breath.wav`。分轨齐全时可以用 `node scripts/mix.mjs out/alternate.m4a` 另存一版。

## 离线输出

使用 [ThreeRT](https://github.com/meshy-dev/ThreeRT/tree/415c3d149534198051d77bb09ddcd3c4f9325cfe) 源码版本 `415c3d1`，在其目录执行 `npm ci`，按引擎说明准备 Rust、Cargo 和 Xcode 命令行工具。将 `THREERT_ROOT` 指向引擎根目录。编码需要带 libx264 的 FFmpeg。项目目录中运行以下命令。

```sh
npm run sample -- 8 16 30 53
npm run film
npm run encode
```

样张写入 `out/proof`。整片默认渲染 1344 帧，3840 × 1608，24 fps。PNG 序列在 `out/v2/master/seq`，MP4 在 `out/v2/master/delivery`。再次导出请为渲染与编码设置相同的新 `FRAMES` 目录，并用 `DEST` 指定新的视频目录。浏览器为实时预览，原生 Metal Hybrid 输出的光照和细节可能有差异，离线帧率不代表实时速度。

## 视频封面版

完成上面的整片渲染和编码后，执行 `npm run cover`。默认在 `out/v2/covers` 导出三张无字 4K JPG、带片头的 4K 和 HD 视频，以及记录取帧位置和 SHA-256 的 `frames.json`。再次运行请用 `COVERS` 指向尚不存在的输出目录。自定义过 `FRAMES` 或 `DEST` 时，请保持与编码时一致。

片头从第 786 / 626 / 489 帧开始取景，帧号从零算起。依次展示云塔间的鲸群、背上的树林、鲸眼，各用 16、12 和 8 帧。首张 JPG 是视频的第一帧。片头声音取自本片混音。正片完整后移 1.5 秒，视频流直接复制，音频重新编码，总时长 57.5 秒。镜头和声音选择见 [opening.mjs](scripts/opening.mjs)。

## 制作与验证

鲸皮用 ImageGen 生成。沿用同作者 Three Body Atlas RT（MIT）的五张建筑与街道贴图、批量几何工具和云场噪声算法。配乐与环境音由 Sound 为本片生成，混音见 [mix.mjs](scripts/mix.mjs)。已包含混好的 AAC，分轨仅本地保存，正常播放和编码无须重新混音。

运行 `npm test` 检查场景，`npm run build && npm run test:browser` 检查 Chrome 两种视口的播放、静音与定位。可从[镜头和场景](src/scene.js)开始修改。代码采用 [MIT](LICENSE)，未部署在线版本。

欢迎到[造物矩阵](https://zaowujuzhen.com/about)分享你的创作过程。兑换码 **GITHUB** 对应[一个月的会员礼物](https://zaowujuzhen.com/prime?plan=monthly&discount=GITHUB)，每个账号一次，具体以领取页为准。
<!-- bip:project:end -->

<!-- bip:creator:start -->
## 关于作者

你好，我是 **Cell 细胞**。我写代码，也写文章，把好奇心做成作品，探索更自主的工作与生活。

- [个人站 · cellinlab.com](https://cellinlab.com/)：作品、文章与联系入口。
- [造物矩阵](https://zaowujuzhen.com/about)：连接正在创造的人、作品与实践；公开创作记录、会员内容与交流是其中的一部分。
- [X · @cellinlab](https://x.com/cellinlab)：公开探索和开发进展。

扫码加我微信，备注 **GitHub** 就行。点击图片可查看原图。

<table>
  <tr>
    <td align="center" width="33%"><a href="public/wetouch/wechat.webp"><img src="public/wetouch/wechat.webp" alt="Cell 细胞个人微信二维码" width="180"></a><br>个人微信</td>
    <td align="center" width="33%"><a href="public/wetouch/wechat-channels.webp"><img src="public/wetouch/wechat-channels.webp" alt="Cell 细胞视频号二维码" width="180"></a><br>视频号</td>
    <td align="center" width="33%"><a href="public/wetouch/wechat-official.webp"><img src="public/wetouch/wechat-official.webp" alt="Cell 细胞呀微信公众号二维码" width="180"></a><br>公众号 · Cell 细胞呀</td>
  </tr>
</table>

## 赞助

如果这些项目对你有帮助，也欢迎支持我的持续探索。

<table>
  <tr>
    <td align="center" width="50%"><img src="public/sponsor/zfb.webp" alt="支付宝赞助二维码" width="180"><br>支付宝</td>
    <td align="center" width="50%"><img src="public/sponsor/wx.webp" alt="微信赞赏二维码" width="180"><br>微信赞赏</td>
  </tr>
</table>
<!-- bip:creator:end -->

## License

[MIT](LICENSE)。使用模板请保留原许可证中的版权和许可声明。作者介绍、联系与赞助区是可配置内容，不是额外的授权条件。

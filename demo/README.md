# 夜渡 · 石门

水浒异闻，独立 WebGL 2 试玩。使用当前仓库的 Three.js、林冲基础骨架和音效引擎。无需安装依赖，直接打开本目录 index.html 或[在线游玩](https://yangchengzi920.github.io/Water-Margin-Game/demo/)。

石将曾受命守渡。饥民渡河时他让开了路，自己却被封在桥头。三更雨里，杀出草料场的林冲听到一声石裂。此段为游戏原创支线。

## 交手

WASD 移动，移动鼠标转向，V 回正，Esc 暂停。左键或 Z 轻击三连，右键或 X 重击，R 喝酒两次。按住 F 能挡横扫，在金刃落下前点 F 可以弹反。赤色重劈用 Shift 或空格躲开。完美闪避和弹反后立刻重击，能发动借力。连续破势能换来更长的追击时间。体力耗尽时拉开一步，等青条恢复。

屏幕触控支持左侧摇杆和右侧按键。技术演示独立于第一回，不包含在 v0.3.0 APK 中。

## 工程

- figures.js 生成角色、盔甲和武器，按握点和动作曲线驱动关节与衣料。
- gate.js 和 grove.js 生成渡口、山门、枫树与祈愿幡。反射使用半频镜像相机，雨水扰动在石面着色器中完成。
- duel.js 以 120 Hz 驱动首领战。night.js 管理镜头、拖尾、撞击、界面与音频。音乐 rain-gate.mp3 和撞击采样 bronze.mp3 使用 Sound 原创生成，配合项目内程序音效。第二阶段交叉淡入鼓乐段。
- 运行 node tests/duel.cjs 和 node tests/night.cjs，可分别检查逻辑与 Chrome 实机交互。请在仓库根目录运行，后者需要本机 Chrome 和 Playwright。

渲染库授权见 [Three.js MIT](../lib/THREE-LICENSE.txt)。本演示以单场对决为范围，采用程序化建模与动作，近距离仍可能出现轻微穿插。

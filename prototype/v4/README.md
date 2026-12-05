# Codex 启动动画 v0.4

状态：三版有声原型待评审。A 按用户选定的 v0.3 A 更新，沿用巨环、第一视角穿越和标志描线。B、C 为两个新的启动方向。

浏览器打开 [index.html](index.html)，点「带声音播放」或选择一版。右上角可跳过，底部可静音和重播。

- A 穿环测绘，14 秒。穿环后是散点星野和淡星云，扫描经过才有测绘线。Logo 和 CODEX 经冷白描线生成，随后退场。
- B 阵列锁定，13 秒。持续校准的轨道同时对齐，一次短脉冲完成启动收尾。借鉴 [Fedora Plymouth two-step](https://packages.fedoraproject.org/pkgs/plymouth/plymouth-plugin-two-step/) 的持续推进和单次结束动画。
- C 星门开窗，15 秒。星门逐层接通，星野从输入框的位置向外揭开。借鉴 [DeepSeek Harness 开机插件](https://github.com/davidLi17/dsh-startup-animation#行为细节) 在界面上铺设启动层并在结束后撤除的做法。

全部旁白和字幕使用英文。旁白为 Microsoft Zira Desktop 女声，使用 v0.3 最后一声的处理参数，并直接复用那一条 “Codex” 音频。

启动层退场后，停在同一个已经铺好的可输入新对话预览。背景用同一批极淡的星点延续动画尾帧，界面内无 Logo 或 CODEX 字样。跳过也落在这里。范围仅覆盖开机初始对话。[抖音原参考](https://www.douyin.com/video/7703251320832118079)

[对比图](comparison.jpg)来自浏览器帧。第一排是 A、B、C；第二排是 A 的穿环、测绘和共同的新对话收尾。

验证：四份脚本通过语法检查，原 “Codex” 音频逐字节一致。浏览器确认三版每句英文字幕出现时都有音频，并能自然进入无标识的新对话。另检查 C 的径向开窗、静音与恢复声音、跳过、重播和输入。

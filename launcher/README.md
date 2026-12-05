# Codex 启动动画

双击桌面的 **Codex 启动动画**。动画在真实窗口的位置和尺寸稳定后显示，并跟随同一个 Codex 窗口移动和缩放。窗口最小化、隐藏或关闭时结束动画。动画播完后，机械背景逐步变淡，过渡期间输入直接交给 Codex。右上角可随时跳过。

双击 **Codex（无动画）** 可走同一套 Windows 应用激活路径，跳过动画。快速重开时，如果旧桌面进程仍在退场，会先等退出。这个入口绕过已报告的 Windows 重开竞态。 [Codex 问题记录](https://github.com/openai/codex/issues/62722)

本机的独立窗口测试覆盖首帧对齐、移动、缩放和目标消失。Codex 内部渲染时机由原应用管理。详见 [Windows 启动验收](Windows-startup-validation.md)。

仅在当前用户的 `%LOCALAPPDATA%\CodexStartupCompanion` 安装启动器、动画和独立 WebView2 数据。启动器不读取会话或配置，不需要管理权限，不驻留后台。动画加载或播放出错时会关闭独立窗口。卸载时，关闭动画窗口并在 PowerShell 运行 `Uninstall.ps1`。

构建在 Windows x64 上使用 .NET Framework 编译器与微软 WebView2 SDK（验证版本 `1.0.3912.50`）。运行 `Build.ps1 -SdkPackage <本地 .nupkg 路径>` 后用 `Install.ps1` 创建桌面入口，或运行 `Package.ps1` 生成可直接运行的发布 ZIP。桌面入口使用 Windows 注册的应用 ID 激活原应用。

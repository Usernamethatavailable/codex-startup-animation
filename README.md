# 星门之外 · Beyond the Gate

为已安装的 Codex 加一段有声启动动画。穿过机械巨环后，星空扫描逐步显出图标和字标，随后进入 Codex。右上角可以随时跳过。

桌面启动器目前只支持 **Windows x64**。macOS 和 Linux 用户可下载源码，在浏览器中打开 `prototype/v6-voice-preview/index.html` 查看动画原型。

## 演示

[观看启动演示（MP4）](https://github.com/Usernamethatavailable/codex-startup-animation/releases/latest/download/Codex-Startup-Demo.mp4)

演示使用项目的实际动画和音轨。结尾以白色的新聊天页示意启动后的 Codex 界面。

## 使用

1. 在 Windows x64 上安装并正常打开一次官方 Codex 桌面应用。动画需要 Microsoft Edge WebView2 Runtime。
2. 下载并完整解压 [Windows x64 启动器](https://github.com/Usernamethatavailable/codex-startup-animation/releases/latest/download/Codex-Startup-Windows-x64.zip)。
3. 双击解压目录里的 `CodexStartup.exe`。资源和 DLL 需保留在同一目录。

可选。在解压目录用 PowerShell 7 运行 `./Install.ps1`，会为当前用户创建 **Codex 启动动画** 和 **Codex（无动画）** 两个桌面快捷方式。卸载时先关闭动画窗口，再运行 `./Uninstall.ps1`。

这是第三方启动器。它通过 Windows 应用入口打开官方 Codex，动画在独立窗口中播放，并随 Codex 窗口移动和缩放。安装文件及 WebView2 数据保存在 `%LOCALAPPDATA%\CodexStartupCompanion`。也可以继续通过开始菜单打开官方应用。

## 素材与致谢

扫描音效参考抖音《音效分享-016科技扫描》末尾的「立体扫描」重新合成。感谢原分享者。 [分享者主页及原视频](https://www.douyin.com/user/MS4wLjABAAAA7HIRAAWacNHZ33zl7eT3pgs-GiVjsf7ZbrnsDDRew_CuPOq8n8IqQj4FDGfrwQ3B?from_tab_name=main&vid=7681150831479033134)

英文配音由 Qwen Voice Design 生成。

## 从源码构建（可选）

直接使用上面的 Windows 安装包即可。要修改或重新打包，请在 Windows x64 上用 PowerShell 7 从仓库根目录运行以下命令。构建使用已验证的 [WebView2 SDK 1.0.3912.50（.nupkg）](https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3912.50/microsoft.web.webview2.1.0.3912.50.nupkg)。

```powershell
$sdk = Join-Path ([IO.Path]::GetTempPath()) 'Microsoft.Web.WebView2.1.0.3912.50.nupkg'
Invoke-WebRequest -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3912.50/microsoft.web.webview2.1.0.3912.50.nupkg' -OutFile $sdk
./launcher/Build.ps1 -SdkPackage $sdk
./launcher/Package.ps1
```

生成的 ZIP 位于 `launcher/release/Codex-Startup-Windows-x64.zip`。正式使用的动画位于 [prototype/v6-voice-preview](prototype/v6-voice-preview/)，其他 [原型](prototype/)、[声音试听](voice-auditions/)和 [启动器说明](launcher/README.md)也随源码提供。

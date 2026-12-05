using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class CodexStartup
{
    private static string tracePath;
    private static int activated;
    private static int shellRequested;

    [DllImport("user32.dll")]
    private static extern bool SetProcessDpiAwarenessContext(IntPtr context);

    [ComImport, Guid("2e941141-7f97-4756-ba1d-9decde894a3d")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IApplicationActivationManager
    {
        [PreserveSig]
        int ActivateApplication(
            [MarshalAs(UnmanagedType.LPWStr)] string appId,
            [MarshalAs(UnmanagedType.LPWStr)] string arguments, uint options, out uint processId);
    }

    [STAThread]
    private static void Main(string[] args)
    {
        bool direct = args.Length > 0 && args[0] == "--direct";
        int option = direct ? 1 : 0;
        if (args.Length == option + 2 && args[option] == "--trace") tracePath = args[option + 1];
        bool first;
        using (var instance = new Mutex(true, @"Local\CodexStartupCompanion", out first))
        {
            if (!first) return;
            try
            {
                SetProcessDpiAwarenessContext(new IntPtr(-4));
                if (direct)
                {
                    var worker = LaunchCodex(new CodexDesktopWindow());
                    if (worker != null) worker.Join();
                    return;
                }
                Application.EnableVisualStyles();
                ShowAnimation();
            }
            catch (Exception error)
            {
                Trace("window-failed " + error.GetType().Name);
            }
            finally
            {
                LaunchCodex(new CodexDesktopWindow());
            }
        }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    private static void ShowAnimation()
    {
        using (var window = new StartupWindow()) Application.Run(window);
    }

    internal static Thread LaunchCodex(CodexDesktopWindow target)
    {
        if (Interlocked.Exchange(ref activated, 1) != 0) return null;
        if (target.Find())
        {
            target.BringForward();
            Trace("existing-window-requested");
            return null;
        }
        var launch = new Thread(delegate()
        {
            try
            {
                if (CodexDesktopWindow.HasRunningAppProcesses())
                {
                    Trace("waiting-for-desktop-exit");
                    var waiting = Stopwatch.StartNew();
                    while (CodexDesktopWindow.HasRunningAppProcesses() && waiting.Elapsed.TotalSeconds < 12)
                        Thread.Sleep(150);
                    Trace(CodexDesktopWindow.HasRunningAppProcesses() ? "desktop-exit-timeout" : "desktop-exit-observed");
                }
                var clsid = new Guid("45ba127d-10a8-46ea-8ab7-56ea9078943c");
                var manager = (IApplicationActivationManager)Activator.CreateInstance(Type.GetTypeFromCLSID(clsid));
                uint processId;
                Marshal.ThrowExceptionForHR(manager.ActivateApplication(CodexDesktopWindow.AppId, null, 0, out processId));
                Trace("activation-requested " + processId);
            }
            catch (Exception error)
            {
                Trace("activation-fallback " + error.GetType().Name);
                OpenFromShell();
            }
        });
        launch.SetApartmentState(ApartmentState.STA);
        launch.Start();
        return launch;
    }

    internal static void OpenFromShell()
    {
        if (Interlocked.Exchange(ref shellRequested, 1) != 0) return;
        try
        {
            var explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
            Process.Start(new ProcessStartInfo(explorer, @"shell:AppsFolder\" + CodexDesktopWindow.AppId) { UseShellExecute = false });
            Trace("shell-activation-requested");
        }
        catch (Exception error)
        {
            Trace("activation-failed " + error.GetType().Name);
        }
    }

    internal static void Trace(string message)
    {
        if (tracePath == null) return;
        try { File.AppendAllText(tracePath, DateTimeOffset.Now.ToString("O") + " " + message + Environment.NewLine); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }
}

internal sealed class StartupWindow : Form
{
    private const string Host = "codex-startup.local";
    private const string Page = "https://" + Host + "/v6-voice-preview/index.html?desktop";
    private readonly CodexDesktopWindow target = new CodexDesktopWindow();
    private readonly WebView2 view = new WebView2();
    private readonly System.Windows.Forms.Timer deadline = new System.Windows.Forms.Timer { Interval = 24000 };
    private readonly System.Windows.Forms.Timer observe = new System.Windows.Forms.Timer { Interval = 16 };
    private readonly System.Windows.Forms.Timer fade = new System.Windows.Forms.Timer { Interval = 16 };
    private readonly Stopwatch transition = new Stopwatch();
    private readonly Stopwatch backdropExit = new Stopwatch();
    private bool closing;
    private bool pagePrepared;
    private bool targetAligned;
    private bool playbackStarted;
    private bool foregroundReported;
    private bool handoffRequested;
    private uint inputAtHandoff;

    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
    private static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongW")]
    private static extern int SetWindowLong(IntPtr window, int index, int value);
    [DllImport("user32.dll")]
    private static extern bool GetLastInputInfo(ref LastInput input);

    [StructLayout(LayoutKind.Sequential)]
    private struct LastInput
    {
        internal uint Size, Tick;
    }

    private static uint LastInputTick()
    {
        var input = new LastInput { Size = (uint)Marshal.SizeOf(typeof(LastInput)) };
        return GetLastInputInfo(ref input) ? input.Tick : 0;
    }

    internal StartupWindow()
    {
        Text = "Codex 启动动画";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        Opacity = 0;
        ShowInTaskbar = false;
        TopMost = true;
        KeyPreview = true;
        BackColor = Color.FromArgb(2, 5, 11);

        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        Controls.Add(view);
        var skip = new Button
        {
            Text = "跳过", Width = 124, Height = 50,
            Left = ClientSize.Width - 149, Top = 25,
            Anchor = AnchorStyles.Top | AnchorStyles.Right,
            Font = new Font("Microsoft YaHei UI", 12, FontStyle.Bold),
            FlatStyle = FlatStyle.Flat, ForeColor = Color.FromArgb(229, 244, 255),
            BackColor = Color.FromArgb(13, 26, 39), UseVisualStyleBackColor = false
        };
        skip.FlatAppearance.BorderColor = Color.FromArgb(72, 109, 134);
        skip.FlatAppearance.MouseOverBackColor = Color.FromArgb(25, 52, 74);
        skip.FlatAppearance.MouseDownBackColor = Color.FromArgb(31, 65, 91);
        skip.Click += delegate { End("skipped"); };
        Controls.Add(skip);
        skip.BringToFront();
        KeyDown += delegate(object sender, KeyEventArgs e)
        {
            if (e.KeyCode == Keys.Escape) End("skipped");
        };
        deadline.Tick += delegate { End("deadline"); };
        observe.Tick += delegate { ObserveTarget(); };
        fade.Tick += delegate { RevealCodex(); };
    }

    protected override bool ShowWithoutActivation { get { return true; } }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        deadline.Start();
        try
        {
            CodexStartup.LaunchCodex(target);
            var targetBounds = WaitForTargetBounds();
            var state = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                     "CodexStartupCompanion", "webview");
            var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
            var environment = await CoreWebView2Environment.CreateAsync(null, state, options);
            if (closing) return;
            await view.EnsureCoreWebView2Async(environment);
            if (closing) return;
            var browser = view.CoreWebView2;
            browser.Settings.AreDevToolsEnabled = false;
            browser.Settings.AreDefaultContextMenusEnabled = false;
            browser.Settings.AreBrowserAcceleratorKeysEnabled = false;
            browser.Settings.AreHostObjectsAllowed = false;
            browser.SetVirtualHostNameToFolderMapping(Host, Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "content"),
                                                       CoreWebView2HostResourceAccessKind.Deny);
            browser.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs request)
            {
                request.Cancel = request.Uri != Page;
            };
            browser.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs request)
            {
                request.Handled = true;
            };
            browser.NavigationCompleted += delegate(object sender, CoreWebView2NavigationCompletedEventArgs result)
            {
                if (!result.IsSuccess) End("navigation-failed " + result.WebErrorStatus);
            };
            browser.ProcessFailed += delegate { End("webview-failed"); };
            browser.WebMessageReceived += Receive;
            CodexStartup.Trace("navigation-started");
            browser.Navigate(Page);
            var bounds = await targetBounds;
            if (closing) return;
            Bounds = bounds;
            CodexStartup.Trace("initial-bounds " + bounds);
            targetAligned = true;
            observe.Start();
            ObserveTarget();
            StartPlaybackIfReady();
        }
        catch (Exception error)
        {
            End("load-failed " + error.GetType().Name);
        }
    }

    private async Task<Rectangle> WaitForTargetBounds()
    {
        // Confirm two matching samples so a window being restored can settle before showing.
        var previous = Rectangle.Empty;
        while (!closing)
        {
            Rectangle bounds;
            if (target.TryGetBounds(out bounds) && bounds == previous)
            {
                target.Bind();
                return bounds;
            }
            previous = bounds;
            await Task.Delay(125);
        }
        return Rectangle.Empty;
    }

    private void StartPlaybackIfReady()
    {
        if (!closing && pagePrepared && targetAligned)
            view.CoreWebView2.PostWebMessageAsString("start-playback");
    }

    private void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (e.Source != Page) return;
        string message = e.TryGetWebMessageAsString();
        switch (message)
        {
            case "prepared":
                if (pagePrepared) break;
                pagePrepared = true;
                CodexStartup.Trace(message);
                StartPlaybackIfReady();
                break;
            case "playing":
            case "playing-silent":
                if (playbackStarted || !targetAligned || !FollowTarget()) break;
                playbackStarted = true;
                Opacity = 1;
                CodexStartup.Trace(message);
                deadline.Stop();
                deadline.Interval = 20000;
                deadline.Start();
                target.BringForward();
                ObserveTarget();
                break;
            case "handoff":
            case "finished":
                if (handoffRequested) break;
                handoffRequested = true;
                CodexStartup.Trace("handoff-requested");
                target.BringForward();
                ObserveTarget();
                break;
            case "load-failed":
            case "skipped":
                End(message);
                break;
        }
    }

    private void ObserveTarget()
    {
        if (closing || transition.IsRunning) return;
        if (!FollowTarget()) return;
        if (!playbackStarted || !target.IsForeground) return;
        if (!foregroundReported)
        {
            foregroundReported = true;
            view.CoreWebView2.PostWebMessageAsString("target-window-ready");
            CodexStartup.Trace("target-foreground");
        }
        if (!handoffRequested) return;
        CodexStartup.Trace("handoff-bounds " + Bounds);
        view.CoreWebView2.PostWebMessageAsString("begin-handoff");
        const int extendedStyle = -20;
        const int passThrough = 0x20;
        const int noActivate = 0x08000000;
        Opacity = .99;
        SetWindowLong(Handle, extendedStyle, GetWindowLong(Handle, extendedStyle) | passThrough | noActivate);
        inputAtHandoff = LastInputTick();
        CodexStartup.Trace("fading-to-target");
        deadline.Stop();
        transition.Start();
        fade.Start();
    }

    private bool FollowTarget()
    {
        Rectangle bounds;
        if (!target.TryGetBounds(out bounds))
        {
            Opacity = 0;
            End("target-window-unavailable");
            return false;
        }
        if (Bounds != bounds)
        {
            Bounds = bounds;
            CodexStartup.Trace("followed-bounds " + bounds);
        }
        return true;
    }

    private void RevealCodex()
    {
        if (!FollowTarget()) return;
        if (!target.IsForeground)
        {
            End("handed-off");
            return;
        }

        const double backdropOpacity = .16;
        double elapsed = transition.Elapsed.TotalMilliseconds;
        if (elapsed < 950)
        {
            double t = elapsed / 950;
            Opacity = backdropOpacity + (1 - backdropOpacity) * (1 - t * t * (3 - 2 * t));
            return;
        }
        if (!backdropExit.IsRunning && (LastInputTick() != inputAtHandoff || elapsed >= 4000))
            backdropExit.Start();
        double exit = backdropExit.Elapsed.TotalMilliseconds / 360;
        if (exit >= 1) End("handed-off");
        else Opacity = backdropOpacity * (1 - exit);
    }

    private void End(string reason)
    {
        if (closing) return;
        if (reason != "handed-off")
        {
            CodexStartup.LaunchCodex(target);
            if (reason == "skipped" || reason == "deadline") target.BringForward();
        }
        CodexStartup.Trace(reason);
        Close();
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        closing = true;
        base.OnFormClosing(e);
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        deadline.Dispose();
        observe.Dispose();
        fade.Dispose();
        base.OnFormClosed(e);
    }
}

using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32.SafeHandles;

internal sealed class CodexDesktopWindow
{
    private const string PackageFamily = "OpenAI.Codex_2p2nqsd0c76g0";
    internal const string AppId = PackageFamily + "!App";
    private IntPtr handle;
    private bool bound;

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")]
    private static extern bool ShowWindowAsync(IntPtr window, int command);
    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr window, out Bounds bounds);
    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")]
    private static extern int GetFrameBounds(IntPtr window, int attribute, out Bounds bounds, int size);
    [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")]
    private static extern int GetWindowFlag(IntPtr window, int attribute, out int value, int size);
    [DllImport("kernel32.dll")]
    private static extern SafeProcessHandle OpenProcess(uint access, bool inherit, int id);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetPackageFamilyName(SafeProcessHandle process, ref int size, StringBuilder name);

    [StructLayout(LayoutKind.Sequential)]
    private struct Bounds
    {
        internal int Left, Top, Right, Bottom;
    }

    internal bool Find()
    {
        if (IsWindow(handle)) return true;
        if (bound) return false;
        handle = FindPackagedWindow("ChatGPT");
        if (handle == IntPtr.Zero) handle = FindPackagedWindow("Codex");
        return handle != IntPtr.Zero;
    }

    internal void Bind() { bound = true; }

    private static IntPtr FindPackagedWindow(string name)
    {
        var processes = Process.GetProcessesByName(name);
        try
        {
            foreach (var process in processes)
            {
                var window = process.MainWindowHandle;
                if (window == IntPtr.Zero) continue;
                if (IsPackagedProcess(process.Id)) return window;
            }
            return IntPtr.Zero;
        }
        finally
        {
            foreach (var process in processes) process.Dispose();
        }
    }

    internal static bool HasRunningAppProcesses()
    {
        var processes = Process.GetProcessesByName("ChatGPT");
        try
        {
            foreach (var process in processes)
            {
                if (IsPackagedProcess(process.Id)) return true;
            }
            return false;
        }
        finally
        {
            foreach (var process in processes) process.Dispose();
        }
    }

    private static bool IsPackagedProcess(int id)
    {
        using (var candidate = OpenProcess(0x1000, false, id))
        {
            int length = 128;
            var family = new StringBuilder(length);
            return !candidate.IsInvalid && GetPackageFamilyName(candidate, ref length, family) == 0
                && family.ToString() == PackageFamily;
        }
    }

    internal bool TryGetBounds(out Rectangle bounds)
    {
        bounds = Rectangle.Empty;
        if (!Find() || !IsWindowVisible(handle) || IsIconic(handle)) return false;
        int cloaked;
        if (GetWindowFlag(handle, 14, out cloaked, sizeof(int)) == 0 && cloaked != 0) return false;
        Bounds frame;
        if (GetFrameBounds(handle, 9, out frame, Marshal.SizeOf(typeof(Bounds))) != 0
            && !GetWindowRect(handle, out frame)) return false;
        bounds = Rectangle.FromLTRB(frame.Left, frame.Top, frame.Right, frame.Bottom);
        return bounds.Width >= 200 && bounds.Height >= 150;
    }

    internal bool IsForeground
    {
        get
        {
            if (handle == IntPtr.Zero) return false;
            uint target, foreground;
            GetWindowThreadProcessId(handle, out target);
            GetWindowThreadProcessId(GetForegroundWindow(), out foreground);
            return target != 0 && target == foreground;
        }
    }

    internal void BringForward()
    {
        if (!Find()) return;
        if (IsIconic(handle)) ShowWindowAsync(handle, 9);
        if (!IsForeground) SetForegroundWindow(handle);
    }
}

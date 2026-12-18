using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Threading;
using System.Security.Cryptography;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Diagnostics;

[assembly: AssemblyTitle("樱花消消乐")]
[assembly: AssemblyDescription("樱花消消乐 · 小萝的樱花小镇")]
[assembly: AssemblyProduct("樱花消消乐")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]
[assembly: AssemblyInformationalVersion("1.0.0")]

namespace SakuraTown {
internal static class Program {
    internal const string Title = "樱花消消乐";
    internal const string Missing = "请先安装或更新 Microsoft Edge WebView2 运行时，再打开游戏。\r\n\r\n可在微软官网下载 WebView2 Evergreen Runtime。";
    private const string Instance = @"Local\SakuraTown.Xiaoluo.Match.v1";
    internal static readonly Assembly Source = typeof(Program).Assembly;

    [STAThread]
    private static void Main() {
        Register();
        try {
            bool first;
            using (Mutex instance = new Mutex(true, Instance, out first)) {
                if (!first) { ActivateOther(); return; }
                try {
                    string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SakuraTown","Xiaoluo");
                    RunGame(home);
                } finally { instance.ReleaseMutex(); }
            }
        } catch (Exception ex) { Notify(ex); }
    }

    internal static void Register() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        AppDomain.CurrentDomain.AssemblyResolve += Resolve;
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    private static void RunGame(string home) {
        using (GameWindow window = new GameWindow(home)) Application.Run(window);
    }

    private static readonly System.Collections.Generic.Dictionary<string,Assembly> managed =
        new System.Collections.Generic.Dictionary<string,Assembly>(StringComparer.Ordinal);
    private static Assembly Resolve(object sender, ResolveEventArgs e) {
        string name = new AssemblyName(e.Name).Name;
        if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
        lock (managed) {
            Assembly value;
            if (!managed.TryGetValue(name, out value)) {
                value = Assembly.Load(Read(name + ".dll"));
                managed.Add(name, value);
            }
            return value;
        }
    }

    internal static byte[] Read(string name) {
        using(Stream s = Source.GetManifestResourceStream(name)) {
            if (s == null) throw new FileNotFoundException(name);
            using(MemoryStream data = new MemoryStream()) {
                s.CopyTo(data);
                return data.ToArray();
            }
        }
    }

    internal static string PrepareLoader(string home) {
        string arch = IntPtr.Size == 4 ? "x86" : "x64";
        if (IntPtr.Size == 8) {
            ushort proc, native;
            try {
                if (IsWow64Process2(GetCurrentProcess(), out proc, out native) &&
                    ((proc == 0 && native == 0xaa64) || proc == 0xaa64)) arch = "arm64";
            } catch (EntryPointNotFoundException) {}
        }
        byte[] loader = Read("loader-" + arch);
        string digest;
        using (SHA256 h = SHA256.Create()) digest = BitConverter.ToString(h.ComputeHash(loader)).Replace("-","");
        string folder = Path.Combine(home, "runtime", arch + "-" + digest.Substring(0,16));
        Directory.CreateDirectory(folder);
        string file = Path.Combine(folder,"WebView2Loader.dll");
        bool valid = false;
        if (File.Exists(file) && new FileInfo(file).Length == loader.Length) {
            using (SHA256 h = SHA256.Create()) using (Stream stream = File.OpenRead(file)) {
                valid = digest == BitConverter.ToString(h.ComputeHash(stream)).Replace("-","");
            }
        }
        if(!valid) {
            string temp = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
            File.WriteAllBytes(temp, loader);
            if (File.Exists(file)) File.Replace(temp, file, null);
            else File.Move(temp,file);
        }
        return folder;
    }

    internal static void Notify(Exception error) {
        string detail = error.GetBaseException().Message;
        string message = error is UnauthorizedAccessException ?
            "无法写入本机的游戏存档目录。请检查当前用户的文件夹权限。" :
            "小镇暂时没有打开。\r\n" + Missing;
        MessageBox.Show(message + "\r\n\r\n" + detail, Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    [DllImport("kernel32.dll")] private static extern IntPtr GetCurrentProcess();
    [DllImport("kernel32.dll")] private static extern bool IsWow64Process2(IntPtr handle, out ushort process, out ushort native);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr handle);
    [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr handle, int cmd);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr handle);
    private static void ActivateOther() {
        using(Process current = Process.GetCurrentProcess()) {
            foreach(Process p in Process.GetProcessesByName(current.ProcessName)) {
                using(p) try {
                    if (p.Id == current.Id || p.SessionId != current.SessionId || p.MainWindowTitle != Title) continue;
                    IntPtr h = p.MainWindowHandle;
                    if (h == IntPtr.Zero) continue;
                    if (IsIconic(h)) ShowWindowAsync(h,9);
                    SetForegroundWindow(h);
                    return;
                } catch (InvalidOperationException) {}
            }
        }
    }
}
}

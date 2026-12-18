using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace SakuraTown {
internal sealed class GameWindow : Form {
    private const string Address = "https://sakura-game.invalid/index.html";
    private readonly string home;
    private readonly byte[] html;
    private readonly WebView2 browser;
    private readonly PictureBox splash;
    private bool ready, full, closing, failed, retried;
    private Rectangle savedBounds;
    private FormWindowState savedState;
    private CoreWebView2 core;
    private CoreWebView2Environment engine;
    private readonly Icon gameIcon;

    internal GameWindow(string dataFolder) {
        home = dataFolder;
        Text = Program.Title;
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.FromArgb(255,235,240);
        using (MemoryStream s = new MemoryStream(Program.Read("icon"))) gameIcon = new Icon(s, 64,64);
        Icon = gameIcon;
        Rectangle screen = Screen.FromPoint(Cursor.Position).WorkingArea;
        float dpi = 1;
        using (Graphics g = Graphics.FromHwnd(IntPtr.Zero)) dpi = g.DpiX / 96f;
        MinimumSize = new Size(360,340);
        int h = Math.Min((int)(844*dpi), (int)(screen.Height*.88));
        int w = Math.Min((int)(h*1.56), (int)(screen.Width*.92));
        Size = new Size(w,h);
        if(screen.Width<1100 || screen.Height<720) WindowState = FormWindowState.Maximized;
        html = Program.Read("game");
        browser = new WebView2();
        browser.Dock = DockStyle.Fill;
        browser.DefaultBackgroundColor = BackColor;
        browser.AllowExternalDrop = false;
        Controls.Add(browser);
        splash = new PictureBox();
        splash.Dock=DockStyle.Fill;
        splash.BackColor=BackColor;
        splash.SizeMode=PictureBoxSizeMode.CenterImage;
        using (MemoryStream s = new MemoryStream(Program.Read("icon")))
            using(Icon big = new Icon(s,128,128)) splash.Image=big.ToBitmap();
        Controls.Add(splash);
        splash.BringToFront();
        Shown += Start;
        Resize += delegate { Sync(); };
        FormClosing += delegate { closing = true; ready = false; };
    }

    private async void Start(object sender, EventArgs e) {
        try {
            string path = Program.PrepareLoader(home);
            CoreWebView2Environment.SetLoaderDllFolderPath(path);
            engine = await CoreWebView2Environment.CreateAsync(null, Path.Combine(home, "Save"), null);
            if (closing || IsDisposed) return;
            await browser.EnsureCoreWebView2Async(engine);
            if (closing || IsDisposed) return;
            core = browser.CoreWebView2;
            CoreWebView2Settings s = core.Settings;
            s.IsScriptEnabled = s.IsWebMessageEnabled = true;
            s.IsStatusBarEnabled = s.AreDevToolsEnabled = s.AreDefaultContextMenusEnabled = false;
            s.IsZoomControlEnabled = false;
            s.AreHostObjectsAllowed = false;
            s.AreDefaultScriptDialogsEnabled = false;
            try {
                s.AreBrowserAcceleratorKeysEnabled = false;
                s.IsPinchZoomEnabled = false;
                s.IsSwipeNavigationEnabled = false;
                s.IsGeneralAutofillEnabled = false;
                s.IsPasswordAutosaveEnabled = false;
            } catch (NotImplementedException) {}
            core.Settings.IsBuiltInErrorPageEnabled = false;
            core.NavigationStarting += delegate(object o, CoreWebView2NavigationStartingEventArgs a) {
                if (a.Uri != Address) a.Cancel = true;
            };
            core.NewWindowRequested += delegate(object o, CoreWebView2NewWindowRequestedEventArgs a) { a.Handled = true; };
            core.PermissionRequested += delegate(object o, CoreWebView2PermissionRequestedEventArgs a) {
                a.State = CoreWebView2PermissionState.Deny;
            };
            core.WebMessageReceived += Message;
            core.ProcessFailed += ProcessFailed;
            core.NavigationCompleted += Navigated;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += LocalAsset;
            core.Navigate(Address);
        } catch(Exception error) { Fail(error); }
    }

    private void LocalAsset(object sender, CoreWebView2WebResourceRequestedEventArgs e) {
        if (e.Request.Uri == Address && e.Request.Method=="GET") {
            string headers = "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\n" +
                "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n";
            e.Response = engine.CreateWebResourceResponse(new MemoryStream(html, false), 200, "OK", headers);
        } else {
            e.Response = engine.CreateWebResourceResponse(new MemoryStream(new byte[0]), 404, "Not Found", "Content-Type: text/plain\r\n");
        }
    }

    private async void Navigated(object sender, CoreWebView2NavigationCompletedEventArgs e) {
        try {
            if (closing || IsDisposed) return;
            if (!e.IsSuccess) throw new InvalidOperationException("游戏载入失败 " + e.WebErrorStatus);
            for (int i = 0; i < 200; i++) {
                if(closing || IsDisposed) return;
                string status=await core.ExecuteScriptAsync("document.documentElement.classList.contains('ready') && !!window.sakuraDesktop");
                if(status=="true") {
                    ready=true;
                    splash.Visible=false;
                    browser.Focus();
                    Sync();
                    return;
                }
                await Task.Delay(50);
            }
            throw new InvalidOperationException("游戏画面载入超时。");
        } catch(Exception error) { Fail(error); }
    }
    private void Message(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
        if (closing || !ready || e.Source!=Address) return;
        string action = e.TryGetWebMessageAsString();
        if (action=="fullscreen") Fullscreen(!full);
        if (action=="windowed") Fullscreen(false);
    }
    private void Fullscreen(bool value) {
        if (value==full) return;
        full=value;
        SuspendLayout();
        if (value) {
            savedState = WindowState;
            savedBounds = savedState==FormWindowState.Normal ? Bounds : RestoreBounds;
            Rectangle area = Screen.FromControl(this).Bounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = area;
        } else {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = savedBounds;
            WindowState = savedState;
        }
        ResumeLayout(true);
        browser.Focus();
        Sync();
    }
    private async void Sync() {
        if (!ready || closing || IsDisposed) return;
        bool minimized = WindowState==FormWindowState.Minimized;
        string command="window.sakuraMax=" + (full?"true":"false") + ";";
        command += "if(window.sakuraPaused!==" + (minimized?"true":"false") + ")window.sakuraPause(" + (minimized?"true":"false") + ");";
        command += "var f=document.getElementById('fullscreen');if(f)f.textContent=window.sakuraMax?'退出全屏':'进入全屏';";
        try {
            await core.ExecuteScriptAsync(command);
        } catch (InvalidOperationException) {} catch (COMException) {}
    }
    private void ProcessFailed(object sender, CoreWebView2ProcessFailedEventArgs e) {
        if (closing || IsDisposed) return;
        if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited && !retried) {
            retried=true;ready=false;
            BeginInvoke(new Action(delegate {if (!closing && !IsDisposed) {splash.Visible=true;core.Reload();}}));
        } else if (e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                  e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited) {
            Fail(new InvalidOperationException("画面进程已退出，请重新打开游戏。"));
        }
    }
    private void Fail(Exception ex) {
        if (closing || IsDisposed || failed) return;
        failed=true;
        BeginInvoke(new Action(delegate {
            if (closing || IsDisposed) return;
            Program.Notify(ex);
            Close();
        }));
    }
    protected override void Dispose(bool disposing) {
        if(disposing && !IsDisposed) {
            closing=true;
            ready=false;
            if(splash!=null && splash.Image!=null) {splash.Image.Dispose();splash.Image=null;}
            if(gameIcon!=null)gameIcon.Dispose();
        }
        base.Dispose(disposing);
    }
}
}

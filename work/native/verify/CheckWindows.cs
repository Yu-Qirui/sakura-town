using System;
using System.IO;
using System.Windows.Forms;
using System.Drawing;
using System.Reflection;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Linq;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using System.Runtime.InteropServices;

internal static class CheckWindows {
    static Assembly app;
    static Form window;
    static object core;
    static string folder;
    static bool relaunch;
    static bool ok = false;
    static BindingFlags fields=BindingFlags.Instance|BindingFlags.NonPublic|BindingFlags.Public;
    static object Value(string name) {return window.GetType().GetField(name, fields).GetValue(window);}
    static readonly JavaScriptSerializer json = new JavaScriptSerializer();
    static string get = "JSON.parse(localStorage.getItem('pocket.match.v3'))";
    static string rootDir;
    [STAThread]
    public static int Main(string[] args) {
        try {
            Console.OutputEncoding = Encoding.UTF8;
            rootDir = Path.GetFullPath("verify");
            folder = Path.Combine(rootDir,args[0]);
            relaunch = args.Length>1 && args[1]=="resume";
            app=Assembly.LoadFrom(Path.GetFullPath(args.Length>2?args[2]:"../../outputs/樱花消消乐.exe"));
            Type p=app.GetType("SakuraTown.Program", true);
            AppDomain.CurrentDomain.FirstChanceException += delegate(object o,System.Runtime.ExceptionServices.FirstChanceExceptionEventArgs ex) {
                if(ex.Exception is FileNotFoundException && ex.Exception.Message.Contains(".resources"))return;
                Console.WriteLine("diagnostic "+ex.Exception);
            };
            var watchdog=new System.Threading.Timer(delegate {Console.Error.WriteLine("Test timeout"); Environment.Exit(4);},null,55000,-1);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
            Console.WriteLine("Loading " + app.Location + " " + app.GetName().Version);
            p.GetMethod("Register",BindingFlags.NonPublic|BindingFlags.Static).Invoke(null,null);
            Console.WriteLine("registered");window=(Form)Activator.CreateInstance(app.GetType("SakuraTown.GameWindow",true),fields,null,new object[]{folder},null);
            Console.WriteLine("constructed");window.StartPosition=FormStartPosition.Manual;
            window.WindowState=FormWindowState.Normal;
            window.ShowInTaskbar=false;
            window.Location=new Point(-7500,0);
            window.ClientSize=new Size(1184,760);
            window.Shown += Run;
            Console.WriteLine("starting UI");Application.Run(window);GC.KeepAlive(watchdog);
            Console.WriteLine(ok ? "PASS" : "FAIL");
            return ok?0:1;
        }catch(Exception e){Console.Error.WriteLine(e);return 1;}
    }
    static async Task<string> Script(string s) {
        return await (Task<string>)core.GetType().GetMethod("ExecuteScriptAsync",new Type[]{typeof(string)}).Invoke(core,new object[]{s});
    }
    static async Task<string> Dev(string cmd,object args) {
        return await (Task<string>)core.GetType().GetMethod("CallDevToolsProtocolMethodAsync").Invoke(core,new object[]{cmd,json.Serialize(args)});
    }
    static async Task Wait(string s,int n) {
        for(int i=0;i<n;i++) {
            if(await Script("!!("+s+")")=="true") return;
            await Task.Delay(100);
        }
        throw new Exception("Timeout: " + s + " data " + await Script("[innerWidth,innerHeight,document.hidden,window.sakuraPaused,document.getElementById('points').dataset.value]"));
    }
    static async Task Snapshot(string n) {
        string encoded=await Dev("Page.captureScreenshot",new {format="png",fromSurface=true});
        string data=json.Deserialize<Dictionary<string,string>>(encoded)["data"];
        File.WriteAllBytes(Path.Combine(rootDir,"windows-"+n+".png"),Convert.FromBase64String(data));
    }
    static async Task Mouse(string type,double[] p,int pressed) {
        await Dev("Input.dispatchMouseEvent",new {type=type,x=p[0],y=p[1],button="left",buttons=pressed,clickCount=1});
    }
    static async Task<double[]> XY(string selector,double u,double v) {
        string js="(()=>{const b=document.querySelector("+json.Serialize(selector)+").getBoundingClientRect();return [b.x+b.width*"+json.Serialize(u)+",b.y+b.height*"+json.Serialize(v)+"]})()";
        return json.Deserialize<double[]>(await Script(js));
    }
    static async Task Click(string selector,double x=.5,double y=.5) {
        double[] pt=await XY(selector,x,y);
        await Mouse("mouseMoved",pt,0);
        await Mouse("mousePressed",pt,1);
        await Mouse("mouseReleased",pt,0);
        await Task.Delay(170);
    }
    static async Task Key(string k,int code) {
        await Dev("Input.dispatchKeyEvent",new {type="rawKeyDown",key=k,code=k,windowsVirtualKeyCode=code});
        await Dev("Input.dispatchKeyEvent",new {type="keyUp",key=k,code=k,windowsVirtualKeyCode=code});
        await Task.Delay(160);
    }
    static async void Run(object sender,EventArgs e) {
        try {
            Console.WriteLine("shown");for(int i=0;i<200 && !(bool)Value("ready") && !(bool)Value("failed");i++)await Task.Delay(100);
            if(!(bool)Value("ready")) throw new Exception("WebView2 initialization did not complete");
            core=Value("core");
            string status=await Script("[location.href,!!window.sakuraDesktop,!!window.sakuraAndroid,innerWidth,innerHeight,devicePixelRatio,document.hidden,window.sakuraPaused,document.getElementById('board').width,document.querySelector('#points').dataset.value]");
            Console.WriteLine("Game ready " + status);
            await Task.Delay(400);
            if(relaunch) {
                await Wait(get+".tap.score===1180&&"+get+".swap.score===2230&&"+get+".mode==='tap'&&"+get+".settings.shake===false",20);
                await Snapshot("restored");
                await Click("#swap");
                await Wait("document.querySelector('#points').dataset.value==='002230'",20);
                Console.WriteLine("Both saved games, preferred mode and settings restored.");
            } else {
                await Wait(get+".swap.moves===0",25);
                await Snapshot("opening");
                double[] p=await XY("#board",3.5/8,3.5/8);
                double[] q=await XY("#board",4.5/8,3.5/8);
                await Mouse("mousePressed",p,1);await Mouse("mouseMoved",q,1);await Mouse("mouseReleased",q,0);
                await Wait(get+".swap.score===1125 && "+get+".swap.best===4",25);
                await Task.Delay(540);await Snapshot("combo");
                await Wait("document.querySelector('#points').dataset.value==='001125'",160);
                await Task.Delay(650);
                Console.WriteLine("Mouse swap, 4-chain, score 1125, energy 70.");
                await Click("#record");await Wait("document.querySelector('#replay')!==null",20);
                await Click("#replay");await Wait("!document.querySelector('#replayBar').hidden",20);
                await Key("Escape",27);await Wait("document.querySelector('#replayBar').hidden",20);
                await Click("#fever");await Wait(get+".swap.score===2230",20);
                await Click("#tap");await Wait(get+".mode==='tap'",25);
                await Click("#board",3.5/8,4.5/8);
                await Wait(get+".tap.score===1180",30);
                await Wait("document.querySelector('#points').dataset.value==='001180'",160);
                Console.WriteLine("Replay, Escape, blossom burst, tap mode 1180.");
                await Click("#settings");await Wait("document.getElementById('fullscreen')!==null",25);
                if(await Script(get+".settings.shake")=="true")await Click("[data-setting=shake]");
                await Snapshot("settings");
                await Click("#fullscreen");await Wait("window.sakuraMax===true",25);
                if (window.FormBorderStyle!=FormBorderStyle.None) throw new Exception("Fullscreen window style");
                await Task.Delay(400);
                Console.WriteLine("Fullscreen " + window.Bounds);
                await Key("Escape",27);await Wait("window.sakuraMax===false",25);
                Console.WriteLine("Restored " + window.Bounds);
                await Key("F11",122);await Wait("window.sakuraMax===true",25);
                await Key("F11",122);await Wait("window.sakuraMax===false",25);
                window.WindowState=FormWindowState.Minimized;await Task.Delay(480);
                await Wait("window.sakuraPaused===true",20);
                window.WindowState=FormWindowState.Normal;await Wait("!window.sakuraPaused",30);
                window.ClientSize=new Size(450,815);await Task.Delay(450);
                await Snapshot("narrow");
                Console.WriteLine("Fullscreen, Escape, F11, pause, resize passed.");
            }
            ok=true;
        } catch(Exception error) {Console.Error.WriteLine(error); }
        finally {window.Close();}
    }
}

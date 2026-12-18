using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Windows.Forms;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;

[assembly:AssemblyTitle("樱花消消乐 · 手机扫码")]
[assembly:AssemblyDescription("把内置的樱花消消乐分享给同一局域网中的手机")]
[assembly:AssemblyProduct("樱花消消乐")]
[assembly:AssemblyVersion("1.0.0.0")]

namespace Sakura {
    static class Program {
        [STAThread] static void Main(){
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try{Application.Run(new ScanWindow());}
            catch(Exception exc){MessageBox.Show("暂时无法打开扫码版。仍可直接用浏览器打开游戏文件。\n"+exc.Message,"樱花消消乐");}
        }
    }
    internal sealed class ScanWindow:Form {
        readonly Color ink=Color.FromArgb(83,45,72),rose=Color.FromArgb(215,55,104),cream=Color.FromArgb(255,248,232);
        readonly Bitmap town,luo,title;
        readonly byte[] game;
        readonly float scale;
        readonly ComboBox addresses=new ComboBox();
        readonly Button refresh=new Button(),copy=new Button(),done=new Button();
        readonly Timer timer=new Timer();
        LanGame server;SakuraQr qr;
        string url="",failure="";
        int loaded;
        double copySeconds;
        bool refreshing=false;
        int Px(double n){return (int)Math.Round(n*scale);}
        Rectangle R(double x,double y,double w,double h){return new Rectangle(Px(x),Px(y),Px(w),Px(h));}
        static Bitmap ImageFrom(string key){
            using(var stream=new MemoryStream(LanGame.Resource(key)))
            using(Image original=Image.FromStream(stream))return new Bitmap(original);
        }
        public ScanWindow(){
            DoubleBuffered=true;
            AutoScaleMode=AutoScaleMode.None;
            Text="樱花消消乐  ·  手机扫码";
            BackColor=cream;Font=new Font("Microsoft YaHei UI",10);
            StartPosition=FormStartPosition.CenterScreen;MaximizeBox=false;
            FormBorderStyle=FormBorderStyle.FixedSingle;
            using(Graphics g=CreateGraphics()){
                var area=Screen.FromControl(this).WorkingArea;
                scale=(float)Math.Min(Math.Max(1,g.DpiX/96.0),Math.Min((area.Height-64)/647.0,(area.Width-22)/456.0));
            }
            ClientSize=new Size(Px(456),Px(647));
            Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            title=ImageFrom("title");town=ImageFrom("town");luo=ImageFrom("luo");
            game=LanGame.Resource("game");
            addresses.Bounds=R(27,480,302,37);
            addresses.DropDownStyle=ComboBoxStyle.DropDownList;
            addresses.FlatStyle=FlatStyle.Flat;
            addresses.DropDownWidth=Px(385);
            addresses.Font=new Font("Microsoft YaHei UI",Px(14),FontStyle.Regular,GraphicsUnit.Pixel);
            addresses.ForeColor=ink;addresses.BackColor=Color.White;
            addresses.SelectedIndexChanged+=(s,e)=>{if(!refreshing)StartLan();};
            addresses.AccessibleName="选择电脑连接的局域网";
            Controls.Add(addresses);
            AddButton(refresh,337,475,92,38,"刷新网络",false);
            AddButton(copy,27,532,194,46,"复制地址",false);
            AddButton(done,234,532,195,46,"停止并关闭",true);
            done.Click+=(s,e)=>Close();
            refresh.Click+=(s,e)=>RefreshNetworks();
            copy.Click+=(s,e)=>{
                if(server==null)return;
                try{Clipboard.SetText(server.Url);copy.Text="已经复制";}
                catch(ExternalException){copy.Text="请再试一次";}
                copySeconds=2.1;
            };
            FormClosing+=(s,e)=>{timer.Stop();Stop();};
            timer.Interval=350;
            timer.Tick+=(s,e)=>{
                if(copySeconds>0){
                    copySeconds-=.35;
                    if(copySeconds<=0)copy.Text="复制地址";
                }
                if(server!=null&&loaded!=server.Loads){loaded=server.Loads;Invalidate(R(0,399,456,43));}
            };
            Shown+=(s,e)=>{RefreshNetworks();timer.Start();};
        }
        void AddButton(Button b,int x,int y,int w,int h,string text,bool primary){
            b.Text=text;b.Bounds=R(x,y,w,h);
            b.Font=new Font("Microsoft YaHei UI",Px(primary||h>40?16:13),FontStyle.Bold,GraphicsUnit.Pixel);
            b.FlatStyle=FlatStyle.Flat;
            b.FlatAppearance.BorderSize=Math.Max(1,Px(2));b.FlatAppearance.BorderColor=ink;
            b.BackColor=primary?Color.FromArgb(239,91,132):Color.FromArgb(255,224,217);
            b.ForeColor=primary?Color.White:ink;b.Cursor=Cursors.Hand;
            Controls.Add(b);
        }
        void Stop(){
            if(server!=null)server.Dispose();
            server=null;qr=null;url="";loaded=0;copy.Text="复制地址";copy.Enabled=false;
        }
        void RefreshNetworks(){
            refreshing=true;
            Stop();addresses.Items.Clear();
            try{
                var adapters=Adapter.Find();
                foreach(var adapter in adapters)addresses.Items.Add(adapter);
            }catch(Exception){failure="暂时无法读取电脑的网络连接";}
            addresses.Enabled=addresses.Items.Count>0;
            if(addresses.Items.Count>0)addresses.SelectedIndex=0;
            refreshing=false;StartLan();
        }
        void StartLan(){
            Stop();
            failure="连接家里的 Wi-Fi 后，点击“刷新网络”";
            var network=addresses.SelectedItem as Adapter;
            if(network!=null){
                try{
                    server=new LanGame(network,game);
                    url=server.Url;qr=new SakuraQr(url);copy.Enabled=true;
                }catch(Exception){
                    Stop();
                    failure="这个网络暂时不可用，请换一个连接";
                }
            }
            Invalidate();
        }
        void TextAt(Graphics g,string text,int y,int h,int size,Color color,bool bold){
            using(var f=new Font("Microsoft YaHei UI",Px(size),bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel)){
                TextRenderer.DrawText(g,text,f,R(9,y,438,h),color,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix|TextFormatFlags.NoPadding);
            }
        }
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;g.Clear(cream);
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;g.PixelOffsetMode=PixelOffsetMode.Half;
            g.DrawImage(town,R(0,0,456,106),new Rectangle(0,322,town.Width,524),GraphicsUnit.Pixel);
            g.DrawImage(luo,R(337,5,103,103),new Rectangle(627,0,627,626),GraphicsUnit.Pixel);
            g.InterpolationMode=InterpolationMode.NearestNeighbor;
            g.DrawImage(title,R(31,14,303,76),new Rectangle(0,0,title.Width,title.Height),GraphicsUnit.Pixel);
            using(var dark=new SolidBrush(ink))g.FillRectangle(dark,R(0,105,456,3));
            TextAt(g,"手机连上同一个 Wi-Fi，用相机扫码",115,37,19,ink,true);
            if(qr!=null){
                int unit=Math.Max(3,(int)(Px(247)/37));
                int side=37*unit,cx=Px(228),cy=Px(276);
                using(var outline=new Pen(ink,Math.Max(1,Px(2))))g.DrawRectangle(outline,cx-side/2-3,cy-side/2-3,side+6,side+6);
                qr.Draw(g,cx,cy,unit);
                TextAt(g,loaded>0?"已发送游戏，载入后可以关闭此窗口":"等待扫码中，关掉窗口即可停止分享",401,34,16,rose,true);
                TextAt(g,url,436,25,14,ink,false);
            }else{
                g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                g.DrawImage(luo,R(139,174,178,178),new Rectangle(627,627,627,627),GraphicsUnit.Pixel);
                TextAt(g,"没有找到可用的局域网",366,38,19,rose,true);
                TextAt(g,failure,410,36,16,ink,false);
            }
            TextAt(g,"只向同一局域网提供游戏。若手机无法打开，",588,24,13,ink,false);
            TextAt(g,"检查网络选择和专用网络的防火墙提示。",612,24,13,ink,false);
        }
#if LOCAL_TEST
        internal void DrawSample(string file,string sample){
            using(var bmp=new Bitmap(ClientSize.Width,ClientSize.Height)){
                if(sample!=null){
                    url=sample;qr=new SakuraQr(url);copy.Enabled=true;refreshing=true;
                    addresses.Items.Add("Wi-Fi  ·  192.168.100.225");addresses.SelectedIndex=0;
                }else failure="连接家里的 Wi-Fi 后，点击“刷新网络”";
                using(Graphics g=Graphics.FromImage(bmp)){
                    OnPaint(new PaintEventArgs(g,ClientRectangle));
                    foreach(Control control in Controls){
                        var h=control.Handle;
                        using(Bitmap child=new Bitmap(control.Width,control.Height)){
                            control.DrawToBitmap(child,new Rectangle(Point.Empty,control.Size));
                            g.DrawImageUnscaled(child,control.Location);
                        }
                    }
                }
                bmp.Save(file);
            }
        }
#endif
    }
}

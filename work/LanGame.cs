using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

namespace Sakura {
    internal sealed class Adapter {
        public IPAddress Address,Mask;
        public string Name;
        public int Priority;
        public override string ToString(){return Name+"  ·  "+Address;}
        public static bool PrivateV4(IPAddress ip){
            if(ip==null||ip.AddressFamily!=AddressFamily.InterNetwork)return false;
            byte[] a=ip.GetAddressBytes();
            return a[0]==10 || a[0]==192&&a[1]==168 || a[0]==172&&a[1]>=16&&a[1]<=31;
        }
        public bool IsOnLan(IPAddress ip){
            if(ip==null||ip.AddressFamily!=AddressFamily.InterNetwork)return false;
#if LOCAL_TEST
            if(IPAddress.IsLoopback(Address))return IPAddress.IsLoopback(ip);
#endif
            if(!PrivateV4(ip))return false;
            byte[] local=Address.GetAddressBytes(),remote=ip.GetAddressBytes(),mask=Mask.GetAddressBytes();
            for(int i=0;i<4;i++)if((local[i]&mask[i])!=(remote[i]&mask[i]))return false;
            return true;
        }
        public static List<Adapter> Find(){
            var set=new List<Adapter>();
            foreach(NetworkInterface adapter in NetworkInterface.GetAllNetworkInterfaces()){
                if(adapter.OperationalStatus!=OperationalStatus.Up)continue;
                var kind=adapter.NetworkInterfaceType;
                if(kind==NetworkInterfaceType.Loopback||kind==NetworkInterfaceType.Tunnel)continue;
                try{
                    IPInterfaceProperties props=adapter.GetIPProperties();
                    bool gateway=false;
                    foreach(GatewayIPAddressInformation gw in props.GatewayAddresses)
                        if(gw.Address.AddressFamily==AddressFamily.InterNetwork&&!gw.Address.Equals(IPAddress.Any))gateway=true;
                    foreach(UnicastIPAddressInformation u in props.UnicastAddresses){
                        if(!PrivateV4(u.Address)||u.IPv4Mask==null||u.IPv4Mask.Equals(IPAddress.Any))continue;
                        int priority=(gateway?90:0)+(kind==NetworkInterfaceType.Wireless80211?50:kind==NetworkInterfaceType.Ethernet?20:0);
                        set.Add(new Adapter{Address=u.Address,Mask=u.IPv4Mask,Name=adapter.Name,Priority=priority});
                    }
                }catch(NetworkInformationException){}catch(NotImplementedException){}
            }
            set.Sort((x,y)=>y.Priority.CompareTo(x.Priority));
            return set;
        }
    }
    internal sealed class LanGame:IDisposable {
        public const int FirstPort=17328;
        readonly Adapter adapter;
        readonly TcpListener listener;
        readonly byte[] game,header;
        readonly string target,host;
        public readonly string Url;
        readonly Thread accept;
        volatile bool closed;
        int active,loads;
        public int Loads{get{return Thread.VolatileRead(ref loads);}}
        public static byte[] Resource(string name){
            using(var source=Assembly.GetExecutingAssembly().GetManifestResourceStream(name)){
                if(source==null)throw new FileNotFoundException(name);
                using(var buffer=new MemoryStream()){
                    source.CopyTo(buffer);return buffer.ToArray();
                }
            }
        }
        public LanGame(Adapter network,byte[] html){
            if(!network.IsOnLan(network.Address))throw new ArgumentException("LAN only");
            adapter=network;
            game=html;
            header=Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: "+html.Length+
                "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n"+
                "Content-Security-Policy: default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\r\n"+
                "Connection: close\r\n\r\n");
            byte[] tag=new byte[6];
            using(var rng=RandomNumberGenerator.Create())rng.GetBytes(tag);
            target="/"+BitConverter.ToString(tag).Replace("-","").ToLowerInvariant();
            for(int port=FirstPort;port<FirstPort+8;port++){
                TcpListener candidate=new TcpListener(adapter.Address,port);
                try{
                    candidate.Server.ExclusiveAddressUse=true;
                    candidate.Start(10);
                    listener=candidate;
                    host=adapter.Address+":"+port;break;
                }catch(SocketException){
                    candidate.Stop();
                    if(port==FirstPort+7)throw;
                }
            }
            Url="http://"+host+target;
            accept=new Thread(Accept){IsBackground=true,Name="Sakura"};
            accept.Start();
        }
        void Accept(){
            try{
                while(!closed){
                    var client=listener.AcceptTcpClient();
                    if(closed||!adapter.IsOnLan(((IPEndPoint)client.Client.RemoteEndPoint).Address)||Thread.VolatileRead(ref active)>=8){
                        client.Close();continue;
                    }
                    Interlocked.Increment(ref active);
                    ThreadPool.QueueUserWorkItem(Reply,client);
                }
            }catch(SocketException){}catch(ObjectDisposedException){}catch(InvalidOperationException){}
        }
        void Reply(object connection){
            var client=(TcpClient)connection;
            try{
                client.SendTimeout=6000;client.ReceiveTimeout=2600;client.NoDelay=true;
                using(NetworkStream stream=client.GetStream()){
                    int count=0;
                    byte[] buffer=new byte[8192];
                    var deadline=System.Diagnostics.Stopwatch.StartNew();
                    while(!closed&&count<buffer.Length&&deadline.ElapsedMilliseconds<4000){
                        int n=stream.Read(buffer,count,buffer.Length-count);
                        if(n<=0)return;
                        count+=n;
                        string input=Encoding.ASCII.GetString(buffer,0,count);
                        int end=input.IndexOf("\r\n\r\n",StringComparison.Ordinal);
                        if(end<0)continue;
                        string[] lines=input.Substring(0,end).Split(new string[]{"\r\n"},StringSplitOptions.None);
                        string[] first=lines[0].Split(' ');
                        bool ok=first.Length==3&&(first[0]=="GET"||first[0]=="HEAD")&&first[1]==target&&
                            (first[2]=="HTTP/1.1"||first[2]=="HTTP/1.0");
                        int hosts=0;
                        foreach(string line in lines){
                            if(line.StartsWith("Host:",StringComparison.OrdinalIgnoreCase)){
                                hosts++;ok&=line.Substring(5).Trim()==host;
                            }
                        }
                        if(!ok||hosts!=1){
                            byte[] unavailable=Encoding.ASCII.GetBytes("HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
                            stream.Write(unavailable,0,unavailable.Length);return;
                        }
                        stream.Write(header,0,header.Length);
                        if(first[0]=="GET"){
                            int block=65536;
                            for(int j=0;!closed&&j<game.Length;j+=block)stream.Write(game,j,Math.Min(block,game.Length-j));
                            if(!closed)Interlocked.Increment(ref loads);
                        }
                        return;
                    }
                }
            }catch(IOException){}catch(SocketException){}catch(ObjectDisposedException){}
            finally{client.Close();Interlocked.Decrement(ref active);}
        }
        public void Dispose(){
            closed=true;listener.Stop();
            if(accept!=null&&accept.IsAlive)accept.Join(250);
        }
    }
}

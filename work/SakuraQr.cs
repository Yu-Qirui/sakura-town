using System;
using System.Collections.Generic;
using System.Text;
using System.Drawing;

// Byte-mode QR v3, ECC level M. 44 data and 26 parity codewords.
// With an IPv4 address the local game URL always fits in 41 ASCII bytes.
internal sealed class SakuraQr {
    public const int N = 29;
    readonly bool[,] reserved = new bool[N,N];
    readonly bool[,] core = new bool[N,N];
    public readonly bool[,] Dots;
    public readonly int Mask;
    public SakuraQr(string value) {
        byte[] src=Encoding.ASCII.GetBytes(value);
        if (src.Length>42) throw new ArgumentException("Address too long");
        List<int> bits=new List<int>();
        Put(bits,4,4); Put(bits,src.Length,8);
        foreach(byte b in src) Put(bits,b,8);
        Put(bits,0,4);
        byte[] stream=new byte[70];
        int used=bits.Count/8;
        for(int i=0;i<bits.Count;i++) stream[i/8]|=(byte)(bits[i]<<(7-(i%8)));
        for(int i=used;i<44;i++)stream[i]=(byte)((i-used)%2==0?236:17);
        FillParity(stream);
        Finder(3,3); Finder(25,3); Finder(3,25);
        for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++) Fix(22+x,22+y,Math.Max(Math.Abs(x),Math.Abs(y))!=1);
        for(int i=8;i<N-8;i++){Fix(6,i,i%2==0);Fix(i,6,i%2==0);}
        Format(core,0);
        int k=0;bool upwards=true;
        for(int right=N-1;right>0;right-=2){
            if(right==6)right--;
            for(int j=0;j<N;j++){
                int y=upwards?N-1-j:j;
                for(int x=right;x>=right-1;x--){
                    if(reserved[x,y])continue;
                    core[x,y]=k<560 && ((stream[k/8]>>(7-k%8))&1)!=0;
                    k++;
                }
            }
            upwards=!upwards;
        }
        int min=int.MaxValue;
        for(int m=0;m<8;m++){
            bool[,] grid=(bool[,])core.Clone();
            for(int y=0;y<N;y++)for(int x=0;x<N;x++)if(!reserved[x,y]&&Invert(m,x,y))grid[x,y]=!grid[x,y];
            Format(grid,m);
            int score=Penalty(grid);
            if(score<min){min=score;Dots=grid;Mask=m;}
        }
    }
    static void Put(List<int> bits,int v,int len){
        for(int n=len-1;n>=0;n--)bits.Add((v>>n)&1);
    }
    static int Multiply(int a,int b){
        int value=0;
        while(b>0){
            if((b&1)!=0)value^=a;
            b>>=1;a<<=1;
            if((a&256)!=0)a^=0x11d;
        }
        return value;
    }
    static void FillParity(byte[] stream){
        int[] gen=new int[27];gen[0]=1;
        int root=1;
        for(int d=1;d<=26;d++){
            for(int i=d;i>=1;i--)gen[i]^=Multiply(gen[i-1],root);
            root=Multiply(root,2);
        }
        byte[] data=(byte[])stream.Clone();
        for(int i=0;i<44;i++){
            int v=data[i];
            for(int j=0;j<gen.Length;j++)data[i+j]^=(byte)Multiply(v,gen[j]);
        }
        Array.Copy(data,44,stream,44,26);
    }
    void Fix(int x,int y,bool value){
        if(x<0||y<0||x>=N||y>=N)return;
        reserved[x,y]=true;core[x,y]=value;
    }
    void Finder(int X,int Y){
        for(int x=-4;x<=4;x++)for(int y=-4;y<=4;y++){
            int d=Math.Max(Math.Abs(x),Math.Abs(y));Fix(X+x,Y+y,d==3||d<=1);
        }
    }
    void Format(bool[,] g,int m){
        int field=m<<10;
        for(int i=14;i>=10;i--)if((field&(1<<i))!=0)field^=0x537<<(i-10);
        int value=((m<<10)|field)^0x5412;
        for(int b=0;b<15;b++){
            bool v=((value>>b)&1)!=0;
            int ax=b<8?8:b==8?7:14-b, ay=b<6?b:b<8?b+1:8;
            int bx=b<8?N-1-b:8,by=b<8?8:N-15+b;
            g[ax,ay]=g[bx,by]=v;reserved[ax,ay]=reserved[bx,by]=true;
        }
        g[8,21]=reserved[8,21]=true;
    }
    static bool Invert(int m,int x,int y){
        switch(m){
            case 0:return (x+y)%2==0;
            case 1:return y%2==0;
            case 2:return x%3==0;
            case 3:return (x+y)%3==0;
            case 4:return (y/2+x/3)%2==0;
            case 5:return (x*y)%2+(x*y)%3==0;
            case 6:return ((x*y)%2+(x*y)%3)%2==0;
            default:return ((x+y)%2+(x*y)%3)%2==0;
        }
    }
    static int Penalty(bool[,] g) {
        int score=0,dark=0;
        for(int i=0;i<N;i++)for(int j=0;j<N;j++){
            if(g[i,j])dark++;
            if(i>0&&j>0&&g[i,j]==g[i-1,j]&&g[i,j]==g[i,j-1]&&g[i,j]==g[i-1,j-1])score+=3;
        }
        for(int a=0;a<2;a++)for(int i=0;i<N;i++){
            int run=0,window=0;bool prev=false;
            for(int j=0;j<N;j++){
                bool b=a==0?g[i,j]:g[j,i];
                if(prev==b)run++;else{prev=b;run=1;}
                if(run==5)score+=3;else if(run>5)score++;
                window=(window*2+(b?1:0))&2047;
                if(j>=10&&(window==1488||window==93))score+=40;
            }
        }
        return score+10*(Math.Abs(dark*20-10*N*N)/(N*N));
    }
    public void Draw(Graphics g,int cx,int cy,int unit){
        int side=unit*(N+8),x0=cx-side/2,y0=cy-side/2;
        g.FillRectangle(Brushes.White,x0,y0,side,side);
        for(int y=0;y<N;y++)for(int x=0;x<N;x++)if(Dots[x,y])
            g.FillRectangle(Brushes.Black,x0+(4+x)*unit,y0+(4+y)*unit,unit,unit);
    }
}

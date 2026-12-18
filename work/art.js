// Tiny pixel art library for the interface, boosters and numeric displays.
const Art=(()=>{
  const ink='#532e48', blush='#ff7797', light='#fff9ed', gold='#ffbe38';
  const make=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const box=(g,c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  function cut(g,c,x,y,w,h,p=1,r=2){
    if(r===0){box(g,c,x,y,w,h);return;}
    let yy=0;
    const steps=r===1?[1]:r===2?[2,1]:r===3?[3,1,1]:[4,2,1,1];
    for(const step of steps){
      box(g,c,x+step*p,y+yy,w-2*step*p,p);
      box(g,c,x+step*p,y+h-yy-p,w-2*step*p,p);
      yy+=p;
    }
    if(h>yy*2)box(g,c,x,y+yy,w,h-yy*2);
  }
  function pix(w=24,h=w){
    const pic=make(w,h),g=pic.getContext('2d');
    const R=(c,x,y,a=1,b=1)=>box(g,c,x,y,a,b);
    const C=(c,x,y,a,b=a,r=1)=>cut(g,c,x,y,a,b,1,r);
    function L(c,x,y,X,Y,d=1) {
      const n=Math.max(Math.abs(X-x),Math.abs(Y-y))||1;
      for(let i=0;i<=n;i++)R(c,Math.round(x+(X-x)*i/n),Math.round(y+(Y-y)*i/n),d,d);
    }
    function E(c,x,y,w,h=w){
      for(let j=0;j<h;j++){
        const half=w*.5*Math.sqrt(1-((j+.5-h*.5)/(h*.5))**2),s=Math.round(w*.5-half);
        R(c,x+s,y+j,w-2*s);
      }
    }
    function P(c,pts) {
      const ys=pts.map(p=>p[1]);
      for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
        const xs=[];
        for(let k=0;k<pts.length;k++){
          const [a,b]=pts[k],[u,v]=pts[(k+1)%pts.length];
          if((b>y)!==(v>y))xs.push(Math.round(a+(u-a)*(y-b)/(v-b)));
        }
        xs.sort((a,b)=>a-b);
        for(let k=0;k<xs.length;k+=2)R(c,xs[k],y,xs[k+1]-xs[k]+1);
      }
      for(let k=0;k<pts.length;k++)L(c,...pts[k],...pts[(k+1)%pts.length]);
    }
    function rim(color=ink,n=1,soft=false){
      const temp=make(w,h),t=temp.getContext('2d');
      for(let dx=-n;dx<=n;dx++)for(let dy=-n;dy<=n;dy++){
        if(soft&&Math.abs(dx)+Math.abs(dy)>n)continue;
        t.drawImage(pic,dx,dy);
      }
      t.globalCompositeOperation='source-in';box(t,color,0,0,w,h);
      g.globalCompositeOperation='destination-over';g.drawImage(temp,0,0);g.globalCompositeOperation='source-over';
    }
    return {pic,g,R,C,L,E,P,rim};
  }
  const heartPattern=['01100110','11111111','11111111','11111111','01111110','00111100','00011000'];
  function babyHeart(R,c,x,y){
    heartPattern.forEach((r,j)=>[...r].forEach((k,i)=>{if(k==='1')R(c,x+i,y+j);}));
  }
  const icons={};
  function icon(name){
    if(icons[name])return icons[name];
    const {pic,R,C,L,E,P,rim}=pix();
    const a='#ee5987',b='#ffd0d6',f='#fffdf5',y=gold,u='#ac6ad6',blue='#6bcbff',navy='#5153a3',d=ink;
    switch(name){
      case 'flower':case 'power':{
        const petals=[[9,2],[15,7],[13,14],[5,14],[2,7]];
        for(const [x,z] of petals){C('#e74e7a',x-1,z-1,8,8,8>6?2:1);}
        for(const [x,z] of petals){C('#ff91ac',x-1,z-1,8,7,2);C('#ffc3ca',x,z,6,4,1);R('#fff4dc',x+1,z,2);}
        C('#ff9aad',6,7,11,10,1);
        const m='#e74e7a';
        R(m,11,6,1,4);R(m,6,10,4,1);R(m,14,10,3,1);R(m,8,14,1,2);R(m,14,14,1,2);
        C('#b8495a',8,8,7,7,2);C(y,9,9,5,5,1);R('#fff191',10,9,3,2);
        rim();break;
      }
      case 'music':case 'mute':
        C(a,3,14,7,6);C(a,14,12,7,6);
        R(a,8,6,2,11);R(a,19,4,2,11);L(a,9,6,19,4,2);L(a,9,7,18,5,2);
        R(b,4,15,3);R(b,15,13,3);R('#ffadbd',8,5,5,1);R('#ffadbd',13,4,4,1);R('#ffadbd',17,3,4);
        rim();
        if(name==='mute'){L(d,2,2,18,18,4);L('#ff5766',3,3,19,19,2);}
        break;
      case 'gear':
        C('#b9a0db',9,2,6,20);C('#b9a0db',2,9,20,6);
        L('#b9a0db',4,4,15,15,5);L('#b9a0db',4,15,15,4,5);
        E('#9271b7',3,3,18);E('#c5a8eb',3,3,18,15);
        R('#f1dcff',9,3,6,2);R('#f1dcff',5,6,3,2);R('#f1dcff',3,10,2,3);
        E(d,7,7,10);E('#fff8df',9,9,6);rim();break;
      case 'help':
        C(blue,3,3,18,18,4);C('#4f98dd',4,11,16,10,3);C(blue,4,4,16,14,3);
        R('#baefff',7,4,9);R('#baefff',5,6,2,3);
        C(d,8,6,8,5);R(d,11,10,4,2);R(d,11,11,2,3);R(d,11,16,2,2);
        R(blue,10,8,4,2);R(blue,8,10,4,1);rim();break;
      case 'swap':
        R('#ff7d99',3,7,14,3);P('#ff7d99',[[15,4],[20,8],[15,12]]);
        R('#fff8e8',5,14,15,3);P('#fff8e8',[[8,11],[3,15],[8,19]]);
        R('#ffdce4',4,7,10);rim();break;
      case 'tap':
        E(y,2,2,10);E('#ff8e4c',3,3,8);E('#ffdf83',4,4,6);
        C(f,6,6,4,11);C(f,8,12,12,7);R(f,10,10,4,6);R(f,14,11,3,7);
        R(f,11,16,8,5);L(f,4,13,9,18,3);R('#f99dab',10,19,9,2);R('#f7c3c7',17,13,2,5);
        R(d,10,10,1,4);R(d,14,11,1,4);R(d,17,12,1,4);rim();break;
      case 'hint':
        R('#e18439',9,15,6,5);R('#9b74b5',10,18,4,3);C('#ffa832',6,5,12,11,3);
        C('#ffda58',6,4,12,10,3);C('#fff19b',8,6,7,5,1);
        R('#ffffff',9,6,4,2);R('#ffffff',8,8,2,2);
        R('#ffe794',10,13,4,4);R(d,9,17,6);R('#eeceff',9,18,6);rim();
        R('#ff9f18',2,8,2,2);R('#ff9f18',20,8,2,2);R('#ff9f18',11,0,2,2);R('#ff9f18',4,2,2,2);R('#ff9f18',18,2,2,2);
        break;
      case 'mix':
        L('#6fdabc',3,6,6,6,3);L('#6fdabc',6,6,15,15,3);L('#6fdabc',15,15,18,15,3);
        P('#6fdabc',[[17,13],[21,16],[17,20]]);rim();
        L(d,2,14,6,14,5);L(d,6,14,15,5,5);L(d,15,5,18,5,5);
        P(d,[[16,2],[22,7],[16,12]]);
        L(blue,3,15,6,15,3);L(blue,6,15,15,6,3);L(blue,15,6,18,6,3);
        P(blue,[[17,4],[21,7],[17,10]]);break;
      case 'star':
        P('#f58e32',[[11,2],[14,8],[21,9],[16,14],[18,21],[11,18],[5,21],[6,14],[2,9],[9,8]]);
        P('#ffdf52',[[11,2],[14,8],[21,9],[16,13],[16,18],[11,16],[6,19],[7,13],[2,9],[9,8]]);
        R('#fff9c5',9,9,3,2);R('#fff9c5',8,11,2,2);rim();break;
      case 'trophy':
        C('#ed9845',3,5,18,9,2);R(d,5,7,14,5);C('#ffb930',6,3,12,13,3);
        R('#ffbc37',10,14,4,5);C('#c46a44',7,18,10,3);
        R('#ffe474',7,4,9,7);C('#ffe474',8,6,7,8,2);R('#fffad0',8,5,2,5);
        R('#ffed9a',7,18,9);R('#fefdc8',7,3,10);rim();break;
      case 'record':case 'crown':
        P('#ffac26',[[3,6],[7,10],[12,4],[16,10],[21,6],[19,18],[5,18]]);
        P('#ffdd48',[[3,6],[7,10],[12,4],[16,10],[21,6],[19,14],[5,14]]);
        R('#fff5bd',5,10,2,3);R('#fff5bd',6,15,12);
        E('#fa5682',10,10,4);C('#ff7694',2,4,3,3);C('#ff7694',11,2,3,3);C('#ff7694',19,4,3,3);rim();break;
      case 'close':
        L(a,5,5,15,15,4);L(a,15,5,5,15,4);rim();break;
      case 'play':
        P('#ff7199',[[6,3],[20,12],[6,20]]);P('#ffbad3',[[7,5],[15,10],[7,7]]);rim();break;
      case 'heart':
        babyHeart((c,x,y)=>R(c,x*2+4,y*2+5,2,2),a,0,0);R('#ffcfce',7,7,3,2);rim();break;
      case 'back':
        P('#f07792',[[4,11],[12,4],[12,8],[20,8],[20,15],[12,15],[12,19]]);rim();break;
      case 'paw':
        E(a,4,11,16,10);E(a,2,8,4,5);E(a,6,3,5,7);E(a,13,3,5,7);E(a,18,8,4,5);rim();break;
      case 'spark':
        P('#fff78d',[[12,1],[14,9],[22,12],[14,14],[12,22],[10,14],[2,12],[10,9]]);R(f,10,10,4,4);rim('#fb9d21');break;
    }
    icons[name]=pic;return pic;
  }
  const pal=['#ff4661','#ffc02d','#98db22','#3cbfff','#b964ec'];
  function rocket(c,vertical){
    const {pic,R,C,E,P,L,rim}=pix(36),clr=pal[c];
    P('#ffb620',[[13,13],[6,15],[2,18],[6,21],[13,22]]);
    P('#ffec6a',[[13,15],[6,18],[13,20]]);
    P('#fa5270',[[10,12],[6,7],[13,7],[20,12],[20,23],[13,28],[6,28],[10,22]]);
    R('#ffb2a5',8,8,6);R('#cd3757',8,26,8,2);
    C('#492944',9,10,18,16,3);C('#d5e2fa',10,11,18,14,2);
    R('#fff9e7',11,11,15,10);R('#fff9e7',23,12,6,10);
    R('#9a7eaf',9,13,3,10);R('#573855',11,11,1,14);R('#f9f4fd',10,13,1,6);
    P('#5e3451',[[23,10],[27,10],[33,16],[33,19],[27,25],[23,25]]);
    P('#ff4d72',[[24,11],[27,11],[32,16],[32,19],[27,24],[24,24]]);
    R('#ffafc2',25,12,3,2);R('#ffc8bc',26,14,4);
    E('#532746',13,12,10,11);E(clr,14,13,8,9);R('#fff',16,14,3,2);
    rim('#4c2242',1);rim('#fff6dc',1,true);
    if(!vertical)return pic;
    const v=make(36),g=v.getContext('2d');g.translate(0,36);g.rotate(-Math.PI/2);g.drawImage(pic,0,0);return v;
  }
  function bomb(c){
    const {pic,R,C,E,P,L,rim}=pix(36);
    L('#964858',19,10,23,5,3);L('#ffae2c',21,8,25,5,2);
    E('#43294a',4,9,26,24);E('#61527e',5,9,23,21);E('#80709a',7,10,18,14);
    C('#543955',14,7,9,6,1);R('#90799c',15,8,7,2);
    C('#fffcff',9,13,5,4,1);R('#fff9ff',7,17,2,2);
    P('#3f2646',[[17,13],[20,17],[25,19],[22,22],[22,27],[17,25],[12,27],[13,22],[9,19],[15,17]]);
    P(pal[c],[[17,15],[19,18],[23,19],[20,22],[21,25],[17,23],[14,25],[15,21],[12,19],[16,18]]);
    P('#ff961b',[[25,2],[27,5],[32,5],[29,8],[31,12],[27,10],[24,13],[24,9],[20,7],[24,6]]);
    R('#fff796',25,5,3,5);R('#fff796',23,7,7,2);
    rim('#47243c');rim('#fff9df',1,true);return pic;
  }
  const digits={
    '0':['01110','11011','11011','11011','11011','11011','01110'],
    '1':['00110','01110','00110','00110','00110','00110','01111'],
    '2':['11110','00011','00011','01110','11000','11000','11111'],
    '3':['11110','00011','00011','01110','00011','00011','11110'],
    '4':['11011','11011','11011','11111','00011','00011','00011'],
    '5':['11111','11000','11000','11110','00011','00011','11110'],
    '6':['01111','11000','11000','11110','11011','11011','01110'],
    '7':['11111','00011','00011','00110','01100','01100','01100'],
    '8':['01110','11011','11011','01110','11011','11011','01110'],
    '9':['01110','11011','11011','01111','00011','00011','11110'],
    ',':['0','0','0','0','0','1','1'],'.':['0','0','0','0','0','0','1'],
    '+':['00000','00100','00100','11111','00100','00100','00000'],
    '×':['00000','10001','01010','00100','01010','10001','00000']
  };
  function nums(str,fg=ink,shadow='#ffcaca'){
    str=String(str);
    const pic=make([...str].reduce((w,k)=>w+digits[k][0].length+1,0)-1,8),g=pic.getContext('2d');
    for(const [col,dy] of [[shadow,1],[fg,0]]){
      let dx=0;
      for(const k of str){
        const m=digits[k];
        m.forEach((row,y)=>{for(let i=0;i<row.length;i++)if(row[i]==='1')box(g,col,i+dx,y+dy,1,1);});
        dx+=m[0].length+1;
      }
    }
    return pic;
  }
  function put(canvas,pic){
    canvas.width=pic.width;canvas.height=pic.height;
    canvas.getContext('2d').drawImage(pic,0,0);
  }
  function logo(){
    const {pic,g,rim}=pix(223,56);
    const glyph='樱花消消乐';
    for(let i=0;i<glyph.length;i++){
      const c=make(43,44),k=c.getContext('2d');
      k.font='1000 36px "Microsoft YaHei","PingFang SC","Hiragino Sans GB",sans-serif';
      k.lineWidth=i===0?.13:.48;k.lineJoin='round';k.textAlign='center';k.textBaseline='middle';
      if(i>0)k.strokeText(glyph[i],21,23);k.fillText(glyph[i],21,23);
      const val=k.getImageData(0,0,c.width,c.height).data;
      const x0=22+i*37,y0=[6,3,6,5,3][i],pink=i<2;
      const on=(x,y)=>x>=0&&x<43&&y>=0&&y<44&&val[(x+y*43)*4+3]>=(i===0?136:120);
      for(let y=0;y<44;y++)for(let x=0;x<43;x++)if(on(x,y)){
        const top=!on(x,y-1),low=!on(x,y+1);
        const color=pink?(top?'#ffabbc':low?'#d72e65':y<21?'#ff7195':'#fc4d7d'):(top?'#fff2a2':low?'#eb7a30':y<21?'#ffde56':'#ffb637');
        box(g,color,x0+x,y0+y,1,1);
      }
    }
    rim('#672f49',1);
    const shadow=make(223,56),s=shadow.getContext('2d');
    s.drawImage(pic,0,2);s.globalCompositeOperation='source-in';box(s,'#71304a',0,0,223,56);
    g.globalCompositeOperation='destination-over';g.drawImage(shadow,0,0);g.globalCompositeOperation='source-over';
    g.imageSmoothingEnabled=false;g.drawImage(icon('flower'),2,14,26,26);
    g.drawImage(icon('spark'),200,4,18,18);g.drawImage(icon('spark'),204,29,11,11);
    rim('#fffdf5',2,true);rim('#ffebde',1,true);rim('#7e3e56',1,true);
    return pic;
  }
  const sprites={}, poses=[];
  function load(image,actor){
    const crops=[[46,24,433,461],[543,85,451,389],[1046,58,455,420],[34,525,457,441],[552,539,454,418],[1071,548,414,408]];
    for(let k=0;k<6;k++){
      const [x,y,w,h]=crops[k],s=make(112),g=s.getContext('2d');
      const sc=(k===5?102:100)/Math.max(w,h);
      g.imageSmoothingQuality='high';g.drawImage(image,x,y,w,h,(112-w*sc)/2,(112-h*sc)/2,w*sc,h*sc);
      if(k===5)sprites.prism=s;
      else {
        sprites[k]=s;
        sprites['row'+k]=rocket(k,false);
        sprites['col'+k]=rocket(k,true);
        sprites['bomb'+k]=bomb(k);
      }
    }
    for(let i=0;i<4;i++){
      const s=make(188),g=s.getContext('2d');
      g.imageSmoothingQuality='high';
      const src=actor.naturalWidth/2;
      g.drawImage(actor,(i%2)*src,Math.floor(i/2)*src,src,src,0,0,188,188);
      poses.push(s);
    }
  }
  function tile(t){return sprites[t.s==='prism'?'prism':(t.s||'')+t.c];}
  return {make,box,cut,pix,icon,ink,blush,light,gold,put,nums,pal,load,poses,tile,logo};
})();

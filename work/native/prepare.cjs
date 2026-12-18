const fs=require('fs'),path=require('path');
const {launch,makePage,sharp,gameURL}=require('../browser.cjs');
const out=__dirname;
const write=(file,data)=>{const f=path.join(out,file);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);};
const html=fs.readFileSync(new URL(gameURL()),'utf8');
function wrap(platform){
 let result=html;
 const insert=fs.readFileSync(path.join(out,'host.js'),'utf8').replace("'NATIVE_PLATFORM'",JSON.stringify(platform));
 result=result.replace('function petals(){',()=>insert+'\nfunction petals(){');
 result=result.replace('if(document.fullscreenEnabled)str+=',"if(window.sakuraDesktop||(!window.sakuraAndroid&&document.fullscreenEnabled))str+=")
     .replace("document.fullscreenElement?'退出全屏'","(window.sakuraMax||document.fullscreenElement)?'退出全屏'")
     .replace("if(document.fullscreenElement)await document.exitFullscreen();","if(window.sakuraDesktop){window.chrome.webview.postMessage('fullscreen');}\n        else if(document.fullscreenElement)await document.exitFullscreen();")
     .replace("if(!document.hidden&&!dialog.open){","if(!document.hidden&&!dialog.open&&!window.sakuraPaused){")
     .replace('棋盘和纪录会保存在当前浏览器里。','棋盘和纪录保存在这台设备上。')
     .replace('当前浏览器不允许存档，关闭后进度可能丢失。','暂时无法保存进度，关闭后可能丢失。')
     .replace('画面载入失败，请用浏览器重新打开游戏。','暂时无法加载画面，请重新打开游戏。')
     .replace("全天候离线","离线")
     .replace('  requestAnimationFrame(update);\n}', '  requestAnimationFrame(update);\n}')
     .replace('text-wrap:balance;','text-wrap:balance;')
     .replace('<style>', '<style>\nhtml,body{touch-action:manipulation} ')
     .replace('</style>', '\n'+fs.readFileSync(path.join(out,'host.css'),'utf8')+'\n</style>');
 if(!result.includes('sakuraBack')||result.includes("'NATIVE_PLATFORM'"))throw Error('Host incomplete');
 return result;
}
(async()=>{
 const android=wrap('android'),win=wrap('windows');
 write('android/assets/index.html',android);write('windows/index.html',win);
 const b=await launch();
 try{
 const p=await makePage(b,700,700);
 await p.goto(gameURL());await p.waitForSelector('html.ready');
 const {adaptive,legacy}=await p.evaluate(()=>{
   const luo=document.getElementById('actorImage');
   function draw(isAdaptive){
     const c=document.createElement('canvas'),g=c.getContext('2d');c.width=c.height=512;
     if(!isAdaptive){
       g.beginPath();g.roundRect(4,4,504,504,110);g.clip();g.fillStyle='#fff0da';g.fillRect(0,0,512,512);
       g.beginPath();g.roundRect(17,17,478,478,98);g.clip();
       const grad=g.createLinearGradient(0,0,0,512);
       grad.addColorStop(0,'#ff94b4');grad.addColorStop(.54,'#ffd5d1');grad.addColorStop(1,'#ff7d9e');
       g.fillStyle=grad;g.fillRect(0,0,512,512);
     }
     g.imageSmoothingQuality='high';
     g.save();
     if(isAdaptive){g.translate(256,256);g.scale(.653,.653);g.translate(-256,-256);}
     // The wave pose is part of the same in-game character atlas.
     g.drawImage(luo,627,0,627,627,-39,35,590,590);
     for(const [x,y,k] of [[63,176,15],[455,255,13],[36,142,7],[464,110,12],[448,284,6]]){
       g.fillStyle='#fff4b0';g.fillRect(x-k,y-k/4,2*k,k/2);g.fillRect(x-k/4,y-k,k/2,k*2);
       g.fillStyle='#fff';g.fillRect(x-k/4,y-k/4,k/2,k/2);
     }
     g.restore();
     return c.toDataURL('image/png').split(',')[1];
   }
   return {adaptive:draw(true),legacy:draw(false)};
 });
 const icon=Buffer.from(legacy,'base64'),layer=Buffer.from(adaptive,'base64');
 write('verify/icon.png',icon);write('verify/adaptive.png',layer);
 write('android/res/drawable-nodpi/hero.png',await sharp(layer).resize(432).png().toBuffer());
 for(const [folder,side] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]){
   write('android/res/mipmap-'+folder+'/ic_launcher.png',await sharp(icon).resize(side,side).png().toBuffer());
 }
 const blobs=[];
 for(const s of [16,20,24,32,40,48,64,96,128,256])blobs.push([s,await sharp(icon).resize(s,s).png().toBuffer()]);
 const head=Buffer.alloc(6+16*blobs.length);head.writeUInt16LE(1,2);head.writeUInt16LE(blobs.length,4);
 let offset=head.length;
 for(const [i,[side,body]] of blobs.entries()){
   const p=6+16*i;
   head[p]=head[p+1]=side%256;head.writeUInt16LE(1,p+4);head.writeUInt16LE(32,p+6);
   head.writeUInt32LE(body.length,p+8);head.writeUInt32LE(offset,p+12);offset+=body.length;
 }
 write('windows/sakura.ico',Buffer.concat([head,...blobs.map(a=>a[1])]));
 console.log('Prepared local game pages and icons.');
 }finally{await b.close();}
})();

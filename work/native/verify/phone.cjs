const {execFileSync}=require('child_process'),fs=require("fs"),path=require("path");
const {sharp}=require("../../browser.cjs");
const adb=path.resolve(__dirname,"../sdk/platform-tools/adb.exe"),pkg="cn.sakuratown.xiaoluo";
const call=(...args)=>execFileSync(adb,["-P","5047","-s","emulator-5680",...args],{maxBuffer:8*1024*1024,timeout:35000});
const shell=(...s)=>call("shell",...s.map(String)).toString().trim();
const wait=n=>new Promise(resolve=>setTimeout(resolve,n));
const tap=(x,y)=>shell("input","tap",x,y);
const key=x=>shell("input","keyevent",x);
const shot=async (n,delay=500)=>{
 await wait(delay);
 const file=path.join(__dirname,'android-'+n+'.png');
 let data=call("exec-out","screencap","-p");fs.writeFileSync(file,data);
 const meta=await sharp(data).metadata();console.log(n,meta.width,meta.height);
 await sharp(data).resize({width:meta.width/2}).png().toFile(path.join(__dirname,'tiny-'+n+'.png'));
};
const home=()=>shell("am","start","-W","-n",pkg+"/.GameActivity");
const rot=n=>shell("wm","user-rotation","lock",n);
const stop=()=>shell("am","force-stop",pkg);
module.exports={call,shell,tap,key,rot,shot,home,stop,wait};
if(require.main===module)(async()=>{
 tap(348,1070);await shot('replay',1040);
 key(4);await shot('back',750);
 tap(361,1214);await shot("burst",1150);
 await wait(3100);
 tap(467,412);await shot('tapmode',750);
 tap(318,858);await shot('tapboom',1030);await shot('tapdone',6100);
 tap(658,197);await shot('settings',710);
 key(4);await wait(600);
 rot(1);await shot('wide',2100);
 rot(0);await shot('portrait',1500);
 key(4);await wait(1000);
 console.log('Game backgrounded',!shell("dumpsys","activity","activities").split("\n").some(l=>l.includes('topResumedActivity')&&l.includes(pkg)));
 console.log(home());await shot('resume',1600);
 stop();await wait(800);console.log(home());await shot('restart',4200);
 tap(192,412);await shot('swapsaved',740);
 console.log('app pid',shell("pidof",pkg));
})().catch(e=>{console.error(e);process.exitCode=1})

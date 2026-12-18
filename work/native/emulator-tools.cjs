const fs=require('fs'),path=require('path'),crypto=require('crypto'),child=require('child_process');
const chunks=path.join(__dirname,'deps','segments');
fs.mkdirSync(chunks,{recursive:true});
const jobs=[
  ['platform-tools_r37.0.3-win.zip','platform-tools.zip',8188601,'7fea85bc18d0480bc81d3603952d666f49496e5a'],
  ['emulator-windows_x64-16970787.zip','emulator.zip',456613348,'7599293267e61ce67423f87848ff8219da09258b'],
  ['sys-img/android/x86_64-36_r02.zip','android16-image.zip',844217077,'829c076e8ff448a336097ae25a355b495ba36e2c']
];
const block=4*1024*1024;
function curl(url,file,offset,end) {
 return new Promise(resolve=>{
   child.execFile('curl.exe',['--fail','--silent','--show-error','--location','--max-time','55','--connect-timeout','12','--range',offset+'-'+end,'--output',file,url],{windowsHide:true},(err,out,stderr)=>{
     const ok=!err&&fs.statSync(file).size===end+1-offset;
     if(!ok)console.warn('Retry',path.basename(file),stderr.slice(0,160));resolve(ok);
   });
 });
}
(async()=>{
 const queue=[];
 for(const [archive,local,size] of jobs){
   for(let off=0;off<size;off+=block){
     const end=Math.min(off+block-1,size-1),name=path.join(chunks,local+'.'+off);
     if(fs.existsSync(name)&&fs.statSync(name).size===end+1-off)continue;
     queue.push({url:'https://dl.google.com/android/repository/'+archive,name,off,end});
   }
 }
 async function step(){
   for(let task;task=queue.shift();){
     const {url,name,off,end}=task;
     for(let retries=0;retries<5;retries++){
       if(await curl(url,name,off,end))break;
       if(retries===4)throw Error('Failed '+name);
     }
     if(queue.length%8===0)console.log('Pending',queue.length);
   }
 }
 await Promise.all(Array.from({length:5},step));
 for(const [archive,local,size,sha] of jobs){
  const destination=path.join(__dirname,'deps',local);
  const fd=fs.openSync(destination,'w'),hash=crypto.createHash('sha1');
  for(let off=0;off<size;off+=block){
   const blockdata=fs.readFileSync(path.join(chunks,local+'.'+off));
   fs.writeSync(fd,blockdata);hash.update(blockdata);
  }
  fs.closeSync(fd);if(fs.statSync(destination).size!==size||hash.digest('hex')!==sha)throw Error('Unexpected hash: '+archive);
  console.log('Verified',archive,size);
 }
})();


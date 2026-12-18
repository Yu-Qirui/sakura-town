const fs=require('fs'),path=require('path'),crypto=require('crypto'),child=require('child_process');
const chunks=path.join(__dirname,'deps','segments');
fs.mkdirSync(chunks,{recursive:true});
const jobs=[
  ['build-tools_r36_windows.zip','build36.zip',58699878,'f16ccffd34de8790dede813a6c7d8e2c11a27b50'],
  ['platform-36_r02.zip','platform36.zip',65878410,'2c1a80dd4d9f7d0e6dd336ec603d9b5c55a6f576']
];
const block=2*1024*1024;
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
  const parts=[];
  for(let off=0;off<size;off+=block)parts.push(fs.readFileSync(path.join(chunks,local+'.'+off)));
  const data=Buffer.concat(parts);if(data.length!==size||crypto.createHash('sha1').update(data).digest('hex')!==sha)throw Error('Unexpected hash: '+archive);
  fs.writeFileSync(path.join(__dirname,'deps',local),data);
  console.log('Verified',archive,size);
 }
})();

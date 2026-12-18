const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {deps,output}=require('../browser.cjs');
const JSZip=require(path.join(deps,'jszip'));
process.chdir(__dirname);
const name='樱花消消乐', w='Windows 电脑版/', a='安卓手机版/', pack=path.join(output,name+'-电脑和安卓双端版.zip');
const sha=file=>crypto.createHash('sha256').update(file).digest('hex');
const get=n=>fs.readFileSync(path.join(output,n));
const exe=get(name+'.exe'),apk=get(name+'.apk');
const txt=s=>Buffer.from('\ufeff'+s.replace(/\r?\n/g,'\r\n'),'utf8');
const notice=txt('Microsoft.Web.WebView2 1.0.4402.50\n\n'+fs.readFileSync('deps/webview2/LICENSE.txt','utf8')+'\n\n'+fs.readFileSync('deps/webview2/NOTICE.txt','utf8'));
const gameFiles={
 ['先读我.txt']:txt(fs.readFileSync('guide.txt','utf8')),
 [w+name+'.exe']:exe,
 [a+name+'.apk']:apk,
 [w+'WebView2 许可与声明.txt']:notice
};
(async()=>{
 const z=new JSZip();
 for(const [file,content] of Object.entries(gameFiles))
   z.file(file,content,{compression:file.endsWith('.apk')?'STORE':'DEFLATE',createFolders:true});
 const bytes=await z.generateAsync({platform:'DOS',type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:9}});
 const archive=await JSZip.loadAsync(bytes,{checkCRC32:true});
 const names=Object.keys(archive.files).filter(n=>!archive.files[n].dir);
 assert.deepEqual(names.sort(),Object.keys(gameFiles).sort());
 for(const n of names){
   const entry=await archive.file(n).async('nodebuffer');
   assert.deepEqual(entry,gameFiles[n]);
   console.log(n,entry.length,sha(entry));
 }
 const android=await JSZip.loadAsync(apk,{checkCRC32:true});
 assert((await android.file('assets/index.html').async('nodebuffer')).equals(fs.readFileSync('android/assets/index.html')));
 assert(exe.includes(fs.readFileSync('windows/index.html')));
 for(let n of Object.keys(android.files))assert(/^(assets\/index\.html|res\/[\w\d.,_\/-]+|resources\.arsc|classes\.dex|AndroidManifest\.xml)$/.test(n),'Unexpected APK file '+n);
 fs.writeFileSync(pack,bytes);
 console.log(path.basename(pack),bytes.length,sha(bytes));
})().catch(e=>{console.error(e);process.exitCode=1;});

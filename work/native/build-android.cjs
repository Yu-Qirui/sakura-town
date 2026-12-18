const fs=require('fs'), path=require('path'), cp=require('child_process'), crypto=require('crypto');
const {output,deps}=require('../browser.cjs');
const JSZip=require(path.join(deps,'jszip'));
process.chdir(__dirname);
const javaDir=process.env.SAKURA_JDK||'D:/Ghidra/jdk25/bin/';
const j=(name)=>path.join(javaDir,name+'.exe');
const platform=path.resolve('deps/android-36/android.jar');
const bt=path.resolve('deps/android-16');
const run=(exe,...args)=>cp.execFileSync(exe,args,{stdio:'inherit',windowsHide:true});
const unsigned='stage/res.apk', apk='stage/plain.apk', aligned='stage/aligned.apk';
const outputAPK=path.join(output,'樱花消消乐.apk');
const key='private/release.p12', pwd='private/signing-secret.txt';
for(const d of ['stage','stage/gen','stage/classes','stage/dex','private'])fs.mkdirSync(d,{recursive:true});
const aapt=path.join(bt,'aapt2.exe');
const signjar=path.join(bt,'lib/apksigner.jar');
async function build(){
 run(aapt,'compile','--dir','android/res','-o','stage/res.zip');
 run(aapt,'link','-o',unsigned,'-I',platform,'--manifest','android/AndroidManifest.xml','-A','android/assets','--java','stage/gen','--auto-add-overlay','stage/res.zip');
 run(j('javac'),'-J-Duser.language=en','-source','8','-target','8','-Xlint:-options','-encoding','UTF-8','-g:none','-bootclasspath',platform,'-d','stage/classes','android/src/GameActivity.java');
 const dir='stage/classes/cn/sakuratown/xiaoluo';
 const files=fs.readdirSync(dir).filter(f=>f.endsWith('.class')).map(f=>path.join(dir,f));
 run(j('java'),'-cp',path.join(bt,'lib/d8.jar'),'com.android.tools.r8.D8','--release','--min-api','26','--lib',platform,'--output','stage/dex',...files);
 const z=await JSZip.loadAsync(fs.readFileSync(unsigned),{checkCRC32:true});
 z.file("classes.dex",fs.readFileSync('stage/dex/classes.dex'),{compression:'DEFLATE'});
 const table=await z.file("resources.arsc").async("nodebuffer");
 z.file("resources.arsc",table,{compression:'STORE'});
 const data=await z.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:9},platform:'UNIX'});
 fs.writeFileSync(apk,data);
 run(path.join(bt,'zipalign.exe'),'-f','-p','4',apk,aligned);
 if(!fs.existsSync(key)){
   if(!fs.existsSync(pwd))fs.writeFileSync(pwd,crypto.randomBytes(36).toString('hex')+'\n',{flag:'wx',mode:0o600});
   run(j('keytool'),'-genkeypair','-keystore',key,'-storetype','PKCS12','-storepass:file',pwd,'-keypass:file',pwd,'-alias','blossom','-keyalg','RSA','-keysize','3072','-validity','11000','-dname','CN=Sakura Town Offline Game, O=Sakura Town, C=CN');
 }
 run(j('java'),'--enable-native-access=ALL-UNNAMED','-jar',signjar,'sign','--ks',key,'--ks-key-alias','blossom','--ks-pass','file:'+pwd,'--v1-signing-enabled','false','--v2-signing-enabled','true','--v3-signing-enabled','true','--v4-signing-enabled','false','--out','stage/signed.apk',aligned);
 run(j('java'),'--enable-native-access=ALL-UNNAMED','-jar',signjar,'verify','--verbose','--print-certs','stage/signed.apk');
 run(path.join(bt,'zipalign.exe'),'-c','-p','4','stage/signed.apk');
 run(aapt,'dump','badging','stage/signed.apk');
 run(aapt,'dump','permissions','stage/signed.apk');
 const result=fs.readFileSync('stage/signed.apk');
 const check=await JSZip.loadAsync(result,{checkCRC32:true});
 for(const n of ['AndroidManifest.xml','classes.dex','assets/index.html','resources.arsc'])if(!check.file(n))throw Error('Missing '+n);
 if(!(await check.file('assets/index.html').async('nodebuffer')).equals(fs.readFileSync('android/assets/index.html')))throw Error('Game mismatch');
 fs.writeFileSync(outputAPK,result);
 console.log('APK OK',result.length);
}
build().catch(err=>{console.error(err.message);process.exitCode=1});

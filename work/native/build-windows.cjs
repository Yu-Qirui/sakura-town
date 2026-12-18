const fs=require('fs'),path=require('path'),cp=require('child_process');
const {output}=require('../browser.cjs');
process.chdir(__dirname);
const csc=path.join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
const sdk='deps/webview2/', lib=sdk+'lib/net462/', exe=path.join(output,'樱花消消乐.exe');
const modules=['Core','WinForms'].map(x=>'Microsoft.Web.WebView2.'+x+'.dll');
const common=['/nologo','/optimize+','/platform:anycpu','/codepage:65001','/utf8output','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:System.Core.dll','/win32manifest:windows/game.manifest'];
const resources=[
 ['windows/index.html','game'],['windows/sakura.ico','icon'],
 [sdk+'LICENSE.txt','WebView2-LICENSE.txt'],[sdk+'NOTICE.txt','WebView2-NOTICE.txt'],
 ...modules.map(m=>[lib+m,m]),...['x86','x64','arm64'].map(a=>[sdk+'runtimes/win-'+a+'/native/WebView2Loader.dll','loader-'+a])];
const args=[...common,'/target:winexe','/out:'+exe,'/win32icon:windows/sakura.ico',...modules.map(m=>'/r:'+lib+m),...resources.map(r=>'/resource:'+r.join(',')),'windows/Program.cs','windows/GameWindow.cs'];
const run=(a)=>cp.execFileSync(csc,a.map(s=>s.replace(/(?!^)\/(?=[a-zA-Z0-9.])/g,'\\')),{stdio:'inherit',windowsHide:true});
run(args);
console.log('Windows game OK',fs.statSync(exe).size);
if(fs.existsSync('verify/CheckWindows.cs'))run([...common,'/target:exe','/out:verify/CheckWindows.exe','/r:System.Web.Extensions.dll','verify/CheckWindows.cs']);

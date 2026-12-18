const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const base = path.resolve(__dirname, '..');
fs.mkdirSync(path.join(base,'outputs'),{recursive:true});
require('./build.cjs');
if(process.platform==='win32'){
  const dotnet = path.join(process.env.SystemRoot || 'C:/Windows','Microsoft.NET');
  const compiler = ['Framework64','Framework'].map(p=>path.join(dotnet,p,'v4.0.30319','csc.exe')).find(p=>fs.existsSync(p));
  if(!compiler)throw new Error('需要 .NET Framework 4.x 编译器');
  const args=[
    '/nologo','/optimize+','/codepage:65001','/utf8output','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/target:winexe','/platform:anycpu',
    '/out:outputs\\樱花消消乐-手机扫码.exe','/win32manifest:work\\sakura.manifest','/win32icon:work\\blossom.ico',
    '/resource:outputs\\樱花消消乐.html,game','/resource:work\\town.png,town','/resource:work\\luo.png,luo','/resource:work\\title.png,title',
    'work\\SakuraQr.cs','work\\LanGame.cs','work\\ScanWindow.cs'
  ];
  execFileSync(compiler,args,{cwd:base,stdio:'inherit'});
  console.log('扫码版已生成');
}

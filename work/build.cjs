const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const files=['logic','open','session','audio','art','layout','motion','game','controls','start'];
const demo=process.argv.includes('--demo');
const app=files.filter(f=>fs.existsSync(path.join(__dirname,f+'.js'))).map(f=>read(f+'.js')).join('\n\n');
let page=read('page.html').replace('@@STYLE@@',()=>read('theme.css')).replace('@@SCRIPT@@',()=>demo?app+'\n'+read('demo.js'):app);
for(const asset of ['town','mobile','sweets','luo']){
  page=page.replace('@@'+asset.toUpperCase()+'@@',()=>fs.readFileSync(path.join(__dirname,asset+'.webp')).toString('base64'));
}
if(/@@[A-Z]+@@/.test(page))throw Error('Missing resources');
const name=path.join(__dirname,demo?'demo.html':'../outputs/樱花消消乐.html');
fs.writeFileSync(name,page,'utf8');
console.log(path.basename(name),fs.statSync(name).size,'bytes');

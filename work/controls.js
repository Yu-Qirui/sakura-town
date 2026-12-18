const dialog=$('sheet');
let musicStarted=false,restoreAudio=false;
function primeAudio(){
  sound.init();
  if(!musicStarted&&!dialog.open){musicStarted=true;sound.run(true,true);}
}
function setOptions(opts={}){
  Diary.settings(opts);
  const o=Diary.options;
  sound.set(o.music,o.sfx);
  $('music').setAttribute('aria-pressed',o.music);
  const n=$('music').querySelector('[data-icon]');
  Art.put(n,Art.icon(o.music?'music':'mute'));
  $('music').title=o.music?'关闭背景音乐':'开启背景音乐';
  $('petals').hidden=!o.particles;
  document.querySelectorAll('button[data-setting]').forEach(b=>b.setAttribute('aria-checked',!!o[b.dataset.setting]));
  if(!o.hint&&state.hint&&!state.hint.manual)state.hint=null;
}
function firstTouch(ev) {
  const r=canvas.getBoundingClientRect();
  const x=floor((ev.clientX-r.left)/r.width*N),y=floor((ev.clientY-r.top)/r.height*N);
  return inside(x,y)?pos(x,y):-1;
}
function selectTile(i){
  if(busy()||i<0)return;
  const g=state.session.g,old=state.selection;
  state.hint=null;state.idle=0;
  if(g.mode==='tap'){
    if(g.board[i].s) {
      const other=Puzzle.nearby[i].find(j=>g.board[j].s);
      if(other!==undefined){act({a:i,b:other});return;}
    }
    act({a:i});return;
  }
  if(old===i){
    state.selection=-1;
    if(g.board[i].s)act({a:i});else sound.play('back');
  }else if(old!==-1&&distance(old,i)===1){
    act({a:old,b:i});
  }else {
    sound.play('tap');state.selection=i;
    if(g.board[i].s)speech('再点一次释放，滑动可合体！',2850);
    sayLive('已选中'+tileName(g.board[i]));
  }
}
function slide(ev){
  const p=state.pointer;
  if(!p||p.id!==ev.pointerId||busy())return;
  const dx=ev.clientX-p.x,dy=ev.clientY-p.y;
  const threshold=clamp(cell*(p.touch?.276:.215),6,22);
  if(max(abs(dx),abs(dy))<threshold)return;
  const x=X(p.i)+(abs(dx)>=abs(dy)?Math.sign(dx):0),y=Y(p.i)+(abs(dx)<abs(dy)?Math.sign(dy):0);
  if(!inside(x,y))return;
  const i=pos(x,y),g=state.session.g;
  if(g.mode==='tap'&&!(g.board[p.i].s&&g.board[i].s)){
    if(max(abs(dx),abs(dy))>cell*.73)p.cancel=true;
    return;
  }
  state.pointer=null;
  act({a:p.i,b:i});
}
function keyboard(e){
  root.classList.add('key-input');
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if(dialog.open)return;
  if(k==='escape'){
    if(state.replay)stopReplay();else{clearTouch();state.cursor=-1;}
    return;
  }
  if(state.replay)return;
  if(e.repeat&&!k.startsWith('arrow'))return;
  if((k==='enter'||k===' ')&&document.activeElement?.tagName==='BUTTON')return;
  if(!['r','h','f','?',' ','enter','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;
  e.preventDefault();primeAudio();
  if(k==='?'){openSheet('help');return;}
  if(busy())return;
  if(k==='h'){modeHint();return;}
  if(k==='f'||k==='r'){act({tool:k==='r'?'mix':'fever'});return;}
  canvas.focus({preventScroll:true});
  const was=state.cursor;
  if(was<0)state.cursor=27;
  if(k==='enter'||k===' ')selectTile(state.cursor);
  else{
    const axes={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]};
    const [u,v]=axes[k],a=state.cursor;
    if(inside(X(a)+u,Y(a)+v)&&was>=0)state.cursor=pos(X(a)+u,Y(a)+v);
    state.hint=null;state.idle=0;
    sayLive('第'+(Y(state.cursor)+1)+'行，第'+(X(state.cursor)+1)+'列，'+tileName(state.session.g.board[state.cursor]));
  }
}
function rules(){
  const mode=state.session.mode;
  const swapText='<p><b>滑动三消</b>　拖动交换相邻点心，或依次点两颗。横竖排成 3 颗就能消。</p>';
  const tapText='<p><b>点按爆破</b>　点 2 颗以上横竖相连的同色点心。掉落时新排成的三连会自动接着消。</p>';
  return (mode==='swap'?swapText+tapText:tapText+swapText)+
    '<h3>做出特效，再滑到一起合体！</h3>'+
    '<div class="rule"><canvas data-tile="row"></canvas><p><b>火箭</b>　扫掉一行或一列。三消排成 4 颗，点按消掉 4～5 颗。</p></div>'+
    '<div class="rule"><canvas data-tile="bomb"></canvas><p><b>炸弹</b>　炸开周围 3 × 3 格。三消拼出 T 或 L 形，点按消掉 6～7 颗。</p></div>'+
    '<div class="rule"><canvas data-tile="prism"></canvas><p><b>彩虹球</b>　清除一种颜色。三消排成 5 颗，点按消掉 8 颗以上。</p></div>'+
    '<div class="rule"><canvas data-icon="flower"></canvas><p><b>樱花爆发</b>　累计消除 70 颗后，点下方蓄满的樱花按钮清屏。</p></div>'+
    '<p class="fine">滑动模式下连点两次特效可以单独释放，点按模式下点一次就能释放。两颗相邻的特效可以合体，试试让两颗彩虹球相遇！<br>连消时按住棋盘可以加速。两种模式没有时限和步数限制，分别保存进度。<span class="desktopKeys"><br>方向键移动，空格选中。H 提示，R 洗牌，F 清屏。</span></p>'+
    '<button class="btn menuBtn" id="understood" data-skin="rose">知道啦</button>';
}
function optionsHTML(){
  const rows=[['music','背景音乐'],['sfx','消除音效'],['shake','轻微震屏'],['particles','花瓣与粒子特效'],['hint','自动提示'],['fast','加快连消动画']];
  let str=rows.map(([k,label])=>'<button class="option" data-setting="'+k+'" role="switch" aria-checked="'+!!Diary.options[k]+'">'+label+'<i class="switch" aria-hidden="true"></i></button>').join('');
  if(document.fullscreenEnabled)str+='<button class="btn menuBtn" data-skin="cream" id="fullscreen">'+(document.fullscreenElement?'退出全屏':'进入全屏')+'</button>';
  return str+'<p class="fine">'+(Diary.storage?'棋盘和纪录会保存在当前浏览器里。':'当前浏览器不允许存档，关闭后进度可能丢失。')+'关掉震屏不会影响连消奖励。</p>';
}
function records(){
  const {s,mode}=state.session;
  const line=(label,n)=>'<div class="stat">'+label+'<b>'+n.toLocaleString('zh-CN')+'</b></div>';
  return '<div class="recordTop"><canvas class="recordCat" id="recordCat"></canvas><div><b>'+(mode==='swap'?'滑动三消':'点按爆破')+' · 最高连消</b><strong>'+s.best+' 连消</strong></div></div>'+
    line('单次最高得分',s.peak)+line('单次最多消除',s.biggest)+line('累计消除',s.total)+line('累计得分',s.score)+
    (s.record?'<button data-skin="rose" class="btn menuBtn" id="replay"><canvas data-icon="play"></canvas>回放最佳连消</button><p class="fine">只回放这一步，结束后会回到当前棋盘。连消次数相同时，保留得分更高的一次。</p>':'<p class="empty">完成第一次消除，就能回看啦！</p>');
}
function openSheet(which){
  if(dialog.open)return;
  if(state.replay)stopReplay();
  state.boostId=null;
  const title={help:'怎么玩',settings:'游戏设置',record:'连消纪录'}[which];
  $('sheetTitle').textContent=title;
  Art.put($('sheetIcon'),Art.icon({help:'help',settings:'gear',record:'crown'}[which]));
  const body=$('sheetBody');
  body.innerHTML=which==='help'?rules():which==='settings'?optionsHTML():records();
  decorations(body);
  if($('recordCat'))Art.put($('recordCat'),Art.poses[state.session.s.best>1?2:0]);
  body.querySelectorAll('[data-tile]').forEach(c=>Art.put(c,Art.tile({c:3,s:c.dataset.tile})));
  state.pointer=null;state.over=-1;restoreAudio=musicStarted;
  sound.play('tap');sound.run(false);
  dialog.showModal();dialog.scrollTop=0;panelPaint();
  $('close').focus({preventScroll:true});
}
function controls(){
  window.addEventListener('pointerdown',()=>{root.classList.remove('key-input');primeAudio();},{capture:true,passive:true});
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{if(e.pointerId===state.boostId)state.boostId=null;},true);
  window.addEventListener('keydown',keyboard);
  window.addEventListener('blur',()=>{state.pointer=null;state.over=-1;state.boostId=null;});
  canvas.addEventListener('pointerdown',e=>{
    if(state.pointer||e.button!==0)return;
    if(busy()){
      state.boostId=e.pointerId;
      try{canvas.setPointerCapture(e.pointerId);}catch{}
      return;
    }
    const i=firstTouch(e);if(i<0)return;
    e.preventDefault();
    canvas.focus({preventScroll:true});
    state.cursor=-1;state.over=-1;state.hint=null;state.idle=0;
    state.pointer={i,x:e.clientX,y:e.clientY,id:e.pointerId,touch:e.pointerType==='touch'};
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    paint();
  });
  canvas.addEventListener('pointermove',e=>{
    if(state.pointer)slide(e);
    else if(!busy()&&e.pointerType!=='touch')state.over=firstTouch(e);
  });
  canvas.addEventListener('pointerleave',()=>{state.over=-1;});
  canvas.addEventListener('pointerup',e=>{
    const p=state.pointer;
    if(!p||p.id!==e.pointerId||busy())return;
    slide(e);
    if(!state.pointer)return;
    state.pointer=null;
    if(!p.cancel&&firstTouch(e)>=0)selectTile(p.i);
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(e.pointerId===state.pointer?.id)state.pointer=null;
  });
  canvas.addEventListener('blur',()=>{state.cursor=-1;});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  for(const m of ['swap','tap'])$(m).addEventListener('click',()=>switchMode(m));
  $('music').addEventListener('click',()=>{
    setOptions({music:!Diary.options.music});sound.play('tap');
    toast(Diary.options.music?'背景音乐已开启':'背景音乐已关闭',1000);
  });
  for(const key of ['help','settings','record'])$(key).addEventListener('click',()=>openSheet(key));
  $('mix').addEventListener('click',()=>act({tool:'mix'}));
  $('hint').addEventListener('click',()=>modeHint());
  $('fever').addEventListener('click',()=>act({tool:'fever'}));
  $('companion').addEventListener('click',greet);
  $('stopReplay').addEventListener('click',stopReplay);
  $('close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',async e=>{
    if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)dialog.close();
      return;
    }
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.setting){
      const k=b.dataset.setting;setOptions({[k]:!Diary.options[k]});sound.play('tap');
    }else if(b.id==='understood')dialog.close();
    else if(b.id==='fullscreen'){
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await root.requestFullscreen();
        dialog.close();
      }catch{dialog.close();toast('当前浏览器不支持全屏');}
    }else if(b.id==='replay'){
      const m=Diary.replay(state.session);
      if(m?.valid){
        dialog.close('replay');
        clearTouch();Effects.reset();buildFilm(m,true);
      }
    }
  });
  dialog.addEventListener('close',()=>{
    if(restoreAudio&&!document.hidden)sound.run(true);
    if(!state.replay)sound.play('back');
    state.idle=0;state.cursor=-1;
  });
  document.addEventListener('visibilitychange',()=>{
    state.pointer=null;state.over=-1;
    if(musicStarted)sound.run(!document.hidden&&!dialog.open);
  });
  document.addEventListener('pointerover',e=>{
    const btn=e.target.closest('button');
    if(musicStarted&&btn&&e.pointerType==='mouse'&&!btn.contains(e.relatedTarget)&&!busy()&&!dialog.open)sound.play('hover');
  });
}

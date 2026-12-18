const state={session:null,boostId:null,film:null,replay:false,selection:-1,over:-1,cursor:-1,pointer:null,
  hint:null,idle:0,time:0,pose:0,poseTimer:0,talk:0,tally:0,score:0,lastPaint:0,wrong:null,
  energy:-1,clickTimer:0,locked:false,lastWave:0};
const faces=['草莓','布丁','抹茶猫团','汽水星星','葡萄马卡龙'];
const specialNames={row:'横向火箭',col:'纵向火箭',bomb:'炸弹',prism:'彩虹球'};
const tileName=t=>t.s?specialNames[t.s]:faces[t.c];
const sayLive=s=>{$('live').textContent=s;};
const busy=()=>!!state.film||state.replay;
let toastTimer;
function toast(str,duration=1700){
  clearTimeout(toastTimer);
  const el=$('toast');el.textContent=str;el.hidden=false;
  toastTimer=setTimeout(()=>el.hidden=true,duration);
}
function defaultSpeech(){
  const {mode,s}=state.session;
  if(state.replay)return '来重看这次连消吧！';
  if(s.energy>=Diary.MAX)return '樱花满啦，随时清屏！';
  if(s.moves===0&&s.total===0&&!(s.mixed)){
    return mode==='tap'?'点一下炸弹，和火箭合体！':'把彩虹球滑向火箭吧！';
  }
  if(s.best>1&&s.moves%4===3)return '点最高连消，回看纪录！';
  return mode==='tap'?'同色相连，两颗就能消！':'三颗排成线就能消哦！';
}
function speech(str='',duration=2100){
  const label=str||defaultSpeech();
  state.talk=str?duration:0;
  if($('speech').textContent===label)return;
  $('speech').textContent=label;
  $('bubble').classList.remove('change');
  void $('speech').offsetHeight;
  $('bubble').classList.add('change');
}
function setPose(i=0,time=0,animate=true){
  if(state.pose!==i||!$('luo').width||!state.time){Art.put($('luo'),Art.poses[i]);}
  state.pose=i;state.poseTimer=time;
  const face=$('companion');
  face.classList.remove('hop','wave');
  if(animate&&i>0&&Diary.options.particles){
    void face.offsetWidth;
    face.classList.add(i===2?'hop':'wave');
  }
}
function greet(){
  if(state.replay)return;
  const {s,mode}=state.session;
  const lines=[
    '喵！我是小萝。','点心攒满 70 颗能清屏！','把两颗特效滑到一起吧！',
    mode==='swap'?'五颗一条线，变彩虹球！':'八颗一起消，变彩虹球！',
    '累了就歇会儿，我等你。','点「提示」找好棋！','今天也要开开心心！',
    s.best>1?'你的纪录是 '+s.best+' 连消！':'记得来挑战连消纪录哦！'
  ];
  const n=state.clickTimer++%lines.length;
  setPose([1,3,2,1][n%4],1380);
  speech(lines[n],3150);sound.play(n%3===2?'power':'tap');
}
function printScore(n){
  const str=String(min(99999999999999,Math.round(n))).padStart(6,'0');
  const el=$('points');if(el.dataset.value===str)return;
  el.dataset.value=str;
  Art.put(el,Art.nums(str,'#e6406e','#ffc6cb'));el.setAttribute('aria-label',n+' 分');
}
function updateHUD(hud,instant=false){
  state.score=hud.score;
  if(instant){state.tally=hud.score;printScore(state.tally);}
  $('best').textContent=hud.best;
  const val=hud.energy;
  if(val!==state.energy){
    const charged=val>=Diary.MAX;
    const previous=state.energy;
    state.energy=val;
    $('energyFill').style.width=min(100,val/Diary.MAX*100)+'%';
    $('energyValue').textContent=charged?'点击释放':val+' / '+Diary.MAX;
    $('fever').setAttribute('aria-label',charged?'樱花爆发已充满，点击清屏':'樱花爆发能量 '+val+' / '+Diary.MAX);
    $('fever').classList.toggle('charged',charged);
    skin($('fever'),charged?'rose':'cream');
    $('fever').dataset.skin=charged?'rose':'cream';
    if(charged&&previous>=0&&!instant)sound.play('power');
  }
  if(!instant){const p=$('panel');p.classList.remove('bling');void p.offsetWidth;p.classList.add('bling');}
}
function clearTouch(){
  state.selection=-1;state.hint=null;state.pointer=null;state.over=-1;state.boostId=null;state.idle=0;
}
function switchMode(mode,start=false){
  if(!start&&state.session.mode===mode)return;
  state.film=null;state.replay=false;state.cursor=-1;
  root.classList.remove('replaying');$('replayBar').hidden=true;
  Effects.reset();clearTouch();
  state.session=Diary.open(mode);
  for(const m of ['swap','tap']){
    const b=$(m),active=mode===m;
    b.setAttribute('aria-pressed',active);b.dataset.skin=active?'rose':'plain';
    skin(b);
  }
  updateHUD(state.session.s,true);
  setPose(start?0:1,start?0:965);speech();
  if(!start){sound.play('start');sayLive(mode==='swap'?'切换到滑动三消':'切换到点按爆破');}
  paint();
}
function modeHint(manual=true){
  if(busy())return;
  const {mode,g}=state.session;
  const choice=Puzzle.best(g.board,mode);
  if(!choice)return;
  state.hint={...choice,born:state.time,manual};
  if(!manual)return;
  state.selection=-1;
  const {a,b}=choice;
  const s=g.board[a].s;
  const desc=mode==='tap'?(a===b?s?'点亮着的特效棋子吧！':'点这 '+choice.set.length+' 颗相连的点心！':'点这对特效，试试合体！'):
    (g.board[a].s&&g.board[b].s?'把这两颗特效换一下！':'顺着箭头滑一下吧！');
  setPose(1,1120);speech(desc,3650);
  sayLive(desc+'第 '+(Y(a)+1)+' 行，第 '+(X(a)+1)+' 列。');
  sound.play('power');
}
function act(action) {
  if(busy())return;
  const {s,g}=state.session;
  if(action.tool==='fever'&&s.energy<Diary.MAX){
    const need=Diary.MAX-s.energy;
    speech('再消 '+need+' 颗就能清屏！',2650);setPose(1,1050);sound.play('tap');return;
  }
  const move=Diary.perform(state.session,action);
  clearTouch();
  if(!move.valid){
    const {a,b=a}=action;
    sound.play('miss');
    state.film={steps:[{kind:'miss',board:g.board,dur:a===b?201:245,a,b}],move,index:0,clock:0,miss:true};
    speech(a===b?'要有相邻的同色点心哦！':'试试把三颗连成一线！',1900);return;
  }
  if(action.tool==='mix'){
    s.mixed=true;Diary.save();
  }
  buildFilm(move,false);
}
function buildFilm(move,replay){
  const steps=[];
  if(replay)steps.push({kind:'show',a:move.a,b:move.b,dur:875,board:move.before});
  if(move.swapped)steps.push({kind:'slide',a:move.a,b:move.b,dur:137,board:move.before});
  for(const w of move.waves){
    const lastTime=max(...w.cleared.map(i=>w.times[i]),...w.events.map(e=>e.at));
    const births=Array(COUNT),parents=Array(COUNT),transforms=Array(COUNT);
    for(const m of w.make){
      for(const i of m.cells)parents[i]=m.i;
      births[m.i]=m.tile;
    }
    for(const e of w.events)if(e.kind==='transform')transforms[e.i]=e;
    const waveStep={kind:'pop',dur:lastTime+(w.make.length?222:164),board:w.board,w,
      births,parents,transforms,ni:0,ne:0};
    steps.push(waveStep);
    const dropTimes=[],delays=[];
    for(let x=0;x<N;x++){
      const len=max(...Puzzle.lines[N+x].map(i=>Y(i)-w.from[i]));
      dropTimes[x]=len?min(275,116+sqrt(len)*50):0;
      delays[x]=len?(x%3)*12:0;
    }
    const dur=max(...dropTimes.map((t,x)=>t+delays[x]))+83;
    steps.push({kind:'drop',w,board:w.out,dropTimes,delays,dur,landed:false});
  }
  if(move.shuffle)steps.push({kind:'mix',board:move.shuffle.before,out:move.shuffle.after,dur:504});
  if(replay)steps.push({kind:'still',board:move.end,dur:1100});
  state.film={steps,index:0,clock:0,move,replay};
  state.replay=replay;
  if(replay){
    root.classList.add('replaying');$('replayBar').hidden=false;skin($('stopReplay'));
    speech('纪录回放开始！',960);
  }
  stepStart(steps[0]);paint();
}
function stepStart(step){
  const film=state.film;
  if(step.kind==='slide')sound.play('swap');
  if(step.kind==='mix'){
    sound.play('shuffle');speech(film.move.tool==='mix'?'换个排列，换个心情！':'没有可消的啦，自动洗牌！',2300);setPose(1,850);
  }
  if(step.kind==='pop'){
    const w=step.w,depth=w.depth;
    if(!film.replay)updateHUD(w.hud);
    const record=film.move.record&&depth>film.move.previous?.best&&depth===film.move.waves.length;
    Effects.wave(w,record);
    if(depth>=2){
      const phrases=['','好耶！','又接上啦！','好厉害，喵！','哇！还在连！','满天都是小星星！','太强了，停不下来！'];
      speech(record&&depth>2?'新纪录！'+depth+' 连消！':phrases[min(depth,6)],1570);
      setPose(depth>2?2:3,920);
    }else if(w.combo||w.total>=9){
      setPose(3,825);speech(w.combo==='fever'?'樱花开满小镇啦！':'哇，闪闪发光！',1670);
    }else{
      setPose(1,675);speech(w.make.length?'新特效，收好啦！':'叮！甜度加一！',1130);
    }
    if(w.make.length)sound.play('power');
    sound.play('clear',min(9,depth));
    sayLive(depth+' 连消，获得 '+w.score+' 分。');
    fireEvents(step,0);
  }
}
function fireEvents(step,elapsed){
  const w=step.w;
  while(step.ne<w.events.length&&w.events[step.ne].at<=elapsed)Effects.trigger(w.events[step.ne++],w.depth);
  while(step.ni<w.cleared.length&&w.times[w.cleared[step.ni]]<=elapsed){
    const i=w.cleared[step.ni++];
    Effects.pop(i,w.board[i],w.depth,w.total);
    sound.play('pop',min(10,w.depth+(step.ni%3)));
  }
}
function filmEnd(){
  const f=state.film;
  if(!f)return;
  if(f.replay){stopReplay();return;}
  state.film=null;state.idle=0;state.boostId=null;
  if(f.miss)return;
  const {s}=state.session;
  if(f.move.record&&f.move.waves.length>=3){
    speech('新纪录！'+s.best+' 连消！',2750);setPose(2,1270);
  }else if(s.energy===Diary.MAX&&f.move.previous?.energy<Diary.MAX){
    speech('点「樱花爆发」清屏吧！',2250);setPose(1,1000);
  }
  state.lastWave=f.move.waves.length;
}
function stopReplay(){
  state.film=null;state.replay=false;clearTouch();Effects.reset();
  root.classList.remove('replaying');$('replayBar').hidden=true;
  updateHUD(state.session.s,true);speech('回到刚才的棋盘啦！',1780);
  setPose(1,950);paint();
}
function advance(dt){
  state.time+=dt;
  if(state.poseTimer>0&&(state.poseTimer-=dt)<=0)setPose();
  if(state.talk>0&&(state.talk-=dt)<=0)speech();
  if(state.tally!==state.score){
    state.tally=min(state.score,Math.ceil(state.tally+(state.score-state.tally)*(1-Math.exp(-dt*.018))));
    printScore(state.tally);
  }
  if(!state.film){
    if(state.hint&&state.time-state.hint.born>3750){state.hint=null;state.idle=0;}
    if(!state.pointer&&!state.hint&&state.selection<0){
      state.idle+=dt;
      if(Diary.options.hint&&state.idle>(state.session.s.moves===0?3650:7150))modeHint(false);
    }
  } else {
    const f=state.film;
    f.clock+=dt;
    while(f.index<f.steps.length){
      const step=f.steps[f.index];
      if(step.kind==='pop')fireEvents(step,f.clock);
      if(step.kind==='drop'&&!step.landed&&f.clock>step.dur-94){sound.play('land');step.landed=true;}
      if(f.clock<step.dur)break;
      f.clock-=step.dur;
      if(++f.index===f.steps.length){filmEnd();break;}
      stepStart(f.steps[f.index]);
    }
  }
  Effects.update(dt);
}
function highlight(i,stroke,fill,weight=.046){
  const x=X(i)*cell,y=Y(i)*cell;
  const k=cell*weight;
  Art.cut(ctx,fill,x+1,y+1,cell-2,cell-2,max(1,pixel),2);
  for(const h of [0,1])for(const v of [0,1]){
    const ax=x+(h?.954:.046)*cell,ay=y+(v?.954:.046)*cell;
    ctx.fillStyle=stroke;
    ctx.fillRect(ax,ay,(h?-1:1)*.21*cell,(v?-1:1)*k);
    ctx.fillRect(ax,ay,(h?-1:1)*k,(v?-1:1)*.21*cell);
  }
}
function drawHint(a,b){
  if(a===b)return;
  const x=(X(a)+X(b)+1)*.5*cell,y=(Y(a)+Y(b)+1)*.5*cell;
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(Y(b)-Y(a),X(b)-X(a)));
  const n=cell*.063;
  ctx.translate(sin(state.time*.009)*n,0);ctx.scale(n,n);
  ctx.beginPath();ctx.moveTo(-3,-1);ctx.lineTo(0,-1);ctx.lineTo(0,-2.8);ctx.lineTo(3.4,0);ctx.lineTo(0,2.8);ctx.lineTo(0,1);ctx.lineTo(-3,1);ctx.closePath();
  ctx.lineJoin='round';ctx.lineWidth=1.48;ctx.strokeStyle='#82314d';ctx.stroke();ctx.fillStyle='#fffae0';ctx.fill();ctx.restore();
}
function piece(t,x,y,scale=1,squash=0,alpha=1,rest=false){
  if(scale<=.015||alpha<=.015)return;
  const power=!!t.s;
  if(power&&rest)y+=sin(state.time*.004+t.id)*.024;
  const size=cell*(power?1.017:.949)*scale;
  const w=size*(1+squash),h=size*(1-squash),cx=cell*(x+.5),cy=cell*(y+.5)+size*squash*.45;
  if(power){
    const lit=(sin(state.time*.006+t.id)+1)*.5;
    ctx.fillStyle='rgba(255,207,74,'+(.25+lit*.36)*alpha+')';
    Art.cut(ctx,ctx.fillStyle,cx-.48*w,cy-.48*h,w*.96,h*.96,pixel,3);
  }
  ctx.globalAlpha=alpha;
  ctx.drawImage(Art.tile(t),cx-w/2,cy-h/2,w,h);
  if(power&&rest){
    const phase=state.time*.004+t.id;
    let r=(.145+.085*sin(phase))*cell;
    ctx.drawImage(Art.icon('spark'),cx+size*.346-r*.5,cy-h*.33-r*.5,r,r);
    r=(.127-.065*sin(phase))*cell;
    ctx.drawImage(Art.icon('spark'),cx-size*.31-r*.5,cy+h*.31-r*.5,r,r);
  }
  ctx.globalAlpha=1;
}
function preview(g,b,i){
  const tile=b[i];let cells=[];
  const color=tile.c<0?'#ffd966':Art.pal[tile.c];
  if(tile.s==='row'||tile.s==='col')cells=Puzzle.lines[tile.s==='row'?Y(i):X(i)+N];
  if(tile.s==='bomb')cells=ids.filter(j=>abs(X(j)-X(i))<=1&&abs(Y(j)-Y(i))<=1);
  if(!tile.s&&g.mode==='tap')cells=Puzzle.cluster(b,i);
  if(cells.length<2)return null;
  const insideGroup=new Set(cells);
  for(const j of cells){
    const x=X(j)*cell,y=Y(j)*cell;
    ctx.fillStyle=color+'55';ctx.fillRect(x,y,cell+.3,cell+.3);
    const w=clamp(cell*.043,1.5,5);
    ctx.fillStyle=color;
    if(!insideGroup.has(j-N))ctx.fillRect(x,y,cell,w);
    if(!insideGroup.has(j+N))ctx.fillRect(x,y+cell-w,cell,w);
    if(!X(j)||!insideGroup.has(j-1))ctx.fillRect(x,y,w,cell);
    if(X(j)===N-1||!insideGroup.has(j+1))ctx.fillRect(x+cell-w,y,w,cell);
  }
  return tile.s?null:{cells,i,c:tile.c,s:Puzzle.tapPower(cells.length,i)};
}
function previewBadge(p){
  if(!p.s)return;
  const x=X(p.i)*cell,y=Y(p.i)*cell;
  const cx=x+cell*(X(p.i)===N-1?.18:.82),cy=y+cell*(Y(p.i)===0?.85:.15);
  const k=cell*.265;
  Art.cut(ctx,'#69324d',cx-k,cy-k,k*2,k*2,pixel,2);
  Art.cut(ctx,'#fffbe4',cx-k+2,cy-k+2,k*2-4,k*2-4,pixel,1);
  ctx.drawImage(Art.tile(p),cx-k*.96,cy-k*.96,k*1.92,k*1.92);
}
function paint(){
  if(!state.session||!plate)return;
  ctx.imageSmoothingEnabled=false;ctx.drawImage(plate,0,0,sz,sz);
  const f=state.film,step=f?.steps[f.index],local=f?.clock||0,t=step?clamp(local/step.dur,0,1):0;
  const b=step?.board||state.session.g.board;
  const kind=step?.kind||'idle';
  const hint=kind==='show'?step:kind==='idle'?state.hint:null;
  const hinted=hint?(hint.set||[hint.a,hint.b]):[];
  const pulse=.5+sin(state.time*.0085)*.5;
  const sel=state.pointer?.i??state.selection;
  let group=null;
  if(kind==='idle'){
    const i=state.over,focus=sel>=0?sel:i;
    if(focus>=0&&!hint)group=preview(state.session.g,b,focus);
    if(i>=0&&i!==sel)highlight(i,'#ee93a4','#fffbd98c',.03);
    if(state.cursor>=0)highlight(state.cursor,'#8b50cb','#edd6f6');
    if(sel>=0)highlight(sel,'#f03e70','#ffb6bd',.065);
    if(state.selection>=0&&state.selection!==sel)highlight(state.selection,'#f03e70','#ffb6bd',.065);
  }
  if(hint){
    for(const i of hinted)if(i>=0)highlight(i,'#ed7751','#ffdf7f',.056);
  }
  if(kind==='slide'||kind==='miss'){
    const {a,b:d}=step;
    for(const i of ids)if(i!==a&&i!==d)piece(b[i],X(i),Y(i));
    if(a===d)piece(b[a],X(a)+sin(t*PI*5)*.121*(1-t),Y(a),1,.087*sin(PI*t));
    else{
      const u=kind==='miss'?sin(t*PI)*.76:smooth(t);
      const dx=X(d)-X(a),dy=Y(d)-Y(a);
      piece(b[d],X(d)-dx*u,Y(d)-dy*u,1-.071*sin(PI*t));
      piece(b[a],X(a)+dx*u,Y(a)+dy*u,1+.095*sin(PI*t));
    }
  }else if(kind==='pop'){
    const w=step.w;
    for(const i of ids){
      const delta=local-w.times[i],m=step.transforms[i];
      let tile=m&&local>=m.at?m:b[i];
      if(delta<0){piece(tile,X(i),Y(i));continue;}
      if(delta>154)continue;
      const u=clamp(delta/154,0,1);
      const parent=step.parents[i];
      const scale=u<.28?1+.188*sin(u/.28*PI/2):1.188*(1-smooth((u-.28)/.72));
      const q=parent===undefined?0:smooth(u);
      const x=X(i)+(parent===undefined?0:X(parent)-X(i))*q,y=Y(i)+(parent===undefined?0:Y(parent)-Y(i))*q;
      piece(tile,x,y,scale,.1*sin(PI*u),1-u**3);
    }
    for(const {i,tile} of w.make){
      const u=clamp((local-w.times[i]-85)/132,0,1);
      if(u>0)piece(tile,X(i),Y(i),cubic(u)+.14*sin(u*PI));
    }
  }else if(kind==='drop'){
    for(const i of ids){
      const x=X(i),y=Y(i),origin=step.w.from[i];
      if(y===origin){piece(b[i],x,y);continue;}
      const ms=local-step.delays[x];
      const q=clamp(ms/step.dropTimes[x],0,1);
      const bounce=sin(PI*clamp((ms-step.dropTimes[x])/80,0,1));
      const row=origin+(y-origin)*q*(.19+.81*q)-.036*bounce;
      if(row>=-1.07)piece(b[i],x,row,1,.135*bounce-.063*sin(PI*q));
    }
  }else if(kind==='mix'){
    for(const i of ids){
      const u=clamp((t-.012*distance(i,27))/.87,0,1);
      const factor=1-sin(PI*u)*.96;
      const tile=u<.5?b[i]:step.out[i];
      const x=3.5+(X(i)-3.5)*factor,y=3.5+(Y(i)-3.5)*factor;
      piece(tile,x,y,factor,0,.35+.65*factor);
    }
  }else{
    for(const i of ids){
      const marked=hint&&hinted.includes(i);
      const lift=sel===i?.085:state.over===i?.047:marked?.072*pulse:0;
      const squeeze=marked?.035*sin(state.time*.009):0;
      piece(b[i],X(i),Y(i)-lift*.31,1+lift,squeeze,1,true);
    }
    if(group)previewBadge(group);
    if(hint&&hint.a!==hint.b&&hint.a>=0&&hint.b>=0)drawHint(hint.a,hint.b);
  }
}

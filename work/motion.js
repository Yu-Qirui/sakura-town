// Effects are expressed in board coordinates so an orientation change is seamless.
const Effects=(()=>{
  const list=[];
  let dirty=false,shake=0,combo=null;
  const hues=['#ff5282','#ffb13e','#fee65a','#87df8b','#6de5ff','#be87ff'];
  const range=(a,b)=>a+random()*(b-a);
  function push(e){
    if(list.length>480)return;
    list.push({age:0,...e});
  }
  function shakeWith(size){
    if(Diary.options.shake)shake=max(shake,min(.104,size));
  }
  function flash(x,y,r,c,dur=270){
    push({type:'ring',x,y,r,c,dur});
  }
  function scatter(x,y,n,c,big=false){
    if(!Diary.options.particles)return;
    for(let k=0;k<n;k++){
      const ang=range(0,TAU),v=range(.6,big?5.9:3.25),star=k%4===0;
      push({type:star?'spark':'bit',x,y,dx:cos(ang)*v,dy:sin(ang)*v-1.35,
        c:k%3===1?'#fff5ae':k%3===2?'#fff':c,size:star?range(.13,.28):range(.055,.124),rot:ang,turn:range(-7,7),dur:range(270,big?690:490)});
    }
  }
  function pop(i,tile,depth,complex) {
    const x=X(i)+.5,y=Y(i)+.5,c=Art.pal[tile.c]||'#ff87b0';
    const many=complex>23;
    scatter(x,y,many?4:depth>2?10:7,c,depth>1);
    if(!many||i%3===0)flash(x,y,.61,'#fffdf5',210);
    if(Diary.options.particles&&depth>1&&random()>.5){
      push({type:'petal',x,y,size:range(.23,.4),c:'#ff9ab9',dx:range(-2,2),dy:range(-4,-1),rot:range(0,6),turn:range(-5,5),dur:range(400,690)});
    }
  }
  function rain(n,force=1){
    if(!Diary.options.particles)return;
    for(let k=0;k<n;k++){
      const x=random()*8,y=range(3,8);
      push({type:k%4===0?'flower':k%2===0?'spark':'bit',x,y,dx:range(-4.5,4.5),dy:range(-9,-4)*force,
        c:hues[k%6],size:k%2===0?range(.24,.51):range(.11,.23),rot:range(0,TAU),turn:range(-7,7),dur:range(690,1380)});
    }
  }
  function trigger(e,depth){
    const x=X(e.i)+.5,y=Y(e.i)+.5;
    if(e.kind==='row'||e.kind==='col'){
      sound.play('rocket');
      push({type:'beam',vertical:e.kind==='col',x,y,dur:332,c:e.kind==='col'?'#4ddcff':'#ff6998'});
      if(Diary.options.particles)scatter(x,y,10,'#fff0a1',true);
      shakeWith(.035);
    }else if(e.kind==='bomb'||e.kind==='hammer'){
      const r=(e.r||0)+.78;
      sound.play('bomb');
      push({type:'boom',x,y,r,dur:340});
      flash(x,y,r,'#fff2a1',350);
      scatter(x,y,18,'#ff925f',true);
      shakeWith(e.r===3?.099:.064);
    }else if(e.kind==='fever'||e.kind==='prism'){
      sound.play('prism');
      const all=e.kind==='fever'||e.all;
      if(all) {
        push({type:'blossom',x:4,y:4,dur:610});
        flash(4,4,6.3,'#ffe389',540);flash(4,4,5.2,'#ff8fb0',400);
        rain(44,.98);shakeWith(.088);
      } else {
        for(let k=0;k<e.targets.length;k++){
          const j=e.targets[k];
          push({type:'ray',x,y,tx:X(j)+.5,ty:Y(j)+.5,c:hues[k%6],dur:325+distance(e.i,j)*11});
        }
        shakeWith(.04);
      }
    }else if(e.kind==='transform'){
      sound.play('rain',e.i%3);flash(x,y,.64,'#ffeb7c',192);
    }
  }
  function badge(text,sub,duration=800,rank=1){
    const el=$('combo');
    combo={age:0,duration,rank,text};
    el.hidden=false;$('comboText').textContent=text;$('comboSub').textContent=sub;
    el.style.color=rank>4?'#fffda2':rank>1?'#ffed85':'#fff7ec';
    badgeDraw();
  }
  function badgeDraw(){
    if(!combo)return;
    const el=$('combo'),t=combo.age/combo.duration;
    const scale=t<.17?.51+.65*cubic(t/.17):t<.32?1.16-(t-.17)*.97:1.015;
    const size=clamp(cell*min(.70+combo.rank*.033,.90),20,89);
    el.style.left=(viewX+bx+sz*.5)+'px';el.style.top=(viewY+by+sz*(.354-.073*t))+'px';el.style.fontSize=size+'px';
    el.style.opacity=String(min(1,t*15,max(0,(1-t)*4.1)));
    el.style.transform='translate(-50%,-50%) scale('+scale+') rotate(-4deg)';
    if(t>=1){combo=null;el.hidden=true;}
  }
  function wave(w,isRecord){
    const {depth,total,score,combo}=w;
    const names={prisms:'双虹清屏！',paint:'彩虹合体！',cross3:'六线齐发！',mega:'超级爆破！',cross:'十字火箭！',fever:'樱花绽放！'};
    if(depth>1){
      badge(depth+' 连消'+(depth>=3?'！':''),'+'+score,depth>=4?940:720,depth);
      if(depth>=3){
        shakeWith(.036+.007*depth);rain(min(34,depth*3),.8);
      }
    }else if(combo||total>=12){
      badge(names[combo]||'漂亮！','+'+score,780,3);
    }else {
      const x=w.cleared.reduce((s,i)=>s+X(i)+.5,0)/total,y=w.cleared.reduce((s,i)=>s+Y(i)+.5,0)/total;
      push({type:'text',x:clamp(x,1,7),y:max(.61,y-.23),dur:585,text:'+'+score});
    }
    if(isRecord&&depth>=3){rain(15);sound.play('star',min(depth,4));}
  }
  function draw(e){
    const g=sky,t=e.age/e.dur,f=1-t,z=e.age/1000;
    g.save();
    g.globalAlpha=clamp(f*2.8,0,1);
    if(e.type==='bit'||e.type==='spark'||e.type==='petal'||e.type==='flower'){
      g.translate(e.x+e.dx*z*(1-.26*t),e.y+e.dy*z+5.8*z*z);
      g.rotate(e.rot+e.turn*z);
      const s=e.size*(.55+.45*f);
      if(e.type==='spark'||e.type==='flower'){
        g.drawImage(Art.icon(e.type),-s/2,-s/2,s,s);
      }else{
        g.fillStyle=e.c;
        g.fillRect(-s/2,-s/2,s,e.type==='bit'?s:s*.63);
        if(e.type==='petal'){g.fillStyle='#ffd7de';g.fillRect(-s/2,-s*.38,s*.8,s*.27);}
      }
    }else if(e.type==='ring'){
      g.globalAlpha=f*.89;g.lineWidth=.028+.084*f;
      g.strokeStyle=e.c;
      g.beginPath();g.arc(e.x,e.y,e.r*(.16+.84*cubic(t)),0,TAU);g.stroke();
    }else if(e.type==='beam'){
      const L=e.vertical?e.y:e.x;
      g.translate(e.x,e.y);if(e.vertical)g.rotate(PI/2);
      const w=.39*f+.07,lo=max(-L-.22,-t*19),hi=min(8.22-L,t*19);
      g.globalAlpha=f*.42;g.fillStyle=e.c;g.fillRect(lo,-w,hi-lo,2*w);
      g.globalAlpha=min(1,f*2.8);g.fillStyle=e.c;g.fillRect(lo,-w*.55,hi-lo,w*1.1);
      g.fillStyle='#fff5ad';g.fillRect(lo,-w*.35,hi-lo,.7*w);
      g.fillStyle='white';g.fillRect(lo,-w*.19,hi-lo,.38*w);
      if(t<.46)for(const j of [lo,hi])g.drawImage(Art.icon('spark'),j-.25,-.25,.5,.5);
    }else if(e.type==='ray'){
      const a=min(1,t*2.8),b=max(0,(t-.41)*1.7);
      g.beginPath();g.moveTo(e.x+(e.tx-e.x)*b,e.y+(e.ty-e.y)*b);g.lineTo(e.x+(e.tx-e.x)*a,e.y+(e.ty-e.y)*a);
      g.lineWidth=.094*f;g.strokeStyle=e.c;g.stroke();g.lineWidth=.04*f;g.strokeStyle='#fff';g.stroke();
      if(t<.47)g.drawImage(Art.icon('spark'),e.x+(e.tx-e.x)*a-.17,e.y+(e.ty-e.y)*a-.17,.34,.34);
    }else if(e.type==='boom'||e.type==='blossom'){
      const flower=e.type==='blossom',r=flower?6:e.r;
      g.translate(e.x,e.y);
      g.globalAlpha=.44*f;
      for(let j=0;j<(flower?5:9);j++){
        g.rotate(TAU/(flower?5:9));
        g.fillStyle=flower?'#ff92b1':'#ffad4f';
        g.beginPath();g.ellipse(0,r*cubic(t)*.55,r*cubic(t)*(flower?.32:.19),r*cubic(t)*.51,0,0,TAU);g.fill();
      }
      g.globalAlpha=f*.7;g.fillStyle='#fff6c2';g.beginPath();g.arc(0,0,r*t*.9,0,TAU);g.fill();
    }else if(e.type==='text'){
      g.translate(e.x,e.y-cubic(t)*.66);
      const scale=min(1,t*9);
      g.scale(scale,scale);g.textAlign='center';g.textBaseline='middle';
      g.font='900 38px Verdana,Arial,sans-serif';g.scale(.011,.011);
      g.lineJoin='round';g.lineWidth=8;g.strokeStyle='#8c3554';g.fillStyle='#fffbcd';
      g.strokeText(e.text,0,0);g.fillText(e.text,0,0);
    }
    g.restore();
  }
  function update(dt){
    if(shake>.004&&Diary.options.shake){
      $('playArea').style.transform='translate('+round((random()*2-1)*shake*cell)+'px,'+round((random()*2-1)*shake*cell)+'px)';
      shake*=.80**(dt/16.7);
    }else if(shake){$('playArea').style.transform='';shake=0;}
    if(combo){combo.age+=dt;badgeDraw();}
    if(dirty||list.length)sky.clearRect(0,0,innerWidth,innerHeight);
    dirty=list.length>0;
    if(!list.length)return;
    sky.save();sky.translate(bx+viewX,by+viewY);sky.scale(cell,cell);sky.imageSmoothingEnabled=false;
    let write=0;
    for(const e of list){
      e.age+=dt;
      if(e.age>=e.dur)continue;
      list[write++]=e;draw(e);
    }
    list.length=write;
    sky.restore();
  }
  function reset(){
    list.length=0;combo=null;shake=0;dirty=false;
    $('combo').hidden=true;$('playArea').style.transform='';
    sky.clearRect(0,0,innerWidth,innerHeight);
  }
  return {pop,rain,trigger,wave,flash,scatter,badge,update,reset,shakeWith};
})();

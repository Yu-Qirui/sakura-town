function petals(){
  const el=$('petals');
  const r=new Puzzle.Random(4726);
  for(let i=0;i<26;i++){
    const p=document.createElement('i'),sz=6+r.int(11);
    Object.assign(p.style,{left:(i*97/26)+'%',width:sz+'px',height:round(sz*.72)+'px',
      opacity:.58+r.float()*.39,animationDuration:(9+8*r.float())+'s',animationDelay:(-r.float()*25)+'s'});
    el.appendChild(p);
  }
}
async function start(){
  await Promise.all([$('pieces').decode(),$('actorImage').decode()]);
  Art.load($('pieces'),$('actorImage'));
  decorations();Art.put($('wordmark'),Art.logo());
  $('favicon').href=Art.icon('flower').toDataURL();
  petals();setOptions();layout();switchMode(Diary.current,true);controls();
  let pending=false;
  const refresh=()=>{
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;state.pointer=null;layout();paint();});
  };
  window.addEventListener('resize',refresh);
  window.addEventListener('orientationchange',refresh);
  window.visualViewport?.addEventListener('resize',refresh);
  let last=performance.now(),active=false;
  function update(t){
    const dt=clamp(t-last,0,70);last=t;
    if(!document.hidden&&!dialog.open){
      const was=busy();
      advance(was?dt*(state.boostId!==null?2.45:Diary.options.fast?1.57:1):dt);
      sound.tick();
      if(was||active||state.pointer||t-state.lastPaint>=36){
        paint();state.lastPaint=t;
      }
      active=was;
    }
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}
start().catch(err=>{
  console.error(err);
  toast('画面载入失败，请用浏览器重新打开游戏。',60000);
});

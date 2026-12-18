const hostPlatform='NATIVE_PLATFORM';
window.sakuraAndroid=hostPlatform==='android';
window.sakuraDesktop=hostPlatform==='windows'&&!!window.chrome?.webview;
window.sakuraPaused=false;
window.sakuraPause=paused=>{
  window.sakuraPaused=!!paused;
  state.pointer=null;state.over=-1;state.boostId=null;
  sound.set(!paused&&Diary.options.music,!paused&&Diary.options.sfx);
  if(musicStarted)sound.run(!paused&&!document.hidden&&!dialog.open);
};
window.sakuraBack=()=>{
  if(dialog.open){dialog.close();return true;}
  if(state.replay){stopReplay();return true;}
  if(state.selection>=0||state.cursor>=0){clearTouch();state.cursor=-1;return true;}
  return false;
};
if(window.sakuraDesktop){
  addEventListener('keydown',ev=>{
    if(ev.key==='F11'&&!ev.repeat){
      ev.preventDefault();ev.stopImmediatePropagation();window.chrome.webview.postMessage('fullscreen');
    }
    if(ev.key==='Escape'&&window.sakuraMax&&!dialog.open&&!state.replay&&state.selection<0){
      ev.preventDefault();ev.stopImmediatePropagation();window.chrome.webview.postMessage('windowed');
    }
  },true);
}
window.addEventListener('pagehide',()=>{Diary.save();window.sakuraPause(true);});
window.addEventListener('pageshow',()=>{if(!document.hidden)window.sakuraPause(false);});
window.addEventListener('contextmenu',ev=>ev.preventDefault());
document.addEventListener('visibilitychange',()=>{window.sakuraPause(document.hidden);});
if(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function'){
  dialog.showModal=()=>{dialog.setAttribute('open','open');root.classList.add('sheet-open');};
  dialog.close=()=>{dialog.removeAttribute('open');root.classList.remove('sheet-open');dialog.dispatchEvent(new Event('close'));};
  if(!('open' in dialog))Object.defineProperty(dialog,'open',{get(){return dialog.hasAttribute('open');}});
}
function panelStyle(){
  if(CSS.supports('font-size','1cqw'))return;
  const w=$('panel').offsetWidth;
  if(w)variable('score-unit',w/100);
}
addEventListener('resize',()=>requestAnimationFrame(()=>requestAnimationFrame(panelStyle)));
requestAnimationFrame(()=>requestAnimationFrame(panelStyle));

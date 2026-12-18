// Mode progress is independent, including its highest chain and its replay.
const Diary=(()=>{
  const KEY='pocket.match.v3', MAX=70;
  const reduce=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const defaults={music:true,sfx:true,shake:!reduce,particles:!reduce,hint:true,actor:0,fast:false};
  let storage=true, data;
  try{data=JSON.parse(localStorage.getItem(KEY));}catch{}
  if(!data||typeof data!=='object'||Array.isArray(data))data={};
  data.mode=data.mode==='tap'?'tap':'swap';
  data.settings={...defaults,...data.settings};
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(data));storage=true;}catch{storage=false;}
  }
  function validSnapshot(s){
    return s&&Array.isArray(s.pieces)&&s.pieces.length===Puzzle.COUNT&&s.pieces.every(n=>Number.isInteger(n)&&n>=0&&n<=40&&n%10<=4);
  }
  function pack(g){
    return {seed:g.r.seed,pieces:g.board.map(t=>t.s==='prism'?40:t.c+10*['','row','col','bomb'].indexOf(t.s))};
  }
  function unpack(mode,snap){
    return new Puzzle.Game({mode,seed:snap.seed,layout:snap.pieces.map(n=>({c:n%10,s:['','row','col','bomb','prism'][Math.floor(n/10)]}))});
  }
  function fresh(mode) {
    const g=openingBoard(mode);
    return {...pack(g),score:0,energy:0,moves:0,total:0,best:0,peak:0,biggest:0,record:null};
  }
  function open(mode) {
    data.mode=mode;
    let s=data[mode];
    if(!validSnapshot(s))s=data[mode]=fresh(mode);
    const g=unpack(mode,s);
    if(!Puzzle.hasMove(g.board,mode)||(mode==='swap'&&Puzzle.groups(g.board).length)){
      g.reflow();Object.assign(s,pack(g));
    }
    if(!s.record||!validSnapshot(s.record.board))s.record=null;
    save();
    return {mode,g,s};
  }
  function perform(session,action){
    const {mode,g,s}=session;
    const previous=pack(g);
    const result=g.turn(action);
    if(!result.valid)return result;
    const entries=result.waves;
    const count=entries.length;
    const prev={score:s.score,energy:s.energy,best:s.best};
    if(count){
      if(action.tool==='fever')s.energy=0;
      for(const w of entries){
        s.score+=w.score;
        s.total+=w.total;
        if(action.tool!=='fever'||w.depth>1)s.energy=Math.min(MAX,s.energy+w.total);
        w.hud={score:s.score,energy:s.energy,best:Math.max(s.best,w.depth)};
      }
      if(count>s.best||count===s.best&&result.score>(s.record?.score||0)){
        s.record={board:previous,action,score:result.score,chain:count,total:result.total};
      }
      s.moves++;
      s.best=Math.max(count,s.best);
      s.peak=Math.max(s.peak,result.score);
      s.biggest=Math.max(s.biggest,result.total);
    }
    result.previous=prev;
    result.record=count>prev.best;
    Object.assign(s,pack(g));save();
    return result;
  }
  function replay(session){
    const record=session.s.record;
    if(!record)return;
    return unpack(session.mode,record.board).turn(record.action);
  }
  function settings(obj){
    Object.assign(data.settings,obj);save();
  }
  return {MAX,open,perform,replay,save,settings,get current(){return data.mode;},get options(){return data.settings;},get storage(){return storage;}};
})();

const fs=require('fs'),assert=require('node:assert/strict');
const logic=['logic','open','session'].map(f=>fs.readFileSync(__dirname+'/'+f+'.js','utf8')).join('\n');
const db=new Map();
const storage={setItem(k,v){db.set(k,v)},getItem(k){return db.get(k)}};
const activate=()=>Function('localStorage',logic+';return {Puzzle,Diary}')(storage);
let {Puzzle,Diary}=activate();
const r=new Puzzle.Random(3488);
const modes=['swap','tap'];
let last={swap:null,tap:null},records={swap:null,tap:null};
let total=0,spent=0;
for(let m=0;m<300;m++){
 if(m%7===0)({Puzzle,Diary}=activate());
 let mode=modes[m%2];
 let session=Diary.open(mode);
 const {s,g}=session;
 if(last[mode])assert.equal(JSON.stringify(s),last[mode]);
 for(let j=0;j<102;j++){
   let a;
   if(j===0&&m>=2){a={tool:'mix'};}
   else if(s.energy>=Diary.MAX&&r.float()>.37){a={tool:'fever'};spent++;}
   else if(r.float()>.65){a=Puzzle.best(g.board,mode);}
   else {a=r.pick(Puzzle.choices(g.board,mode));}
   const v=Diary.perform(session,a);assert(v.valid);
   total++;
   if(v.waves.length&&!records[mode]||v.waves.length>(records[mode]?.waves||0)||(v.waves.length===records[mode]?.waves&&v.score>records[mode]?.score)){
     records[mode]={waves:v.waves.length,score:v.score,board:v.end.map(t=>t.c+' '+t.s)};
   }
   if(mode==='swap')assert(!Puzzle.groups(g.board).length);
   assert(Puzzle.hasMove(g.board,mode));
   if(j%9===3){
     const copy=JSON.stringify(s);
     const v2=Diary.replay(session);
     assert.equal(JSON.stringify(s),copy);
     if(s.record){
       assert.equal(v2.score,records[mode].score);assert.equal(v2.waves.length,records[mode].waves);
       assert.deepEqual(v2.end.map(t=>t.c+' '+t.s),records[mode].board);
     }
   }
   assert(s.energy>=0&&s.energy<=Diary.MAX);
 }
 last[mode]=JSON.stringify(s);
}
console.log(total,'actions;',spent,'full boards. Stored bytes:',Buffer.byteLength([...db.values()][0]));
for(const k of modes){
 const {s}=Diary.open(k);console.log(k,'moves',s.moves,'score',s.score,'total',s.total,'best',s.best,'peak',s.peak);
}
for(const mode of modes){
 const g=new Puzzle.Game({mode,seed:900});
 const initial=JSON.stringify(g.board);
 if(mode==='swap'){
   const [a,b]=Puzzle.edges.find(([a,b])=>!Puzzle.canSwap(g.board,a,b));
   assert(!g.turn({a,b}).valid);
 }else{
   const a=Puzzle.ids.find(i=>Puzzle.cluster(g.board,i).length===1);
   assert(!g.turn({a}).valid);
 }
 assert.equal(initial,JSON.stringify(g.board));
}
console.log('Mode switching, records, invalid actions, replays and repeated page loads passed.');

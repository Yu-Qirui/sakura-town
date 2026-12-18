const fs=require('fs'),assert=require('node:assert/strict');
const Puzzle=Function(fs.readFileSync(__dirname+'/logic.js','utf8')+';return Puzzle;')();
const {Game,Random,ids,groups,hasMove,choices,canSwap,best}=Puzzle;
const r=new Random(513045);
function verify(g){
  assert.equal(g.board.length,64);
  assert.equal(new Set(g.board.map(t=>t.id)).size,64);
  for(const t of g.board) assert.ok(t.c>=0&&t.c<g.n||t.c===-1&&t.s==='prism');
  if(g.mode==='swap')assert.equal(groups(g.board).length,0);
  assert.ok(hasMove(g.board,g.mode));
}
for(const mode of ['tap','swap']){
  const stats={games:0,moves:0,clears:0,maxCombo:0,totalCombo:0,powers:0,shuffles:0,points:0};
  for(let i=0;i<100;i++){
    const g=new Game({seed:12345+i*925,mode,colors:5+i%2});
    verify(g);
    stats.games++;
    for(let j=0;j<75;j++){
      const list=choices(g.board,g.mode);
      const before=JSON.stringify(g.board);
      const m=j%11===4?{tool:'hammer',a:r.int(64)}:j%25===22?{tool:'fever'}:j%23===12?{tool:'mix'}:j%4===0?best(g.board,g.mode):r.pick(list);
      assert.equal(JSON.stringify(g.board),before);
      const v=g.turn(m);
      assert(v.valid);
      assert.equal(JSON.stringify(v.before),before);
      verify(g);
      for(const w of v.waves){
        assert.equal(w.total,w.cleared.length);assert(w.total>0&&w.total<=64);
        assert.equal(w.after.filter(t=>t!==null).length,64-w.total+w.make.length);
        for(const i of ids){
          const from=w.from[i];
          assert.ok(from<=Math.floor(i/8));
          if(from>=0)assert.equal(w.out[i].id,w.after[from*8+i%8].id);
        }
        stats.powers+=w.make.length;
      }
      stats.moves++;stats.clears+=v.total;stats.maxCombo=Math.max(stats.maxCombo,v.waves.length);stats.totalCombo+=v.waves.length;
      if(v.shuffle)stats.shuffles++;
      stats.points+=v.score;
    }
  }
  console.log(mode,stats);
  for(const s of ['row','col','bomb','prism'])for(const t of ['row','col','bomb','prism']){
    const g=new Game({mode,seed:301,start:[{i:27,s},{i:28,s:t}]});
    const v=g.turn({a:27,b:28});
    assert(v.valid);assert(v.waves[0].combo);verify(g);
  }
}
console.log('all checks passed');

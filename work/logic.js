// Rules are independent of the display. Positions are row-major from the top left.
const Puzzle = (() => {
  const N=8, COUNT=N*N;
  const ids=Array.from({length:COUNT},(_,i)=>i);
  const X=i=>i%N, Y=i=>(i/N)|0, pos=(x,y)=>x+N*y;
  const inside=(x,y)=>x>=0&&y>=0&&x<N&&y<N;
  const distance=(a,b)=>Math.abs(X(a)-X(b))+Math.abs(Y(a)-Y(b));
  const nearby=ids.map(i=>[i-1,i+1,i-N,i+N].filter(j=>j>=0&&j<COUNT&&distance(i,j)===1));
  const lines=Array.from({length:2*N},(_,i)=>Array.from({length:N},(_,j)=>i<N?pos(j,i):pos(i-N,j)));
  const edges=ids.flatMap(i=>nearby[i].filter(j=>j>i).map(j=>[i,j]));
  function swap(b,a,c){const t=b[a];b[a]=b[c];b[c]=t;}
  function groups(b,tapFalls=null){
    const out=[];
    for(let l=0;l<lines.length;l++){
      const line=lines[l];
      for(let p=0,q;p<N;p=q){
        const c=tapFalls&&b[line[p]].s?-1:b[line[p]].c;
        for(q=p+1;q<N&&c>=0&&b[line[q]].c===c&&!(tapFalls&&b[line[q]].s);q++);
        if(q-p<3) continue;
        const cells=line.slice(p,q);
        if(tapFalls){
          // In tap mode existing groups wait for the player. A fresh landing can
          // only trigger lines that were actually made by the fall.
          const offset=Y(cells[0])-tapFalls[cells[0]];
          if(cells.every(i=>tapFalls[i]>=0&&Y(i)-tapFalls[i]===offset))continue;
        }
        const g={cells:new Set(cells),runs:[{cells,row:l<N}],color:c};
        for(let j=out.length-1;j>=0;j--){
          const h=out[j];
          if(h.color===c&&cells.some(i=>h.cells.has(i))){
            for(const i of h.cells)g.cells.add(i);
            g.runs.push(...h.runs);out.splice(j,1);
          }
        }
        out.push(g);
      }
    }
    return out;
  }
  function cluster(b,start) {
    if(b[start].s)return [start];
    const q=[start],c=b[start].c;
    const hit=new Set(q);
    for(let k=0;k<q.length;k++) for(const i of nearby[q[k]])
      if(b[i].c===c&&!b[i].s&&!hit.has(i)){hit.add(i);q.push(i);}
    return q;
  }
  function lineAt(b,i) {
    const c=b[i].c;
    if(c<0) return false;
    const x=X(i), y=Y(i);
    return (x>=2&&b[i-1].c===c&&b[i-2].c===c)||
      (x>0&&x<N-1&&b[i-1].c===c&&b[i+1].c===c)||
      (x+2<N&&b[i+1].c===c&&b[i+2].c===c)||
      (y>=2&&b[i-N].c===c&&b[i-N*2].c===c)||
      (y>0&&y<N-1&&b[i-N].c===c&&b[i+N].c===c)||
      (y+2<N&&b[i+N].c===c&&b[i+N*2].c===c);
  }
  function canSwap(b,a,d){
    if(!b[a]||!b[d]||distance(a,d)!==1)return false;
    if(b[a].s||b[d].s)return true;
    if(b[a].c===b[d].c)return false;
    swap(b,a,d);const ok=lineAt(b,a)||lineAt(b,d);swap(b,a,d);
    return ok;
  }
  function choices(b,mode) {
    if(mode==='tap') {
      const done=new Set(), actions=[];
      for(const i of ids) {
        if(done.has(i))continue;
        const set=cluster(b,i);
        set.forEach(j=>done.add(j));
        if(b[i].s || set.length>1) actions.push({a:i,b:i,set});
        if(b[i].s) for(const j of nearby[i]) if(i<j&&b[j].s)actions.push({a:i,b:j,set:[i,j]});
      }
      return actions;
    }
    const choices=[];
    for(const [a,d] of edges) if(canSwap(b,a,d)) choices.push({a,b:d});
    return choices;
  }
  function hasMove(b,mode) {
    if(b.some(x=>x.s)) return true;
    if(mode==='tap')return edges.some(([a,d])=>b[a].c===b[d].c);
    return edges.some(([a,d])=>canSwap(b,a,d));
  }
  class Random{
    constructor(seed){this.seed=seed>>>0||0x87b0ace;}
    float(){
      let t=this.seed=(this.seed+0x6D2B79F5)>>>0;
      t=Math.imul(t^t>>>15,1|t);
      t^=t+Math.imul(t^t>>>7,61|t);
      return ((t^t>>>14)>>>0)/4294967296;
    }
    int(n) {return (this.float()*n)|0;}
    pick(arr){return arr[this.int(arr.length)];}
    shuffle(arr){
      for(let i=arr.length-1;i>0;i--)swap(arr,i,this.int(i+1));
      return arr;
    }
  }
  function madePower(g) {
    if(g.runs.some(r=>r.cells.length>=5)) return 'prism';
    if(g.runs.length>1)return 'bomb';
    if(g.cells.size===4)return g.runs[0].row?'row':'col';
    return '';
  }
  function tapPower(size,at){
    return size>=8?'prism':size>=6?'bomb':size>=4?((X(at)+Y(at))%2?'row':'col'):'';
  }
  function best(b,mode){
    let hint=null,value=-Infinity;
    for(const act of choices(b,mode)){
      const {a,b:d}=act;
      const t=b[a],u=b[d];
      let v=0;
      if(a!==d&&t.s&&u.s)v=130+(t.s==='prism'||u.s==='prism'?40:0);
      else if(t.s||u.s)v=({'prism':29,'bomb':18,'col':13,'row':13})[t.s||u.s];
      else if(mode==='tap') v=act.set.length*4;
      else {
        swap(b,a,d);
        const gs=groups(b);
        for(const g of gs)v+=g.cells.size+({'prism':38,'bomb':30,'row':19,'col':19,'':0})[madePower(g)];
        if(gs.length&&!gs[0].cells.has(d)) {act.a=d;act.b=a;}
        swap(b,a,d);
      }
      // Prefer a central move in a tie.
      v-=.015*((X(a)-3.5)**2+(Y(a)-3.5)**2);
      if(v>value){hint=act;value=v;}
    }
    return hint;
  }
  class Game {
    constructor({mode='swap',colors=5,seed=Date.now(),start=[],layout=null}={}){
      this.mode=mode;
      this.n=colors;
      this.r=new Random(seed);
      this.serial=1;
      this.board=layout?layout.map(t=>this.tile(t.c,t.s)):this.fresh();
      for(const {i,s,c} of start)this.board[i]=this.tile(c??this.board[i].c,s);
    }
    tile(c,s=''){return {c:s==='prism'?-1:c,s,id:this.serial++};}
    fresh(){
      let b;
      for(let k=0;k<90;k++){
        b=[];
        for(const i of ids){
          const opts=[];
          for(let c=0;c<this.n;c++){
            if(this.mode==='swap'){
              if(X(i)>=2&&b[i-1].c===c&&b[i-2].c===c)continue;
              if(Y(i)>=2&&b[i-N].c===c&&b[i-2*N].c===c)continue;
            }
            opts.push(c);
            if(this.mode==='tap'){
              if(X(i)>0&&b[i-1].c===c)opts.push(c,c);
              if(Y(i)>0&&b[i-N].c===c)opts.push(c,c);
            }
          }
          b.push(this.tile(this.r.pick(opts)));
        }
        const moves=choices(b,this.mode);
        if(moves.length>=5 && (this.mode!=='tap'||moves.some(m=>m.set.length>=6))) return b;
      }
      return b;
    }
    reflow(){
      const b=this.board, t=b.slice();
      for(let k=0;k<120;k++){
        this.r.shuffle(t);
        if((this.mode==='tap'||!groups(t).length)&&hasMove(t,this.mode)){
          this.board=t;
          return t;
        }
      }
      const fresh=this.fresh(), slots=this.r.shuffle(ids.slice());
      for(const tile of b)if(tile.s){
        let j=slots.findIndex(i=>tile.c===-1||fresh[i].c===tile.c);
        if(j===-1)j=0;
        const i=slots.splice(j,1)[0];
        fresh[i]=tile.c===fresh[i].c||tile.c===-1?tile:this.tile(fresh[i].c,tile.s);
      }
      this.board=fresh;return fresh;
    }
    // Falls are expressed as starting rows, including off-board spawn positions.
    drop(b) {
      const out=Array(COUNT),from=Array(COUNT);
      for(let x=0;x<N;x++){
        let write=N-1;
        for(let y=write;y>=0;y--){
          const t=b[pos(x,y)];
          if(t){const i=pos(x,write--);out[i]=t;from[i]=y;}
        }
        const top=write+1;
        while(write>=0){
          const i=pos(x,write);
          const same=[];
          if(this.mode==='tap'){
            if(x>0&&out[i-1].c>=0)same.push(out[i-1].c);
            if(write<N-1&&out[i+N].c>=0)same.push(out[i+N].c);
          }
          let c=same.length&&this.r.float()<.28?this.r.pick(same):this.r.int(this.n);
          out[i]=this.tile(c);from[i]=write-top;write--;
        }
      }
      return {out,from};
    }
    valid({a,b=a,tool}) {
      const g=this.board;
      if(tool==='mix'||tool==='fever')return true;
      if(!g[a]||!g[b])return false;
      if(tool==='hammer')return true;
      if(a===b)return !!g[a].s||(this.mode==='tap'&&cluster(g,a).length>1);
      if(this.mode==='tap')return distance(a,b)===1&&!!g[a].s&&!!g[b].s;
      return canSwap(g,a,b);
    }
    turn(action) {
      const {a,b=a,tool=''}=action;
      const before=this.board, valid=this.valid(action);
      const result={valid,a,b,before,tool,waves:[],score:0,counts:Array(this.n).fill(0),total:0};
      if(!valid)return result;
      if(tool==='mix'){
        result.shuffle={before,after:this.reflow()};
        result.end=this.board;
        return result;
      }
      const swapped= !tool&&a!==b;
      result.swapped=swapped;
      let board=before.slice();
      if(swapped)swap(board,a,b);
      let gs=this.mode==='swap'?groups(board):[];
      for(let depth=1;depth===1||gs.length;depth++){
        const wave=this.resolve(board,gs,depth,action);
        if(!wave.total)throw Error('An empty move cannot advance the game.');
        result.score+=wave.score;
        result.total+=wave.total;
        for(let c=0;c<this.n;c++)result.counts[c]+=wave.counts[c];
        result.waves.push(wave);
        board=wave.out;
        gs=groups(board,this.mode==='tap'?wave.from:null);
        if(depth>=45)break;
      }
      this.board=board;
      if(!hasMove(board,this.mode)||gs.length)result.shuffle={before:board,after:this.reflow()};
      result.end=this.board;
      return result;
    }
    resolve(board,gs,depth,action){
      const {a,b=a,tool=''}=action;
      const first=depth===1, b0=board;
      const events=[], make=[], activated=new Set(), times=Array(COUNT).fill(Infinity);
      const pending=[], changed=new Map();
      let combo='', active=0;
      const pulse=(i,at=0)=>{
        if(!b0[i])return;
        at=Math.min(495,Math.max(0,Math.floor(at)));
        if(times[i]<=at)return;
        times[i]=at;
        if((changed.get(i)||b0[i]).s&&!activated.has(i)) pending.push({i,at});
      };
      const area=(i,r)=>ids.filter(j=>Math.abs(X(i)-X(j))<=r&&Math.abs(Y(i)-Y(j))<=r);
      const add=(kind,i,at=0,props={})=>events.push({kind,i,at,...props});
      const dominant=()=>{
        const n=Array(this.n).fill(0);
        for(const t of b0)if(t.c>=0)n[t.c]++;
        return n.indexOf(Math.max(...n));
      };
      const spark=(i,s,at=0,color=-1)=>{
        active++;
        const x=X(i),y=Y(i);
        if(s==='row'||s==='col'){
          const along=s==='row'?lines[y]:lines[x+N];
          add(s,i,at);
          along.forEach(j=>pulse(j,at+17*distance(i,j)));
        }else if(s==='bomb'||s==='mega'){
          const r=s==='bomb'?1:3;
          add('bomb',i,at,{r});
          area(i,r).forEach(j=>pulse(j,at+Math.hypot(X(i)-X(j),Y(i)-Y(j))*35));
        }else if(s==='prism'||s==='all'){
          const c=color<0?dominant():color;
          const targets=ids.filter(j=>s==='all'||b0[j].c===c);
          add('prism',i,at,{targets,c,all:s==='all'});
          targets.forEach(j=>pulse(j,at+62+13*distance(i,j)));
        }
      };
      const both=first&&!tool&&a!==b&&b0[a].s&&b0[b].s;
      if(first&&tool==='hammer'){
        add('hammer',a,0);pulse(a,32);
      } else if(first&&tool==='fever'){
        combo='fever';
        const i=pos(3,3);
        add('fever',i,0);
        for(const j of ids)pulse(j,Math.hypot(X(j)-3.5,Y(j)-3.5)*41);
      } else if(both){
        const sa=b0[a].s,sb=b0[b].s;
        activated.add(a);activated.add(b);
        pulse(a);pulse(b);
        if(sa==='prism'&&sb==='prism'){
          combo='prisms';spark(b,'all');
        }else if(sa==='prism'||sb==='prism'){
          const j=sa==='prism'?b:a,p=j===b?a:b,c=b0[j].c;
          const targets=ids.filter(k=>b0[k].c===c);
          add('prism',p,0,{targets,c});
          combo='paint';
          for(const k of targets){
            const s=b0[j].s==='bomb'?'bomb':(X(k)+Y(k))%2?'row':'col';
            const time=52+distance(k,p)*11;
            if(!b0[k].s || k===j) {
              changed.set(k,{...b0[k],s});
              add('transform',k,time,{s,c});
            }
            if(k!==j)pulse(k,time+129);
          }
          spark(j,b0[j].s,159);
        }else if(sa==='bomb'&&sb==='bomb'){
          combo='mega';spark(b,'mega');
        }else if(sa==='bomb'||sb==='bomb'){
          combo='cross3';
          for(let off=-1;off<=1;off++){
            if(inside(X(b)+off,Y(b)))spark(b+off,'col',Math.abs(off)*61);
            if(inside(X(b),Y(b)+off))spark(b+off*N,'row',Math.abs(off)*61);
          }
        }else {
          combo='cross';spark(b,'row');spark(b,'col');
        }
      }else if(first&&!tool&&(b0[a].s||b0[b].s)){
        const i=b0[b].s?b:a,j=i===a?b:a;
        activated.add(i);pulse(i);
        spark(i,b0[i].s,0,b0[j].c);
      }else if(first&&this.mode==='tap'){
        const cells=cluster(b0,a),s=tapPower(cells.length,a);
        cells.forEach(j=>pulse(j,distance(a,j)*18));
        if(s)make.push({i:a,tile:this.tile(b0[a].c,s),cells});
      }
      if(!both&&!(first&&tool)){
        for(const g of gs){
          const cells=[...g.cells],s=madePower(g);
          for(const i of cells)pulse(i);
          if(!s)continue;
          const center=Math.floor(cells.length/2);
          let at=first&&g.cells.has(b)?b:first&&g.cells.has(a)?a:cells[center];
          if(g.runs.length>1&&!(first&&(at===a||at===b))){
            at=cells.find(i=>g.runs.filter(r=>r.cells.includes(i)).length>1)??at;
          }
          if(b0[at].s)at=cells.find(i=>!b0[i].s)??at;
          make.push({i:at,tile:this.tile(g.color,s),cells});
        }
      }
      while(pending.length){
        pending.sort((p,q)=>q.at-p.at);
        const {i,at}=pending.pop();
        if(activated.has(i)||at!==times[i])continue;
        activated.add(i);
        const t=changed.get(i)||b0[i];
        spark(i,t.s,Math.min(at+33,504));
      }
      const cleared=ids.filter(i=>times[i]!==Infinity);
      cleared.sort((p,q)=>times[p]-times[q]);
      const after=b0.slice(),counts=Array(this.n).fill(0);
      for(const i of cleared){
        if(b0[i].c>=0)counts[b0[i].c]++;
        after[i]=null;
      }
      for(const m of make)after[m.i]=m.tile;
      const {out,from}=this.drop(after);
      const total=cleared.length;
      const score=Math.round((total*10+make.length*30+active*15+(combo?50:0))*(1+.35*Math.min(7,depth-1))/5)*5;
      events.sort((l,r)=>l.at-r.at);
      return {board,depth,times,cleared,counts,out,from,events,make,after,total,score,combo,active};
    }
  }
  return {N,COUNT,ids,edges,X,Y,pos,inside,nearby,distance,lines,groups,hasMove,canSwap,cluster,choices,best,Random,Game,swap,tapPower,madePower};
})();

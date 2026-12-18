const $=id=>document.getElementById(id);
const clamp=(n,a,b)=>Math.min(Math.max(n,a),b);
const {N,COUNT,ids,X,Y,pos,inside,distance}=Puzzle;
const {sin,cos,PI,abs,floor,round,max,min,sqrt,random}=Math;
const TAU=PI*2, smooth=t=>t*t*(3-2*t), cubic=t=>1-(1-t)**3;
const root=document.documentElement, view=$('view'), canvas=$('board'), fx=$('fx');
const ctx=canvas.getContext('2d'), sky=fx.getContext('2d');
let W=0,H=0,field=0,sz=0,cell=0,pixel=3,ratio=1,portrait=false,wide=false;
let bx=0,by=0,viewX=0,viewY=0,plate=null;
function fit(c,w,h,r=ratio){
  c.width=round(w*r);c.height=round(h*r);
  const g=c.getContext('2d');g.setTransform(c.width/w,0,0,c.height/h,0,0);g.imageSmoothingEnabled=false;return g;
}
function rect(el,x,y,w,h) {
  if(typeof el==='string')el=$(el);
  Object.assign(el.style,{left:round(x)+'px',top:round(y)+'px',width:round(w)+'px',height:round(h)+'px'});
}
function variable(k,n){root.style.setProperty('--'+k,typeof n==='string'?n:n+'px');}
function skin(el,type=el.dataset.skin){
  if(!el||!el.isConnected)return;
  let canvas=el.querySelector(':scope > .skin');
  if(!canvas){
    canvas=document.createElement('canvas');canvas.className='skin';canvas.setAttribute('aria-hidden','true');el.prepend(canvas);
  }
  const w=el.clientWidth,h=el.clientHeight;
  if(!w||!h)return;
  const g=fit(canvas,w,h);
  if(type==='plain')return;
  const p=type==='panel'?max(2,min(pixel,round(w/89))):type==='bubble'?max(2,pixel-1):min(pixel,max(2,round(min(w,h)/18)));
  const r=min(w,h)<60?2:3;
  const face=(col,left,top,right,bottom,rad=r)=>Art.cut(g,col,p*left,p*top,w-(left+right)*p,h-(top+bottom)*p,p,rad);
  const {ink}=Art;
  face(ink,0,0,0,0);
  if(type==='rose'){
    face('#be385d',1,1,1,1,r-1);
    face('#ff7996',1,1,1,2,r-1);
    face('#fa6489',2,2,2,2,r-1);
    Art.box(g,'#ffb2bc',p*3,p,w-p*6,p);
    Art.box(g,'#ffe4da',p*2,p*2,p*2,p);
  }else if(type==='bubble'){
    face('#fffbee',1,1,1,1,r-1);
  }else if(type==='modes'||type==='flat'){
    face('#efb3ab',1,1,1,1,r-1);face('#fff6e5',1,1,1,2,r-1);
  }else if(type==='panel'){
    face('#df8e91',1,1,1,1,r-1);face('#ffd2bc',1,1,1,2,r-1);face('#fff9e7',2,2,2,3,r-1);
    Art.box(g,'#fffdf5',4*p,p,w-8*p,p);
    for(const x of [2*p,w-3*p])for(const y of [2*p,h-4*p])Art.box(g,'#f59699',x,y,p,p);
  }else{
    face('#dc9495',1,1,1,1,r-1);face('#ffd6bd',1,1,1,2,r-1);face('#fff7e4',1,1,1,3,r-1);
    Art.box(g,'#fffdf3',p*3,p,w-6*p,p);
  }
}
function decorations(el=document){
  el.querySelectorAll('canvas[data-icon]').forEach(c=>{Art.put(c,Art.icon(c.dataset.icon));c.setAttribute('aria-hidden','true');});
}
function panelPaint(){document.querySelectorAll('[data-skin]').forEach(el=>skin(el));}
function boardFrame(inset){
  const w=field,g=fit($('frame'),w,w);
  const p=max(2,round(inset/6)), {ink,cut,box}=Art;
  const bevel=(col,i,y=i,b=i,r=3)=>cut(g,col,i,y,w-i*2,w-y-b,p,r);
  bevel('#57263e',0,0,0,4);
  bevel('#c65d7a',p,p,p,3);
  bevel('#ffa2ae',p,p,p*2.1,3);
  bevel('#ffefc9',p*2,p*1.8,p*3,2);
  bevel('#fff9e4',p*2.4,p*2.2,p*3.1,2);
  bevel('#a35567',inset-p*1.4,inset-p*1.4,inset-p*1.4,2);
  bevel('#e79a9a',inset-p*.65,inset-p*.65,inset-p*.65,1);
  box(g,'#fff',p*6,p,w-12*p,p);
  for(const x of [3*p,w-4*p])for(const y of [3*p,w-4*p])box(g,'#e77183',x,y,p,p);
  plate=Art.make(round(sz*ratio));
  const t=plate.getContext('2d');
  t.setTransform(plate.width/sz,0,0,plate.height/sz,0,0);
  box(t,'#ffe4d5',0,0,sz,sz);
  for(const i of ids){
    const x=X(i)*cell,y=Y(i)*cell;
    if((X(i)+Y(i))%2===0)box(t,'#fff4df',x,y,cell,cell);
    if(X(i)>0&&Y(i)>0){
      const k=max(1.25,cell*.024);
      box(t,'#efc1b7',x-k,y-k,k*2,k*2);
    }
  }
  box(t,'#c3586a2c',0,0,sz,p);box(t,'#c3586a1b',0,p,p,sz-p);
}
function layout(){
  const bounds=view.getBoundingClientRect();viewX=bounds.x;viewY=bounds.y;
  W=round(bounds.width)||innerWidth;H=round(bounds.height)||innerHeight;
  portrait=W/H<1.14;wide=!portrait&&((H<=555&&W/H>1.49)||W/H>2.37);
  root.classList.toggle('portrait',portrait);root.classList.toggle('wide',wide);
  ratio=min(devicePixelRatio||1,2);
  let cx,cy,left,top,modeW,modeH,modeX,modeY,toolW,toolH,toolX,toolY,nav,panelW,panelH,actorW;
  let gap,toolSize,modeSize,speechSize;
  if(portrait){
    field=round(min(W*.953,H*(H<540?.505:.536),760));
    cx=W/2;
    const basis=min(H,field*2.26);
    nav=clamp(basis*.052,32,60);
    gap=max(6,min((H-field)*.034,22));
    const lineW=min(W*.94,field*1.03);
    const logoW=min(lineW*.56,nav*4.85);
    const headerTop=max(5,min((H-(field+nav*5))*0.054,nav*.52));
    rect('logo',cx-lineW/2,headerTop,logoW,logoW*.2511);
    rect('nav',cx+lineW/2-nav*3.43,headerTop+(logoW*.2511-nav)/2,nav*3.43,nav);
    panelW=field;panelH=clamp(basis*.067,42,88);
    const panelY=headerTop+max(nav,logoW*.2511)+gap*.84;
    rect('panel',cx-field/2,panelY,field,panelH);
    modeW=min(field*.887,max(field*.78,296));modeH=clamp(basis*.061,38,66);
    modeX=cx-modeW/2;modeY=panelY+panelH+gap*.78;
    modeSize=clamp(min(modeH*.36,modeW*.054),12,24);
    top=modeY+modeH+gap*.86;left=cx-field/2;
    cy=top+field/2;
    toolY=top+field+gap*.91;toolH=clamp(basis*.068,40,78);toolW=field;toolX=left;
    toolSize=clamp(toolW*.039,12,24);
    const free=H-toolY-toolH, base=toolY+toolH+free*.93;
    actorW=min(free*.835,W*.425,280);
    const center=cx-field*.291;
    rect('companion',center-actorW/2,base-actorW,actorW,actorW);
    const bw=min(field*.54,max(153,field*.43,actorW*1.22)),bh=min(max(43,bw*.305),max(32,free*.83));
    rect('bubble',min(W-bw-5,center+.42*actorW+9),toolY+toolH+max(2,free*(free<94?.5:.39)-bh/2),bw,bh);
    speechSize=clamp(min(bh*.3,bw*.088),11,21);
  }else if(wide){
    field=round(min(H*.947,W*.576,930));cx=W/2;cy=H/2;
    left=cx-field/2;top=cy-field/2;
    const gutter=(W-field)/2,rx=W-gutter/2, lx=gutter/2;
    nav=min(gutter*.236,max(32,H*.092));gap=nav*.2;
    const logoW=min(gutter*.91,.506*H);
    rect('logo',lx-logoW*.5,H*.028,logoW,logoW*.2511);
    rect('nav',rx-(nav*3+gap*2)*.5,H*.044,3*nav+gap*2,nav);
    panelW=min(gutter*.84,H*.426);panelH=panelW*.686;
    rect('panel',lx-panelW/2,H*.184,panelW,panelH);
    modeW=min(gutter*.83,H*.445);modeH=H*.251;modeX=rx-modeW/2;modeY=H*.194;
    modeSize=clamp(min(modeW*.11,modeH*.172),11,24);
    toolW=modeW;toolH=H*.424;toolY=H*.508;toolX=modeX;
    toolSize=clamp(min(toolW*.097,toolH*.092),11,23);
    actorW=min(gutter*.9,H*.336);
    rect('companion',lx-actorW/2,H*.981-actorW,actorW,actorW);
    const bw=min(gutter*.89,H*.484),bh=H*.130;
    rect('bubble',lx-bw/2,H*.491,bw,bh);
    speechSize=clamp(min(bw*.079,bh*.292),10,19);
  }else{
    field=round(min(H*.764,W*.606,980));cy=H*.50;
    const scale=min(H,field*1.31);
    panelW=round(field*.385);panelH=round(panelW*.691);
    gap=round(field*.064);
    left=max(panelW+gap+W*.022,W/2-field*.392);
    cx=left+field/2;top=cy-field/2;
    const sideX=left-gap-panelW/2;
    nav=clamp(scale*.063,38,76);
    const logoW=min(W*.26,max(182,scale*.373));
    rect('logo',W*.021,H*.024,logoW,logoW*.2511);
    rect('nav',W*.978-nav*3.47,H*.031,nav*3.47,nav);
    rect('panel',sideX-panelW/2,top+field*.096,panelW,panelH);
    actorW=field*.401;
    const base=top+field*1.035;
    rect('companion',sideX-actorW/2,base-actorW,actorW,actorW);
    const bw=panelW*1.02,bh=field*.106;
    rect('bubble',sideX-bw/2,top+field*.452,bw,bh);
    speechSize=clamp(min(bw*.069,bh*.297),12,25);
    modeW=max(244,field*.585);modeH=max(42,scale*.073);
    modeX=cx-modeW/2;modeY=top-scale*.022-modeH;
    modeSize=clamp(modeH*.344,14,26);
    toolW=field;toolH=scale*.075;toolX=left;toolY=top+field+scale*.022;
    toolSize=clamp(toolH*.343,14,28);
  }
  variable('panel-top',panelW*.046);variable('panel-bottom',panelW*.059);
  variable('panel-side',panelW*.064);variable('panel-thin',panelW*.027);
  rect('modes',modeX,modeY,modeW,modeH);
  rect('replayBar',modeX,modeY,modeW,modeH);
  rect('tools',toolX,toolY,toolW,toolH);
  variable('mode-size',modeSize);variable('tool-size',toolSize);
  variable('speech-size',speechSize);variable('tool-gap',max(5,round(field*(wide?.026:.023))));
  variable('gap',round(nav*.217));variable('bar-edge',toolSize>=16?2:1);
  pixel=clamp(round(field/200),2,5);variable('pixel',pixel);
  left=round(left);top=round(top);
  rect('playArea',left,top,field,field);
  const inset=round(field*.029);
  sz=field-2*inset;cell=sz/N;
  rect(canvas,inset,inset,sz,sz);fit(canvas,sz,sz);
  bx=left+inset;by=top+inset;
  fit(fx,innerWidth,innerHeight,min(1.6,ratio));fx.style.width=innerWidth+'px';fx.style.height=innerHeight+'px';
  boardFrame(inset);panelPaint();
  root.classList.add('ready');
}

// Synthesizer, percussion and a small transport. All voices are created locally.
const sound = (() => {
  let ctx, master, fx, music, noise, clock = 0, step = 0, tempo = 111;
  let live = false, musicOn = true, soundOn = true, energy = 0;
  const hz = n => 440 * 2 ** ((n-69)/12);
  const last = Object.create(null);
  function init() {
    if(!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)({latencyHint:'interactive'});
        master = ctx.createDynamicsCompressor();
        master.threshold.value = -14;
        master.knee.value = 18;
        master.ratio.value = 8;
        master.attack.value = .004;
        master.release.value = .16;
        master.connect(ctx.destination);
        fx = ctx.createGain();
        fx.gain.value = soundOn ? .6 : 0;
        fx.connect(master);
        music = ctx.createGain();
        music.gain.value = musicOn && live ? .23 : 0;
        music.connect(master);
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
      } catch {ctx = null; return;}
    }
    if(ctx.state === 'suspended') ctx.resume().catch(()=>{});
  }
  function set(m,s) {
    musicOn = m; soundOn = s;
    if(!ctx) return;
    music.gain.setTargetAtTime(musicOn && live ? .23 : 0, ctx.currentTime, .04);
    fx.gain.setTargetAtTime(soundOn ? .6 : 0, ctx.currentTime, .01);
  }
  function envelope(node, bus, time, amp, len, attack = .004, hold = .04) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0,time);
    g.gain.linearRampToValueAtTime(amp, time+attack);
    g.gain.setValueAtTime(amp, time+attack+hold*len);
    g.gain.exponentialRampToValueAtTime(.0001,time+attack+len);
    node.connect(g); g.connect(bus);
  }
  function tone(f1,f2,len,amp,type='sine',dt=0,bus=fx,attack=.004,hold=.04) {
    const t = ctx.currentTime + dt;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f1,t);
    if(f2!==f1) osc.frequency.exponentialRampToValueAtTime(f2,t+len);
    envelope(osc,bus,t,amp,len,attack,hold);
    osc.start(t); osc.stop(t+len+attack+.008);
  }
  function air(f1,f2,len,amp,dt=0,bus=fx,Q=.65,attack=.002) {
    const t = ctx.currentTime + dt;
    const n = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    n.buffer = noise;
    filter.type = 'bandpass'; filter.Q.value = Q;
    filter.frequency.setValueAtTime(f1,t);
    filter.frequency.exponentialRampToValueAtTime(f2,t+len);
    n.connect(filter);
    envelope(filter,bus,t,amp,len,attack);
    n.start(t,Math.random()*.5); n.stop(t+len+attack+.008);
  }
  function chime(notes, interval, len=.35, amp=.12, type='sine') {
    notes.forEach((n,i)=>{
      const f = hz(n);
      tone(f,f,len,amp,type,i*interval);
      tone(f*2.004,f*2,len*.72,amp*.24,'sine',i*interval+.003);
    });
  }
  function play(id, n=0) {
    if(!ctx || !soundOn || ctx.state==='suspended') return;
    const t = ctx.currentTime;
    const throttle = {hover:.06,pop:.035,clear:.055,rain:.063,land:.085}[id] || .02;
    if(t-(last[id]??-1)<throttle) return;
    last[id]=t;
    const notes=[60,64,67,72,74,76,79,81,84,86,88,91];
    const f=hz(notes[Math.min(11,n%12)]);
    switch(id){
      case 'hover': tone(730,950,.065,.04,'triangle');break;
      case 'tap': tone(525,820,.098,.105,'triangle');tone(286,190,.077,.052);break;
      case 'back': tone(604,373,.115,.1,'triangle');break;
      case 'swap': tone(337,594,.11,.115);air(960,1300,.061,.039);break;
      case 'miss': tone(295,158,.17,.115,'triangle');tone(213,127,.14,.092,'triangle',.07);break;
      case 'pop': {
        const p=1+Math.random()*.18;
        tone(f*p*.7,f*p*1.22,.094,.102);
        tone(f*.33,f*.47,.082,.066,'triangle');
        air(3000,1300,.045,.039);break;
      }
      case 'clear':
        tone(f*.48,f,.135,.213);
        tone(f*1.005,f,.29,.165,'triangle',.025);
        tone(f*2,f*2.01,.22,.052,'sine',.021);
        if(n>1)tone(f*1.5,f*1.5,.28,.12,'triangle',.078);
        if(n>2)tone(f*2,f*2,.35,.072,'sine',.134);
        break;
      case 'land': tone(183,104,.11,.061);tone(427,490,.07,.037,'triangle',.024);break;
      case 'rocket': air(700,6400,.26,.213,0,fx,1.3,.028);tone(298,1260,.183,.085,'triangle');tone(187,68,.204,.198);break;
      case 'bomb':
        tone(155,41,.43,.39); tone(233,47,.264,.143,'triangle');
        air(2300,92,.46,.328); air(5400,640,.17,.12);break;
      case 'prism':
        chime([67,72,76,79,84,88,91,96],.045,.54,.123,'triangle');
        air(430,5200,.41,.126,0,fx,.81,.075);tone(343,1318,.38,.075);break;
      case 'rain': chime([79,83,86,88,91,95].slice(n%4,n%4+2),.037,.24,.071);break;
      case 'power': chime([64,67,72,76],.054,.37,.118,'triangle');tone(196,784,.24,.064);break;
      case 'start': chime([60,64,67,72],.065,.4,.131,'triangle');break;
      case 'shuffle': [0,.06,.12,.18,.24].forEach((d,i)=>{tone(364+i*50,528+i*83,.135,.117,'triangle',d);});break;
      case 'star': chime([72,79,84].map(q=>q+Math.floor(n*2)),.043,.36,.146);break;
      case 'win': chime([60,64,67,72,76,79,84],.085,.77,.211,'triangle');tone(131,262,.93,.18);break;
      case 'lose': chime([72,69,65,64],.146,.655,.135,'triangle');break;
    }
  }
  // A slightly swung chip-tune bossa, with two answering eight-bar phrases.
  const chords=[
    [48,55,64,71],[45,52,60,67],[41,48,57,64],[43,50,59,65],
    [40,47,55,62],[45,52,60,64],[41,48,57,64],[43,50,60,65]
  ];
  const lead=[
    [76,0,79,81,0,79,74,72],[0,0,69,72,76,0,0,0],
    [72,0,76,79,0,76,72,69],[71,0,74,0,0,67,69,71],
    [76,0,79,81,0,83,81,79],[81,0,76,0,72,0,0,0],
    [69,0,72,0,76,0,74,72],[74,0,71,0,67,0,0,0],
    [79,0,0,76,0,72,74,76],[81,0,0,79,0,76,72,69],
    [72,0,76,0,79,0,84,81],[79,0,74,0,0,71,72,74],
    [76,0,0,79,0,83,84,86],[84,0,81,0,76,0,72,0],
    [72,0,69,72,0,74,76,79],[74,0,71,0,72,0,0,0]
  ];
  function score(s,d) {
    const bar=Math.floor(s/16)%16,i=s%16, chord=chords[bar%8];
    if(i%4===2)d+=.027;
    if(i===0||i===6||i===10){
      const f=hz(chord[i===6?1:0]-12);
      tone(f,f,.39,.39,'triangle',d,music,.01,.16);
      tone(f*2,f*2,.23,.16,'sine',d,music,.008);
    }
    if(i===0||i===8)tone(155,49,.167,.223,'sine',d,music);
    if(i===4||i===12)air(2430,1180,.113,.133,d,music);
    if(i%4===2)air(9000,6050,.066,.094,d,music,1.13);
    if(i===3||i===8||i===14){
      for(let j=1;j<4;j++){
        const f=hz(chord[j]);
        tone(f,f,.304,.132,'triangle',d+.016*j,music,.008,.09);
        tone(f*2,f*2,.103,.029,'sine',d+.016*j,music);
      }
    }
    if(i%2===0&&lead[bar][i/2]) {
      const f=hz(lead[bar][i/2]);
      tone(f*1.008,f,.353,.186,'triangle',d,music,.016,.116);
      tone(f*2,f*2,.184,.046,'sine',d,music,.01);
      tone(f,f,.26,.042,'sine',d+.32,music);
    }
  }
  function run(v, restart=false) {
    if(restart) step=0;
    if(!live && v || restart) clock=0;
    live=v;
    set(musicOn,soundOn);
    tick();
  }
  function tick(e=energy) {
    energy = e;
    if(!live || !ctx || !musicOn || ctx.state!=='running') return;
    const now = ctx.currentTime;
    if(clock<now-.01) clock=now+.016;
    while(clock<now+.125) {
      score(step++,Math.max(0,clock-now));
      clock+=15/tempo;
    }
  }
  return {init,set,play,run,tick};
})();

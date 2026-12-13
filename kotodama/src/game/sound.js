/* ---- 音（その場で合成する） ---- */
var SND_KEY = "kotodama.sound.v1";
var sndMode = 0;
try { sndMode = Math.min(2, Math.max(0, parseInt(localStorage.getItem(SND_KEY) || "0", 10) || 0)); } catch (e){}
var AC = null, SFX = null, bgmTimer = null, bgmName = "", bgmWant = "main";
function midi(n){ return 440 * Math.pow(2, (n - 69) / 12); }
var PENTA = [72, 74, 76, 79, 81, 84, 86, 88];
/* 16小節のBGM。1小節=8コマ。0は休み、-1はのばす */
var MEL = [
  76,79,0,76,79,0,81,79,  76,-1,72,0,74,75,76,0,  77,81,0,77,81,0,84,81,  79,-1,76,0,72,-1,0,0,
  74,77,0,74,77,0,79,77,  76,-1,79,0,84,-1,0,0,  78,81,78,74,79,83,79,74,  84,-1,79,0,72,0,71,0,
  81,-1,76,0,81,0,84,0,  83,81,80,81,76,-1,0,0,  74,0,77,0,81,0,86,0,  83,81,79,77,74,-1,0,0,
  76,79,84,79,76,79,84,0,  85,-1,81,0,76,0,73,0,  74,77,81,77,79,83,86,83,  84,-1,0,79,72,-1,0,0];
var BASS = [[36,43],[36,43],[41,48],[36,43],[43,38],[36,43],[38,43],[36,43],[45,40],[45,40],[38,45],[43,38],[36,43],[45,40],[38,43],[36,43]];
var CHD = [[64,67,72],[64,67,72],[65,69,72],[64,67,72],[65,71,74],[64,67,72],[66,69,72],[64,67,71],
  [64,69,72],[64,69,72],[65,69,74],[65,71,74],[64,67,72],[67,73,76],[65,69,74],[64,67,72]];
function makeKit(ctx){
  var master = ctx.createGain(); master.gain.value = 0.8;
  var comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.16;
  master.connect(comp); comp.connect(ctx.destination);
  var se = ctx.createGain(); se.gain.value = 1; se.connect(master);
  var bgm = ctx.createGain(); bgm.gain.value = 0.5; bgm.connect(master);
  var len = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (var c = 0; c < 2; c++){ var d = ir.getChannelData(c); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  var rev = ctx.createConvolver(); rev.buffer = ir;
  var revG = ctx.createGain(); revG.gain.value = 0.2; rev.connect(revG); revG.connect(master);
  var nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
  for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;

  function env(g, t, a, peak, d){
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function send(g, o){
    g.connect(o.out || se);
    if (o.wet){ var w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(rev); }
  }
  function tone(o){
    var osc = ctx.createOscillator(), g = ctx.createGain(), a = o.a || 0.004, node = osc;
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, o.t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, o.t + (o.ft || o.d));
    env(g, o.t, a, o.peak || 0.3, o.d);
    if (o.lp){ var f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; node.connect(f); node = f; }
    node.connect(g); send(g, o);
    if (o.vib){
      var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vibHz || 6;
      lg.gain.setValueAtTime(0, o.t); lg.gain.linearRampToValueAtTime(o.vib, o.t + 0.14);
      l.connect(lg); lg.connect(osc.frequency); l.start(o.t); l.stop(o.t + a + o.d + 0.05);
    }
    osc.start(o.t); osc.stop(o.t + a + o.d + 0.05);
  }
  function noise(o){
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = o.a || 0.003;
    s.buffer = nb; s.loop = true; f.type = o.type || "bandpass";
    f.frequency.setValueAtTime(o.f || 1000, o.t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, o.t + o.d);
    f.Q.value = o.q || 1; env(g, o.t, a, o.peak || 0.2, o.d);
    s.connect(f); f.connect(g); send(g, o);
    s.start(o.t, Math.random() * 0.5); s.stop(o.t + a + o.d + 0.05);
  }
  function chord(t, notes, d, peak, wet, out){
    notes.forEach(function(n){
      tone({type:"square", f:midi(n), t:t, d:d, peak:peak * 0.55, lp:2400, wet:wet, out:out});
      tone({type:"triangle", f:midi(n), t:t, d:d * 1.1, peak:peak, wet:wet, out:out});
    });
  }
  function cymbal(t, d, peak){ noise({type:"highpass", f:6500, t:t, d:d, peak:peak, wet:0.2}); }
  function sparkle(t, span){
    var set = [84, 86, 88, 91, 93, 96];
    for (var i = 0; i < 8; i++) tone({f:midi(set[(i * 5 + 2) % set.length]), t:t + span * i / 8, d:0.16, peak:0.07, wet:0.4});
  }
  function drum(t, peak, out){
    tone({f:160, f2:46, ft:0.26, t:t, d:0.5, peak:peak * 0.55, wet:0.25, out:out});
    tone({type:"triangle", f:460, f2:150, ft:0.1, t:t, d:0.28, peak:peak * 0.9, wet:0.3, out:out});
    tone({type:"square", f:300, f2:120, ft:0.08, t:t, d:0.2, peak:peak * 0.3, lp:1400, out:out});
    noise({f:700, q:0.7, t:t, d:0.13, peak:peak * 0.9, wet:0.3, out:out});
    noise({f:3000, q:0.8, t:t, d:0.04, peak:peak * 0.35, out:out});
  }
  var K = {};
  K.click = function(t){ tone({f:1200, f2:900, t:t, d:0.035, peak:0.24}); };
  K.place = function(t, i){
    var f = midi(PENTA[Math.max(0, Math.min(7, i || 0))]);
    tone({f:f, t:t, d:0.17, peak:0.42, wet:0.12}); tone({f:f * 4, t:t, d:0.04, peak:0.12});
    noise({type:"highpass", f:3200, t:t, d:0.014, peak:0.1});
  };
  K.remove = function(t){ tone({type:"triangle", f:midi(67), f2:midi(62), t:t, d:0.09, peak:0.3}); };
  K.pill = function(t){
    tone({type:"square", f:midi(88), t:t, d:0.05, peak:0.1, lp:3200});
    tone({type:"square", f:midi(93), t:t + 0.05, d:0.07, peak:0.1, lp:3200});
  };
  K.shuffle = function(t){ for (var i = 0; i < 6; i++) K.place(t + i * 0.045, (i * 3) % 8); };
  K.submit = function(t){
    noise({f:600, f2:4000, q:0.9, t:t, a:0.02, d:0.2, peak:0.6}); tone({type:"triangle", f:330, f2:1100, t:t, a:0.02, d:0.2, peak:0.26});
  };
  K.reject = function(t){
    tone({type:"square", f:midi(55), t:t, d:0.13, peak:0.2, lp:700});
    tone({type:"square", f:midi(51), t:t + 0.15, d:0.24, peak:0.2, lp:700});
  };
  K.choose = function(t){ [72, 76, 79].forEach(function(n, i){ tone({type:"triangle", f:midi(n), t:t + i * 0.06, d:0.13, peak:0.2, wet:0.15}); }); };
  K.card = function(t, star){
    if (star <= 1){
      tone({f:330, f2:170, ft:0.16, t:t, d:0.28, peak:0.34}); tone({f:170, f2:250, t:t + 0.17, d:0.2, peak:0.26});
      noise({type:"lowpass", f:400, t:t, d:0.06, peak:0.1});
    } else if (star === 2){
      chord(t, [60, 64, 67], 0.26, 0.15, 0.12);
    } else if (star === 3){
      chord(t, [55, 59, 62, 67], 0.12, 0.13, 0.1); chord(t + 0.13, [60, 64, 67, 72], 0.38, 0.15, 0.2);
    } else if (star === 4){
      [60, 64, 67].forEach(function(n, i){ tone({type:"triangle", f:midi(n), t:t + i * 0.07, d:0.1, peak:0.2}); });
      chord(t + 0.22, [60, 64, 67, 72, 76], 0.55, 0.13, 0.3); cymbal(t + 0.22, 0.5, 0.1);
    } else {
      [60, 64, 67, 72, 76].forEach(function(n, i){ tone({type:"triangle", f:midi(n), t:t + i * 0.055, d:0.1, peak:0.2}); });
      chord(t + 0.3, [48, 60, 64, 67, 72, 76, 79], 0.95, 0.11, 0.35); cymbal(t + 0.3, 0.9, 0.12); sparkle(t + 0.35, 0.8);
    }
  };
  function stab(t, peak){
    [48, 55, 60, 67, 72].forEach(function(n){ tone({type:"sawtooth", f:midi(n), t:t, a:0.006, d:0.3, peak:peak, lp:2000, wet:0.3}); });
  }
  K.don = function(t){
    noise({f:400, f2:3000, q:1, t:t, a:0.03, d:0.1, peak:0.3});
    drum(t + 0.11, 0.9); stab(t + 0.11, 0.1); cymbal(t + 0.11, 0.35, 0.08);
  };
  K.count = function(t, dur, down){
    for (var i = 0; i < 12; i++) tone({type:"square", f:midi(down ? 90 - i : 76 + i), t:t + dur * i / 12, d:0.03, peak:0.055, lp:3600});
    if (!down){ tone({f:1568, t:t + dur, d:0.36, peak:0.15, wet:0.25}); tone({f:2093, t:t + dur, d:0.42, peak:0.11, wet:0.25}); }
  };
  K.clash = function(t){
    noise({f:400, f2:3200, q:1, t:t, a:0.04, d:0.16, peak:0.34});
    drum(t + 0.2, 0.95); stab(t + 0.2, 0.09); cymbal(t + 0.2, 0.3, 0.1);
    noise({type:"highpass", f:2200, t:t + 0.2, d:0.08, peak:0.34});
  };
  K.dmg = function(t){
    tone({type:"square", f:midi(57), f2:midi(50), t:t, d:0.13, peak:0.26, lp:1200}); tone({type:"triangle", f:midi(69), f2:midi(62), t:t, d:0.1, peak:0.2});
    noise({type:"highpass", f:3000, t:t, d:0.03, peak:0.2});
  };
  K.duel = function(t, r){
    if (r === 0){ chord(t, [72, 76], 0.1, 0.16, 0.1); chord(t + 0.11, [76, 79, 84], 0.32, 0.15, 0.25); cymbal(t + 0.11, 0.3, 0.06); }
    else if (r === 1){ tone({type:"square", f:midi(64), t:t, d:0.14, peak:0.16, lp:1400}); tone({type:"square", f:midi(59), f2:midi(57), t:t + 0.15, d:0.3, peak:0.16, lp:1400, wet:0.15}); }
    else { tone({type:"triangle", f:midi(67), t:t, d:0.14, peak:0.2}); tone({type:"triangle", f:midi(67), t:t + 0.16, d:0.26, peak:0.2, wet:0.15}); }
  };
  K.win = function(t){
    [67, 72, 76, 79].forEach(function(n, i){ chord(t + i * 0.12, [n], 0.12, 0.2, 0.1); });
    chord(t + 0.5, [48, 60, 67, 72, 76, 79, 84], 1.2, 0.11, 0.35); cymbal(t + 0.5, 1.1, 0.12); sparkle(t + 0.55, 0.9);
  };
  K.lose = function(t){
    [62, 61, 60, 59].forEach(function(n, i){
      var last = i === 3;
      tone({type:"sawtooth", f:midi(n), f2:midi(n) * (last ? 0.94 : 0.985), t:t + i * 0.36, a:0.03, d:last ? 0.95 : 0.3, peak:0.2, lp:950, vib:last ? 9 : 4, vibHz:5.5, wet:0.2});
    });
  };
  K.draw = function(t){
    tone({type:"triangle", f:midi(67), t:t, d:0.2, peak:0.22, wet:0.15}); tone({type:"triangle", f:midi(67), t:t + 0.25, d:0.2, peak:0.22, wet:0.15});
    tone({type:"triangle", f:midi(64), t:t + 0.5, d:0.45, peak:0.22, wet:0.2});
  };
  /* BGM：1コマぶんを予約する */
  K.bgm = function(t, name, step, sd){
    var s = step % 8, bar = Math.floor(step / 8) % 16;
    if (name === "battle"){
      if (s === 0 || s === 4) drum(t, 0.5, bgm);
      if (s === 5) drum(t, 0.3, bgm);
      if (s === 2 || s === 3 || s === 6 || s === 7){ noise({f:2200, q:3, t:t, d:0.03, peak:0.16, out:bgm}); tone({f:800, t:t, d:0.02, peak:0.08, out:bgm}); }
      if (bar % 4 === 3 && s >= 4) tone({type:"triangle", f:midi(60 + (s - 4) * 3), f2:midi(57 + (s - 4) * 3), t:t, d:0.12, peak:0.25, out:bgm});
      tone({type:"sawtooth", f:midi([57, 57, 60, 57, 62, 57, 60, 55][s]), t:t, d:0.09, peak:0.1, lp:1500, out:bgm});
      return;
    }
    if (s === 0 || s === 4){
      var b = BASS[bar][s === 0 ? 0 : 1];
      tone({type:"sawtooth", f:midi(b + 12), t:t, d:0.22, peak:0.2, lp:800, out:bgm}); tone({type:"triangle", f:midi(b + 12), t:t, d:0.24, peak:0.3, out:bgm});
      tone({f:midi(b), t:t, d:0.2, peak:0.2, out:bgm});
      tone({f:180, f2:60, t:t, d:0.1, peak:0.3, out:bgm}); noise({type:"lowpass", f:1500, t:t, d:0.02, peak:0.1, out:bgm});
    }
    if (s === 2 || s === 6){
      CHD[bar].forEach(function(n){ tone({type:"square", f:midi(n), t:t, d:0.08, peak:0.075, lp:1800, out:bgm}); });
      tone({f:880, t:t, d:0.04, peak:0.13, out:bgm}); tone({f:1320, t:t, d:0.03, peak:0.07, out:bgm});
    }
    if (s % 2 === 1) noise({type:"highpass", f:7000, t:t, d:0.025, peak:0.035, out:bgm});
    if ((bar === 7 || bar === 15) && s >= 6) tone({f:s === 6 ? 1320 : 990, t:t, d:0.05, peak:0.16, out:bgm});
    var n = MEL[step % MEL.length];
    if (n > 0){
      var hold = 1; while (hold < 4 && MEL[(step + hold) % MEL.length] === -1) hold++;
      var d = sd * (hold > 1 ? hold * 0.92 : 0.8), f = midi(n);
      tone({type:"square", f:f * 0.945, f2:f, ft:0.035, t:t, a:0.008, d:d, peak:0.15, lp:2300, vib:hold > 1 ? 5 : 0, out:bgm, wet:0.1});
      tone({type:"triangle", f:f * 2, t:t, a:0.008, d:d * 0.7, peak:0.05, out:bgm});
    }
  };
  return K;
}
function bgmStop(){ if (bgmTimer) clearInterval(bgmTimer); bgmTimer = null; bgmName = ""; }
function bgmStart(name){
  bgmWant = name;
  if (!AC || sndMode !== 0) return;
  if (bgmName === name && bgmTimer) return;
  bgmStop(); bgmName = name;
  var sd = 60 / (name === "battle" ? 150 : 126) / 2, step = 0, next = AC.currentTime + 0.1;
  bgmTimer = setInterval(function(){
    if (!AC || AC.state !== "running") return;
    if (next < AC.currentTime) next = AC.currentTime + 0.05;
    while (next < AC.currentTime + 0.16){
      try { SFX.bgm(next + ((step % 2) ? sd * 0.16 : 0), name, step, sd); } catch (e){}
      step++; next += sd;
    }
  }, 30);
}
function bgmQuiet(){ bgmWant = ""; bgmStop(); }
function snd(name, a, b){
  if (!AC || AC.state !== "running" || sndMode === 2 || !SFX) return;
  try { SFX[name](AC.currentTime + 0.01, a, b); } catch (e){}
}
function unlockAudio(){
  if (sndMode === 2 && !AC) return;
  if (!AC){
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { AC = new C(); SFX = makeKit(AC); } catch (e){ AC = null; return; }
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e2){}
  }
  if (AC.state === "suspended"){ var p = AC.resume(); if (p && p.then) p.then(function(){ if (sndMode === 0 && bgmWant) bgmStart(bgmWant); }, function(){}); }
  else if (sndMode === 0 && bgmWant && !bgmTimer) bgmStart(bgmWant);
}
function sndLabel(){ return sndMode === 0 ? "♪ 音あり" : sndMode === 1 ? "♪ 効果音だけ" : "♪ 音なし"; }
function sndSet(m){   /* 設定の画面から：音あり(0)・効果音だけ(1)・音なし(2) を、じかにえらぶ */
  m = Math.min(2, Math.max(0, m | 0)); if (m === sndMode) return;
  sndMode = m;
  try { localStorage.setItem(SND_KEY, String(sndMode)); } catch (e){}
  if (sndMode === 0){ unlockAudio(); if (bgmWant) bgmStart(bgmWant); } else bgmStop();
  if (sndMode === 1) snd("choose");
}
function sndCycle(){
  sndMode = (sndMode + 1) % 3;
  try { localStorage.setItem(SND_KEY, String(sndMode)); } catch (e){}
  if (sndMode === 0){ unlockAudio(); if (bgmWant) bgmStart(bgmWant); } else bgmStop();
  if (sndMode === 1) snd("choose");
}
["pointerup", "touchend", "click"].forEach(function(ev){ document.addEventListener(ev, unlockAudio, true); });
document.addEventListener("visibilitychange", function(){
  if (!AC) return;
  if (document.hidden){ if (AC.state === "running") AC.suspend(); }
  else if (sndMode !== 2) AC.resume().catch(function(){});
});

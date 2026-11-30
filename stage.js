// ホームの小さな勝負の場面：左（青）と右（赤）の人が、9マスの盤に札を置いていく
// ・本物の勝負を見せるのではなく、「こうやって遊ぶ」が分かるように、決めておいた型（4つ）を順に見せる
// ・札の数字は、勝負が起きる辺だけに出す。勝負の見せ方は対戦と同じ（浮く → 勝つ数字が金に光る → 負けた札がひっくり返る）
// ・決着したら、勝った人は万歳でジャンプ、負けた人はしゃがんで落ちこむ。盤が横にすべって、次の型（でたらめ）へ
// ・人の絵：img/home/home_blue.png・home_red.png（1コマ48×60、6コマ横ならび）があればそれを使い、なければ仮の絵
//   コマ：0 正面で立つ／1 横向きで札を構える／2 横向きで札を置く／3 ひざを曲げてためる／4 空中で万歳／5 しゃがんでうつむく
// ・音は出さない。iPhoneの「視差効果を減らす」がオンなら、動かさずに1場面だけ見せる
(()=>{
const E=(cls,html)=>{ const d=document.createElement("div"); if(cls) d.className=cls; if(html!=null) d.innerHTML=html; return d; };
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// 盤の位置：0 1 2 / 3 4 5 / 6 7 8。辺：0上 1右 2下 3左
const EDGE=(c,t)=>t===c-3?[0,2]:t===c+3?[2,0]:t===c-1?[3,1]:[1,3];   // [攻める札の辺, 守る札の辺]
// 型：s＝順に置く手。p＝置く人（b 青／r 赤）、c＝置くマス、f＝起きる勝負 [相手のマス, こちらの数字, 相手の数字]（こちらが大きければ取る）
const PAT=[
  { nm:"基本", s:[ {p:"b",c:4}, {p:"r",c:5,f:[[4,7,3]]}, {p:"b",c:1,f:[[4,2,6]]} ] },
  { nm:"2枚取り", s:[ {p:"r",c:3}, {p:"b",c:7}, {p:"r",c:5}, {p:"b",c:4,f:[[3,6,2],[5,8,4]]} ] },
  { nm:"取り返し", s:[ {p:"b",c:1}, {p:"r",c:7}, {p:"b",c:4,f:[[7,5,3]]}, {p:"r",c:3,f:[[4,8,4]]}, {p:"b",c:8}, {p:"r",c:0,f:[[1,7,2]]} ] },
  { nm:"3枚取り", s:[ {p:"r",c:1}, {p:"b",c:7}, {p:"r",c:3}, {p:"b",c:6,f:[[3,2,5]]}, {p:"r",c:5}, {p:"b",c:4,f:[[1,7,3],[3,6,2],[5,8,4]]} ] },
];
const CSS=`
.hmstage{flex:1 1 auto;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}
.hst{display:flex;align-items:flex-end;justify-content:center;position:relative}
.hsb{position:relative;flex:none;border-radius:8px;padding:5px;background:#1d1722;box-shadow:0 0 0 1.5px #7a5a3e inset,0 6px 16px #0008}
.hsb .g{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:100%;height:100%}
.hsb .cl{border-radius:5px;background:#00000040;box-shadow:0 0 0 1px #7a5a3e80 inset;position:relative}
.hsb.out{transition:transform .42s ease-in,opacity .42s ease-in;transform:translateX(-120%);opacity:0}
.hsb.in{animation:hsin .42s ease-out backwards}
@keyframes hsin{from{transform:translateX(120%);opacity:0}}
.hc{position:absolute;inset:1px;border-radius:5px;border:2px solid #000a;transition:transform .16s ease-out,box-shadow .16s}
.hc .fc{position:absolute;inset:0;border-radius:3px;box-shadow:inset 0 0 0 2px #0b0c14}
.hc.b .fc{background:linear-gradient(160deg,#5b8fd6,#2c4f86)}.hc.r .fc{background:linear-gradient(160deg,#d86a66,#7c2c33)}
.hc.drop{animation:hcdrop .24s ease-out}
@keyframes hcdrop{from{transform:translateY(-14px) scale(1.18);opacity:0}}
.hc.lift{transform:translateY(-5px) scale(1.07);box-shadow:0 10px 14px #000c;z-index:3}
.hc.fo{animation:hcfo .15s ease-in forwards}.hc.fi{animation:hcfi .17s ease-out}
@keyframes hcfo{to{transform:rotateY(90deg)}}@keyframes hcfi{from{transform:rotateY(90deg)}}
.hc.shk{animation:hcshk .3s}
@keyframes hcshk{25%{transform:translateX(-3px)}50%{transform:translateX(3px)}75%{transform:translateX(-2px)}}
.hn{position:absolute;font-family:"Avenir Next",system-ui,sans-serif;font-weight:800;color:#fff;line-height:1;text-shadow:0 1px 0 #000,1px 0 0 #000,-1px 0 0 #000,0 -1px 0 #000;transition:transform .16s,color .15s}
.hn.pop{animation:hnpop .22s ease-out}
@keyframes hnpop{from{transform:scale(0)}}
.hn.hit{color:#ffe08a;transform:scale(1.45);text-shadow:0 0 6px #ffb020,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000;z-index:2}
.hn.lose{color:#aab0c0}.hn.miss{color:#7b8296}
.hbrv{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-weight:900;white-space:nowrap;color:#fff;-webkit-text-stroke:1.5px var(--dk);text-shadow:0 3px 0 var(--dk),0 0 14px var(--lt);animation:hbrv 1.1s ease-out forwards;pointer-events:none;z-index:5}
.hbrv.b{--lt:#7fb0ef;--dk:#16325e}.hbrv.r{--lt:#f08a7e;--dk:#5e1618}
@keyframes hbrv{0%{transform:translate(-50%,-50%) scale(2.4);opacity:0}25%{transform:translate(-50%,-50%) scale(.95);opacity:1}80%{opacity:1}100%{opacity:0}}
.hp{position:relative;flex:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .26s cubic-bezier(.3,.7,.4,1)}
.hp .im{position:absolute;inset:0;background-repeat:no-repeat;image-rendering:pixelated}
.hp.r .im{transform:scaleX(-1)}
.hp .sh{position:absolute;left:18%;right:18%;bottom:-3px;height:7px;border-radius:50%;background:#0007;transition:transform .26s,opacity .26s}
.hp.up .sh{transform:scale(.6);opacity:.5}
.hp .sw{position:absolute;top:18%;right:4%;width:9px;height:12px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#8fd0ff;opacity:0;transition:opacity .3s}
.hp.r .sw{right:auto;left:4%}
.hp.sad .sw{opacity:.9}
`;
let style=null;
// 仮の人（ドット絵が届くまで）：6コマを、SVGで描いておく
function ghost(col,k){
  const sk="#f6d2b0", hair="#3a2a22", pants="#3a3346";
  const head=(cx,cy)=>`<circle cx="${cx}" cy="${cy}" r="21" fill="${sk}"/><path d="M${cx-22} ${cy-4} Q${cx-20} ${cy-24} ${cx} ${cy-23} Q${cx+22} ${cy-24} ${cx+22} ${cy-4} Q${cx+12} ${cy-14} ${cx} ${cy-12} Q${cx-12} ${cy-14} ${cx-22} ${cy-4}z" fill="${hair}"/><circle cx="${cx-12}" cy="${cy+6}" r="3.6" fill="#f7a8a0" opacity=".7"/><circle cx="${cx+12}" cy="${cy+6}" r="3.6" fill="#f7a8a0" opacity=".7"/>`;
  const card=(x,y,r)=>`<rect x="${x}" y="${y}" width="11" height="15" rx="2" fill="#7a2c33" stroke="#e8c27a" stroke-width="1.5" transform="rotate(${r} ${x+5} ${y+7})"/>`;
  let g="";
  if(k===0) g=`<path d="M42 96 L41 118 M58 96 L59 118" stroke="${pants}" stroke-width="10" stroke-linecap="round"/><rect x="29" y="50" width="42" height="48" rx="15" fill="${col}"/><path d="M31 58 L22 82 M69 58 L78 82" stroke="${col}" stroke-width="9" stroke-linecap="round"/>${head(50,30)}<circle cx="42" cy="30" r="3.2" fill="${hair}"/><circle cx="58" cy="30" r="3.2" fill="${hair}"/><path d="M44 39 Q50 44 56 39" stroke="#5a2b1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  else if(k===1||k===2) g=`<path d="M44 96 L40 118 M56 96 L60 118" stroke="${pants}" stroke-width="10" stroke-linecap="round"/><rect x="31" y="50" width="38" height="48" rx="15" fill="${col}"/>`+(k===1?`<path d="M58 60 L70 70 L62 76" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${card(62,62,-8)}`:`<path d="M58 60 L80 78" stroke="${col}" stroke-width="9" stroke-linecap="round"/>${card(78,76,20)}`)+`${head(52,30)}<circle cx="62" cy="30" r="3.2" fill="${hair}"/><path d="M58 40 Q63 43 67 39" stroke="#5a2b1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  else if(k===3) g=`<path d="M40 102 L34 110 L42 118 M60 102 L66 110 L58 118" stroke="${pants}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="29" y="58" width="42" height="46" rx="15" fill="${col}"/><path d="M31 66 L26 88 M69 66 L74 88" stroke="${col}" stroke-width="9" stroke-linecap="round"/>${head(50,38)}<path d="M38 37 l4-3 4 3 M54 37 l4-3 4 3" stroke="${hair}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M44 47 Q50 52 56 47" stroke="#5a2b1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  else if(k===4) g=`<path d="M42 94 L38 106 L44 114 M58 94 L62 106 L56 114" stroke="${pants}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="29" y="48" width="42" height="48" rx="15" fill="${col}"/><path d="M31 54 L18 22 M69 54 L82 22" stroke="${col}" stroke-width="9" stroke-linecap="round"/>${head(50,28)}<path d="M38 26 l4-3 4 3 M54 26 l4-3 4 3" stroke="${hair}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M42 34 Q50 46 58 34z" fill="#b73a32"/><g fill="#ffe08a"><path d="M12 10l2.5 5 5.5 .8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z"/><path d="M88 6l2 4 4.4.6-3.2 3.1.8 4.4-4-2.1-4 2.1.8-4.4-3.2-3.1 4.4-.6z"/></g>`;
  else g=`<path d="M36 112 L30 118 L44 118 M64 112 L70 118 L56 118" stroke="${pants}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="28" y="72" width="44" height="42" rx="16" fill="${col}"/><path d="M32 80 L38 104 M68 80 L62 104" stroke="${col}" stroke-width="9" stroke-linecap="round"/>${head(50,58)}<path d="M39 61 l7 2 M54 63 l7-2" stroke="${hair}" stroke-width="2.6" stroke-linecap="round"/><path d="M44 72 Q50 67 56 72" stroke="#5a2b1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 -2 100 122" width="100%" height="100%" preserveAspectRatio="xMidYMax meet">${g}</svg>`;
}
const SPR={};   // 人の絵（あれば）：b・r → 画像のURL（読めなければ null）
function sprite(side){ if(SPR[side]!==undefined) return Promise.resolve(SPR[side]);
  return new Promise(ok=>{ const u=`img/home/home_${side==="b"?"blue":"red"}.png`, im=new Image(); im.onload=()=>{ SPR[side]=u; ok(u); }; im.onerror=()=>{ SPR[side]=null; ok(null); }; im.src=u; }); }
function person(side,P){
  const d=E("hp "+side); d.style.width=Math.round(P*0.8)+"px"; d.style.height=P+"px";
  const im=E("im"), sh=E("sh"), sw=E("sw"); d.appendChild(sh); d.appendChild(im); d.appendChild(sw);
  const col=side==="b"?"#5b86c4":"#c4625f";
  let url=null; d.pose=k=>{ d.k=k; if(url){ im.style.backgroundImage=`url(${url})`; im.style.backgroundSize="600% 100%"; im.style.backgroundPosition=`${k*20}% 0`; } else im.innerHTML=ghost(col,k); };
  sprite(side).then(u=>{ url=u; if(url) im.innerHTML=""; d.pose(d.k||0); });
  d.pose(0);
  d.hop=async(h)=>{ d.style.transform=`translateY(${-h}px)`; d.classList.add("up"); await wait(260); d.style.transform=""; d.classList.remove("up"); await wait(260); };
  return d;
}
function mount(host){
  if(!host||host.dataset.on) return; host.dataset.on="1";
  if(!style){ style=document.createElement("style"); style.textContent=CSS; document.head.appendChild(style); }
  const H=host.clientHeight, W=host.clientWidth;
  if(H<120||W<240) return;   // あいた所がせまいときは、出さない
  const B=Math.round(Math.min(H*0.82,W*0.52,214)), P=Math.round(Math.min(B*0.62,H*0.6)), gap=Math.round(B*0.06);
  const st=E("hst"); st.style.gap=gap+"px"; host.appendChild(st);
  const L=person("b",P), R=person("r",P); L.style.marginBottom=R.style.marginBottom=Math.round(B*0.02)+"px";
  const cell=(B-10-8)/3, fs=Math.max(11,Math.round(cell*0.26));
  let board=null, cells=[], busy=false;
  function newBoard(){ const b=E("hsb"); b.style.width=b.style.height=B+"px"; const g=E("g"); cells=[]; for(let i=0;i<9;i++){ const c=E("cl"); g.appendChild(c); cells.push(c); } b.appendChild(g); return b; }
  board=newBoard(); st.appendChild(L); st.appendChild(board); st.appendChild(R);
  const P2={b:L,r:R};
  // 札：色と、辺の数字（勝負する辺だけ）
  const own=[];   // マスごとの持ち主（b・r・null）
  function put(c,p){ const k=E("hc "+p+" drop"); k.appendChild(E("fc")); cells[c].appendChild(k); own[c]=p; return k; }
  function num(c,edge,v){ const k=cells[c].querySelector(".hc"); if(!k) return null; let n=k.querySelector(`.hn.e${edge}`);
    if(!n){ n=E(`hn e${edge} pop`,String(v)); n.style.fontSize=fs+"px"; const m=Math.round(cell*0.05);
      if(edge===0) Object.assign(n.style,{left:0,right:0,top:m+"px",textAlign:"center"}); if(edge===2) Object.assign(n.style,{left:0,right:0,bottom:m+"px",textAlign:"center"});
      if(edge===1) Object.assign(n.style,{right:(m+2)+"px",top:"50%",marginTop:-fs/2+"px"}); if(edge===3) Object.assign(n.style,{left:(m+2)+"px",top:"50%",marginTop:-fs/2+"px"});
      k.appendChild(n); }
    return n; }
  async function flip(c,p){ const k=cells[c].querySelector(".hc"); k.classList.remove("lift"); k.classList.add("fo"); await wait(150); k.classList.remove("fo","b","r","drop"); k.classList.add(p,"fi"); own[c]=p; await wait(180); k.classList.remove("fi"); }
  async function play(pt){
    for(let i=0;i<9;i++) own[i]=null;
    for(const s of pt.s){
      if(!alive()) return false;
      const me=P2[s.p];
      me.pose(1); await wait(380); if(!alive()) return false;
      me.pose(2); const k=put(s.c,s.p);
      (s.f||[]).forEach(([t,a])=>{ const [ea]=EDGE(s.c,t); num(s.c,ea,a); });   // 置いた札の、勝負する辺の数字
      await wait(320); me.pose(0); k.classList.remove("drop");
      if(s.f){
        await wait(260); if(!alive()) return false;
        const wins=s.f.filter(([,a,d])=>a>d), miss=s.f.filter(([,a,d])=>a<=d);
        s.f.forEach(([t,a,d])=>{ const [ea,ed]=EDGE(s.c,t); num(t,ed,d); });   // 相手の札の、向かい合う辺の数字（ここで初めて出る）
        if(wins.length){ k.classList.add("lift"); wins.forEach(([t])=>cells[t].querySelector(".hc").classList.add("lift")); }
        await wait(260);
        wins.forEach(([t,a,d])=>{ const [ea,ed]=EDGE(s.c,t); num(s.c,ea,a).classList.add("hit"); num(t,ed,d).classList.add("lose"); });
        miss.forEach(([t,a,d])=>{ const [ea]=EDGE(s.c,t); num(s.c,ea,a).classList.add("miss"); });
        if(miss.length&&!wins.length) k.classList.add("shk");
        await wait(560); if(!alive()) return false;
        await Promise.all(wins.map(([t])=>flip(t,s.p)));
        k.classList.remove("lift","shk");
        cells.forEach(c=>c.querySelectorAll(".hn").forEach(n=>n.classList.remove("hit","lose","miss","pop")));
        if(wins.length>=3){ const t=E("hbrv "+s.p,`${wins.length}枚取り！`); t.style.fontSize=Math.round(B*0.17)+"px"; board.appendChild(t); setTimeout(()=>t.remove(),1150); await wait(900); }
      }
      await wait(380);
    }
    // 決着：多く持っている人の勝ち
    const nb=own.filter(x=>x==="b").length, nr=own.filter(x=>x==="r").length;
    const win=nb>nr?L:R, lose=nb>nr?R:L;
    lose.pose(5); lose.classList.add("sad");
    for(let j=0;j<2;j++){ win.pose(3); await wait(150); win.pose(4); await win.hop(Math.round(P*0.2)); }
    win.pose(4); await wait(700); if(!alive()) return false;
    win.pose(0); lose.pose(0); lose.classList.remove("sad");
    return true;
  }
  function alive(){ return host.isConnected; }
  // 人をさわると、ぴょんと跳ねる（勝負の決着中はのぞく）
  [L,R].forEach(p=>p.addEventListener("pointerdown",async()=>{ if(p.classList.contains("sad")||p.k===4||p.k===5||p.hopping) return; p.hopping=true; const k0=p.k; p.pose(3); await wait(90); p.pose(4); await p.hop(Math.round(P*0.14)); p.pose(k0===1||k0===2?0:k0); p.hopping=false; }));
  const still=matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(still){ // 動かさない：3枚取りの型の終わりの形だけ
    const pt=PAT[3]; pt.s.forEach(s=>{ put(s.c,s.p).classList.remove("drop"); (s.f||[]).forEach(([t,a,d])=>{ const [ea,ed]=EDGE(s.c,t); num(s.c,ea,a); num(t,ed,d); if(a>d){ const kk=cells[t].querySelector(".hc"); kk.classList.remove("r","b"); kk.classList.add(s.p); } }); });
    cells.forEach(c=>c.querySelectorAll(".hn").forEach(n=>n.classList.remove("pop"))); return; }
  (async()=>{
    let last=-1;
    await wait(500);
    while(alive()){
      while(document.hidden&&alive()) await wait(500);   // ほかのアプリにいる間は止めておく
      let i; do{ i=Math.floor(Math.random()*PAT.length); }while(i===last&&PAT.length>1); last=i;
      const ok=await play(PAT[i]); if(!ok||!alive()) break;
      await wait(500);
      board.classList.add("out"); await wait(440); if(!alive()) break;
      const nbd=newBoard(); nbd.classList.add("in"); st.replaceChild(nbd,board); board=nbd;
      await wait(700);
    }
  })();
}
window.STAGE={mount};
})();

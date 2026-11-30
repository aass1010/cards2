// ホームの小さな勝負の場面：左（青）と右（赤）の人が、9マスの盤に札を置いていく
// ・本物の勝負を見せるのではなく、「こうやって遊ぶ」が分かるように、決めておいた型（4つ）を順に見せる
// ・札は無地（数字も絵もなし。うすいひし形の模様だけ）。勝負は「2枚が浮く → 負けた札がひっくり返る」、取れないときは置いた札が小さく揺れる
// ・文字は出さない。3枚以上取ったときは取った札がその色で光り、大逆転では盤のふちが光って、勝った人が3回跳ぶ
// ・左右にいるのは「札の精」（CPUのスタンプと同じ子）。左は青、右は赤（スタンプのまま）
//   表情：よろしく（待つ・置く）／ナイス（取った）／えっ!?（取られた・取れなかった）／やったー（勝ち）／くやしい（負け）
// ・決着したら、勝った精は「やったー」で跳ね、負けた精は「くやしい」。盤が横にすべって、次の型（でたらめ）へ
// ・音は出さない。iPhoneの「視差効果を減らす」がオンなら、動かさずに1場面だけ見せる
(()=>{
const E=(cls,html)=>{ const d=document.createElement("div"); if(cls) d.className=cls; if(html!=null) d.innerHTML=html; return d; };
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// 盤の位置：0 1 2 / 3 4 5 / 6 7 8。辺：0上 1右 2下 3左
const EDGE=(c,t)=>t===c-3?[0,2]:t===c+3?[2,0]:t===c-1?[3,1]:[1,3];   // [攻める札の辺, 守る札の辺]
// 型：途中から始める。pre＝はじめから置いてある札 [マス, 持ち主]。s＝残りの手（2手で盤が埋まる）
//   p＝置く人（b 青／r 赤）、c＝置くマス、f＝起きる勝負 [相手のマス, こちらの数字, 相手の数字]（こちらが大きければ取る）
//   数字は、勝負が起きる辺にだけ出す。big＝最後の手で「大逆転！」を出す
// 見せるたびに、青と赤をでたらめに入れかえる（勝つ側が毎回同じにならないように）
const PAT=[
  { nm:"基本", pre:[[0,"b"],[1,"r"],[2,"b"],[3,"r"],[5,"b"],[6,"r"],[7,"b"]],
    s:[ {p:"r",c:4,f:[[5,6,4],[7,3,5]]}, {p:"b",c:8,f:[[5,3,6]]} ] },
  { nm:"2枚取り", pre:[[0,"r"],[1,"b"],[2,"r"],[3,"r"],[5,"r"],[6,"b"],[8,"b"]],
    s:[ {p:"r",c:7,f:[[6,6,2],[8,2,6]]}, {p:"b",c:4,f:[[3,6,2],[5,8,4],[7,3,5]]} ] },
  { nm:"取り返し", pre:[[0,"r"],[2,"r"],[3,"b"],[4,"r"],[5,"b"],[7,"b"],[8,"r"]],
    s:[ {p:"b",c:1,f:[[0,6,2],[2,3,7],[4,8,4]]}, {p:"r",c:6,f:[[3,7,3],[7,6,2]]} ] },
  { nm:"3枚取り", pre:[[0,"b"],[1,"r"],[2,"b"],[3,"r"],[5,"r"],[6,"b"],[8,"r"]],
    s:[ {p:"r",c:7,f:[[6,2,5]]}, {p:"b",c:4,f:[[1,7,3],[3,6,2],[5,8,4],[7,2,6]]} ] },
  { nm:"大逆転", pre:[[0,"b"],[2,"b"],[3,"r"],[5,"r"],[6,"r"],[7,"r"],[8,"b"]],
    s:[ {p:"b",c:4,f:[[3,6,2],[5,7,3],[7,8,4]]}, {p:"r",c:1,big:true,f:[[0,9,2],[2,8,3],[4,9,5]]} ] },
];
const MON=[];   // 札の絵（入れるときは、モンスターの番号を並べる。今は無地）
const CSS=`
.hmstage{flex:1 1 auto;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}
.hst{display:flex;align-items:flex-end;justify-content:center;position:relative}
.hsb{position:relative;flex:none;border-radius:12px;padding:6px;background:linear-gradient(#241d2b,#1a1520);box-shadow:0 0 0 1.5px #8a6a48aa inset,0 8px 18px #0008}
.hsb .g{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:5px;width:100%;height:100%}
.hsb .cl{border-radius:8px;background:#0000002e;box-shadow:0 0 0 1px #8a6a4866 inset;position:relative}
.hsb.out{transition:transform .42s ease-in,opacity .42s ease-in;transform:translateX(-120%);opacity:0}
.hsb.in{animation:hsin .45s ease-out backwards}
@keyframes hsin{from{transform:translateX(120%);opacity:0}}
/* やさしい札：角を丸く、色はやわらかく、うすい模様（札の裏と同じひし形） */
.hc{position:absolute;inset:1px;border-radius:8px;border:2px solid #ffffff55;transition:transform .16s ease-out,box-shadow .16s;box-shadow:0 2px 0 #0005}
.hc .fc{position:absolute;inset:0;border-radius:6px;overflow:hidden}
.hc .fc::before{content:"";position:absolute;left:50%;top:50%;width:38%;aspect-ratio:1;transform:translate(-50%,-50%) rotate(45deg);border:2px solid #ffffff2e;border-radius:3px}
.hc .fc img{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);image-rendering:pixelated;filter:drop-shadow(0 2px 0 #0004)}
.hc .fc::after{content:"";position:absolute;left:0;right:0;top:0;height:45%;background:linear-gradient(#ffffff2a,#fff0)}
.hc.b .fc{background:linear-gradient(165deg,#86b0e6,#4d78b8)}.hc.r .fc{background:linear-gradient(165deg,#ec9a92,#b9605f)}
.hc.drop{animation:hcdrop .26s ease-out}
@keyframes hcdrop{from{transform:translateY(-16px) scale(1.18);opacity:0}}
.hc.lift{transform:translateY(-5px) scale(1.07);box-shadow:0 10px 14px #000b;z-index:3}
.hc.fo{animation:hcfo .15s ease-in forwards}.hc.fi{animation:hcfi .17s ease-out}
@keyframes hcfo{to{transform:rotateY(90deg)}}@keyframes hcfi{from{transform:rotateY(90deg)}}
.hc.shk{animation:hcshk .3s}
.hc.glw.b{box-shadow:0 0 0 2px #bfe0ff,0 0 16px 4px #7fb0ef}.hc.glw.r{box-shadow:0 0 0 2px #ffd0c8,0 0 16px 4px #f08a7e}
.hsb{transition:box-shadow .4s}.hsb.glw.b{box-shadow:0 0 0 2px #7fb0ef inset,0 0 26px 6px #7fb0ef88}.hsb.glw.r{box-shadow:0 0 0 2px #f08a7e inset,0 0 26px 6px #f08a7e88}
@keyframes hcshk{25%{transform:translateX(-3px)}50%{transform:translateX(3px)}75%{transform:translateX(-2px)}}
.hn{position:absolute;font-family:"Avenir Next",system-ui,sans-serif;font-weight:800;color:#fff;line-height:1;text-shadow:0 1px 0 #2a2030,1px 0 0 #2a2030,-1px 0 0 #2a2030,0 -1px 0 #2a2030;transition:transform .16s,color .15s;z-index:1}
.hn.pop{animation:hnpop .22s ease-out}
@keyframes hnpop{from{transform:scale(0)}}
.hn.hit{color:#ffe08a;transform:scale(1.45);text-shadow:0 0 6px #ffb020,-1px -1px 0 #2a2030,1px -1px 0 #2a2030,-1px 1px 0 #2a2030,1px 1px 0 #2a2030;z-index:2}
.hn.lose{color:#c9cdd8}.hn.miss{color:#8d93a6}
.hn.dim{opacity:.38;transition:opacity .2s}
.hbrv{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-weight:900;white-space:nowrap;color:#fff;-webkit-text-stroke:1.5px var(--dk);text-shadow:0 3px 0 var(--dk),0 0 14px var(--lt);animation:hbrv 1.1s ease-out forwards;pointer-events:none;z-index:6}
.hbrv.b{--lt:#7fb0ef;--dk:#16325e}.hbrv.r{--lt:#f08a7e;--dk:#5e1618}
.hbrv.big{animation-duration:1.5s}
@keyframes hbrv{0%{transform:translate(-50%,-50%) scale(2.4);opacity:0}25%{transform:translate(-50%,-50%) scale(.95);opacity:1}80%{opacity:1}100%{opacity:0}}
.hsp{position:relative;flex:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .26s cubic-bezier(.3,.7,.4,1)}
.hsp img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 3px 0 #0006)}
.hsp.r img{transform:scaleX(-1)}
.hsp .sh{position:absolute;left:24%;right:24%;bottom:2%;height:8px;border-radius:50%;background:#0007;transition:transform .26s,opacity .26s}
.hsp.up .sh{transform:scale(.6);opacity:.5}
.hsp.shk img{animation:hcshk .4s}
.hp{position:relative;flex:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .26s cubic-bezier(.3,.7,.4,1)}
.hp .im{position:absolute;inset:0;background-repeat:no-repeat;image-rendering:pixelated}
.hp.r .im{transform:scaleX(-1)}
.hp .sh{position:absolute;left:18%;right:18%;bottom:-3px;height:7px;border-radius:50%;background:#0007;transition:transform .26s,opacity .26s}
.hp.up .sh{transform:scale(.6);opacity:.5}
.hp .sw{position:absolute;top:22%;right:6%;width:9px;height:12px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#8fd0ff;opacity:0;transition:opacity .3s}
.hp.r .sw{right:auto;left:6%}
.hp.sad .sw{opacity:.9}
.spk{position:absolute;inset:-14% -18% 40%;pointer-events:none}
.spk i{position:absolute;width:10px;height:10px;background:#ffe08a;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);animation:spk 1.6s ease-out forwards}
.spk i:nth-child(1){left:2%;top:30%}.spk i:nth-child(2){right:2%;top:12%;animation-delay:.25s;width:8px;height:8px}.spk i:nth-child(3){left:46%;top:-6%;animation-delay:.5s;width:7px;height:7px}
@keyframes spk{0%{transform:scale(0) rotate(0);opacity:0}25%{transform:scale(1.2) rotate(30deg);opacity:1}70%{opacity:1}100%{transform:scale(.6) rotate(80deg);opacity:0}}
/* 明るい画面：盤は明るい木の色、影はうすく */
html[data-theme=day] .hsb{background:linear-gradient(#e6d7bd,#d8c6a6);box-shadow:0 0 0 1.5px #b48a5a inset,0 6px 14px #4a332533}
html[data-theme=day] .hsb .cl{background:#00000012;box-shadow:0 0 0 1px #b48a5a66 inset}
html[data-theme=day] .hsb.glw.b{box-shadow:0 0 0 2px #7fb0ef inset,0 0 26px 6px #7fb0ef88}html[data-theme=day] .hsb.glw.r{box-shadow:0 0 0 2px #f08a7e inset,0 0 26px 6px #f08a7e88}
html[data-theme=day] .hsp img{filter:drop-shadow(0 3px 0 #4a332533)}
html[data-theme=day] .hsp .sh{background:#4a332526}
html[data-theme=day] .spk i{background:#f0b030;filter:drop-shadow(0 0 2px #fff)}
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
// 札の精：左（青）は img/home/spirit_blue_*.png、右（赤）は img/stamp/stamp_*.png
const FACE={idle:"1_yoroshiku",nice:"2_nice",joy:"3_yatta",oops:"4_e",sad:"5_kuyashii"};
const faceUrl=(side,f)=>side==="b"?`img/home/spirit_blue_${FACE[f]}.png`:`img/stamp/stamp_${FACE[f]}.png`;
function spirit(side,S){
  const d=E("hsp "+side); d.style.width=d.style.height=S+"px";
  const sh=E("sh"), im=new Image(); im.alt=""; d.appendChild(sh); d.appendChild(im);
  Object.keys(FACE).forEach(f=>{ const p=new Image(); p.src=faceUrl(side,f); });   // 先に読んでおく（切りかえで点滅しないように）
  d.face=f=>{ d.f=f; im.src=faceUrl(side,f); };
  d.face("idle");
  d.hop=async(h,ms=260)=>{ d.style.transform=`translateY(${-h}px)`; d.classList.add("up"); await wait(ms); d.style.transform=""; d.classList.remove("up"); await wait(ms); };
  d.lean=on=>{ d.style.transform=on?`translateX(${side==="b"?6:-6}px) rotate(${side==="b"?4:-4}deg)`:""; };
  return d;
}
const SPR={};   // （前の人の絵。今は使っていない）
function sprite(side){ if(SPR[side]!==undefined) return Promise.resolve(SPR[side]);
  return new Promise(ok=>{ const u=`img/home/home_${side==="b"?"blue":"red"}.png`, im=new Image(); im.onload=()=>{ SPR[side]=u; ok(u); }; im.onerror=()=>{ SPR[side]=null; ok(null); }; im.src=u; }); }
function person(side,sc){   // sc＝ドット絵の倍率（画面の画素にきっちり合うように、外で決める）
  const d=E("hp "+side); d.style.width=48*sc+"px"; d.style.height=60*sc+"px";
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
  if(H<140||W<280) return;   // あいた所がせまいときは、出さない
  // 大きさ：人（ドット絵の倍率）を先に決め、残りの幅と高さに、縦長の盤（札の形）を入れる
  // 精の大きさ（正方形）と盤：精はスタンプの絵なので、ドット絵の倍率はいらない。精の高さ≒盤の高さの半分になるように決める
  const gap=Math.round(W*0.02), pad=6, cg=5, RT=0.78;
  const fit=S=>{ const pw=S*0.86, cwW=(W-2*pw-2*gap-8-2*pad-2*cg)/3, chH=(H*0.86-2*pad-2*cg)/3, cw=Math.floor(Math.min(cwW,chH*RT,66)); return {S,cw,Bh:Math.round(cw/RT)*3+2*cg+2*pad}; };
  let best=null; for(let S=72;S<=136;S+=4){ const f=fit(S); if(f.cw<34||S>H*0.6) continue; const sco=Math.abs(S/f.Bh-0.52); if(!best||sco<best.sco) best={...f,sco}; }
  if(!best) best=fit(72);
  const S=best.S, pw=S*0.86, ph=S, cw=best.cw, ch=Math.round(cw/RT);
  const Bw=cw*3+2*cg+2*pad, Bh=ch*3+2*cg+2*pad, fs=Math.max(11,Math.round(cw*0.3));
  const st=E("hst"); st.style.gap=gap+"px"; host.appendChild(st);
  const L=spirit("b",S), R=spirit("r",S); L.style.margin=R.style.margin=`0 ${-(S-pw)/2}px`;   // 絵のまわりの余白の分、少し寄せる
  let board=null, cells=[];
  function newBoard(){ const b=E("hsb"); b.style.width=Bw+"px"; b.style.height=Bh+"px"; const g=E("g"); cells=[]; for(let i=0;i<9;i++){ const c=E("cl"); g.appendChild(c); cells.push(c); } b.appendChild(g); return b; }
  board=newBoard(); st.appendChild(L); st.appendChild(board); st.appendChild(R);
  const P2={b:L,r:R}, own=[];
  // 数字の出し方：duel＝勝負する辺だけ／all＝全部の辺／faint＝全部の辺をうすく出し、勝負する辺だけ明るく
  const MODE=window.STAGE_NUM||"none"; let NV=[];
  let ART=[];
  function sceneArt(){ const pool=MON.slice(); ART=[]; if(!MON.length) return; for(let c=0;c<9;c++){ if(!pool.length) pool.push(...MON); ART.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]); } }
  function art(fc,c){ const id=ART[c], C=typeof CARDS!=="undefined"&&CARDS[id], wh=C&&typeof IMG!=="undefined"&&IMG[C.im]; if(!wh) return;   // CARDS・IMG は cards-data.js の const（window には付かない）
    const DPR=window.devicePixelRatio||1, k=Math.max(1,Math.floor(Math.min(cw*0.78/wh[0],ch*0.62/wh[1])*DPR))/DPR;   // 画面の点に合う倍率で
    const im=new Image(); im.src=`img/c/${C.im}.png`; im.style.width=wh[0]*k+"px"; im.style.height=wh[1]*k+"px"; im.alt=""; fc.appendChild(im); }
  function sceneNums(pt){ NV=[]; for(let c=0;c<9;c++) NV.push([0,1,2,3].map(()=>2+Math.floor(Math.random()*7)));
    pt.s.forEach(x=>(x.f||[]).forEach(([t,a,d])=>{ const [ea,ed]=EDGE(x.c,t); NV[x.c][ea]=a; NV[t][ed]=d; })); }
  function put(c,p,drop){ const k=E("hc "+p+(drop?" drop":"")), fc=E("fc"); art(fc,c); k.appendChild(fc); cells[c].appendChild(k); own[c]=p;
    if(MODE==="all"||MODE==="faint") for(let e=0;e<4;e++){ const n=num(c,e,NV[c][e],true); n.classList.remove("pop"); if(MODE==="faint") n.classList.add("dim"); }
    return k; }
  function num(c,edge,v,quiet){ const k=cells[c].querySelector(".hc"); if(!k) return null; let n=k.querySelector(`.hn.e${edge}`);
    if(!n){ n=E(`hn e${edge} pop`,String(v)); n.style.fontSize=fs+"px"; const mx=Math.round(cw*0.08), my=Math.round(ch*0.06);
      if(edge===0) Object.assign(n.style,{left:0,right:0,top:my+"px",textAlign:"center"}); if(edge===2) Object.assign(n.style,{left:0,right:0,bottom:my+"px",textAlign:"center"});
      if(edge===1) Object.assign(n.style,{right:mx+"px",top:"50%",marginTop:-fs/2+"px"}); if(edge===3) Object.assign(n.style,{left:mx+"px",top:"50%",marginTop:-fs/2+"px"});
      k.appendChild(n); }
    if(!quiet) n.classList.remove("dim");   // 勝負に使う数字は、明るく
    return n; }
  async function flip(c,p){ const k=cells[c].querySelector(".hc"); k.classList.remove("lift"); k.classList.add("fo"); await wait(150); k.classList.remove("fo","b","r","drop"); k.classList.add(p,"fi"); own[c]=p; await wait(180); k.classList.remove("fi"); }
  const big=(txt,p,size,cls)=>{ const t=E("hbrv "+p+(cls?" "+cls:""),txt); t.style.fontSize=Math.round(size)+"px"; board.appendChild(t); setTimeout(()=>t.remove(),cls?1550:1150); };
  function alive(){ return host.isConnected; }
  // 型を、青と赤を入れかえて使うとき
  const swap=(pt,sw)=>!sw?pt:{nm:pt.nm,pre:pt.pre.map(([c,p])=>[c,p==="b"?"r":"b"]),s:pt.s.map(x=>({...x,p:x.p==="b"?"r":"b"}))};
  function setPre(pt){ for(let i=0;i<9;i++) own[i]=null; sceneNums(pt); sceneArt(); pt.pre.forEach(([c,p])=>put(c,p,false)); }
  async function play(pt){
    for(const s of pt.s){
      if(!alive()) return false;
      const me=P2[s.p];
      me.lean(true); await wait(380); if(!alive()) return false;
      me.hop(Math.round(ph*0.08),160); const k=put(s.c,s.p,true);
      if(MODE!=="none") (s.f||[]).forEach(([t,a])=>{ const [ea]=EDGE(s.c,t); num(s.c,ea,a); });   // 置いた札の、勝負する辺の数字
      await wait(320); me.lean(false); k.classList.remove("drop");
      if(s.f){
        await wait(240); if(!alive()) return false;
        const wins=s.f.filter(([,a,d])=>a>d), miss=s.f.filter(([,a,d])=>a<=d);
        if(MODE!=="none") s.f.forEach(([t,a,d])=>{ const [ea,ed]=EDGE(s.c,t); num(t,ed,d); });   // 相手の札の、向かい合う辺の数字（ここで初めて出る）
        if(wins.length){ k.classList.add("lift"); wins.forEach(([t])=>cells[t].querySelector(".hc").classList.add("lift")); }
        await wait(260);
        if(MODE!=="none"){ wins.forEach(([t,a,d])=>{ const [ea,ed]=EDGE(s.c,t); num(s.c,ea,a).classList.add("hit"); num(t,ed,d).classList.add("lose"); });
          miss.forEach(([t,a,d])=>{ const [ea]=EDGE(s.c,t); num(s.c,ea,a).classList.add("miss"); }); }
        if(miss.length&&!wins.length){ k.classList.add("shk"); me.face("oops"); }
        const other=P2[s.p==="b"?"r":"b"]; if(wins.length){ me.face("nice"); other.face("oops"); }   // 取った精は「ナイス」、取られた精は「えっ!?」
        await wait(560); if(!alive()) return false;
        await Promise.all(wins.map(([t])=>flip(t,s.p)));
        k.classList.remove("lift","shk"); setTimeout(()=>{ if(me.f!=="joy"&&me.f!=="sad") me.face("idle"); if(other.f!=="joy"&&other.f!=="sad") other.face("idle"); },500);
        cells.forEach(c=>c.querySelectorAll(".hn").forEach(n=>{ n.classList.remove("hit","lose","miss","pop"); if(MODE==="faint") n.classList.add("dim"); }));   // うすく出す形では、勝負が終わったら、またうすく
        if(wins.length>=3){ const ks=[k,...wins.map(([t])=>cells[t].querySelector(".hc"))]; ks.forEach(x=>x.classList.add("glw")); await wait(800); ks.forEach(x=>x.classList.remove("glw")); }   // 3枚以上：取った札が、その色で光る
        if(s.big){ board.classList.add("glw",s.p); await wait(900); }   // 大逆転：盤のふちが光る（決着の終わりまで）
      }
      await wait(380);
    }
    // 決着：多く持っている人の勝ち
    const nb=own.filter(x=>x==="b").length, nr=own.filter(x=>x==="r").length;
    const win=nb>nr?L:R, lose=nb>nr?R:L;
    lose.face("sad"); lose.classList.add("shk");
    const sp=E("spk","<i></i><i></i><i></i>"); win.appendChild(sp); setTimeout(()=>sp.remove(),1800);   // 勝った人のまわりに、小さな金の星
    const hops=pt.s.some(x=>x.big)?3:2;   // 大逆転は、3回跳ぶ
    win.face("joy");
    for(let j=0;j<hops;j++){ await wait(120); await win.hop(Math.round(ph*0.22)); }
    await wait(700); if(!alive()) return false;
    win.face("idle"); lose.face("idle"); lose.classList.remove("shk"); board.classList.remove("glw","b","r");
    return true;
  }
  // 人をさわると、ぴょんと跳ねる（勝負の決着中はのぞく）
  [L,R].forEach(p=>p.addEventListener("pointerdown",async()=>{ if(p.f==="joy"||p.f==="sad"||p.hopping) return; p.hopping=true; const f0=p.f; p.face("nice"); await p.hop(Math.round(ph*0.14)); if(p.f==="nice") p.face(f0==="nice"?"idle":f0); p.hopping=false; }));   // さわると、ウインクして跳ねる
  const still=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(still){ // 動かさない：3枚取りの型の終わりの形だけ
    const pt=PAT[3]; setPre(pt); pt.s.forEach(s=>{ put(s.c,s.p,false); (s.f||[]).forEach(([t,a,d])=>{ const [ea,ed]=EDGE(s.c,t); if(MODE!=="none"){ num(s.c,ea,a); num(t,ed,d); } if(a>d){ const kk=cells[t].querySelector(".hc"); kk.classList.remove("r","b"); kk.classList.add(s.p); } }); });
    cells.forEach(c=>c.querySelectorAll(".hn").forEach(n=>n.classList.remove("pop"))); return; }
  (async()=>{
    let last=-1, first=true, nth=0;
    while(alive()){
      while(document.hidden&&alive()) await wait(500);   // ほかのアプリにいる間は止めておく
      let i; if(window.STAGE_SEQ) i=STAGE_SEQ[(nth++)%STAGE_SEQ.length]; else do{ i=Math.floor(Math.random()*PAT.length); }while(i===last&&PAT.length>1); last=i;   // STAGE_SEQ：見本を撮るときだけ、順番を決める
      const pt=swap(PAT[i],Math.random()<0.5);
      if(!first){ const nbd=newBoard(); nbd.classList.add("in"); st.replaceChild(nbd,board); board=nbd; }
      first=false; setPre(pt);   // 途中から：はじめから何枚か置いてある
      await wait(1000);
      const ok=await play(pt); if(!ok||!alive()) break;
      await wait(500);
      board.classList.add("out"); await wait(440);
    }
  })();
}
function preload(){ ['b','r'].forEach(sd=>Object.keys(FACE).forEach(f=>{ const p=new Image(); p.src=faceUrl(sd,f); })); }   // タイトルを見ている間に、ホームの札の精の絵を先に読んでおく（初めて開いたとき、精が遅れて出ないように）
window.STAGE={mount,preload};
})();

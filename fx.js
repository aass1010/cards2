"use strict";
// ===== 札の勝負の演出（ゲームの中の札勝負と、友だち対戦で共通） =====
// 決まり（rules.js）が残した「起きたこと」と、その時の盤の写しを、ひと場面ずつ見せる。
//   置く → 置いたときのスキル → 向かい合う2枚が浮いて、比べる数字が光る → 負けた札がひっくり返る → 連鎖 …
// FX.run(ev, render, done)
//   render(board) … その盤で画面を描き直し、盤の入れ物（9つの .cell を持つ）を返す
(function(){
const QN=k=>(typeof QK!=="undefined"&&QK[k])?QK[k].nm:k;
let css=false;
function style(){ if(css) return; css=true; const s=document.createElement("style"); s.textContent=`
.cell{overflow:visible}
.card.lift{transform:translateY(-7px) scale(1.07);box-shadow:0 12px 18px #000c;z-index:4;transition:transform .16s ease-out,box-shadow .16s}
.card .n.hit{color:#ffe08a!important;transform:scale(1.45);transition:transform .16s;text-shadow:0 0 6px #ffb020,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000!important;z-index:3}
.card .n.lose{color:#aab0c0!important}
.card .n.miss{color:#7b8296!important;transition:color .15s}
.fxar{display:inline-block;font-size:.82em;font-weight:900;margin:0 .04em;vertical-align:.04em;animation:fxar .5s ease-in-out infinite alternate;text-shadow:0 0 0 #000,1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,0 0 6px #000}
.fxar.up{color:#6dff7c}.fxar.x{position:relative;width:.8em;height:.8em;margin:0 .06em;vertical-align:-.02em;animation:none}.fxar.x::before,.fxar.x::after{content:"";position:absolute;left:-.02em;right:-.02em;top:50%;height:.22em;margin-top:-.11em;background:#eef0f6;border:1px solid #000;border-radius:2px;transform:rotate(45deg)}.fxar.x::after{transform:rotate(-45deg)}.fxar.dn{color:#ff5b5b;animation-name:fxdn}.fxar.eq{color:#ffe08a;animation:none}
.card .n.nup{animation:nup .7s ease-out}.card .n.ndn{animation:ndn .7s ease-out}
@keyframes nup{0%{color:#8dff9a;transform:scale(1.45)}25%{color:#8dff9a;transform:scale(1)}60%{color:#8dff9a}100%{color:#fff}}
@keyframes ndn{0%{color:#ff6b6b;transform:scale(1.45)}25%{color:#ff6b6b;transform:scale(1)}60%{color:#ff6b6b}100%{color:#fff}}
.fxar.fxb,.fxar.pva{position:absolute;top:50%;margin:0;transform:translateY(-50%)}.fxar.fxb.up{animation:fxbu .7s ease-out forwards}.fxar.fxb.dn{animation:fxbd .7s ease-out forwards}
.fxar.k0,.fxar.k2{left:calc(50% + .36em)}.fxar.k1,.fxar.k3{left:50%;top:auto;bottom:92%;margin-left:-.4em}
.fxar.fxd{position:absolute;top:50%;margin:-.5em 0 0;line-height:1}.fxar.fxd.k1,.fxar.fxd.k3{top:auto;margin:0 0 0 -.4em}
.fxar.pva{animation:fxpva .5s ease-in-out infinite alternate}
@keyframes fxbu{0%{opacity:0;transform:translateY(-10%)}20%,65%{opacity:1;transform:translateY(-70%)}100%{opacity:0;transform:translateY(-90%)}}
@keyframes fxbd{0%{opacity:0;transform:translateY(-90%)}20%,65%{opacity:1;transform:translateY(-30%)}100%{opacity:0;transform:translateY(-10%)}}
@keyframes fxpva{from{transform:translateY(-40%)}to{transform:translateY(-70%)}}
@keyframes fxar{from{transform:translateY(1px)}to{transform:translateY(-3px)}}@keyframes fxdn{from{transform:translateY(-1px)}to{transform:translateY(3px)}}
.card.fout{animation:fxout .17s ease-in forwards}
@keyframes fxout{from{transform:translateY(-7px) scale(1.07) rotateY(0)}to{transform:translateY(-7px) scale(1.07) rotateY(90deg)}}
.card.fin{animation:fxin .26s ease-out}
@keyframes fxin{from{transform:translateY(-7px) scale(1.07) rotateY(90deg)}to{transform:none}}
.card.fxpop{animation:fxpop .3s ease-out}
@keyframes fxpop{from{transform:scale(1.28)}to{transform:none}}
.card.fxshake{animation:fxshake .34s ease-in-out}
@keyframes fxshake{0%,100%{transform:translateY(-7px) scale(1.07)}25%{transform:translateY(-7px) scale(1.07) translateX(-4px)}75%{transform:translateY(-7px) scale(1.07) translateX(4px)}}
.card.fxglow{box-shadow:0 0 0 2px #ffe08a,0 0 16px 4px #ffcf5a99}
.fxlab{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:8;white-space:nowrap;font-size:12px;font-weight:800;color:#2a1a08;background:linear-gradient(#ffe9a8,#f0c050);border:1px solid #7a5418;border-radius:10px;padding:1px 6px;box-shadow:0 2px 6px #0009;animation:fxlab .28s ease-out;pointer-events:none}
@keyframes fxlab{from{transform:translate(-50%,-50%) scale(.3);opacity:0}70%{transform:translate(-50%,-50%) scale(1.15);opacity:1}to{transform:translate(-50%,-50%) scale(1)}}
.fxcmp{position:absolute;z-index:9;pointer-events:none;font-family:"Avenir Next",system-ui,sans-serif;font-weight:900;font-size:20px;color:#fff;text-shadow:0 0 6px #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000;transform:translate(-50%,-50%);animation:fxlab .25s ease-out;white-space:nowrap}
.fxcmp b{color:#ffe08a}
.fxban{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10;pointer-events:none;font-size:30px;font-weight:900;letter-spacing:.12em;color:#ffe9a8;text-shadow:0 0 12px #ff9a20,0 2px 0 #000,-2px 0 0 #000,2px 0 0 #000,0 -2px 0 #000;animation:fxban .7s ease-out forwards;white-space:nowrap}
@keyframes fxban{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}25%{transform:translate(-50%,-50%) scale(1.15);opacity:1}75%{opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:0}}
.fxpin{position:absolute;box-sizing:border-box;height:6px;margin-top:-3px;border-radius:3px 0 0 3px;border:solid #7a5418aa;border-width:1px 0;z-index:6;pointer-events:none;transform-origin:0 50%;transform:rotate(var(--a));background:linear-gradient(90deg,#f0c050,#fff3c4);box-shadow:0 0 9px 2px #ffcf5acc;animation:fxpinin .26s cubic-bezier(.2,.7,.2,1) .1s backwards}
@keyframes fxpinin{from{transform:rotate(var(--a)) scaleX(0)}to{transform:rotate(var(--a)) scaleX(1)}}
.fxpinc{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;z-index:7;pointer-events:none;background:#fff6d8;box-shadow:0 0 0 1px #7a5418aa,0 0 10px 4px #ffcf5a;animation:fxpinc .3s ease-out .32s backwards}
@keyframes fxpinc{from{transform:scale(0)}60%{transform:scale(1.5)}to{transform:scale(1)}}
.fxpin.out,.fxpinc.out{animation:fxpinout .32s ease-in .12s forwards}
@keyframes fxpinout{to{opacity:0}}
@media (prefers-reduced-motion: reduce){.fxpin,.fxpinc{animation:none}}
`; document.head.appendChild(s); }
const SE=n=>{ try{ if(window.FX_SND) window.FX_SND(n); }catch(_){} };   // 音（友だち対戦のページだけ鳴る。無ければ何もしない）
const QS=(then)=>{ SE("chain"); if(then==="flip") setTimeout(()=>SE(then),110); };   // スキルが発動したら、どのスキルも同じ音（数字の上がる・下がる音は鳴らさない）   // スキルが発動したら、どのスキルも同じ音。数字が動くときは、すぐあとに上がる・下がる音
const card=(bd,i)=>{ const c=bd&&bd.querySelectorAll(".cell")[i]; return c&&c.querySelector(".card"); };
function lab(bd,i,txt,cls){ const c=bd.querySelectorAll(".cell")[i]; if(!c||!txt) return; const e=document.createElement("div"); e.className="fxlab"+(cls?" "+cls:""); e.textContent=txt; c.appendChild(e); }
// 数字が上がった／下がった：その数字を一瞬 緑／赤 に光らせて白に戻し、横に↑↓を出して消す（スキルの名前には数字を付けない）
function bumpN(n,k,dir){ if(!n) return; n.classList.remove("nup","ndn"); void n.offsetWidth; n.classList.add(dir>0?"nup":"ndn");
  n.querySelectorAll(".fxb").forEach(x=>x.remove()); const a=document.createElement("i"); a.className="fxar fxb k"+k+" "+(dir>0?"up":"dn"); a.textContent=dir>0?"↑":"↓"; n.appendChild(a); }
function bump(bd,i,dir,ks){ const c=card(bd,i); if(!c) return; const ns=c.querySelectorAll(".n"); (ks||[0,1,2,3]).forEach(k=>bumpN(ns[k],k,dir)); }
function ban(bd,txt){ if(!txt) return; const e=document.createElement("div"); e.className="fxban"; e.textContent=txt; bd.appendChild(e); }
// 比べる数字を光らせ、矢印を添える（勝つ数字は↑、負ける数字は↓）。上下の数字は右横、左右の数字は上に置く（数字の位置は動かさない）
function hit(bd,i,k,cls,ar){ const c=card(bd,i); if(!c||k==null||k<0) return; const n=c.querySelectorAll(".n")[k]; if(!n) return; n.classList.add(cls||"hit");
  if(!ar||n.querySelector(".fxar")) return; const a=document.createElement("i"); a.className="fxar fxd k"+k+" "+ar; a.textContent=ar==="up"?"↑":ar==="dn"?"↓":ar==="x"?"":"＝"; n.appendChild(a); }   // 矢印は数字の外に重ねて置く（数字そのものは動かさない）
// 2枚のあいだに「7＞5」
function cmp(bd,a,b,html){ const ca=bd.querySelectorAll(".cell")[a], cb=bd.querySelectorAll(".cell")[b]; if(!ca||!cb) return;
  const r=bd.getBoundingClientRect(), ra=ca.getBoundingClientRect(), rb=cb.getBoundingClientRect();
  const e=document.createElement("div"); e.className="fxcmp"; e.innerHTML=html;
  let x=(ra.left+ra.width/2+rb.left+rb.width/2)/2-r.left, y=(ra.top+ra.height/2+rb.top+rb.height/2)/2-r.top;
  if(Math.abs(ra.top-rb.top)<4) y-=ra.height*0.3;          // 横どうし：数字は真ん中の高さにあるので、少し上に
  else if(Math.abs(ra.left-rb.left)<4) x+=ra.width*0.3;     // 縦どうし：数字は真ん中にあるので、少し右に
  e.style.left=x+"px"; e.style.top=y+"px"; bd.appendChild(e); }
// 挟撃：はさむ2枚（置いた札 d.from と、向こうの味方 d.far）のへりから、金色の線がまん中へ伸びて、はさまれた札（d.cell）の上でつながる
// 線は自分の札のへりから出す（自分の数字にはかぶせない）。はさまれた札の数字の上を通る＝「数字に関係なく」。つながった所に小さな光
// mode："in"＝伸びる（2枚を光らせる）／"out"＝つながったまま出して、消える
function pin(bd,d,mode){ const cs=bd.querySelectorAll(".cell"), T=cs[d.cell]; if(!T||!cs[d.from]||!cs[d.far]) return;
  const r=bd.getBoundingClientRect(), mid=e=>{ const q=e.getBoundingClientRect(); return [q.left+q.width/2-r.left,q.top+q.height/2-r.top]; }, t=mid(T);
  [d.from,d.far].forEach(i=>{ const c=card(bd,i), p=mid(cs[i]), dx=t[0]-p[0], dy=t[1]-p[1], len=Math.hypot(dx,dy); if(!len) return;
    const s=c?(Math.abs(dx)>Math.abs(dy)?c.offsetWidth:c.offsetHeight)/2:0;
    const l=document.createElement("i"); l.className="fxpin"+(mode==="out"?" out":""); l.style.cssText=`left:${(p[0]+dx/len*s).toFixed(1)}px;top:${(p[1]+dy/len*s).toFixed(1)}px;width:${(len-s+1).toFixed(1)}px;--a:${Math.atan2(dy,dx).toFixed(4)}rad`; bd.appendChild(l);
    if(mode!=="out"&&c) c.classList.add("fxglow"); });
  const k=document.createElement("i"); k.className="fxpinc"+(mode==="out"?" out":""); k.style.cssText=`left:${t[0].toFixed(1)}px;top:${t[1].toFixed(1)}px`; bd.appendChild(k); }   // 2本がつながった所に、小さな光
// 守護：ひとつ前の場面とくらべて、守護で上がった（下がった）札の数字を光らせる。上がったときは、守護の札に名前を出す
// skip：自分で置いた札（重ねたときの予告で、もう見せている）
function wardDiff(bd,a,b,skip){ if(!a||!b||typeof wb!=="function") return; const A={b:a}, B={b:b}, named=new Set();
  b.forEach((c,i)=>{ if(!c||(i===skip&&!a[i])) return; const nw=wb(B,i,c.o), ow=a[i]&&a[i].cid===c.cid?wb(A,i,a[i].o):0; if(nw===ow) return;
    bump(bd,i,nw>ow?1:-1); if(nw>ow) adj(i).forEach(([t])=>{ const w=b[t], p=a[t]; if(w&&w.o===c.o&&has(w,"ward")&&!named.has(t)&&!(a[i]&&a[i].cid===c.cid&&a[i].o===c.o&&p&&p.cid===w.cid&&p.o===w.o&&has(p,"ward")&&!p.hold)){ named.add(t); lab(bd,t,QN("ward")); } }); }); }
function bonusText(info){ // 置いたときに出たスキルの名前だけ（上がった分は数字の↑で見せる）
  return (info||[]).map(([k])=>k==="turn"?"回転":QN(k)).join("　"); }

// 回転：置いた札の4つの数字が、時計回りに r 個ぶん、札のまわりを回る。札はまず手札のときの向きで見えて（delay の間）、そこから数字が回って、置いたときの向きになる
// 数字の場所は札の中の決まった4か所（上・右・下・左）。それぞれの数字が、元いた場所から今の場所まで、となりの場所を順に通って動く（間は、角を丸く回る）
function orbit(bd,cell,r,delay,dur){ const c=card(bd,cell); if(!c||!r) return false; const ns=[...c.querySelectorAll(".n")]; if(ns.length<4||!ns[0].animate) return false;
  try{ if(matchMedia("(prefers-reduced-motion: reduce)").matches) return false; }catch(_){}
  const cx=c.clientWidth/2, cy=c.clientHeight/2, P=ns.map(e=>[e.offsetLeft+e.offsetWidth/2-cx,e.offsetTop+e.offsetHeight/2-cy]);   // 札のまん中から見た、4つの数字のまん中
  ns.forEach((e,i)=>{ const pts=[]; for(let t=0;t<=r;t++){ const a=P[(i-r+t+4)%4]; if(t){ const b=P[(i-r+t-1+4)%4]; pts.push([0.7071*(a[0]+b[0]),0.7071*(a[1]+b[1])]); } pts.push(a); }
    e.animate(pts.map(([x,y])=>({transform:`translate(${(x-P[i][0]).toFixed(1)}px,${(y-P[i][1]).toFixed(1)}px)`})),{duration:dur,delay,easing:"cubic-bezier(.5,0,.25,1)",fill:"backwards"}); });
  return true; }
// 結界・罠の印（盤の画面 online.js と、演出で同じものを使う）
//   結界＝光の壁（六角の網目のバリア）：そこには置けない。罠＝開いたトラバサミ：置けるが、踏むと数字が下がる。字は札の名前で分かるので、印には書かない
const TEETH=(cx,cy,rx,ry,k,len)=>{ let d=""; for(let j=0;j<k;j++){ const a=j/k*Math.PI*2, a1=a-Math.PI/k*0.55, a2=a+Math.PI/k*0.55, p=(t,r)=>[(cx+Math.cos(t)*rx*r).toFixed(1),(cy+Math.sin(t)*ry*r).toFixed(1)];
  const [x1,y1]=p(a1,1),[x2,y2]=p(a2,1),[x3,y3]=p(a,1-len); d+=`M${x1} ${y1}L${x3} ${y3}L${x2} ${y2}Z`; } return d; };
const TRAP_OPEN=`<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="43" rx="30" ry="10" fill="#00000059"/>
<path d="M9 38C4 38 1 35 1 31M55 38c5 0 8-3 8-7" fill="none" stroke="#15171d" stroke-width="6" stroke-linecap="round"/><path d="M9 38C4 38 1 35 1 31M55 38c5 0 8-3 8-7" fill="none" stroke="#c3cbd9" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="32" cy="37" rx="24" ry="13" fill="#2a2e38" stroke="#15171d" stroke-width="8"/><ellipse cx="32" cy="37" rx="24" ry="13" fill="none" stroke="#d3dae6" stroke-width="4.5"/>
<path d="${TEETH(32,37,22,11.4,10,0.5)}" fill="#ffffff" stroke="#15171d" stroke-width="1.3" stroke-linejoin="round"/>
<ellipse cx="32" cy="38" rx="8" ry="4" fill="#d23a2e" stroke="#15171d" stroke-width="1.6"/><ellipse cx="30.5" cy="37" rx="3.2" ry="1.3" fill="#ffb0a3" opacity=".85"/>
<path d="M50 47c3 2 4 5 2 8M47 55c-2 2-2 5 1 7" fill="none" stroke="#15171d" stroke-width="4" stroke-linecap="round"/><path d="M50 47c3 2 4 5 2 8M47 55c-2 2-2 5 1 7" fill="none" stroke="#a9b2c4" stroke-width="2" stroke-linecap="round"/></svg>`;
const JAW=(up)=>{ const y=32, ys=up?-1:1; let t=""; for(let x=9;x<=55;x+=6.6){ const o=up?0:3.3, xx=x+o; if(xx>56) break; t+=`M${(xx-2.6).toFixed(1)} ${y}L${xx.toFixed(1)} ${y-ys*7}L${(xx+2.6).toFixed(1)} ${y}Z`; }
  return `<g class="jaw ${up?"up":"dn"}"><path d="M4 ${y}Q32 ${y+ys*30} 60 ${y}" fill="none" stroke="#15171d" stroke-width="8" stroke-linecap="round"/><path d="M4 ${y}Q32 ${y+ys*30} 60 ${y}" fill="none" stroke="#d3dae6" stroke-width="4.5" stroke-linecap="round"/><path d="${t}" fill="#e9edf5" stroke="#15171d" stroke-width="1"/></g>`; };
const TRAP_SHUT=`<svg viewBox="0 0 64 64" aria-hidden="true">${JAW(true)}${JAW(false)}</svg>`;
function mark(kind,pick){ const e=document.createElement("div"); e.className=(kind==="trap"?"trapm":"barm")+(pick?" pick":""); if(kind==="trap") e.innerHTML=TRAP_OPEN; return e; }
// 罠が働いた：踏んだ札の上で、トラバサミが閉じる（赤く光って、揺れる）
function snapTrap(bd,i){ const ce=bd.querySelectorAll(".cell")[i]; if(!ce) return; const e=document.createElement("div"); e.className="fxtrap"; e.innerHTML=TRAP_SHUT; ce.appendChild(e); const c=card(bd,i); if(c) c.classList.add("fxtrapd"); }
window.FX={ css:style, bumpN, mark, run(ev,render,done,pre0){
  style();
  const beats=[];
  const put=ev.find(e=>e.t==="put");
  // 自分で置いた札の、置く前から見えていた上がり方（怒りは手札で、角取り・群れなどは重ねたときに見せている）は、置いたときにもう一度は言わない。相手の札・博打・回転は言う
  const SEEN=["corner","center","edge","lone","pack","early","late","under","upset","rage"];
  if(put){ const mine=window.FX_ME!==undefined&&put.side===window.FX_ME, pc=put.snap&&put.snap[put.cell], order=pc?(CARDS[pc.cid].q||[]):[];
    const shown=(put.info||[]).filter(([k])=>!(mine&&SEEN.includes(k))).sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]));
    // 回転：置く（手札の向きのまま）→ 少し間 →「回転」の字と音といっしょに、数字が時計回りに回る → 少し間 → 勝負。回る数が多いほど、少し長く
    const ti=shown.findIndex(([k,v])=>k==="turn"&&v), tr=ti>=0?(shown[ti][1]||0):0, tD=300, tT=380+140*tr;
    // 守護を置いた：となりに味方がいれば、置いたあとに一拍おいて、味方の数字が上がる（威圧と同じ見せ方）。その拍までは、まだ上がっていない盤を見せる（hold）
    const wn=pc&&has(pc,"ward")&&typeof wb==="function"?adj(put.cell).map(([t])=>t).filter(t=>put.snap[t]&&put.snap[t].o===pc.o):[];
    const ps=wn.length?put.snap.map((c,i)=>i===put.cell?Object.assign({},c,{hold:1}):c):put.snap;
    // 回転より前に働くスキル（博打）があるとき：その拍までは、まだ回る前の向きで見せる。回転の拍で、数字が回って今の向きになる
    const ps0=ti>0?ps.map((c,i)=>i===put.cell&&c?Object.assign({},c,{n:[0,1,2,3].map(j=>c.n[(j+tr)%4]),w:(c.w||[]).map(j=>(j-tr+4)%4)}):c):ps;
    // 相手が、守護のとなりに置いた：置いた札が守護で上がるのを、音と間で見せる（自分の札は、重ねたときの予告でもう見せている）
    const wg=!mine&&pc&&typeof wb==="function"&&wb({b:put.snap},put.cell,pc.o)>0&&!shown.length;
    beats.push({snap:ti>0?ps0:ps,wait:ti===0?tD+tT+420:(shown.length||wg)?750:360,go(bd){ SE("put"); if(wg) setTimeout(()=>QS("up"),120); const c=card(bd,put.cell); if(c){ c.classList.add("fxpop"); if(shown.length) c.classList.add("fxglow"); }
      if(ti===0&&orbit(bd,put.cell,tr,tD,tT)){ setTimeout(()=>{ QS("up"); lab(bd,put.cell,bonusText([shown[0]])); },tD); return; }
      if(shown.length){ setTimeout(()=>QS("up"),120); lab(bd,put.cell,bonusText([shown[0]])); if(shown[0][0]!=="turn") bump(bd,put.cell,1); } }});
    shown.slice(1).forEach((sh,j)=>{ const k=j+1; beats.push({snap:k<ti?ps0:ps,wait:k===ti?tD+tT+420:700,go(bd){ const c=card(bd,put.cell); if(c) c.classList.add("fxglow");
      if(k===ti&&orbit(bd,put.cell,tr,tD,tT)){ setTimeout(()=>{ QS("up"); lab(bd,put.cell,bonusText([sh])); },tD); return; }
      QS("up"); lab(bd,put.cell,bonusText([sh])); if(sh[0]!=="turn") bump(bd,put.cell,1); }}); });
    if(wn.length) beats.push({snap:put.snap,wait:750,go(bd){ QS("up"); const c=card(bd,put.cell); if(c) c.classList.add("fxglow"); wn.forEach(t=>{ const e=card(bd,t); if(e) e.classList.add("fxpop"); }); }}); }   // 数字の↑と「守護」の字は、wardDiff が出す
  // 罠：置いた札が、相手の罠のマスだった（置く瞬間のスキルのあと、威圧・封印の前）。「罠」の字は罠の札の上、トラバサミは踏んだ札の上
  const tp=ev.find(e=>e.t==="trap");
  if(tp) beats.push({snap:tp.snap,wait:1150,go(bd){ QS("down"); const s=card(bd,tp.from); if(s) s.classList.add("fxglow"); lab(bd,tp.from,QN("trap")); snapTrap(bd,tp.cell); setTimeout(()=>bump(bd,tp.cell,-1),420); }});   // 数字が下がるのは、トラバサミが閉じて消えかけてから（数字が隠れないように）
  // 置いたときのスキル（励まし・威圧・封印）
  const on=ev.filter(e=>e.lv===1&&(e.t==="buff"||e.t==="debuff"||e.t==="seal"));
  [...new Set(on.map(e=>e.q))].forEach(qk=>{ const g=on.filter(e=>e.q===qk);
    beats.push({snap:g[g.length-1].snap,wait:750,go(bd){ QS(qk==="seal"?null:g[0].t==="buff"?"up":"down"); const src=g[0].from; const c=card(bd,src); if(c) c.classList.add("fxglow"); lab(bd,src,QN(qk));
      g.forEach(e=>{ const t=card(bd,e.cell); if(t) t.classList.add("fxpop"); if(e.t!=="seal") bump(bd,e.cell,e.t==="buff"?1:-1); }); }}); });
  // 勝負：段ごと（1＝置いた札から、2＝連鎖）。向かい合う2枚が浮く → 比べる数字が光る → 負けた札がひっくり返る
  // 勝負：起きた順に、ひとかたまりずつ（1＝置いた札、3＝号令で動いた味方、4＝仇討ち、x.5＝その札の連鎖、x.75＝その札の吸収）
  // 修正版：中で動いた順に、勝負する札ごとに1つずつ見せる（st＝その札の、その番の勝負の番号）
  //   置いた札（上下左右と斜めは同時）→ 追撃の札が1枚ずつ → 吸収 → その札が取った祟り・道連れ（late）→ 号令の味方が1枚ずつ → 仇討ちの札が1枚ずつ
  const ST=[...new Set(ev.filter(e=>e.st&&(e.t==="duel"||e.t==="miss"||e.t==="drain"||e.late||e.t==="pinch")).map(e=>e.st))];
  let cheerShown=false; const chainShown=new Set();
  const lateBeat=lt=>beats.push({snap:lt[lt.length-1].snap,wait:720,go(bd){ QS(lt.some(e=>e.t==="curse")?"down":null);
    lt.forEach(e=>{ const c=card(bd,e.cell); if(e.t==="curse"){ if(c) c.classList.add("fxpop"); lab(bd,e.cell,QN("curse")); bump(bd,e.cell,-1); }
      if(e.t==="spite"){ if(c) c.classList.add("fin"); lab(bd,e.cell,QN("spite")); } }); }});
  for(const st of ST){
    const grp=ev.filter(e=>e.st===st);
    // 挟撃（置いた札の勝負が全部終わったあと。勝負ではないので、数字は光らせない）：はさむ2枚が光って金色の線がつながる →「挟撃」の字は持っている札の上（2枚とも持つときは置いた札）→ はさまれた札が返る → 線が消える
    const pz=grp.filter(e=>e.t==="pinch");
    if(pz.length){ const p0=pz[0].pre||pz[0].snap;
      beats.push({snap:p0,wait:820,go(bd){ QS(); const nm=new Set(); pz.forEach(d=>{ const t=card(bd,d.cell); if(t) t.classList.add("lift"); pin(bd,d,"in"); nm.add(p0[d.from]&&has(p0[d.from],"pinch")?d.from:d.far); }); nm.forEach(i=>lab(bd,i,QN("pinch"))); },
        out(bd){ pz.forEach(d=>{ SE("flip"); const c=card(bd,d.cell); if(c){ c.classList.remove("lift"); c.classList.add("fout"); } }); }});
      beats.push({snap:pz[pz.length-1].snap,wait:620,go(bd){ pz.forEach(d=>{ const c=card(bd,d.cell); if(c) c.classList.add("fin"); pin(bd,d,"out"); }); }});
      continue; }
    const drs=grp.filter(e=>e.t==="drain");
    if(drs.length){ beats.push({snap:drs[drs.length-1].snap,wait:650,go(bd){ QS("up"); drs.forEach(e=>{ const c=card(bd,e.cell); if(c) c.classList.add("fxpop","fxglow"); lab(bd,e.cell,QN("drain")); bump(bd,e.cell,1); }); }}); continue; }
    const lt=grp.filter(e=>e.late);
    const all=grp.filter(e=>!e.late&&e.t!=="buff"&&e.t!=="debuff"&&e.t!=="seal");
    const duels=all.filter(e=>e.t==="duel"), miss=all.filter(e=>e.t==="miss");
    if(!duels.length&&!miss.length){ if(lt.length) lateBeat(lt); continue; }
    const lv=(duels[0]||miss[0]).lv;
    const outs=all.filter(e=>e.t!=="duel"&&e.t!=="miss");
    const flips=outs.filter(e=>e.t==="flip").map(e=>e.cell), guards=outs.filter(e=>e.t==="guard");
    const s0=(duels[0]||miss[0]).snap, base=Math.floor(lv);
    // スキルの名前は、そのスキルを持つ札の上に出す（号令＝置いた札、仇討ち＝仕返しする札、連鎖・王威＝その連鎖のもとの札。連鎖・王威は最初の追撃のときだけ）
    const labs=[];
    if(lv!==base){ if(duels.length) [...new Set(duels.map(d=>d.src))].forEach(sc=>{ const k=sc+":"+base; if(chainShown.has(k)) return; chainShown.add(k); const q=(s0[sc]&&s0[sc].q)||[]; labs.push([sc,q.includes("king")?"king":"chain"]); }); }
    else if(base===3&&!cheerShown&&put){ labs.push([put.cell,"cheer"]); cheerShown=true; }
    else if(base===4) [...new Set([...duels,...miss].map(d=>d.from))].forEach(f=>labs.push([f,"avenge"]));
    if(labs.length) beats.push({snap:s0,wait:650,go(bd){ SE("chain"); labs.forEach(([i,qk])=>{ const c=card(bd,i); if(c) c.classList.add("fxglow","fxpop"); lab(bd,i,QN(qk)); }); }});
    beats.push({snap:s0,wait:duels.length?760:560,go(bd){
      // 取れなかった組：こちらの数字を灰色にするだけ（札は浮かせない）
      if(!duels.length) SE("miss");
      miss.forEach(d=>{ hit(bd,d.from,d.mi,"miss"); if(d.how==="diag") hit(bd,d.cell,d.ti,"miss"); });   // 斜めは、相手の数字（一番小さい数字）も灰色にして、どの札と比べたか分かるように
      duels.forEach(d=>{ const a=card(bd,d.from), t=card(bd,d.cell); if(a) a.classList.add("lift"); if(t) t.classList.add("lift");
        hit(bd,d.from,d.mi,"hit","up"); hit(bd,d.cell,d.ti,"lose","dn"); });
      const dg=[...new Set(duels.filter(d=>d.how==="diag").map(d=>d.from))]; dg.forEach(f=>lab(bd,f,QN("diag"))); if(dg.length&&!labs.length) QS();
    },out(bd){ flips.forEach(()=>SE("flip")); if(guards.length) QS(); flips.forEach(i=>{ const c=card(bd,i); if(c){ c.classList.remove("lift"); c.classList.add("fout"); } }); guards.forEach(g=>{ const c=card(bd,g.cell); if(c) c.classList.add("fxshake"); }); }});
    if(duels.length) beats.push({snap:outs.length?outs[outs.length-1].snap:duels[duels.length-1].snap,wait:620,go(bd){
      flips.forEach(i=>{ const c=card(bd,i); if(c) c.classList.add("fin"); });
      guards.forEach(g=>{ const c=card(bd,g.cell); if(c) c.classList.add("fxglow"); lab(bd,g.cell,g.wall?QN("wall"):QN("guard")); });
      if(outs.some(e=>e.t==="curse"||e.t==="spite")) QS(outs.some(e=>e.t==="curse")?"down":null);
      outs.forEach(e=>{ if(e.t==="curse"){ const c=card(bd,e.cell); if(c) c.classList.add("fxpop"); lab(bd,e.cell,QN("curse")); bump(bd,e.cell,-1); }
        if(e.t==="spite"){ const c=card(bd,e.cell); if(c) c.classList.add("fin"); lab(bd,e.cell,QN("spite")); } });
    }});
    if(lt.length) lateBeat(lt);   // 追撃の札が取った祟り・道連れは、その追撃が終わったところで
  }
  // 手の終わり：成長の札が育つ → 執念の札が持ち主に戻る
  const gr=ev.filter(e=>e.t==="grow");
  if(gr.length) beats.push({snap:gr[gr.length-1].snap,wait:700,go(bd){ QS("up"); gr.forEach(e=>{ const c=card(bd,e.cell); if(c) c.classList.add("fxpop"); lab(bd,e.cell,QN("grow")); bump(bd,e.cell,1); }); }});
  const bk=ev.filter(e=>e.t==="back");
  if(bk.length) beats.push({snap:bk[bk.length-1].snap,wait:700,go(bd){ QS("flip"); bk.forEach(e=>{ const c=card(bd,e.cell); if(c) c.classList.add("fin"); lab(bd,e.cell,QN("revive")); bump(bd,e.cell,1); }); }});
  // 結界：手がぜんぶ終わったら、結界の札が光って、選んだマスに結界の印が出る（相手は次の1手だけ、そこに置けない）
  const br=ev.find(e=>e.t==="barrier");
  if(br) beats.push({snap:br.snap,wait:900,go(bd){ QS(); const c=card(bd,br.from); if(c) c.classList.add("fxglow","fxpop"); lab(bd,br.from,QN("barrier")); const ce=bd.querySelectorAll(".cell")[br.cell]; if(ce) ce.appendChild(mark("barrier")); }});
  // 罠を張った：罠の札が光る。罠のマスの印は、張った人と観ている人にだけ出す（相手には「罠」の字だけ。どこかは分からない）
  const ts=ev.find(e=>e.t==="trapset");
  if(ts){ const vis=window.FX_ME===-1||window.FX_ME===ts.side; beats.push({snap:ts.snap,wait:vis?900:700,go(bd){ QS(); const c=card(bd,ts.from); if(c) c.classList.add("fxglow","fxpop"); lab(bd,ts.from,QN("trap")); if(vis){ const ce=bd.querySelectorAll(".cell")[ts.cell]; if(ce) ce.appendChild(mark("trap")); } }}); }
  let i=0, bd=null, last=pre0;
  const mine=put&&window.FX_ME!==undefined&&put.side===window.FX_ME?put.cell:-1;
  const next=()=>{ if(i>=beats.length){ done(); return; } const b=beats[i++];
    bd=render(b.snap); wardDiff(bd,last,b.snap,mine); last=b.snap; b.go(bd);
    setTimeout(()=>{ if(b.out){ b.out(bd); setTimeout(next,180); } else next(); },b.wait); };
  next();
}};
})();

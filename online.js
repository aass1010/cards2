"use strict";
// ===== 札の卓　友だち対戦 =====
// 240枚の札から、お互いでたらめに5枚。引き直しは1回だけ。お互いの手札は見えない。
// つなぎ方：合言葉（部屋の名前）ごとに、ntfy.sh の公開の通り道を使って、短い知らせをやりとりする（自分たちのサーバーは要らない）。
//   ?local=1 のときは、同じブラウザの中だけでつなぐ（試し用）
// 版：タイトルの「札の卓」の右に出す。プッシュするたびに 0.1 ずつ上げる（1.0 → 1.1 → …）。開いたときに、新しい版が届いたか分かるように
const APP_VER="2.1";
const RARE=["","#d8d8d8","#d8d8d8","#d8d8d8","#b57cf0","#f2c23c","#fff"];   // 枠：★3までは白、★4は紫、★5は金、★6は虹
const ALL=Object.keys(CARDS);
const Q=new URLSearchParams(location.search), LOCAL=Q.get("local")==="1";
const ME_ID=Math.random().toString(36).slice(2,10);
// スマホごとの、見えない番号（戦績をこの番号で覚える。名前を変えても続く）
const MY_ID=(()=>{ let v=null; try{ v=localStorage.getItem("fuda2-id"); }catch(_){} if(!/^u[a-z0-9]{6,16}$/.test(v||"")){ v="u"+(Math.random().toString(36).slice(2,8)+Math.random().toString(36).slice(2,8)).slice(0,11); try{ localStorage.setItem("fuda2-id",v); }catch(_){} } return v; })();
const okId=x=>typeof x==="string"&&/^u[a-z0-9]{6,16}$/.test(x);

// iPhoneのSafariで開いたとき（ホーム画面からでないとき）は、下に浮かぶ道具の帯に隠れないよう、下をあける
if(/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone) document.documentElement.style.setProperty("--padb","78px");
// ---------- 小さな道具 ----------
const $app=document.getElementById("app");
const N=v=>v>=10?`<span style="letter-spacing:-.08em">${v}</span>`:String(v); // 2けたの数字は字間をつめる
function el(tag,cls,html){ const e=document.createElement(tag); if(cls) e.className=cls; if(html!==undefined) e.innerHTML=html; return e; }
let SCR_KIND=null;   // 今の画面の種類（変わったときだけ、ふわっと出す。対戦中の描き直しでは動かさない）
function screen(kind){ $app.innerHTML=""; const s=el("div","screen"); if(kind&&kind!==SCR_KIND) s.classList.add("enter"); if(kind) SCR_KIND=kind; $app.appendChild(s); return s; }
function toast(t,ms){ const e=el("div","toast"); e.textContent=t; if(ms) e.style.animationDuration=ms+"ms"; (document.querySelector(".screen")||document.body).appendChild(e); setTimeout(()=>e.remove(),ms||1300); }   // ms：長い文は、長めに出す
function desc(cid){ // 札をタップしたときの説明：名前と、スキル（名前の色を変えて、言葉で）
  const c=CARDS[cid];
  return `<div style="font-weight:700;font-size:14px">${c.nm}</div>`+(c.q?c.q.map(k=>`<div style="font-size:13px;line-height:1.45"><span style="color:var(--gold);font-weight:700">${QK[k].nm}</span>　${QK[k].ds}</div>`).join(""):`<div style="font-size:13px;color:var(--sub)">スキルなし</div>`);
}
const QF=(w,q)=>{ const t=q.map(k=>QK[k].nm).join("・"); return Math.max(8,Math.min(Math.round(w*0.14),Math.floor(w*0.94/t.length))); };   // スキルの字の大きさ（2つでも1行に横並び）
function cardEl(cid,owner,w,h,o={}){
  const c=CARDS[cid], d=document.createElement("div");
  d.className="card "+owner; d.style.width=w+"px"; d.style.height=h+"px";
  const nums=o.n||c.n, q=o.q||c.q||[], fs=Math.max(11,Math.round(w*0.19));
  // 鉄壁が守っている辺は、数字の下に小さな盾の印（下で付ける）。修正版：盤の札は、置いたときに決まった辺（o.w）に出す。手札は、いちばん小さい数字の辺
  const wl=!(o.q||c.q||[]).includes("wall")?[]:o.w?[0,1,2,3].map(i=>o.w.includes(i)):nums.map(v=>v===Math.min(...nums)), WL=()=>"";
  const [iw,ih]=IMG[c.im], bw=w*0.96, bh=h*0.76;   // 絵の入る場所（.art と同じ）
  const fr=(typeof SIZE!=="undefined"&&SIZE[c.im])||0, DPR=window.devicePixelRatio||1;   // 魔物：大きさの区分に合わせて枠のこの割合まで大きく（小さい生き物は小さめのまま）。人物：今までどおり
  const fit=iw<=bw&&ih<=bh, sc=!fit?(iw>bw*1.7&&ih>bh*1.3?0.5:1):fr?Math.max(1,Math.round(Math.min(bw/iw,bh*fr/ih)*DPR)/DPR):Math.max(1,Math.floor(Math.min(w*0.88/iw,h*0.66/ih)));   // 人物は今までの大きさのまま
  const top=ih*sc<=bh?(bh-ih*sc)/2:0;
  // はみ出す絵は、顔が枠の中（横は真ん中・縦は上から4割）に来るようにずらす。しっぽなどが切れるのはかまわない。縦だけはみ出す絵（横は収まる）は、横は真ん中に置く（盤の札と同じ位置）
  const fc=!fit&&typeof FACE!=="undefined"&&FACE[c.im], cl=(v,lo)=>Math.min(0,Math.max(lo,v));
  const ix=fc&&iw*sc>bw?cl(bw/2-fc[0]*iw*sc,bw-iw*sc):null, iy=fc&&ih*sc>bh?cl(bh*0.4-fc[1]*ih*sc,bh-ih*sc):top;   // 横に収まる絵は、ずらさない（.art img の決まりどおり真ん中。前は左はしに寄っていた）
  const pos=ix!==null?`left:${ix}px;transform:none;top:${iy}px`:`top:${iy}px`;
  d.innerHTML=`<div class="face"></div>
   <div class="art"><img src="img/c/${c.im}.png" style="width:${iw*sc}px;height:${ih*sc}px;${pos}"></div>
   ${c.r>=6?`<div class="holo"><i style="left:18%;top:30%"></i><i style="left:70%;top:22%;animation-delay:.6s"></i><i style="left:30%;top:62%;animation-delay:1.2s"></i><i style="left:78%;top:58%;animation-delay:.3s"></i><i style="left:52%;top:40%;animation-delay:.9s"></i></div>`:""}
   <div class="stars">★${c.r}</div><div class="shield"></div>
   <div class="n" style="font-size:${fs}px;left:0;right:0;top:${Math.round(h*0.03)}px${WL(0)}">${N(nums[0])}</div>
   <div class="n" style="font-size:${fs}px;right:${Math.round(w*0.04)}px;top:${Math.round(h*0.42)}px${WL(1)}">${N(nums[1])}</div>
   <div class="n" style="font-size:${fs}px;left:0;right:0;bottom:${q.length?Math.round(h*0.155):Math.round(h*0.04)}px${WL(2)}">${N(nums[2])}</div>
   <div class="n" style="font-size:${fs}px;left:${Math.round(w*0.04)}px;top:${Math.round(h*0.42)}px${WL(3)}">${N(nums[3])}</div>
   ${q.length?`<div class="qk" style="font-size:${QF(w,q)}px;line-height:1.15">${q.map(k=>o.sealed?QK[k].nm:(o.dim||[]).includes(k)?`<span class="qd">${QK[k].nm}</span>`:(o.wait||[]).includes(k)?`<span class="qw">${QK[k].nm}</span>`:QK[k].nm).join("・")}</div>`:""}`;   // 封印された札は、全部の名前を同じ取り消し線で（暗さは混ぜない）。執念で戻る途中は明るく光らせる
  d.style.borderColor=RARE[Math.min(6,c.r)]; d.style.borderWidth=c.r>=5?"3px":"2px"; if(c.r>=6) d.classList.add("r6"); if(c.r===5) d.classList.add("glow");   // ★5はどれも光が流れる（光る札も同じ）
  if(o.shield) d.classList.add("shielded"); if(o.sealed) d.classList.add("sealed");
  if(!o.sealed) addShields(d,wl,(o.dim||[]).includes("wall"));
  d._st={dim:o.dim||[],sealed:!!o.sealed,wait:o.wait||[],hand:!!o.hand};   // 長押し・タップの説明で、札の表と同じ様子を見せるため
  holdToShow(d,cid);
  return d;
}
// 鉄壁の盾の印を付ける（on：辺ごとに付けるか。dead：盾の辺が全部盤の外を向いていて、働かないとき薄く）
function addShields(d,on,dead){
  d.querySelectorAll(".n .wl").forEach(e=>e.remove());
  on.forEach((v,i)=>{ if(!v) return; const sh=document.createElement("i"); sh.className="wl"+(i===2?" side":"")+(dead?" dead":""); sh.innerHTML='<svg viewBox="0 0 12 14"><path d="M6 1 11 3v4c0 3-2.2 5.2-5 6-2.8-.8-5-3-5-6V3z" fill="#d8e6ff" stroke="#1b2333" stroke-width="1.4"/></svg>'; d.querySelectorAll(".n")[i].appendChild(sh); });
}
function backEl(w,h){ const d=el("div","card back"); d.style.width=w+"px"; d.style.height=h+"px"; d.innerHTML='<div class="bk"></div>'; return d; }
// 長押しで、札をくわしく見る
let HOLD=null, EAT=false;
function holdToShow(d,cid){
  const start=()=>{ clearTimeout(HOLD); HOLD=setTimeout(()=>{ EAT=true; detail(cid,d._st); },420); }, stop=()=>clearTimeout(HOLD);
  d.addEventListener("pointerdown",start); d.addEventListener("pointerup",stop); d.addEventListener("pointerleave",stop); d.addEventListener("pointercancel",stop);
  d.addEventListener("contextmenu",e=>e.preventDefault());
}
document.addEventListener("click",e=>{ if(EAT){ EAT=false; e.stopPropagation(); e.preventDefault(); } },true);
// 札をくわしく見るとき、さわった札と同じ色（青＝こちら・赤＝相手）で見せる
let LASTOWN="nb";
addEventListener("pointerdown",e=>{ const c=e.target.closest&&e.target.closest(".card"); LASTOWN=c?(c.classList.contains("op")?"op":c.classList.contains("me")?"me":"nb"):"nb"; },true);
// 修正版：くわしく見るときも、札の表と同じ様子（暗い・取り消し線・戻る途中）で見せ、わけを一言そえる
function whyDim(k,st){
  if(st.hand) return "この先、条件がそろうことはない";
  if(k==="peek") return "盤に出た。見えた札は、そのまま見える";
  if(k==="guard") return "こらえた。この先は働かない";
  if(k==="spite") return "使った。この先は働かない";
  if(k==="revive") return "戻ってきた。この先は働かない";
  if(FULLFIGHT.includes(k)) return "上下左右が埋まり、号令が届かない。この先は働かない";
  if(k==="cheer") return "この手で働いた。この先は働かない";
  if(k==="awe"||k==="seal") return "置いたときに働いた。この先は働かない";
  if(k==="turn") return "置いたときに向きが決まった。この先は働かない";
  if(k==="pinch") return "はさめる列が残っていない。この先は働かない";
  if(k==="barrier") return "結界は1手だけ。この先は働かない";
  if(k==="trap") return "罠は1手だけ。この先は働かない";
  if(ONPUT.includes(k)) return "置いたときに働いた（上がった数字はそのまま）。この先は働かない";
  return "この先は働かない";
}
// 札をタップ（長押し）したときの説明：スキルごとに「いつ働くか（色の札）・名前」→ 起きること（1行）→ 細かい決まり（小さく）
// 文はすべて cards-data.js の QK・QTM から（ルール説明のスキルの一覧も同じところから作る）
function detail(cid,st){
  SND.se("tap"); st=st||{dim:[],sealed:false,wait:[]};
  const c=CARDS[cid], v=el("div","veil"); v.style.zIndex=40;
  const k=cardEl(cid,LASTOWN,150,196,{dim:st.dim,sealed:st.sealed,wait:st.wait}); k.classList.add("pop"); v.appendChild(k);
  v.appendChild(el("div","",`<div style="font-size:20px;font-weight:700;text-align:center">${c.nm}</div><div class="dst" style="text-align:center;color:${c.r>=6?"#ffe08a":RARE[c.r]};letter-spacing:2px">${"★".repeat(c.r)}</div>`));
  const q=el("div","frame",""); q.style.cssText+="padding:10px 14px;width:min(330px,88vw);line-height:1.6";
  const one=key=>{ const x=QK[key], t=QTM[x.tm];
    const sealed=st.sealed, dim=!sealed&&(st.dim||[]).includes(key), wait=!sealed&&(st.wait||[]).includes(key);
    const why=sealed?"封印で消された":dim?whyDim(key,st):wait?"取られている。次の自分の番に戻ってくる":"";
    return `<div class="qx${sealed||dim?" off":""}${sealed?" cut":""}${wait?" wait":""}"><div class="qxh"><span class="qxt" style="color:${t.col};border-color:${t.col}88;background:${t.col}1f">${t.nm}</span><span class="qxn">${x.nm}</span></div>`
      +`<div class="qxd">${x.ds.replace(/(すべての数字[＋−]\d+|取った札が追撃)/,'<span style="white-space:nowrap">$1</span>')}</div>${x.nt?`<div class="qxs">${x.nt.replace(/(（?1回だけ）?|盤の最後の1マスは選べない)/,'<span style="white-space:nowrap">$1</span>')}</div>`:""}${why?`<div class="qxw">▸ ${why}</div>`:""}</div>`; };
  const body=c.q?c.q.map(one).join(""):`<div style="font-size:14px;color:var(--sub);text-align:center">スキルなし</div>`;
  q.innerHTML=body;
  v.appendChild(q); v.onclick=()=>v.remove(); document.body.appendChild(v);   // 画面の外に置く：相手の支度などで画面が描き直されても、開いたままにする
}
// 札をさわる：押したまま動かすと、つまんで運べる（空いたマスで離すと置く）。動かさずに離すと、くわしく見る
function dragOrTap(d,cid,canDrag,onDrop){
  d.classList.add("drag");
  d.addEventListener("pointerdown",e=>{
    e.preventDefault();
    const sx=e.clientX, sy=e.clientY; let ghost=null, over=null, ox=0, oy=0, pvAt=undefined;
    const clearHov=()=>document.querySelectorAll(".cell.hov,.cell.can").forEach(c=>c.classList.remove("hov","can"));
    const move=ev=>{
      if(!ghost){ if(Math.hypot(ev.clientX-sx,ev.clientY-sy)<8||!canDrag()) return;
        clearTimeout(HOLD);
        const r=d.getBoundingClientRect(); ox=sx-r.left; oy=sy-r.top;
        ghost=d.cloneNode(true); ghost.classList.remove("sel"); ghost.style.cssText+=`;position:fixed;left:${r.left}px;top:${r.top}px;margin:0;z-index:50;pointer-events:none;transform:scale(1.1);box-shadow:0 10px 20px #000b`;
        document.body.appendChild(ghost); d.style.opacity=".25";
        document.querySelectorAll(".cell").forEach(c=>{ if(!c.firstChild) c.classList.add("can"); }); }
      ghost.style.left=(ev.clientX-ox)+"px"; ghost.style.top=(ev.clientY-oy)+"px";
      const t=document.elementFromPoint(ev.clientX,ev.clientY), cell=t&&t.closest(".cell");
      document.querySelectorAll(".cell.hov").forEach(c=>c.classList.remove("hov"));
      over=cell&&!cell.firstChild?+cell.dataset.i:null; if(over!==null) cell.classList.add("hov");
      if(over!==pvAt){ pvAt=over; showPv(ghost,cid,over); }
    };
    const up=ev=>{ removeEventListener("pointermove",move); removeEventListener("pointerup",up); removeEventListener("pointercancel",up);
      if(ghost){ ghost.remove(); d.style.opacity=""; clearHov(); clearPvn(); if(over!==null&&ev.type==="pointerup") onDrop(over); return; }
      if(ev.type==="pointerup"&&!EAT){ clearTimeout(HOLD); detail(cid,d._st); }
    };
    addEventListener("pointermove",move); addEventListener("pointerup",up); addEventListener("pointercancel",up);
  });
}
// そろえた乱数（両方の端末で同じ順に同じ目が出る）
function mulberry(a){ return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function deal5(){ const p=ALL.slice(), h=[]; for(let i=0;i<5;i++) h.push(p.splice(Math.floor(Math.random()*p.length),1)[0]); return h; }

// ---------- つなぐ ----------
// 知らせ：{r:部屋, u:送った人, n:通し番号, t:種類, ...}。自分の知らせと、もう受けた知らせは無視する
let NET=null, SEQ=0;
const SEEN=new Set();
let NETW=0; function netWarn(){ if(Date.now()-NETW<20000) return; NETW=Date.now(); toast("つながりが悪い…"); }   // 20秒に1回まで
// 通り道（ntfy.sh）の1日の回数の上限：同じ回線（Wi-Fi）から送れる知らせには、1日の上限がある。そこに来たら、わけを知らせる（5分に1回まで）
const capNow=()=>Date.now()-CAPW<2000;   // たった今、上限の知らせを出した（ほかの「送れなかった」を重ねて出さない）
let CAPW=0; function capWarn(force){ if(!force&&Date.now()-CAPW<300000) return;   // force：自分で押したこと（誘う・受ける）が送れなかったときは、毎回出す
  CAPW=Date.now(); toast("きょうの通信の上限に来たみたい。Wi-Fiを切りかえると、直ることがあります",6000); }
function connect(room,onMsg,since,quiet){
  const handle=m=>{ if(!m||m.r!==room||m.u===ME_ID) return; const k=m.u+":"+m.n; if(SEEN.has(k)) return; SEEN.add(k); onMsg(m); };
  const sinceMs=(x=>{ const g=/^(\d+)([smh])$/.exec(x||"15m"); return g?g[1]*({s:1e3,m:6e4,h:36e5}[g[2]]):9e5; })(since);
  let closed=false, raw, shut;   // raw：1回だけ送る（届いたら resolve、だめなら reject。わけ："cap"＝1日の上限／429＝回数の決まり／そのほか）　shut：線を閉じる
  if(LOCAL){
    // 試す用（?local=1）：ntfy.sh と同じように、通り道に知らせを残す（localStorage）。つないだとき・画面に戻ったときに、取りこぼした分を受け取る。画面を見ていない（hidden）間は受け取らない
    const key="fuda2-log-"+room, rd=()=>{ try{ return JSON.parse(localStorage.getItem(key)||"[]"); }catch(_){ return []; } };
    const from=Date.now()-sinceMs;
    const feed=e=>{ if(closed||document.hidden||!e||!e.m) return; handle(Object.assign({},e.m,{_t:e.t})); };
    const replay=()=>rd().filter(e=>e.t>=from).forEach(feed);
    const bc=new BroadcastChannel("fuda2-"+room); bc.onmessage=ev=>feed(ev.data);   // 修正版：元の版とは別の通り道（混ざらないように）
    setTimeout(replay,0); document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&!closed) replay(); });
    raw=m=>{ if(window.FUDA_NOSEND) return Promise.reject(window.FUDA_NOSEND==="cap"?"cap":0);   // FUDA_NOSEND：試すときだけ「送れない」を作る（"cap" なら、1日の上限）
      const e={t:Date.now(),m}; try{ const log=rd().filter(x=>e.t-x.t<36e5).slice(-400); log.push(e); localStorage.setItem(key,JSON.stringify(log)); }catch(_){} try{ bc.postMessage(e); }catch(_){} return Promise.resolve(); };
    shut=()=>bc.close();
  } else {
    const topic="maoufuda2-"+room.toLowerCase(), base="https://ntfy.sh/"+topic;   // 修正版：元の版（maoufuda-）とは別の通り道。同じ合言葉でも、元の版の部屋にはつながらない
    // つなぎ直しは1本だけ（前の線は必ず閉じる）。失敗が続くときは、間を倍ずつあける（1.5秒→最大60秒）。ntfy.sh の回数の決まりをこえないように
    let es=null, last=since||"15m", tmr=null, wait=1500, alive=Date.now();
    const open=()=>{ clearTimeout(tmr); tmr=null; if(closed) return; try{ if(es) es.close(); }catch(_){} alive=Date.now();
      const me=es=new EventSource(`${base}/sse?since=${last}`);
      me.onopen=()=>{ if(me===es){ wait=1500; alive=Date.now(); } };
      me.addEventListener("keepalive",()=>{ if(me===es) alive=Date.now(); });   // ntfy.sh が45秒ごとに送ってくる「つながっているよ」
      me.onmessage=e=>{ if(me!==es) return; wait=1500; alive=Date.now(); try{ const d=JSON.parse(e.data); if(d.event&&d.event!=="message") return; if(d.id) last=d.id; const mm=JSON.parse(d.message); if(mm&&d.time) mm._t=d.time*1000; handle(mm); }catch(_){} };   // _t：通り道に届いた時刻（相手がまだいるかを見るのに使う）
      me.onerror=()=>{ if(me!==es) return; try{ me.close(); }catch(_){} if(!tmr&&!closed){ tmr=setTimeout(open,wait); wait=Math.min(wait*2,60000); } }; };
    open();
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&!closed) open(); }); // 画面に戻ったら、つなぎ直して取りこぼしを受ける（前の線を閉じてから）
    addEventListener("online",()=>{ if(!closed) open(); });   // 電波が戻ったら、すぐつなぎ直す
    // 見張り：100秒なにも来ない（知らせも「つながっているよ」も）＝線が合図なしで切れた。つなぎ直す（取りこぼした分は、続きから受け取れる）
    const dog=setInterval(()=>{ if(!closed&&!document.hidden&&Date.now()-alive>100000) open(); },15000);
    raw=m=>fetch(base,{method:"POST",body:JSON.stringify(m)}).then(r=>{ if(r.status===429) return r.json().catch(()=>null).then(j=>{ throw (j&&(j.code===42908||/daily|quota/i.test(j.error||"")))?"cap":429; }); if(!r.ok) throw 0; });
    shut=()=>{ clearTimeout(tmr); clearInterval(dog); try{ if(es) es.close(); }catch(_){} };
  }
  // 送る：だめなら送り直す。返すのは、最初の1回が届いたか
  // ・勝負の知らせ（部屋の通り道。スタンプと呼びかけ以外）：届くまで、ずっと送り直す（間は0.8秒→最大15秒。電波が戻った・画面に戻ったら、すぐ）。置いた札が相手に届かないまま、勝負が止まらないように
  // ・ロビー・観戦（quiet）・スタンプ・呼びかけ：1回だけやり直して、だめなら黙ってあきらめる
  const pend=new Set();
  const send=m=>new Promise(first=>{ const sure=!quiet&&m.t!=="stamp"&&m.t!=="hi", job={n:0,tmr:null};
    job.go=()=>{ job.tmr=null; raw(m).then(()=>{ pend.delete(job); first(true); },e=>{ job.n++; first(false);
      if(e==="cap"||(e===429&&job.n>=6)) capWarn();   // 回数の決まりが2分も続く＝1日の上限
      if(closed||(!sure&&job.n>1)){ pend.delete(job); return; }
      if(sure&&job.n>=4&&e!=="cap") netWarn();
      pend.add(job); job.tmr=setTimeout(job.go,e==="cap"||job.n>20?60000:e===429?Math.min(6000*job.n,30000):Math.min(800*job.n,15000)); }); };   // 長く届かないときは、1分ごとに（通り道に負担をかけない）
    job.go(); });
  const kick=()=>{ if(closed) return; for(const j of [...pend]) if(j.tmr){ clearTimeout(j.tmr); j.go(); } };
  addEventListener("online",kick); document.addEventListener("visibilitychange",()=>{ if(!document.hidden) kick(); });
  // 確かに送る（お誘い・その返事）：3回までやり直して、届いたか（true）届かなかったか（false）を返す。届かなかったら、画面で知らせる
  const sendSure=m=>new Promise(ok=>{ let k=0; const go=()=>raw(m).then(()=>ok(true),e=>{ if(e==="cap"){ capWarn(true); ok(false); } else if(++k<3) setTimeout(go,(e===429?3000:700)*k); else ok(false); }); go(); });
  return { send, sendSure, close:()=>{ closed=true; for(const j of pend) clearTimeout(j.tmr); pend.clear(); shut(); } };
}
function post(t,extra={}){ if(!NET) return; const m={r:R.room,u:ME_ID,n:++SEQ,t,sd:R.side,id:MY_ID,...extra}; NET.send(m); }   // sd：どちらの側か（0＝作った人・1＝入った人）／id：スマホの番号
// 記録：スマホがほかのアプリに切りかえた間に画面を読み直しても、同じ部屋の続きから戻れるように、今の様子を残す（FUDA_NS：試すときだけ。1つのブラウザで何人分も動かすとき、記録が混ざらないように分ける）
const SAVE="fudaOnline2"+(window.FUDA_NS||""), skey=(room,host)=>SAVE+":"+room+":"+(host?"h":"g");
function keep(){ lbSync(); try{ if(R&&(R.cpu||R.spec)) return; if(!R){ const k=localStorage.getItem(SAVE+"last"); if(k) localStorage.removeItem(k); localStorage.removeItem(SAVE+"last"); return; }
  const k=skey(R.room,R.host); localStorage.setItem(SAVE+"last",k);
  localStorage.setItem(k,JSON.stringify({room:R.room,host:R.host,side:R.side,peer:R.peer,game:R.game,seed:R.seed,first:R.first,again:R.again,opNm:R.opNm,opId:R.opId||null,opDev:R.opDev||null,
    v:APP_VER,m:M?{game:M.game,mine:M.mine,redrawn:M.redrawn,opRedrawn:M.opRedrawn,pkOut:M.pkOut,pkIn:M.pkIn,peekOn:M.peekOn,meReady:M.meReady,opReady:M.opReady,opStars:M.opStars,jk:M.jk,log:M.log||[],over:M.over,rate:M.rate||null}:null,t:Date.now()})); }catch(_){} }
function restore(key){ try{ const d=JSON.parse(localStorage.getItem(key||localStorage.getItem(SAVE+"last"))); if(!d||Date.now()-d.t>40*60*1000||d.v!==APP_VER) return null; return d; }catch(_){ return null; } }

// 札を持ってマスの上に重ねたら、そこに置いたときの数字を、持っている札の上に見せる（角取り・群れ・逆境などで変わる数字）
function clearPvn(){ document.querySelectorAll(".pvn").forEach(e=>e.remove()); document.querySelectorAll(".n.pushed").forEach(e=>{ e.classList.remove("pushed"); e.style.transform=""; }); }
function showPv(ghost,cid,cell){
  const base=CARDS[cid].n, me=R?R.side:0, rg=(CARDS[cid].q||[]).includes("rage")?(M&&M.G&&M.G.lost||[0,0])[me]:0;
  if(window.FX&&FX.css) FX.css();
  const hand=base.map(v=>cl(v+rg)); let n=hand.slice(), tag="", hr=hand;   // hr：比べる元の数字（回転のときは、同じだけ回した手札の数字。回っただけの数字を「上がった」と見せないように）
  if(cell!==null&&M&&M.G&&!(CARDS[cid].q||[]).includes("gamble")){ const info=[]; n=eff(cid,cell,M.G,me,false,info); const w=wb(M.G,cell,me); if(w){ n=n.map(v=>v+w); info.push(["ward",w]); }
    if((CARDS[cid].q||[]).includes("turn")){ const q=CARDS[cid].q, tie=q.includes("tie")||q.includes("king"), rev=q.includes("rev"); let best=n,bk=-1,br=0; for(let r=0;r<4;r++){ const m=[0,1,2,3].map(i=>n[(i-r+4)%4]); const k=countFlips(M.G,cell,me,m.map(v=>v-w),tie,rev); if(k>bk){ bk=k; best=m; br=r; } } if(br){ n=best; hr=[0,1,2,3].map(i=>hand[(i-br+4)%4]); info.push(["turn",1]); } }   // 回転：置いたときの向きで見せる
    tag=info.filter(([k,v])=>v&&k!=="rage").map(([k])=>QK[k].nm).join("　"); }
  ghost.querySelectorAll(".n").forEach((e,i)=>{ const up=n[i]>hr[i]; e.innerHTML=N(n[i])+(up?`<i class="fxar pva up k${i}">↑</i>`:""); e.classList.toggle("pv",up); });
  // 修正版：数字を書きかえると盾の印が消えるので、置いたときの数字で付け直す
  if((CARDS[cid].q||[]).includes("wall")){ const mn=Math.min(...n), on=n.map(v=>v===mn); addShields(ghost,on,false); }
  // 指で隠れて見えないので、となりのマスの、こちら寄りのふちにも、その辺の数字を薄く点滅させて見せる（盤の外を向く辺は出さない）
  clearPvn();
  if(cell!==null){ const cells=document.querySelectorAll(".board .cell"), y=Math.floor(cell/3), x=cell%3;
    [[0,-1,0,"bottom:3px;left:0;right:0"],[1,0,1,"left:4px;top:50%;transform:translateY(-50%)"],[2,1,0,"top:3px;left:0;right:0"],[3,0,-1,"right:4px;top:50%;transform:translateY(-50%)"]].forEach(([i,dy,dx,pos])=>{
      const ny=y+dy, nx=x+dx; if(ny<0||ny>2||nx<0||nx>2) return;
      const m=el("div","pvn"+(n[i]>hr[i]?" up":"")); m.innerHTML=N(n[i]); m.style.cssText=pos; cells[ny*3+nx].appendChild(m);
      // となりに札があって、その札の向かい合う数字と重なるときだけ、その数字を向こう側へ少し押し出す
      const nb=cells[ny*3+nx].querySelector(".card"), fn=nb&&nb.querySelectorAll(".n")[(i+2)%4];
      if(fn){ const a=m.getBoundingClientRect(), b=fn.getBoundingClientRect();
        if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom){
          const d=i===0?-(b.bottom-a.top+2):i===2?(a.bottom-b.top+2):i===1?(a.right-b.left+2):-(b.right-a.left+2);
          fn.classList.add("pushed"); fn.style.transform=(i===0||i===2)?`translateY(${d}px)`:`translateX(${d}px)`; } } }); }
  let t=ghost.querySelector(".pvtag"); if(!t){ t=el("div","pvtag"); ghost.appendChild(t); } t.textContent=tag; t.style.display=tag?"":"none";
}

// ---------- 部屋 ----------
// R：部屋の様子。host＝部屋を作った人（盤では0の側）。G：盤と手札（0＝部屋を作った人、1＝入った人）
let R=null, M=null;
setTimeout(()=>{ try{ nmMe(); }catch(_){} },700);   // 開いたとき：自分の名前を記録係に聞く（通信・対戦は、これを待たない）
function newRoom(room,host,saved,inv,first){   // first：リンクで誘ったあと、友だちが来た（その「来たよ」）。待つ画面を出さずに、すぐ始める
  if(LB.inv){ lbPost("cancel",{to:LB.inv.to,room:LB.inv.room}); LB.inv=null; } if(LB.got){ lbPost("ans",{to:LB.got.u,ok:0,room:LB.got.room}); LB.got=null; } document.querySelectorAll(".lbv").forEach(v=>v.remove());
  wClose(); if(NET) NET.close();
  R={room,host,side:host?0:1,peer:false,game:0,again:[false,false],first:0,seed:0,inv:inv||null,opNm:null};   // inv：ロビーで誘い合った相手の名前（対戦中の上の名前に出す）
  if(saved){ Object.assign(R,{peer:saved.peer,game:saved.game,seed:saved.seed,first:saved.first,again:saved.again||[false,false],opNm:saved.opNm||null,opId:okId(saved.opId)?saved.opId:null,opDev:okId(saved.opDev)?saved.opDev:null}); }
  R.opSeen=saved&&Date.now()-saved.t>60000?Date.now()-OP_GONE+20000:Date.now();   // 相手を最後に見た時刻。しばらく閉じていた部屋に戻ったときは、20秒だけ待って相手がいるか確かめる
  NET=connect(room,onMsg); wOpen(room); lbOpen();   // 観戦の通り道・ロビー（「友だちを待っている」「対戦中」と知らせる）
  post("hi",{nm:MY_NM,v:APP_VER});
  history.replaceState(null,"",location.pathname+"?"+(host?"h=":"r=")+room+(LOCAL?"&local=1":""));   // 読み直しても、同じ部屋の同じ側に戻れるように
  if(saved&&saved.m) resume(saved.m); else if(host){ if(!first) waitRoom(); } else joining();
  keep();
  clearInterval(R.ping); let pn=0; R.ping=setInterval(()=>{ if(R.peer) return; pn++; if(pn<=3||pn%6===0) post("hi",{nm:MY_NM,v:APP_VER}); },10000);   // 相手が来るまで、ときどき呼ぶ：はじめの30秒は10秒ごと、そのあとは1分ごと（通り道の1日の回数の上限を、待っているだけで使い切らないように）
  if(first) onMsg(first);   // 来た友だちの「来たよ」を、この部屋の知らせとして受ける（いつもと同じ流れで始まる）
}
function code6(){ const A="ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s=""; for(let i=0;i<6;i++) s+=A[Math.floor(Math.random()*A.length)]; return s; }
function onMsg(m){
  if(!R) return;
  // 自分と同じ側の知らせは無視する：読み直す前の自分の画面が送ったもの（通り道が少し前の知らせも渡してくれるので、自分の「来たよ」を相手のものと取りちがえて、自分と勝負が始まってしまう）
  if(m.sd===R.side){
    // 作った側が2人いる（作った人の画面のURLを、そのまま友だちが開いた）：スマホの番号が大きいほうが、入る側に回る
    if(m.t==="hi"&&R.host&&!R.peer&&okId(m.id)&&m.id!==MY_ID&&MY_ID>m.id) newRoom(R.room,false);
    return; }
  // 相手は、最初につながった1台だけ（同じリンクを3人目が開いても、勝負に混ざらない）。3人目には「もう2人そろっている」と知らせる
  if(okId(m.id)){ if(!R.opDev){ R.opDev=m.id; keep(); vsFetch(); } else if(m.id!==R.opDev){ if(m.t==="hi") post("full",{to:m.id}); return; } }
  if(m.t==="full"){ if(m.to===MY_ID){ const r0=R; toast("この卓は、もう2人そろっています",2600); setTimeout(()=>{ if(R===r0) home(); },1800); } return; }
  // 版がちがう相手とは始めない（札やスキルがちがうと、配る札も勝負の結果も、2人で食いちがう）
  if((m.t==="hi"||m.t==="start")&&m.v!==APP_VER){ verBad(m); return; }
  if(R.verShown&&(m.t==="hi"||m.t==="start")){ R.verShown=false; document.querySelectorAll(".lbv.verv").forEach(v=>v.remove()); }   // 相手が読み直して、同じ版になった
  R.opSeen=Math.max(R.opSeen||0,Math.min(m._t||Date.now(),Date.now()));   // 相手から知らせが届いた＝いる
  if((m.t==="hi"||m.t==="start")&&ANIMALS.includes(m.nm)&&R.opNm!==m.nm){ R.opNm=m.nm; keep(); }   // 相手の動物の名前
  // リンクで誘った人が、CPUとの勝負などをしていたとき（入る側だけ。to：この画面あて）
  if(!R.host&&!M&&(m.t==="hold"||m.t==="later"||m.t==="go")&&m.to===ME_ID){
    if(m.t==="hold"){ if(!R.peer){ R.peer=true; lbHere(); } joinHold(); }   // 誘った人が「勝負する」か「あとで」を選ぶまで、待つ
    else if(m.t==="later"){ lobby(); toast("相手は、いま勝負中みたい",2200); }
    else if(/^[A-Z0-9]{6}$/.test(m.room||"")) newRoom(m.room,false,null,ANIMALS.includes(m.nm)?m.nm:null);   // 「勝負する」：新しい部屋で始める（CPUとの勝負から来る人を、そこで待つ）
    return; }
  if(m.t==="close"&&!R.host&&!M){ lobby(); toast("このお誘いは、もう終わっています",2200); return; }   // 誘った人が取り消した・30分たった
  if(m.t==="hi"){ if(!R.peer){ R.peer=true; post("hi",{nm:MY_NM,v:APP_VER}); lbHere(); if(R.host) setTimeout(()=>startGame(),300); } return; }
  if(m.t==="start"&&!R.host){ if(!R.peer){ R.peer=true; lbHere(); } if(M&&m.game<=M.game) return; beginDeal(m.seed,m.first,m.game); return; }   // もう配った勝負の知らせ（読み直しで、また届いたもの）は無視
  if(m.t==="redraw"&&M&&m.game===M.game){ opRedraw(); return; }
  if(m.t==="pk"&&M&&m.game===M.game&&Array.isArray(m.c)){ const u=new Set(), c=m.c.filter(x=>Array.isArray(x)&&x[0]>=0&&x[0]<5&&CARDS[x[1]]&&!u.has(x[0])&&u.add(x[0])).slice(0,5); if(c.length&&!M.pkIn){ M.pkIn=c; keep(); pkReveal(); } return; }
  if(m.t==="ready"&&M&&m.game===M.game){ if(m.st&&!M.opStars){ M.opStars=m.st; keep(); } if(okId(m.id)&&m.id!==MY_ID&&R.opId!==m.id){ R.opId=m.id; keep(); } if(M.opReady) return; M.opReady=true; keep(); if(M.meReady&&!M.G) goMatch(); else if(!M.G) drawDeal(); return; }
  if(m.t==="mv"&&M&&m.game===M.game){ if(m.k<M.k) return; M.inbox[m.k]=m; pump(); return; }
  if(m.t==="again"&&M&&m.game===M.game){ if(R.again[1-R.side]) return; R.again[1-R.side]=true; keep(); if(R.again[R.side]&&R.host) startGame(); else if(M.over) drawResult(); return; }
  if(m.t==="jk"&&M&&m.game===M.game&&m.sd!==R.side){ if(!M.jk) M.jk=jkNew(); const J=M.jk, rd=m.rd;
    if(J.op[rd]===undefined){ if(!J.done){ J.op[rd]=m.h; keep(); if(M.G){ jkDraw(); jkCheck(); } } }
    else if(J.me[rd]!==undefined&&!(J.rs||(J.rs={}))[rd]){ J.rs[rd]=1; post("jk",{game:M.game,rd,h:J.me[rd],sd:R.side}); }   // 同じ手がまた届いた＝相手が読み直した。こちらの手を一度だけ知らせ直す
    return; }
  if(m.t==="stamp"){ if(M&&M.G&&m.game===M.game&&STAMPS[m.s]&&Math.abs(Date.now()-(m.at||0))<20000) showStamp("op",m.s); return; }   // 読み直しで届く古いスタンプは出さない
  if(m.t==="bye"){ R.peer=false; toast(opName()+"が卓を離れた"); setTimeout(()=>home(),1400); }
}
// 版がちがう：v1.7より前の相手は版を知らないので、こちらから卓を離れてもらう（相手の画面はホームに戻る）。v1.7からの相手は、古いほうが「読み直す」
const verNum=v=>parseFloat(v)||0;
function verBad(m){
  if(R.verShown) return; R.verShown=true; const newer=m.v&&verNum(m.v)>verNum(APP_VER);
  if(!m.v) post("bye");
  document.querySelectorAll(".lbv.verv").forEach(v=>v.remove());
  const v=el("div","veil lbv verv"), box=el("div","lbbox");
  if(newer){ box.appendChild(el("div","lbt","新しい版が出ています")); box.appendChild(el("div","st","読み直すと、遊べます")); }
  else { box.appendChild(el("div","lbt",`${opSan()}の札の卓が<br>前の版みたい`)); box.appendChild(el("div","st",m.v?`${opSan()}に、ページを読み直してもらってね`:`${opSan()}に、ページを読み直してもらって<br>もう一度誘ってね`)); }
  const b=el("button","btn gold",newer?"読み直す":"ホームへ"); b.style.cssText+="width:150px"; b.onclick=()=>{ SND.se("tap"); v.remove(); if(newer) reloadFresh(); else home(); };
  box.appendChild(b); v.appendChild(box); document.body.appendChild(v);
}
function reloadFresh(){ const q=location.search.replace(/[?&]fv=\d+/g,"").replace(/^&/,"?"); location.replace(location.pathname+(q?q+"&":"?")+"fv="+Date.now()); }   // 前に読んだページを使わずに、新しく読む
function startGame(){ // 部屋を作った人が、そろえた乱数の種と先攻を決めて知らせる
  R.game++; R.again=[false,false];
  const seed=Math.floor(Math.random()*2**31), first=Math.random()<0.5?0:1;
  post("start",{seed,first,game:R.game,nm:MY_NM,v:APP_VER}); beginDeal(seed,first,R.game);
}

// ---------- 名前を暗くする決まり（修正版） ----------
// 明るい＝まだ出番がある。暗い＝この先なにが起きても二度と働かない、と今の盤と札から言い切れる。
// 暗くする理由は2つだけ：①役目が終わった（一度きりのスキルが働き終わった）②条件が二度とそろわない（マスは埋まる一方なので、空きマスで決まる条件だけ）
// 暗くしない：札の色・数字・点差しだいで戻りうるもの／いつも働いているもの／「試合がもうすぐ終わる」だけが理由のもの
// 暗くするのは働き終わった直後。置いたときのスキルは、置いた手の演出が全部終わってから（号令・威圧・封印が、暗い名前のまま働かないように）
const ONPUT=["corner","center","edge","lone","pack","early","late","under","upset","rage","cheer","awe","gamble","seal","turn"];
const FULLFIGHT=["diag","chain","drain"];   // その札の「勝負」（置いたとき・号令・仇討ち）でしか働かない。追撃では働かない
let ANIM=null;   // 演出の途中：{cell:置いたマス, pre:置く前の盤}
function outward(cell,i){ const y=Math.floor(cell/3), x=cell%3; return (i===0&&y===0)||(i===1&&x===2)||(i===2&&y===2)||(i===3&&x===0); }   // その辺が盤の外を向いているか
function spent(c,cell,G){
  const q=CARDS[c.cid].q||[];
  if(ANIM&&ANIM.cell===cell) return q.filter(k=>(k==="guard"&&!c.g)||(k==="spite"&&!c.sp)||(k==="revive"&&!c.rv&&c.rb===undefined));   // 置いたばかり：その手が終わるまでは、使った一度きりのスキルだけ
  const B=ANIM?ANIM.pre:G.b, shut=adj(cell).every(([t])=>B[t]);   // 上下左右が全部埋まった＝号令を出す札を、となりに置けない（演出の途中は、置く前の盤で見る）
  return q.filter(k=>ONPUT.includes(k)
    ||(FULLFIGHT.includes(k)&&shut&&!has(c,"avenge"))
    // 鉄壁は暗くしない：盾の辺が盤の外を向いていても、斜め撃（相手の一番小さい数字の辺と比べる）は防ぐので、まだ出番がある
    ||(k==="pinch"&&!pinchOpen(cell,B))
    ||(k==="barrier"&&!(G.bar&&G.bar.f===cell))   // 結界：相手が置けない1手のあいだだけ明るい
    ||(k==="trap"&&!(G.trap&&G.trap.f===cell))   // 罠：相手の次の1手のあいだだけ明るい（相手にも「どこかに罠がある」ことだけは分かる）
    ||(k==="guard"&&!c.g)||(k==="spite"&&!c.sp)||(k==="revive"&&!c.rv&&c.rb===undefined)||k==="peek");   // 覗き見：盤に出たら役目は終わり（見えた札は、そのまま見える）
}
// 盤の挟撃：この札を端にした、たて・よこの列で、向こうの端がまだ空いているか（そこに味方を置けば、はさめる）。まん中の札は端になれないので、いつも false
function pinchOpen(cell,B){ const y=Math.floor(cell/3), x=cell%3; return NB.some(([dy,dx])=>{ const fy=y+2*dy, fx=x+2*dx; return fy>=0&&fy<=2&&fx>=0&&fx<=2&&!B[fy*3+fx]; }); }
// 執念で戻る途中（取られて、次の番に戻る）
function waiting(c){ return c.rv&&c.rb!==undefined?["revive"]:[]; }
// 手札で、条件が二度とそろわないスキル（真ん中・角取り・縁取り・先駆け）
function handDim(cid,G,me){
  const q=CARDS[cid].q||[], d=[]; if(M&&M.jk&&!M.jk.done) return d;
  const placed=G.h[me].filter(x=>!x).length, next=R.first===me?2*placed:2*placed+1;   // 自分が次に置くとき、盤にある札の数
  if(q.includes("early")&&next>=4) d.push("early");   // 先駆けは「盤の札が3枚以下」のときだけ＝自分の2枚目を置いたら、もう来ない（先攻・後攻とも）
  if(q.includes("center")&&G.b[4]) d.push("center");
  if(q.includes("corner")&&CORNER.every(i=>G.b[i])) d.push("corner");
  if(q.includes("edge")&&[1,3,5,7].every(i=>G.b[i])) d.push("edge");
  if(q.includes("pinch")&&!G.b[4]&&G.b.every((x,i)=>i===4||x)) d.push("pinch");
  if(q.includes("barrier")&&9-next-1<2) d.push("barrier");   // 結界：自分の最後の1枚（置いたあとの空きが1マス以下）では、選べるマスがない
  if(q.includes("trap")&&9-next-1<2) d.push("trap");   // 罠：結界と同じ
  return d;
}
// ---------- 画面：入口 ----------
// ---------- 音 ----------
const SND={ bgm:n=>{ try{ window.FUDA_SND&&FUDA_SND.bgm(n); }catch(_){} }, se:n=>{ try{ window.FUDA_SND&&FUDA_SND.se(n); }catch(_){} }, jingle:n=>{ try{ window.FUDA_SND&&FUDA_SND.jingle(n); }catch(_){} } };
window.FX_SND=SND.se;   // 勝負の演出（fx.js）からも鳴らす
// 音の入／切（押すたびに切りかわる。切のときは斜線）
function sndBtn(){ const b=el("button","btn back sndb"); const draw=()=>{ const on=!window.FUDA_SND||FUDA_SND.isOn(); b.innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${on?'<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>':'<path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`; b.style.opacity=on?"1":".6"; };
  b.onclick=()=>{ if(window.FUDA_SND) FUDA_SND.toggle(); draw(); }; draw(); return b; }
// 画面の色：暗い（はじめからの色）／明るい（あたたかいクリーム色）。押すたびに切りかわり、この端末に覚えておく
// 色を変えるのは online.html の html[data-theme=day] の決まりだけ（札の色・演出は変えない）。読みこみの最初に head の小さな script でも当てて、暗い画面が一瞬見えないように
const THEME_KEY="fuda2-theme";
const isDay=()=>document.documentElement.dataset.theme==="day";
function themeSet(day){ const h=document.documentElement; if(day) h.dataset.theme="day"; else delete h.dataset.theme;
  try{ localStorage.setItem(THEME_KEY,day?"day":"night"); }catch(_){}
  const m=document.querySelector('meta[name="theme-color"]'); if(m) m.content=day?"#f3e8d6":"#14111a";
  document.querySelectorAll(".thmb").forEach(b=>b._draw&&b._draw()); }
// ボタンの絵は「押すとこうなる」ほう：暗いときは太陽、明るいときは月
function themeBtn(){ const b=el("button","btn back thmb"); b.setAttribute("aria-label","画面の色");
  const draw=()=>{ b.innerHTML=isDay()?'<svg viewBox="0 0 24 24" width="20" height="20"><path d="M20 14.6A8 8 0 0 1 9.4 4a8 8 0 1 0 10.6 10.6z" fill="currentColor"/></svg>'
    :'<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="4.3" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>'; };
  b._draw=draw; b.onclick=()=>{ SND.se("tap"); themeSet(!isDay()); toast(isDay()?"明るい画面にした":"暗い画面にした"); }; draw(); return b; }

// ---------- はじめての方へ（かんたんな遊び方） ----------
// 入口と手札の画面に「はじめての方」のボタン。一度開くまでは、ゆっくり光って目を引く
const TUT_KEY="fuda2-tut";
function tutBtn(){ let seen=false; try{ seen=localStorage.getItem(TUT_KEY)==="1"; }catch(_){}
  const b=el("button","btn tutbtn"+(seen?"":" blink"),"はじめての方"); b.onclick=e=>{ e.stopPropagation(); showTut(); }; return b; }
function showTut(){
  try{ localStorage.setItem(TUT_KEY,"1"); }catch(_){} document.querySelectorAll(".tutbtn").forEach(b=>b.classList.remove("blink"));
  SND.se("tap");
  const v=el("div","veil tut"); v.style.zIndex=45;
  // 言葉は2つだけ。あとは動きと絵で見せる（トランプのように、見ればわかる）
  const tiles="BRBBBRRBR".split("").map(c=>`<i class="${c}"></i>`).join("");
  v.innerHTML=`<div class="tutbox">
    <div class="tstep"><div class="tutdemo"><div class="mc me in"><i class="t">5</i><i class="r hl">7</i><i class="b">4</i><i class="l">2</i></div>
      <div class="mc op"><div class="bl"></div><i class="t">6</i><i class="r">5</i><i class="b">2</i><i class="l hl">3</i></div></div>
      <div class="tline"><span class="no">1</span>大きい数字で、ひっくり返す</div></div>
    <div class="tstep"><div class="tgrid">${tiles}</div><div class="tcnt"><b class="B">5</b> 対 <b class="R">4</b></div>
      <div class="tline"><span class="no">2</span>色が多いほうが、勝ち</div></div>
    <button class="btn gold">やってみる！</button></div>`;
  v.querySelector("button").onclick=()=>v.remove(); v.addEventListener("click",e=>{ if(!e.target.closest(".tutbox")) v.remove(); });   // 説明の外（すき間）を押しても閉じる
  document.body.appendChild(v);
}
// 部屋・CPUとの勝負から抜ける（タイトルとホームの両方で使う）
function leave(){
  stClear(); if(WNET&&R&&!R.spec&&wCount()) wPost("end"); wClose(); if(R&&R.spec) specStop();   // 「終わった」は、観ている人がいるときだけ送る
  if(NET){ try{ post("bye"); }catch(_){} NET.close(); NET=null; } if(R) clearInterval(R.ping); R=null; M=null; keep();
  history.replaceState(null,"",location.pathname+(LOCAL?"?local=1":""));
  SND.bgm("lobby");
}
// タイトル：「勝負する」と「はじめての方」だけ
function lobby(){
  leave();
  const s=screen("title"); const sb=sndBtn(); sb.style.cssText+="position:absolute;right:12px;top:calc(var(--padt,0px) + 10px)"; s.appendChild(sb);
  const tm=themeBtn(); tm.style.cssText+="position:absolute;right:60px;top:calc(var(--padt,0px) + 10px)"; s.appendChild(tm);   // 音のとなりに、画面の色
  const box=el("div","lobby");
  box.appendChild(el("div","logo big",`<span class="ttl">札の卓<span class="ver">v${APP_VER}</span></span>`));   // 版は、題字の中心をずらさないよう、右に浮かせて置く
  box.appendChild(lbPill());   // いまオンラインの人の数（自分も入れて）。押すと、名前の一覧から誘える
  const row=el("div","row"); row.style.cssText+="gap:10px;margin:8px 0 10px";
  for(let i=0;i<5;i++){ const b=backEl(46,60); b.style.transform=`rotate(${(i-2)*7}deg) translateY(${Math.abs(i-2)*4}px)`; b.classList.add("flt"); b.style.animationDelay=`${-i*0.7}s`; row.appendChild(b); }   // 札が、ゆっくり上下にゆれる
  box.appendChild(row);
  const go=el("button","btn gold","勝負する"); go.style.cssText+="width:240px;font-size:22px;padding:14px 0;letter-spacing:.2em"; go.onclick=()=>{ SND.se("tap"); home(); };
  box.appendChild(go);
  const tb=tutBtn(); tb.style.cssText+="font-size:15px;padding:9px 24px;margin-top:4px"; box.appendChild(tb);
  s.appendChild(box);
  lbOpen();
  setTimeout(()=>{ if(window.STAGE&&STAGE.preload) STAGE.preload(); },400);   // ホームの札の精の絵を、タイトルの間に読んでおく
}
// ホーム：だれと勝負するかを選ぶ（友だちを誘う／オンラインの友だち／CPU）
function home(){
  leave();
  const s=screen("home");
  const bar=el("div","bar"); const bk=el("button","btn back",'<svg viewBox="0 0 24 24" width="20" height="20"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'); bk.setAttribute("aria-label","もどる"); bk.onclick=()=>{ SND.se("tap"); lobby(); };   // もどる：音・画面の色と同じ線の絵（字の「‹」は下にずれて見えるため）
  const lt=el("div",""); lt.style.cssText="display:flex;align-items:center;gap:12px"; lt.appendChild(bk); lt.appendChild(el("div","title","だれと勝負する？")); bar.appendChild(lt);
  const rt=el("div",""); rt.style.cssText="display:flex;gap:8px"; rt.appendChild(themeBtn()); rt.appendChild(sndBtn()); bar.appendChild(rt); s.appendChild(bar);
  // 自分の名前：押せる見た目にして、押すと自分の戦績カードが開く（名前を変えるのは右の「変える」）
  const nm=el("div","hmname"); const nmDraw=()=>{ nm.innerHTML=`<span class="lbl">あなたの名前</span>`;
    const me=el(REC_URL?"button":"div","hmme"+(REC_URL?"":" off"),`<b>${dnH(MY_ID,MY_NM)}</b>`+(REC_URL?`<span class="go">戦績<i>›</i></span>`:""));
    if(REC_URL) me.onclick=()=>recShow(null,MY_ID,MY_NM,false); nm.appendChild(me);
    const ch=el("button","btn hmch","変える"); ch.onclick=()=>{ if(NM_V2) nmEdit(); else { lbRename(); nmDraw(); } }; nm.appendChild(ch); }; nmDraw(); s.appendChild(nm); if(!NM_V2) nmMe();   // 「変える」：記録係が新しい版なら、自分で名前を決める。まだなら、今までどおり別の動物に
  // まん中：9マスの盤で、2人が札の勝負をする小さな場面（stage.js）。押すものは、親指の届く下のほうへ
  const stg=el("div","hmstage"); s.appendChild(stg); if(REC_URL&&NM_V2) stg.appendChild(rkBtn());   // ランキング：動く絵の左上のすみに重ねて置く（段は増やさない）
  const fr=el("div","panel hmsec hmfr");   // 友だち：「友だちを誘う」と「オンライン」の2つを、同じ大きさで
  const inv=el("div","hminv"); invBtn(inv); fr.appendChild(inv);   // 友だちを誘う（誘っている間は「友だちを待っています［取り消す］」）
  const pl=lbPill(); pl.classList.add("wide","hmbig"); lbPillDraw(pl); fr.appendChild(pl);
  s.appendChild(fr);
  const cp=el("div","panel hmsec"); cp.appendChild(el("div","phead","<div>CPUと</div>"));
  const cr=el("div","row"); cr.style.cssText+="gap:8px";
  CPU_LV.forEach((n,lv)=>{ const b=el("button","btn",n); b.style.cssText+="flex:1;padding-left:0;padding-right:0;min-height:50px"; b.onclick=()=>cpuStart(lv); cr.appendChild(b); });
  cp.appendChild(cr); s.appendChild(cp);
  requestAnimationFrame(()=>{ if(window.STAGE) STAGE.mount(stg); });
  lbOpen();
}
// リンクで誘う：部屋を作って、すぐにLINEなどの送り先を開く（押した手のまま開かないと、スマホが止めるため）
// 友だちに送るリンク。openExternalBrowser=1：LINEの中で押しても、LINEの中の画面ではなく、Safariなど外のブラウザで開く（LINEの決まり）。LINEの中の画面はSafariと記録が別なので、名前と戦績が別の人になってしまうため
function roomUrl(room){ return location.origin+location.pathname+"?r="+room+"&v="+APP_VER+(LOCAL?"&local=1":"")+"&openExternalBrowser=1"; }
function shareLink(room,cancel){   // cancel：送らなかった（共有の画面を、何も選ばずに閉じた）
  const url=roomUrl(room), text="札の卓で勝負しよう！リンクを開くと、すぐ始まるよ";
  try{ if(navigator.share){ let away=false; const vis=()=>{ if(document.hidden) away=true; }; document.addEventListener("visibilitychange",vis);   // LINEなどへ移った＝送った（スマホによっては、送ったあとも「やめた」と返るため）
    navigator.share({title:"札の卓",text,url}).then(()=>document.removeEventListener("visibilitychange",vis),e=>{ document.removeEventListener("visibilitychange",vis); if(cancel&&!away&&e&&e.name==="AbortError") cancel(); }); return; } }catch(_){}
  try{ navigator.clipboard.writeText(text+"\n"+url).then(()=>toast("リンクをコピーした。LINEに貼ってね"),()=>{ if(cancel) cancel(); }); }catch(_){ if(cancel) cancel(); }
}
// 友だちを誘う：リンクを送って、すぐホームに戻る（待つ画面にしない。CPUと勝負していてもよい）
function inviteLink(){ const room=code6(); invOpen(room); shareLink(room,()=>{ if(INV&&INV.room===room) invEnd(); }); }
// ---------- リンクで誘ったあと：友だちが来るまで、ほかのこと（CPUとの勝負など）をしていられる ----------
// INV：リンクのお誘い。R・M とは別に持つ（CPUとの勝負も R・M を使うので、まぜない）。30分で終わる。画面を読み直しても続くように、この端末に覚えておく
// 友だちが来たら：何もしていない（タイトル・ホーム）→ すぐ始める（今までどおり）
//   CPUとの勝負・観戦・勝負のあと → 「〇〇さんが来た！［あとで］［勝負する］」（30秒たったら「あとで」）。選ぶ間、友だちは「相手の準備を待っています」
//   友だちと対戦中・つないでいる途中 → じゃましない（友だちには「いま勝負中みたい」）
// 部屋への知らせ（誘った側から）：hi（いるよ）・hold（いま選んでいる）・later（あとで）・go（勝負する。新しい部屋の合言葉）・close（取り消した・30分たった）
const INV_SAVE=SAVE+"inv", LINK_LIFE=window.FUDA_LINKLIFE||30*60000, ASK_WAIT=window.FUDA_ASKWAIT||30000;   // FUDA_LINKLIFE・FUDA_ASKWAIT：試すときだけ短くする
let INV=null;
function invSend(g,t,extra={},sure){ if((t==="later"||t==="go")&&extra.to) g.done.add(extra.to); const m={r:g.room,u:ME_ID,n:++SEQ,t,sd:0,id:MY_ID,...extra}; return sure?g.net.sendSure(m):g.net.send(m); }
function invSave(){ try{ if(INV) localStorage.setItem(INV_SAVE,JSON.stringify({room:INV.room,t0:INV.t0})); else localStorage.removeItem(INV_SAVE); }catch(_){} }
function invOpen(room,t0){
  invEnd();
  const g=INV={room,t0:t0||Date.now(),ask:null,cand:null,done:new Set()};   // ask：「来た！」を出している友だち／cand：来たばかりの友だち（少しだけ様子を見る）／done：もう答えた友だち（画面の番号）
  g.net=connect(room,invMsg);   // 部屋の通り道に、誘った側としてつなぐ（少し前の知らせも受け取る：ほかのアプリにいた間に、友だちが来ていたら）
  invSend(g,"hi",{nm:MY_NM,v:APP_VER});   // 版も付ける（入る側は、版がちがう「来たよ」では始めない）
  let pn=0; g.ping=setInterval(()=>{ if(INV!==g) return; if(Date.now()-g.t0>LINK_LIFE){ invEnd(true); return; } pn++; if(pn<=3||pn%6===0) invSend(g,"hi",{nm:MY_NM,v:APP_VER}); },10000);   // 「いるよ」：はじめの30秒は10秒ごと、そのあとは1分ごと（今までの待つ画面と同じ）
  invSave(); invDraw();
}
function invStop(){ const g=INV; if(!g) return null; INV=null; clearInterval(g.ping); clearTimeout(g.askT); clearTimeout(g.candT); document.querySelectorAll(".lbv.lkask").forEach(v=>v.remove()); invSave(); invDraw(); return g; }
function invEnd(close){ const g=invStop(); if(!g) return; if(close) invSend(g,"close"); g.net.close(); }   // close：取り消した・30分たった（あとでリンクを開いた友だちを、待たせない）
// 読み直したとき：30分たっていなければ、お誘いを続ける（たっていたら、部屋に「終わった」と知らせて忘れる）
function invRestore(){ let d=null; try{ d=JSON.parse(localStorage.getItem(INV_SAVE)); }catch(_){}
  if(!d||(R&&R.room===d.room)) return false;   // 同じ部屋を、この画面で開いている
  if(!/^[A-Z0-9]{6}$/.test(d.room||"")||!(Date.now()-d.t0<LINK_LIFE-5000)){ try{ localStorage.removeItem(INV_SAVE); }catch(_){}
    if(/^[A-Z0-9]{6}$/.test(d.room||"")){ const n=connect(d.room,()=>{},"1s",true); n.send({r:d.room,u:ME_ID,n:++SEQ,t:"close",sd:0,id:MY_ID}).then(()=>n.close()); } return false; }
  invOpen(d.room,d.t0); return true; }
function invMsg(m){
  const g=INV; if(!g) return;
  if(m.sd===0){ if((m.t==="later"||m.t==="go")&&m.to){ g.done.add(m.to); invCand(g,m.to); } return; }   // 読み直す前の自分が、もう答えていた友だち
  if(m.sd!==1) return;
  if(m.t==="bye"){ invCand(g,m.u); if(g.ask&&g.ask.u===m.u){ const a=g.ask; invAskEnd(g); toast(`${a.nm?dn(a.id,a.nm)+"さん":"友だち"}が帰った`,2000); } return; }   // 友だちが「やめる」を押した
  if(m.t!=="hi"||g.done.has(m.u)) return;
  const id=okId(m.id)?m.id:null, same=x=>x&&(x.u===m.u||(id&&okId(x.id)&&x.id===id));
  if(same(g.ask)){ if(g.ask.u!==m.u){ g.ask.u=m.u; invSend(g,"hold",{to:m.u}); } return; }   // 選んでいる途中に、友だちが画面を読み直した
  if(same(g.cand)){ g.cand=m; return; }
  if(g.ask||g.cand){ invSend(g,"later",{to:m.u}); return; }   // 2人目（同じリンクを、別の人も開いた）
  g.cand=m; clearTimeout(g.candT);
  g.candT=setTimeout(()=>{ const c=g.cand; g.cand=null; if(INV===g&&c) invCome(g,c); },400);   // 読み直したときは、少し前の知らせがまとめて届く。すぐあとに「帰った」「もう答えた」が続かないか、少しだけ見る
}
function invCand(g,u){ if(g.cand&&g.cand.u===u){ clearTimeout(g.candT); g.cand=null; } }
function invCome(g,m){
  if(!R){ invEnd(); newRoom(g.room,true,null,null,m); return; }   // 何もしていない：すぐ始める（今までどおり）
  if(lbSt()==="match"||(R.room&&!R.peer)){ invSend(g,"later",{to:m.u}); return; }   // 友だちと対戦中・つないでいる途中：じゃましない
  g.ask={u:m.u,id:okId(m.id)?m.id:null,nm:ANIMALS.includes(m.nm)?m.nm:null}; invSend(g,"hold",{to:m.u}); invAsk(g);
}
function invAsk(g){
  const a=g.ask; document.querySelectorAll(".lbv.lkask").forEach(v=>v.remove());
  const v=el("div","veil lbv lkask"), box=el("div","lbbox");
  box.appendChild(el("div","lbt big2",a.nm?`${dnH(a.id,a.nm)}さんが<br>来た！`:"友だちが<br>来た！"));
  if(R&&R.cpu&&!(M&&M.over)) box.appendChild(el("div","lbnone","勝負すると、CPUとの勝負はやめになります"));
  else if(inRoom()) box.appendChild(el("div","lbnone",`勝負すると、${opSan()}との卓を離れます`));
  const row=el("div","row"); row.style.cssText+="gap:10px";
  const no=el("button","btn","あとで"); no.style.cssText+="width:110px"; no.onclick=()=>{ SND.se("tap"); if(INV===g&&g.ask===a){ invSend(g,"later",{to:a.u}); invAskEnd(g); } };
  const ok=el("button","btn gold","勝負する"); ok.style.cssText+="width:110px"; ok.onclick=()=>{ SND.se("tap"); if(INV===g&&g.ask===a) invGo(g); };
  row.appendChild(no); row.appendChild(ok); box.appendChild(row); v.appendChild(box); document.body.appendChild(v);
  SND.se("stamp"); try{ navigator.vibrate&&navigator.vibrate(200); }catch(_){}
  clearTimeout(g.askT); g.askT=setTimeout(()=>{ if(INV===g&&g.ask===a){ invSend(g,"later",{to:a.u}); invAskEnd(g); } },ASK_WAIT);   // 30秒たったら「あとで」
}
function invAskEnd(g){ g.ask=null; clearTimeout(g.askT); document.querySelectorAll(".lbv.lkask").forEach(v=>v.remove()); }
// 「勝負する」：新しい部屋の合言葉を友だちに知らせて、その部屋へ。CPUとの勝負からは、画面を読み直して入る（ロビーで誘い合ったときと同じ）
function invGo(g){
  const a=g.ask; invStop(); const room=code6();
  const sent=invSend(g,"go",{to:a.u,room,nm:MY_NM},true).then(ok=>invSend(g,"close",{},true).then(()=>{ g.net.close(); return ok; }));   // 古い部屋は閉じる（あとで同じリンクを開いた人を、待たせない）
  if(R&&(R.cpu||R.spec)) lbJump(room,true,a.nm,sent); else if(inRoom()) lbJump(room,true,a.nm,Promise.all([sent,roomBye()])); else newRoom(room,true,null,a.nm);
}
// ホームの「友だちを誘う」の場所：誘っている間は「友だちを待っています［取り消す］」
function invBtn(box){ box.innerHTML="";
  if(!INV){ const b=el("button","btn gold hmbig","友だちを誘う"); b.onclick=()=>{ SND.se("tap"); inviteLink(); }; box.appendChild(b); return; }
  const w=el("div","hmwait hmbig"); w.appendChild(el("span","t dots3","友だちを待っています"));
  const x=el("button","btn hmcan","取り消す"); x.onclick=()=>{ SND.se("tap"); invEnd(true); }; w.appendChild(x); box.appendChild(w); }
function invDraw(){ document.querySelectorAll(".hminv").forEach(invBtn); }
// 相手の名前（CPU・動物の名前。分からないときは「相手」）
function opName(){ if(R&&R.cpu) return "CPU"; const w=R&&ANIMALS.includes(R.opNm)?R.opNm:R&&ANIMALS.includes(R.inv)?R.inv:null; if(!w) return "相手";
  const id=R.opId||R.opDev||nmByWire(w); nmNeed(id); return dn(id,w); }   // 画面に出す相手の名前：番号が分かれば台帳の名前、なければ通信で来た動物の名前
// ---------- ロビー：入口の画面を開いている人どうしで、合言葉なしで誘い合う ----------
// 通り道：ntfy.sh の「maoufuda2-lobby」1本。ゲームを開いている間つなぐ（ほかのアプリに切りかえたら「いない」、閉じたら「おわり」と知らせる）
// 知らせ：here（いるよ。入ったときと60秒ごと）・gone（ほかのアプリへ。戻ってくるかも）・bye（閉じた・読み直した）・inv（誘う）・ans（受ける／断る）・cancel（誘うのをやめた）
// お誘いは、相手の「スマホの番号」（MY_ID）あて：相手が開き直して画面の番号（ME_ID）が変わっても届く。2分のあいだ有効で、相手がほかのアプリを見ていても、
// 戻ったとき・開いたときに届く（ntfy.sh は少し前の知らせを、つないだときにまとめて渡してくれる。誘った側も、相手が戻ってきたら送り直す）
// 名前は動物の名前を自動で決めて、この端末に残す（ホームの「変える」・一覧の「名前を変える」で、別の動物に変わる）
const ANIMALS=["ネコ","イヌ","ウサギ","キツネ","タヌキ","クマ","パンダ","ペンギン","コアラ","ラッコ","カワウソ","ハリネズミ","リス","フクロウ","ヒヨコ","アヒル","カメ","カエル","ゾウ","キリン","ライオン","トラ","オオカミ","シカ","ウマ","ヒツジ","ヤギ","ブタ","ウシ","サル","ゴリラ","カバ","サイ","ワニ","イルカ","クジラ","アザラシ","シロクマ","モモンガ","アルパカ","カピバラ","フラミンゴ","インコ","ハムスター","モグラ","アライグマ","ヤマネコ","オコジョ"];
const NM_KEY="fuda2-nm", LB_TOPIC="LOBBY", LB_BEAT=60000, LB_LIVE=130000, INV_LIFE=120000, GOT_WAIT=30000, LINK_WAIT=90000;   // INV_LIFE：お誘いの有効な間／GOT_WAIT：届いたお誘いを出しておく間／LINK_WAIT：受けたあと、つながるまで待つ間
let MY_NM=(()=>{ let n=null; try{ n=localStorage.getItem(NM_KEY); }catch(_){} if(!ANIMALS.includes(n)){ n=ANIMALS[Math.floor(Math.random()*ANIMALS.length)]; try{ localStorage.setItem(NM_KEY,n); }catch(_){} } return n; })();
const LB={net:null,tick:null,n:0,t0:0,vis:0,people:{},inv:null,got:null,done:new Set()};   // inv：自分が誘っている相手／got：届いたお誘い／done：返事・取り消しずみのお誘い（部屋の印）／vis：画面に戻った時刻
function lbPost(t,extra={}){ if(LB.net) return LB.net.send({r:LB_TOPIC,u:ME_ID,n:++SEQ,t,at:Date.now(),...extra}); }
function lbPostSure(t,extra={}){ return LB.net?LB.net.sendSure({r:LB_TOPIC,u:ME_ID,n:++SEQ,t,at:Date.now(),...extra}):Promise.resolve(false); }   // 確かに送る（お誘い・返事）。届いたかを返す
// 今していること：watch 観戦中／cpu CPUと対戦中／wait 友だちを待っている／match 友だちと対戦中／done 友だちとの勝負が終わったところ（誘える）
// 友だちの卓でも、相手がいなくなったら（下の opLive）何もしていない扱い（誘える）
function lbSt(){ if(!R) return ""; if(R.spec) return "watch"; if(R.cpu) return M&&M.over?"":"cpu"; if(!R.room) return ""; if(!R.peer) return "wait";   // CPUとの勝負も、終わったら「対戦中」ではない
  if(!opLive()) return ""; return M&&M.over?"done":"match"; }
// 友だちの卓の相手が、まだいるか：部屋の知らせか、ロビーの「いるよ」（同じ部屋の印つき）を、2分以内に受けていれば「いる」
// ほかのアプリを少し見て戻るくらいなら、いる扱いのまま（「いるよ」は60秒ごと）
const OP_GONE=window.FUDA_OPGONE||120000;   // FUDA_OPGONE：試すときだけ短くする
function opLive(){ return !!(R&&R.room&&!R.cpu&&!R.spec&&R.peer&&Date.now()-(R.opSeen||0)<OP_GONE); }
function inRoom(){ return !!(R&&R.room&&!R.cpu&&!R.spec&&R.peer); }   // 友だちの卓にいる（相手と一度つながった）
const lbW=st=>st==="cpu"?R.wroom:inRoom()?R.room:null;   // 「いるよ」に付ける部屋の印
function lbHere(hi){ const st=lbSt(), w=lbW(st); LB.st=st; LB.w=w; lbPost("here",{nm:MY_NM,id:MY_ID,cpu:st==="cpu"?1:0,st,w,hi:hi?1:0}); }   // w：友だちの卓では、勝負のあとも部屋の印をつける（相手が「まだいる」と分かるように）
const LB_CPUW=window.FUDA_CPUW||4000;   // CPUとの勝負を始めたことを、一覧に知らせるまでの間。その前に出たら、何も送らない（FUDA_CPUW：試し用）
function lbSync(){ if(!LB.net) return; const st=lbSt(), w=lbW(st);
  if(st==="cpu"&&(LB.st!=="cpu"||LB.w!==w)){   // CPUとの勝負を始めた：手札の引き直しで出入りするたびに、通信の回数（1日の上限がある）を使わないようにする
    if(LB.cpuT&&LB.cpuW===w) return; clearTimeout(LB.cpuT); LB.cpuW=w;
    LB.cpuT=setTimeout(()=>{ LB.cpuT=null; if(LB.net&&lbSt()==="cpu"&&lbW("cpu")===w&&(LB.st!=="cpu"||LB.w!==w)) lbHere(); },LB_CPUW); return; }
  if(LB.cpuT){ clearTimeout(LB.cpuT); LB.cpuT=null; }
  if(st!==LB.st||w!==LB.w) lbHere(); }   // 様子が変わったときだけ、知らせ直す（勝負が終わった・次の勝負・相手がいなくなった／戻った）   // hi：来たところ（いる人は、ひとこと返す）   // cpu：CPUと対戦中（誘える。受けると、CPUとの勝負はやめになる）
function lbOpen(){
  if(LB.net){ lbSync(); lbDraw(); return; }   // もうつながっている（CPUとの勝負から入口に戻ったなど）：様子が変わっていたら、知らせ直す（変わっていなければ、60秒ごとの「いるよ」に任せる）
  LB.people={}; LB.n=0; LB.t0=Date.now(); LB.net=connect(LB_TOPIC,lbMsg,"2m",true); lbHere(true); lbInvRestore();
  LB.tick=setInterval(()=>{ if(!document.hidden&&++LB.n%6===0) lbHere(); opCheck(); lbInvCheck(); lbDraw(); },LB_BEAT/6);   // 10秒ごとに一覧を見直し、60秒ごとに「いるよ」
  lbDraw();
}
function lbClose(quiet){   // quiet：お誘いを受けて部屋へ進むとき（「受ける」の知らせが、いなくなった知らせも兼ねる）
  if(!LB.net) return;
  if(LB.inv) lbPost("cancel",{to:LB.inv.to,tid:LB.inv.tid,room:LB.inv.room});
  if(LB.got) lbAns(LB.got,0);
  if(!quiet) lbPost("gone"); LB.net.close(); LB.net=null; clearInterval(LB.tick); LB.inv=null; LB.got=null; LB.people={};
  document.querySelectorAll(".lbv").forEach(v=>v.remove());
}
// ほかのアプリへ：「いない」と知らせる（誘っている途中でも、お誘いはそのまま。戻ったときに続きから）
document.addEventListener("visibilitychange",()=>{ if(!LB.net) return; if(document.hidden){ lbPost("gone"); }
  else { LB.vis=Date.now(); if(inRoom()) R.opSeen=Math.max(R.opSeen||0,Date.now()-OP_GONE+15000); lbHere(true); setTimeout(lbInvCheck,3500); } });   // 戻ったとき：相手の「いるよ」が届くまで、15秒は待つ
// 閉じた・読み直した：「おわり」と知らせる（このときだけ、出していたお誘いも取り消しになる）
window.addEventListener("pagehide",()=>{ if(!LB.net) return; if(LOCAL){ lbPost("bye"); return; } try{ navigator.sendBeacon("https://ntfy.sh/maoufuda2-lobby",JSON.stringify({r:LB_TOPIC,u:ME_ID,n:++SEQ,t:"bye",at:Date.now(),id:MY_ID})); }catch(_){} });
// 知らせの時刻：通り道（ntfy.sh）に届いた時刻があれば、それを使う（送った人のスマホの時計がずれていても、まちがえない）
const lbTime=m=>Math.min(m._t||m.at||0,Date.now()), lbAge=m=>Date.now()-lbTime(m);
// 今いる人：古い知らせの人と、自分（別の画面・読み直す前の画面）を外す。同じスマホが2つあったら、新しいほうだけ
function lbLive(){ const now=Date.now(), byId={};
  for(const [u,p] of Object.entries(LB.people)){
    if(now-p.at>=LB_LIVE||(p.id&&p.id===MY_ID)){ delete LB.people[u]; continue; }
    if(p.id){ const o=byId[p.id]; if(o){ if(LB.people[o].at>p.at){ delete LB.people[u]; continue; } delete LB.people[o]; } byId[p.id]=u; } }
  return Object.entries(LB.people); }
function lbIsHere(u,id){ return !!(LB.people[u]||(id&&Object.values(LB.people).some(p=>p.id===id))); }
function lbMsg(m){
  if((m.t==="here"||m.t==="inv")&&!ANIMALS.includes(m.nm)) return;   // 名前は動物の一覧にあるものだけ（だれでも書きこめる通り道なので、ほかの文字は画面に出さない）
  if(m.t==="here"){ if(lbAge(m)>=LB_LIVE) return; const id=okId(m.id)?m.id:null, fresh=!LB.people[m.u]&&!(id&&Object.values(LB.people).some(p=>p.id===id));   // 開き直した人（同じスマホ）は「来た」と出さない
    if(inRoom()&&m.w===R.room){ R.opSeen=Math.max(R.opSeen||0,lbTime(m)); opCheck(); }   // 同じ卓の相手の「いるよ」
    if(LB.people[m.u]&&LB.people[m.u].n>m.n) return;   // 順番が前後して届いた、古い「いるよ」
    LB.people[m.u]={nm:m.nm,id,cpu:!!m.cpu,st:m.st||"",w:/^[A-Z0-9]{6}$/.test(m.w||"")?m.w:null,at:lbTime(m),n:m.n||0};
    if(fresh&&id!==MY_ID&&Date.now()-LB.t0>3000&&lbAge(m)<20000&&lbSt()!=="match") lbNote(`${dnH(id,m.nm)}さんが来た`);   // 友だちと対戦中は、知らせでじゃましない   // 開いた直後に、前からいた人の分は知らせない
    if(m.hi&&lbAge(m)<20000&&!document.hidden) lbHere();   // 来た人に「いるよ」を返す（来た人の一覧に、すぐ出るように）
    if(m.hi&&lbAge(m)<20000&&LB.inv&&(m.u===LB.inv.to||(id&&id===LB.inv.tid))) lbInvResend(m.u);   // 誘っている相手が、開いた・戻ってきた：もう一度送る
    lbDraw(); return; }
  if(m.t==="gone"||m.t==="bye"){ const p0=LB.people[m.u]; if(p0&&m.n<p0.n) return;   // 遅れて届いた古い「いない」（そのあとに、もう戻ってきている）は無視。知らせの通し番号で見る
    delete LB.people[m.u];   // gone：ほかのアプリへ（お誘いはそのまま）／bye：閉じた
    if(m.t==="bye"&&LB.got&&LB.got.u===m.u) lbGotEnd("お誘いが取り消された");
    lbDraw(); return; }
  if(m.t==="inv"){ if(!(m.to===ME_ID||(m.tid&&m.tid===MY_ID))||lbAge(m)>INV_LIFE) return;   // 自分（この画面か、このスマホ）あての、2分以内のお誘い
    if(LB.done.has(m.room)||(LB.got&&LB.got.room===m.room)) return;   // 返事ずみ・取り消しずみ・いま出している（送り直しで、また届いた）
    // 誘い合い（自分もその人を誘っている最中）：2人とも同じ決まりで、1つの部屋にまとめる。スマホの番号が小さいほうが、相手のお誘いをそのまま受ける。大きいほうは、相手のお誘いは出さずに、自分のお誘いの返事を待つ
    if(LB.inv&&okId(m.id)&&LB.inv.tid===m.id){ if(MY_ID<m.id){ LB.inv=null; document.querySelectorAll(".lbv.wait").forEach(v=>v.remove()); lbAccept({u:m.u,id:m.id,nm:m.nm,room:m.room}); } return; }
    if(lbSt()==="match"||(lbSt()==="wait"&&R.inv)){ lbAns(m,0); return; }   // 友だちと対戦中・お誘いを受けてつないでいる途中は、断る（リンクで友だちを待っている間は、誘える）
    if(LB.got&&LB.got.u!==m.u){ lbAns(m,0); return; }   // 別の人のお誘いを見ている間は、断る
    LB.got={u:m.u,id:okId(m.id)?m.id:null,nm:m.nm,room:m.room}; lbGotShow(); return; }
  if(m.t==="ans"){ LB.done.add(m.room); if(m.ok){ delete LB.people[m.u]; lbDraw(); }   // 受けた人は、部屋へ進んで一覧からいなくなる
    if(LB.got&&LB.got.room===m.room&&m.u!==LB.got.u){ lbGotEnd(); return; }   // このお誘いに、前の画面の自分が、もう返事をしていた（開き直したとき、まとめて届く）
    if(m.to!==ME_ID&&!(LB.inv&&LB.inv.room===m.room)) return;   // 自分（この画面）あて、または、読み直す前の自分が出したお誘いへの返事
    if(!LB.inv||LB.inv.room!==m.room){ if(m.ok) lbPost("cancel",{to:m.u,tid:m.id,room:m.room}); return; }
    if(m.ok){ if(lbAge(m)>LINK_WAIT){ lbPost("cancel",{to:m.u,tid:m.id,room:m.room}); lbInvEnd("間に合わなかった。もう一度誘ってね"); return; }   // 戻るのが遅すぎて、相手はもう待っていない
      const {room,nm}=LB.inv; LB.inv=null; if(R&&(R.cpu||R.spec)) lbJump(room,true,nm); else if(inRoom()) lbJump(room,true,nm,roomBye()); else newRoom(room,true,null,nm); }   // 受けてくれた：こちらが部屋を作る側
    else lbInvEnd(m.late?`${dn(LB.inv.tid,LB.inv.nm)}さんから、返事がなかった`:`${dn(LB.inv.tid,LB.inv.nm)}さんは、いまは遊べないみたい`);   // late：断ったのではなく、お誘いに気づかないまま時間切れ
    return; }
  if(m.t==="cancel"){ LB.done.add(m.room);
    if(LB.got&&LB.got.room===m.room&&LB.got.u===m.u) lbGotEnd("お誘いが取り消された");
    if(R&&R.inv&&R.room===m.room&&!R.peer){ const r0=R; toast("お誘いが取り消された"); setTimeout(()=>{ if(R===r0&&!R.peer) home(); },1300); }   // 受けて、つないでいる途中に取り消された
    return; }
}
// 入口の「オンライン 〇人」（自分も入れた数。ほかに人がいるときは光る）
function lbPill(){ const b=el("button","btn lbpill"); b.onclick=()=>{ SND.se("tap"); lbList(); }; lbPillDraw(b); return b; }
function lbPillDraw(b){ const k=lbLive().length; b.classList.toggle("on",k>0); b.innerHTML=`<i class="lbdot"></i>オンライン <b>${k+1}</b>人`+(b.classList.contains("wide")?`<span class="lbgo2">一覧から誘う ›</span>`:""); }
function lbDraw(){ document.querySelectorAll(".lbpill").forEach(lbPillDraw); const v=document.querySelector(".lbv.list"); if(v) lbListFill(v); lbStatus(); }
// 誘っている・誘われている・つないでいる途中の、相手の様子（いま画面を見ているか）の1行
function lbStatus(){
  const w=document.querySelector(".lbv.wait .lbws"); if(w&&LB.inv){ const on=lbIsHere(LB.inv.to,LB.inv.tid); w.textContent=on?"返事を待っている":`${dn(LB.inv.tid,LB.inv.nm)}さんがゲームを開いたら、届きます`; w.classList.toggle("dots3",on); }
  const gn=document.querySelector(".lbv.got .lbgn"); if(gn&&LB.got) gn.innerHTML=lbIsHere(LB.got.u,LB.got.id)?"":`${dn(LB.got.id,LB.got.nm)}さんは、いま別の画面にいるみたい<br>受けると、戻ってきたら始まります`;
  const lk=document.querySelector(".screen .lkst"); if(lk&&R&&R.inv&&!R.peer) lk.textContent=Object.values(LB.people).some(p=>p.nm===R.inv)?"":`${dn(nmByWire(R.inv),R.inv)}さんがゲームの画面に戻ると、始まります`;
}
// 一覧：自分の名前と、ほかの人（押すと誘う）
function lbList(){ document.querySelectorAll(".lbv").forEach(v=>v.remove()); const v=el("div","veil lbv list"); v.onclick=e=>{ if(e.target===v) v.remove(); }; lbListFill(v); document.body.appendChild(v); }
// 名前を別の動物に変える（一覧の自分の名前・ホームの「変える」）
let LB_RN=0, LB_RNT=null;   // 名前を続けて変えても、知らせは2秒に1回（最後の名前だけ）。通り道の回数の決まりにかからないように
function lbRename(){ let n=MY_NM; while(n===MY_NM) n=ANIMALS[Math.floor(Math.random()*ANIMALS.length)]; MY_NM=n; try{ localStorage.setItem(NM_KEY,n); }catch(_){} SND.se("tap");
  clearTimeout(LB_RNT); const w=2000-(Date.now()-LB_RN); if(w<=0){ LB_RN=Date.now(); lbHere(); } else LB_RNT=setTimeout(()=>{ LB_RN=Date.now(); lbHere(); },w); }
function lbListFill(v){
  v.innerHTML=""; const box=el("div","lbbox"); box.appendChild(el("div","lbt","オンラインの人"));
  const me=el("div","lbrow me"), mn=el("span","lbnm"+(REC_URL?" tap":""),dnH(MY_ID,MY_NM)+(REC_URL?'<span class="lbcv">›</span>':""));   // 自分の行：名前を押すと戦績（ホームと同じ）。名前が変わるのは「名前を変える」だけ
  if(REC_URL) mn.onclick=()=>recShow(null,MY_ID,MY_NM,false); me.appendChild(mn); me.appendChild(el("span","lbtag","あなた"));
  const ch=el("button","lbch","名前を変える"); ch.onclick=()=>{ if(NM_V2) nmEdit(); else { lbRename(); lbListFill(v); } }; me.appendChild(ch);
  box.appendChild(me);
  const ps=lbLive().sort((a,b)=>a[1].nm.localeCompare(b[1].nm,"ja"));
  if(!ps.length) box.appendChild(el("div","lbnone","ほかに、いまオンラインの人はいません"));
  const myW=R&&!R.spec?(R.cpu?R.wroom:R.room):null, seen=new Set();
  for(const [u,p] of ps){
    if(p.st==="match"&&p.w){ if(seen.has(p.w)) continue; seen.add(p.w);   // 対戦中の2人は、1行にまとめる
      const nms=ps.filter(([,q])=>q.st==="match"&&q.w===p.w).map(([,q])=>dnH(q.id,q.nm));
      const r=el("div","lbrow"); r.appendChild(el("span","lbnm",nms.join(" と ")+'<small class="lbcpu">対戦中</small>'));
      if(p.w!==myW){ const wb=el("button","btn lbgo","観る"); wb.onclick=()=>watchStart(p.w); r.appendChild(wb); } box.appendChild(r); continue; }
    const r=el("div","lbrow"); const tag=p.st==="cpu"?"CPUと対戦中":p.st==="wait"?"友だちを待っている":p.st==="watch"?"観戦中":"";
    const nmE=el("span","lbnm"+(p.id&&REC_URL?" tap":""),dnH(p.id,p.nm)+(p.id&&REC_URL?'<span class="lbcv">›</span>':"")+(tag?`<small class="lbcpu">${tag}</small>`:"")); if(p.id&&REC_URL) nmE.onclick=()=>recShow(u,p.id,p.nm,true); r.appendChild(nmE);
    if(p.st==="cpu"&&p.w){ const wb=el("button","btn lbgo","観る"); wb.onclick=()=>watchStart(p.w); r.appendChild(wb); }
    { const go=el("button","btn gold lbgo","誘う"); go.onclick=()=>lbInvite(u,p.nm); r.appendChild(go); }   // リンクで友だちを待っている人も、誘える
    box.appendChild(r); }
  const cl=el("button","btn","とじる"); cl.style.cssText+="width:160px;margin-top:6px"; cl.onclick=()=>v.remove(); box.appendChild(cl);
  v.appendChild(box);
}
// ---------- 戦績：腕前（レート。0から始めて＋と−で見せる）・大金星（星の差がいちばん大きかった勝ち）・対戦の回数・勝率。友だち戦だけ ----------
const fmtRate=v=>{ v=Math.round(v||0); return v>0?"+"+v:v<0?"−"+(-v):"0"; };
const rateCls=v=>Math.round(v||0)>0?"up":Math.round(v||0)<0?"dn":"";
// 記録係：Googleシート（tools/rec-sheet.gs をウェブアプリとして公開したもの）。空のあいだは、戦績は出さない
const REC_DEFAULT="https://script.google.com/macros/s/AKfycbwXV3JX-IifulAGhSSuk2i2Sv3RJ1RzgU5nXkZRHFf3P3Rq9OGEtMn3fdhM7mc_VZI4/exec";
const REC_URL=(()=>{ try{ const v=localStorage.getItem("fuda2-recurl"); if(v) return v; }catch(_){} return REC_DEFAULT; })();
const REC_CACHE={};   // 番号 → {at, r}（同じ人を続けてタップしたときは、20秒のあいだ読み直さない）
function recGet(id){ if(!REC_URL||!okId(id)) return Promise.resolve(null);
  const c=REC_CACHE[id]; if(c&&Date.now()-c.at<20000) return Promise.resolve(c.r);
  return fetch(REC_URL+(REC_URL.includes("?")?"&":"?")+"ids="+id).then(x=>x.json()).then(j=>{ const r=j&&j.ok&&j.p&&j.p[id]; if(!r) return null; REC_CACHE[id]={at:Date.now(),r}; return r; }).catch(()=>null); }
// ---------- 名前（自分で決める・ほかの人と重ならない）とランキング ----------
// 通信で流れる名前は動物（MY_NM）。自分で決めた名前は、記録係（Google）の台帳にだけある。
// v1.6：台帳の名前が動物のとき（重なったので台帳が別の動物にした・自分で動物の名前にした）は、通信の動物もそれにそろえる（nmWire）。相手の画面に、はじめから正しい名前が出る
// 画面に出すときに、番号から台帳の名前を引いて、表示だけ差しかえる（dn）。台帳が引けないときは、今までどおり動物の名前が出る。
// 記録係が新しい版（v:2）になるまでは、この先は何も働かない（名前は動物・「変える」は今までどおり・ランキングのボタンは出ない）。
const NM_NS=window.FUDA_NS||"", NMS_K="fuda2-names"+NM_NS, KEY_K="fuda2-key"+NM_NS, V2_K="fuda2-v2"+NM_NS, NM_FRESH=window.FUDA_NMFRESH||300000;   // FUDA_NS・FUDA_NMFRESH：試し用（1つのブラウザで2人ぶん動かすとき）
const okDn=x=>typeof x==="string"&&/^[ぁ-んァ-ヶー一-龠々a-zA-Z0-9]{1,5}$/.test(x);   // 使える字：ひらがな・カタカナ・漢字・英数字で、1〜5文字（画面の字として安全な字だけ）
const MY_KEY=(()=>{ let k=null; try{ k=localStorage.getItem(KEY_K); }catch(_){} if(!/^[a-z0-9]{16}$/.test(k||"")){ k=""; while(k.length<16) k+=Math.random().toString(36).slice(2).replace(/[^a-z0-9]/g,""); k=k.slice(0,16); try{ localStorage.setItem(KEY_K,k); }catch(_){} } return k; })();   // 合い言葉：このスマホだけが知っている字（記録係にだけ送る。通信には流さない）
let NAMES=(()=>{ try{ const o=JSON.parse(localStorage.getItem(NMS_K)||"{}"); return o&&typeof o==="object"&&!Array.isArray(o)?o:{}; }catch(_){ return {}; } })();   // 番号 → [名前, 調べた時刻]
let NM_V2=(()=>{ try{ return localStorage.getItem(V2_K)==="1"; }catch(_){ return false; } })(), NM_WAIT=0, NM_ME=0;
if(NM_V2&&NAMES[MY_ID]&&okDn(NAMES[MY_ID][0])&&ANIMALS.includes(NAMES[MY_ID][0])&&NAMES[MY_ID][0]!==MY_NM){ MY_NM=NAMES[MY_ID][0]; try{ localStorage.setItem(NM_KEY,MY_NM); }catch(_){} }   // 開いたとき：覚えている自分の台帳の名前でそろえる（v1.6）
const recUrl=q=>REC_URL+(REC_URL.includes("?")?"&":"?")+q;
function nmV2on(j){ if(j&&j.v>=2&&!NM_V2){ NM_V2=true; try{ localStorage.setItem(V2_K,"1"); }catch(_){} } return !!(j&&j.v>=2); }
function nmSave(){ try{ const ks=Object.keys(NAMES); if(ks.length>150) ks.sort((a,b)=>NAMES[a][1]-NAMES[b][1]).slice(0,ks.length-150).forEach(k=>{ if(k!==MY_ID) delete NAMES[k]; }); localStorage.setItem(NMS_K,JSON.stringify(NAMES)); }catch(_){} }
function nmSet(id,nm){ if(!okId(id)) return false; if(!okDn(nm)) nm=""; const ch=(NAMES[id]?NAMES[id][0]:"")!==nm; NAMES[id]=[nm,Date.now()]; if(id===MY_ID) nmWire(nm); return ch; }
// 自分の台帳の名前が動物なら、通信で送る動物もそれにする（動物でない名前のときは、今の動物のまま）
function nmWire(nm){ if(!ANIMALS.includes(nm)||nm===MY_NM) return; MY_NM=nm; try{ localStorage.setItem(NM_KEY,nm); }catch(_){} }
// 画面に出す名前：台帳の名前が分かっていればそれ、なければ通信で来た動物の名前
function dn(id,wire){ const e=okId(id)&&NAMES[id]; return e&&okDn(e[0])?e[0]:wire; }
// 画面の字として置く（あとで台帳の名前が分かったら、その場で差しかわる）
function dnH(id,wire){ if(!okId(id)) return wire; nmNeed(id); return `<span class="dnm" data-id="${id}" data-w="${wire}">${dn(id,wire)}</span>`; }
function nmPaint(){ document.querySelectorAll(".dnm").forEach(e=>{ const t=dn(e.dataset.id,e.dataset.w); if(e.textContent!==t) e.textContent=t; }); }
// 動物の名前から、その人の番号をさがす（いまオンラインの一覧に、その動物が1人だけのとき）。番号が通信に乗っていない所（観戦・つなぎ中）で使う
function nmByWire(w){ if(!w) return null; const ids=new Set(Object.values(LB.people).filter(p=>p.nm===w&&p.id).map(p=>p.id)); return ids.size===1?[...ids][0]:null; }
// 番号から名前を調べる（少し待って、まとめて1回。5分のあいだは調べ直さない）。今までもある「?ids=」の口を使う
const NM_Q=new Set(); let NM_T=null;
function nmNeed(id){ if(!REC_URL||!NM_V2||!okId(id)||id===MY_ID) return; const e=NAMES[id]; if(e&&Date.now()-e[1]<NM_FRESH) return; if(NM_Q.has(id)) return; NM_Q.add(id); clearTimeout(NM_T); NM_T=setTimeout(nmFetch,500); }   // 記録係が新しい版と分かるまでは、調べに行かない
function nmFetch(){ const ids=[...NM_Q].slice(0,20); ids.forEach(i=>NM_Q.delete(i)); if(NM_Q.size) NM_T=setTimeout(nmFetch,500); if(!ids.length) return;
  const hold=ms=>ids.forEach(id=>{ if(!NAMES[id]) NAMES[id]=["",0]; NAMES[id][1]=Date.now()-NM_FRESH+ms; });   // うまく引けなかったとき：しばらく（ms）調べ直さない（何度も聞きに行かない）
  fetch(recUrl("ids="+ids.join(","))).then(x=>x.json()).then(j=>{ if(!j||!j.ok||!j.p||!nmV2on(j)){ hold(NM_FRESH); return; } let ch=false;
    ids.forEach(id=>{ const r=j.p[id]; if(nmSet(id,r&&r.nm||"")) ch=true; if(r) REC_CACHE[id]={at:Date.now(),r}; }); nmSave(); if(ch){ nmPaint(); nmRedraw(); } }).catch(()=>hold(60000)); }
// 名前が分かったあと、字の差しかえ（nmPaint）だけでは直らない所を描き直す（じゃまにならない所だけ）
function nmRedraw(){ const v=document.querySelector(".lbv.list"); if(v) lbListFill(v); lbStatus(); }
// 自分の名前を、記録係に聞く（まだ台帳になければ、重ならない名前がここで決まる）。開いたときに1回
function nmMe(){ if(!REC_URL||Date.now()-NM_ME<30000) return; NM_ME=Date.now();
  fetch(recUrl("me="+MY_ID+"&k="+MY_KEY+"&nm="+encodeURIComponent(MY_NM))).then(x=>x.json()).then(j=>{ if(!j||!j.ok||!nmV2on(j)) return;
    NM_WAIT=Date.now()+(j.wait||0); if(nmSet(MY_ID,j.nm)){ nmSave(); nmPaint(); nmRedraw(); }
    const st=SCR_KIND==="home"&&document.querySelector(".hmstage"); if(st&&!st.querySelector(".hmrk")) st.appendChild(rkBtn());   // ホームを開いている間に新しい版と分かったら、その場でランキングのボタンを足す
  }).catch(()=>{ NM_ME=0; }); }
const nmWaitTxt=ms=>{ const m=Math.max(1,Math.ceil(ms/60000)), h=Math.floor(m/60); return h?`あと${h}時間${m%60?(m%60)+"分":""}`:`あと${m}分`; };
// 名前を変える：5文字まで。ほかの人と同じ名前は使えない。24時間に1回
function nmEdit(){
  document.querySelectorAll(".lbv").forEach(v=>{ if(!v.classList.contains("got")&&!v.classList.contains("wait")) v.remove(); });
  const v=el("div","veil lbv nmv"); v.onclick=e=>{ if(e.target===v) v.remove(); };
  const box=el("div","lbbox"); box.appendChild(el("div","lbt","名前を変える"));
  const inp=document.createElement("input"); inp.className="nmin"; inp.type="text"; inp.maxLength=5; inp.value=dn(MY_ID,MY_NM); inp.setAttribute("autocomplete","off"); inp.setAttribute("autocapitalize","off"); inp.setAttribute("autocorrect","off"); inp.spellcheck=false; inp.setAttribute("enterkeyhint","done"); inp.setAttribute("aria-label","新しい名前");
  box.appendChild(inp); box.appendChild(el("div","lbnone","5文字まで（ひらがな・カタカナ・漢字・英数字）<br>ほかの人と同じ名前は使えません。変えられるのは24時間に1回"));
  const msg=el("div","nmmsg",""); box.appendChild(msg);
  const r=el("div","row"); r.style.cssText+="gap:10px;margin-top:2px"; const no=el("button","btn","やめる"); no.style.cssText+="width:110px"; no.onclick=()=>v.remove();
  const ok=el("button","btn gold","決める"); ok.style.cssText+="width:110px"; r.appendChild(no); r.appendChild(ok); box.appendChild(r); v.appendChild(box); document.body.appendChild(v); SND.se("tap");
  const say=(t,bad)=>{ msg.textContent=t; msg.classList.toggle("bad",!!bad); };
  if(NM_WAIT>Date.now()){ say("次に変えられるのは、"+nmWaitTxt(NM_WAIT-Date.now())); ok.disabled=true; inp.disabled=true; }
  let busy=false;
  const go=()=>{ if(busy||ok.disabled) return; const nm=(inp.value||"").normalize("NFKC").trim();
    if(nm===dn(MY_ID,MY_NM)){ v.remove(); return; }
    if(!okDn(nm)){ say(nm?"使えない字が入っています（5文字まで）":"名前を入れてください",1); return; }
    busy=true; ok.disabled=true; say("たしかめています…");
    fetch(REC_URL,{method:"POST",body:JSON.stringify({op:"name",id:MY_ID,k:MY_KEY,nm})}).then(x=>x.json()).then(j=>{ busy=false; ok.disabled=false;
      if(j&&j.ok&&okDn(j.nm)){ NM_WAIT=Date.now()+(j.wait||0); nmSet(MY_ID,j.nm); nmSave(); nmPaint(); nmRedraw(); v.remove(); toast(`名前を「${j.nm}」にしました`,2200); SND.se("ready"); return; }
      const w=j&&j.why;
      if(w==="wait"){ NM_WAIT=Date.now()+(j.wait||0); say("次に変えられるのは、"+nmWaitTxt(j.wait||0),1); ok.disabled=true; }
      else say(w==="used"?"その名前は、もう使われています":w==="name"?"その名前は使えません":w==="key"?"この名前は、別の画面で登録されています":"いまは変えられません。少し待って、もう一度ためしてね",1);
    }).catch(()=>{ busy=false; ok.disabled=false; say("つながりませんでした。電波のいい所で、もう一度ためしてね",1); }); };
  ok.onclick=go; inp.onkeydown=e=>{ if(e.key==="Enter"&&!e.isComposing){ e.preventDefault(); inp.blur(); go(); } };
}
// ランキング：オンラインで勝負した人を、腕前の高い順に。行を押すと、その人の戦績カード
function rkBtn(){ const b=el("button","btn hmrk",'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3.5 8.5 7.5 12 12 5.5 16.5 12l4-3.5-1.6 9.5H5.1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M5.5 20.5h13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>ランキング</span>'); b.setAttribute("aria-label","ランキング"); b.onclick=()=>rkShow(); return b; }
function rkShow(){
  document.querySelectorAll(".lbv").forEach(v=>{ if(!v.classList.contains("got")&&!v.classList.contains("wait")) v.remove(); });
  const v=el("div","veil lbv rkv"); v.onclick=e=>{ if(e.target===v) v.remove(); };
  const box=el("div","lbbox rk"); box.appendChild(el("div","lbt","ランキング"));
  const list=el("div","rklist",`<div class="rcld dots3">読み込んでいます</div>`); box.appendChild(list);
  box.appendChild(el("div","lbnone","オンラインで勝負した人が<br>腕前の順にならびます"));
  const cl=el("button","btn","とじる"); cl.style.cssText+="width:160px"; cl.onclick=()=>v.remove(); box.appendChild(cl);
  v.appendChild(box); document.body.appendChild(v); SND.se("tap");
  fetch(recUrl("rank=1&me="+MY_ID)).then(x=>x.json()).then(j=>{ if(!v.isConnected) return;
    if(!j||!j.ok||!Array.isArray(j.rank)){ list.innerHTML=`<div class="rcld">ランキングを読みこめませんでした</div>`; return; }
    const rs=j.rank.filter(x=>x&&okDn(x.nm)); if(!rs.length){ list.innerHTML=`<div class="rcld">まだ、だれも載っていません</div>`; return; }
    list.innerHTML=""; let mine=null;
    rs.forEach(x=>{ const row=el("button","lbrow rkrow"+(x.me?" me":""),`<span class="rkno">${x.no|0}</span><span class="lbnm">${x.nm}</span>`+(x.me?`<span class="lbtag">あなた</span>`:"")+`<b class="rkrt ${rateCls(x.rate)}">${fmtRate(x.rate)}</b>`);
      row.onclick=()=>recShow(null,x.me?MY_ID:null,x.nm,false,x); list.appendChild(row); if(x.me) mine=row; });
    if(mine) mine.scrollIntoView({block:"center"});
  }).catch(()=>{ if(v.isConnected) list.innerHTML=`<div class="rcld">ランキングを読みこめませんでした</div>`; });
}
// 友だち戦の結果を送る（2人とも送る。シートの側で、同じ勝負は1行にまとめる）。送れなかったら、次に開いたときに送り直す
const RECQ="fuda2-recq";
function recQ(){ try{ return JSON.parse(localStorage.getItem(RECQ)||"[]"); }catch(_){ return []; } }
function recQset(q){ try{ localStorage.setItem(RECQ,JSON.stringify(q.slice(-20))); }catch(_){} }
function recSend(o){ return fetch(REC_URL,{method:"POST",body:JSON.stringify(o)}).then(x=>x.json()).then(j=>{ if(!j) throw 0;
  recQset(recQ().filter(x=>x.key!==o.key)); if(!j.ok) throw 0; return j; }); }   // 届いたら（受け付けられなくても）送り直しの列から外す。届かなかったときだけ、次に送り直す
function recFlush(){ if(!REC_URL) return; recQ().forEach(o=>recSend(o).catch(()=>{})); }
// 送れるか：友だち戦で、相手の番号・名前・手札の星が分かっているとき（相手が古い版のときは送らない）
const recOpNm=()=>R&&ANIMALS.includes(R.opNm)?R.opNm:R&&ANIMALS.includes(R.inv)?R.inv:null;
function recCan(){ return !!(REC_URL&&R&&!R.cpu&&!R.spec&&M&&okId(R.opId)&&recOpNm()&&M.opStars); }
function recPost(){
  if(!recCan()||M.rate||M.ratePost) return;
  const I=resultInfo();
  const me={id:MY_ID,nm:MY_NM,st:I.ms,sc:I.a}, op={id:R.opId,nm:recOpNm(),st:I.os,sc:I.b};
  const o={key:`${R.room}-${M.game}-${R.seed}`,a:R.side===0?me:op,b:R.side===0?op:me};
  M.ratePost=true; recQset(recQ().filter(x=>x.key!==o.key).concat([o]));
  const m0=M;
  recSend(o).then(j=>{ const mv=j.mv&&j.mv[MY_ID], p=j.p&&j.p[MY_ID]; if(!mv||!p) return;
    REC_CACHE[MY_ID]={at:Date.now(),r:p}; if(j.p[R.opId]) REC_CACHE[R.opId]={at:Date.now(),r:j.p[R.opId]};
    m0.rate={d:mv.d,now:p.rate,kin:mv.kin&&p.best?p.best:null}; if(M===m0){ keep(); recRateDraw(); } })
  .catch(()=>{ m0.ratePost=false; if(M===m0) recRateDraw(true); });
}
// 結果画面の「腕前 +26」の行（届くまでは「…」）
function recRateHtml(q,fail){ return q?`<div class="rsrate">腕前 <b class="${rateCls(q.d)}">${fmtRate(q.d)}</b><span class="now">いま ${fmtRate(q.now)}</span></div>`+(q.kin?`<div class="rskin">大金星を更新！ <i>★</i>${q.kin[0]} で <i>★</i>${q.kin[1]} に勝った</div>`:"")
  :`<div class="rsrate">腕前 <b>${fail?"—":"…"}</b>${fail?'<span class="now">あとで送り直します</span>':""}</div>`; }
function recRateDraw(fail){ const e=document.querySelector(".veil.res .rsrt"); if(e) e.innerHTML=recRateHtml(M&&M.rate,fail); }
function recBody(r){
  const wl=(r.win||0)+(r.lose||0);   // 勝率：勝ち ÷（勝ち＋負け）。引き分けは数えない
  // どの欄も同じ形：上に小さく名前、下に大きく中身（まん中そろえ）
  return `<div class="rct"><span class="rcl">腕前</span><b class="rcv ${rateCls(r.rate)}">${fmtRate(r.rate)}</b></div>`
    +`<div class="rct"><span class="rcl">大金星</span><span class="rck${r.best?"":" none"}">${r.best?`<i>★</i>${r.best[0]} で <i>★</i>${r.best[1]} に勝った`:"まだなし"}</span></div>`
    +`<div class="rc2"><div class="rct"><span class="rcl">対戦</span><b class="rcs">${r.games||0}<small>戦</small></b></div><div class="rct"><span class="rcl">勝率</span><b class="rcs">${wl?Math.round(100*r.win/wl):"—"}<small>${wl?"%":""}</small></b></div></div>`; }
// 名前をタップ：小さな戦績カード（下に「誘う」）
function recShow(u,id,nm,canInv,pre){   // pre：ランキングの行から開いたとき（中身はもう手元にある）
  document.querySelectorAll(".lbv.rec").forEach(v=>v.remove());
  const v=el("div","veil lbv rec"); v.onclick=e=>{ if(e.target===v) v.remove(); };
  const box=el("div","lbbox rc"); box.appendChild(el("div","rcnm",pre?nm:dnH(id,nm)));
  const body=el("div","rcbody",`<div class="rcld dots3">読み込んでいます</div>`); box.appendChild(body);
  const r=el("div","row"); r.style.cssText+="gap:10px;margin-top:4px";
  if(canInv){ const go=el("button","btn gold","誘う"); go.style.cssText+="width:110px"; go.onclick=()=>{ v.remove(); lbInvite(u,nm); }; r.appendChild(go); }
  if(!pre&&id===MY_ID&&NM_V2){ const rk=el("button","btn","ランキング"); rk.style.cssText+="width:110px;padding-left:4px;padding-right:4px;white-space:nowrap"; rk.onclick=()=>{ v.remove(); rkShow(); }; r.appendChild(rk); }   // 自分のカードから、ランキングへ
  const cl=el("button","btn","とじる"); cl.style.cssText+="width:110px"; cl.onclick=()=>v.remove(); r.appendChild(cl); box.appendChild(r);
  v.appendChild(box); document.body.appendChild(v); SND.se("tap");
  if(pre){ body.innerHTML=recBody(pre); return; }
  recGet(id).then(rc=>{ if(v.isConnected) body.innerHTML=rc?recBody(rc):`<div class="rcld">戦績を読みこめませんでした</div>`; });
}
// 誘う：返事を2分まで待つ（相手がほかのアプリを見ていても、戻ったときに届く。自分がほかのアプリへ行っても、お誘いはそのまま）
function lbInvite(u,nm){
  if(LB.inv) return; SND.se("tap"); const p=LB.people[u];
  if(LB.got&&(LB.got.u===u||(p&&p.id&&p.id===LB.got.id))){ const g0=LB.got; lbGotEnd(); document.querySelectorAll(".lbv").forEach(v=>v.remove()); lbAccept(g0); return; }   // その人から、もうお誘いが届いている：それを受ける（誘い合いにしない）
  const g=LB.inv={to:u,tid:p&&p.id||null,nm,room:code6(),at:Date.now()};
  lbPostSure("inv",{to:u,tid:g.tid,nm:MY_NM,room:g.room,id:MY_ID}).then(ok=>{ if(!ok&&LB.inv===g) lbInvEnd(capNow()?null:"送れなかった。少し待って、もう一度誘ってね"); });   // 送れなかったら、すぐ知らせる（1日の上限のときは、そちらの知らせだけ）
  lbInvVeil(g);
}
function lbInvVeil(g){
  document.querySelectorAll(".lbv").forEach(v=>v.remove());
  const v=el("div","veil lbv wait"), box=el("div","lbbox");
  box.appendChild(el("div","lbt",`${dnH(g.tid,g.nm)}さんを誘っています`)); box.appendChild(el("div","st dots3 lbws","返事を待っている"));
  const no=el("button","btn","やめる"); no.style.cssText+="width:160px"; no.onclick=()=>{ if(LB.inv===g){ lbPost("cancel",{to:g.to,tid:g.tid,room:g.room}); LB.inv=null; } v.remove(); }; box.appendChild(no);
  v.appendChild(box); document.body.appendChild(v); lbStatus();
}
// 誘っている途中に、画面が読み直された（ほかのアプリにいる間に、スマホがページを捨てた）：出していたお誘いを覚えておいて、開き直した画面で続きから（返事も受け取れる）
const INV_KEY="fuda2-inv";
function lbInvSave(){ try{ if(LB.inv) sessionStorage.setItem(INV_KEY,JSON.stringify(LB.inv)); else sessionStorage.removeItem(INV_KEY); }catch(_){} }
document.addEventListener("visibilitychange",()=>{ if(document.hidden) lbInvSave(); else try{ sessionStorage.removeItem(INV_KEY); }catch(_){} }); window.addEventListener("pagehide",lbInvSave);   // 覚えるのは、画面を離れている間だけ（戻ってきたら消す。読み直されたときだけ、開き直した画面が拾う）
function lbInvRestore(){ let g=null; try{ g=JSON.parse(sessionStorage.getItem(INV_KEY)); sessionStorage.removeItem(INV_KEY); }catch(_){}
  if(!g||R||LB.inv||!g.room||!ANIMALS.includes(g.nm)||Date.now()-g.at>INV_LIFE-5000) return;
  LB.inv={to:g.to,tid:okId(g.tid)?g.tid:null,nm:g.nm,room:g.room,at:g.at}; lbInvVeil(LB.inv); lbInvResend(LB.inv.to); }
// 誘っている相手が、開いた・戻ってきた：同じお誘いを、もう一度送る（相手の側で、同じお誘いは1つにまとめる）
function lbInvResend(u){ const g=LB.inv; if(!g) return; g.to=u; lbPost("inv",{to:u,tid:g.tid,nm:MY_NM,room:g.room,id:MY_ID}); }
// 2分たっても返事がない：取り消す（ほかのアプリから戻った直後は、取りこぼした返事が届くのを少し待ってから）
function lbInvCheck(){ const g=LB.inv; if(!g||document.hidden||Date.now()-LB.vis<3000) return;
  if(Date.now()-g.at>INV_LIFE){ lbPost("cancel",{to:g.to,tid:g.tid,room:g.room}); lbInvEnd("返事がなかった"); } }
function lbInvEnd(t){ LB.inv=null; document.querySelectorAll(".lbv.wait").forEach(v=>v.remove()); if(t) toast(t); }
// お誘いへの返事（受ける／断る）。受けるは確かに送る
function lbAns(g,ok,late){ LB.done.add(g.room); const x={to:g.u,ok:ok?1:0,room:g.room,id:MY_ID}; if(late) x.late=1; return ok?lbPostSure("ans",x):lbPost("ans",x); }   // late：気づかないまま時間切れ（断ったのとは、ちがう言葉で伝える）
// お誘いを受ける：返事を確かに送って、その部屋へ
function lbAccept(g){
  const p0=lbAns(g,1);
  if(R&&(R.cpu||R.spec)){ lbJump(g.room,false,g.nm,p0); return; } if(inRoom()){ lbJump(g.room,false,g.nm,Promise.all([p0,roomBye()])); return; }   // 友だちの卓から：相手に「離れた」と知らせてから
  newRoom(g.room,false,null,g.nm); const r0=R; p0.then(sent=>{ if(!sent&&R===r0&&!R.peer){ if(!capNow()) toast("返事を送れなかった。もう一度誘ってもらってね",2600); setTimeout(()=>{ if(R===r0&&!R.peer) home(); },1600); } });
}
// 届いたお誘い：受ける／断る（30秒で消える）
function lbGotShow(){
  const g=LB.got; if(!g) return;
  if(!g.shown&&Date.now()-Math.max(LB.t0,LB.vis)<2500){ g.shown=1; setTimeout(()=>{ if(LB.got===g) lbGotShow(); },900); return; }   // 開いた直後・戻った直後は、取りこぼした知らせ（取り消し・返事ずみ）がまとめて届くので、少し待ってから出す
  g.shown=1; document.querySelectorAll(".lbv.got").forEach(v=>v.remove());
  const v=el("div","veil lbv got"), box=el("div","lbbox");
  box.appendChild(el("div","lbt big2",`${dnH(g.id,g.nm)}さんから<br>お誘い！`)); box.appendChild(el("div","st","札の卓で勝負しよう")); box.appendChild(el("div","lbnone lbgn",""));
  if(R&&R.cpu) box.appendChild(el("div","lbnone","受けると、CPUとの勝負はやめになります"));
  else if(inRoom()) box.appendChild(el("div","lbnone",`受けると、${opSan()}との卓を離れます`));
  else if(R&&R.room&&!R.peer) box.appendChild(el("div","lbnone","受けると、いまの部屋はやめになります"));
  const row=el("div","row"); row.style.cssText+="gap:10px";
  const no=el("button","btn","断る"); no.style.cssText+="width:110px"; no.onclick=()=>{ lbAns(g,0); lbGotEnd(); };
  const ok=el("button","btn gold","受ける"); ok.style.cssText+="width:110px"; ok.onclick=()=>{ LB.got=null; SND.se("tap"); lbAccept(g); };
  row.appendChild(no); row.appendChild(ok); box.appendChild(row); v.appendChild(box);
  document.body.appendChild(v);
  SND.se("stamp"); try{ navigator.vibrate&&navigator.vibrate(200); }catch(_){}
  setTimeout(()=>{ if(LB.got===g){ lbAns(g,0,1); lbGotEnd(); } },GOT_WAIT); lbStatus();
}
function lbGotEnd(t){ LB.got=null; document.querySelectorAll(".lbv.got").forEach(v=>v.remove()); if(t) toast(t); }
// CPUと勝負中に誘い合ったとき：画面を読み直して、その部屋から始める（CPUの演出・考え中を残さないため）。受ける側は「受ける」の知らせが届いてから
function lbJump(room,host,nm,sent){
  const go=()=>{ location.href=location.pathname+"?"+(host?"h=":"r=")+room+"&w="+encodeURIComponent(nm)+(LOCAL?"&local=1":""); };
  let done=false; const once=()=>{ if(!done){ done=true; go(); } };
  Promise.resolve(sent).then(once,once); setTimeout(once,8000);   // 返事が届いたら、すぐ進む。電波が悪いときは、8秒まで待つ（送り終わる前に読み直すと、返事が届かない）
}
// 友だちの卓を離れることを、相手（と観ている人）に知らせる
function roomBye(){ if(!NET||!inRoom()) return null; const p=NET.send({r:R.room,u:ME_ID,n:++SEQ,t:"bye",sd:R.side,id:MY_ID}); if(WNET&&wCount()) wPost("end"); return p; }
const opSan=()=>{ const n=opName(); return n==="相手"?n:n+"さん"; };
// 相手がいなくなった（2分ほど見えない）：知らせを出して、待つかホームに戻るかを選べるように。戻ってきたら、知らせを消す
function opCheck(){
  if(!inRoom()){ lbSync(); return; }
  const live=opLive();
  if(!live&&!R.goneShown){ R.goneShown=true; opGoneShow(); }
  else if(live&&R.goneShown){ R.goneShown=false; document.querySelectorAll(".lbv.opgone").forEach(v=>v.remove()); toast(`${opSan()}が戻ってきた`); }
  lbSync();
}
function opGoneShow(){
  document.querySelectorAll(".lbv.opgone").forEach(v=>v.remove());
  const v=el("div","veil lbv opgone"), box=el("div","lbbox");
  box.appendChild(el("div","lbt",`${opSan()}が<br>いなくなったみたい`)); box.appendChild(el("div","st","戻ってくるまで待つこともできます"));
  const row=el("div","row"); row.style.cssText+="gap:10px";
  const wt=el("button","btn","待つ"); wt.style.cssText+="width:110px"; wt.onclick=()=>{ SND.se("tap"); v.remove(); };
  const hm=el("button","btn gold","ホームへ"); hm.style.cssText+="width:110px"; hm.onclick=()=>{ SND.se("tap"); v.remove(); home(); };
  row.appendChild(wt); row.appendChild(hm); box.appendChild(row); v.appendChild(box); document.body.appendChild(v);
}
// 「〇〇さんが来た」：画面の上に、少しだけ出す（勝負のじゃまをしない）
function lbNote(t){ const e=el("div","lbnote",`<i class="lbdot"></i>${t}`); document.body.appendChild(e); setTimeout(()=>e.remove(),3200); }
// 誘い合ったあと、部屋がつながるまで（合言葉は出さない）
function lbLinking(){
  const s=screen("link"); const box=el("div","lobby");
  box.appendChild(el("div","lbt",`${dn(nmByWire(R.inv),R.inv)}さんと`)); box.appendChild(el("div","st dots3","つないでいる")); box.appendChild(el("div","hmnote lkst",""));   // 相手がほかのアプリを見ているときは、その1行
  const bk=el("button","btn","やめる"); bk.style.cssText+="width:230px"; bk.onclick=home; box.appendChild(bk);
  s.appendChild(box); lbStatus();
  const r0=R; setTimeout(()=>{ if(R===r0&&!R.peer){ toast("つながらなかった"); setTimeout(()=>{ if(R===r0&&!R.peer) home(); },1300); } },LINK_WAIT);   // 相手が戻ってくるのを90秒まで待つ。来ないまま（すれ違い）なら、入口に戻る
}
// ---------- 観戦：対戦中の2人（CPUとの勝負も）を、3人目が見る ----------
// 通り道：部屋ごとの「W＋合言葉」（CPUとの勝負は、そのための合言葉）。観る人がいるときだけ、手や手札を流す
// 観る人 → watch（来た・60秒ごと）・unwatch・cheer（見てるよ／すごい）。対戦する人 → snap（手札・これまでの手）・wmv（置いた手）・phase（次の勝負を配った）・end（やめた）
let WNET=null, WCODE=null, WATCH={}, S=null, ST2=null;
const W_LIVE=130000, CHEERS=["見てるよ","すごい！"];
function wPost(t,extra={}){ if(WNET) return WNET.send({r:"W"+WCODE,u:ME_ID,n:++SEQ,t,at:Date.now(),...extra}); }
function wOpen(code){ if(WNET&&WCODE===code) return; wClose(); WCODE=code; WATCH={}; WNET=connect("W"+code,R&&R.spec?wMsgSpec:wMsgPlayer,"30s",true); }
function wClose(){ if(WNET){ if(R&&R.spec) wPost("unwatch"); WNET.close(); } WNET=null; WCODE=null; WATCH={}; }
function wCount(){ const now=Date.now(); let k=0; for(const [u,t] of Object.entries(WATCH)) if(now-t<W_LIVE) k++; else delete WATCH[u]; return k; }
function wCntDraw(){ const n=wCount(); let e=document.querySelector(".opbar .wcnt"); const o=document.querySelector(".opbar .opn");
  if(!o) return; if(!n){ if(e) e.remove(); return; } if(!e){ e=el("span","wcnt"); o.appendChild(e); } e.textContent=`観戦 ${n}人`; }
// 対戦する人：今の勝負のようす（自分の手札と、これまでの手）。CPUとの勝負は、CPUの手札も
function wSnap(){ if(!M||!M.G||!M.jk||!M.jk.done) { if(M) wPost("phase",{g:M.game}); return; }
  wPost("snap",{v:APP_VER,g:M.game,seed:R.seed,first:R.first,side:R.side,hand:M.mine,ohand:R.cpu?M.cpuAll:null,log:M.log,nm:MY_NM,onm:R.cpu?"CPU（"+CPU_LV[R.lv]+"）":null}); }
function wMsgPlayer(m){
  if(m.t==="watch"||m.t==="still"){ const fresh=!WATCH[m.u]||Date.now()-WATCH[m.u]>W_LIVE; WATCH[m.u]=Date.now(); wCntDraw(); if(m.t==="watch"||fresh) wSnap(); return; }
  if(m.t==="unwatch"){ delete WATCH[m.u]; wCntDraw(); return; }
  if(m.t==="cheer"&&CHEERS[m.s]!==undefined&&Math.abs(Date.now()-(m.at||0))<20000){ WATCH[m.u]=Date.now(); wCntDraw(); cheerShow(m.s,m.nm); return; }
}
// 観る人
function watchStart(w){
  leave(); document.querySelectorAll(".lbv").forEach(v=>v.remove());
  R={spec:true,side:0,room:null,cpu:false,first:0,seed:0,w}; M=null;
  S={game:-1,seed:0,first:0,hands:[null,null],nm:["",""],log:[],cheer:0,last:0};
  wOpen(w); wPost("watch"); ST2=setInterval(()=>wPost("still"),60000); lbHere(); specWait("観戦の準備をしています");
}
function specStop(){ clearInterval(ST2); ST2=null; S=null; }
function specWait(t){ const s=screen("spec"); const box=el("div","lobby"); box.appendChild(el("div","lbt big2 dots3",t));
  const bk=el("button","btn","やめる"); bk.style.cssText+="width:230px"; bk.onclick=home; box.appendChild(bk); s.appendChild(box); }
function wMsgSpec(m){
  if(!R||!R.spec||!S) return;
  if(m.t==="snap"){ if(m.v!==APP_VER){ if(!M) specWait(verNum(m.v)>verNum(APP_VER)?"新しい版が出ています。読み直すと観られます":"前の版の札の卓なので、観られません"); return; } if(m.g<S.game) return;
    if(m.g>S.game){ S.game=m.g; S.hands=[null,null]; S.nm=["",""]; S.log=[]; M=null; S.cheer=0; }
    S.seed=m.seed; S.first=m.first; const sd=m.side===1?1:0;
    if(Array.isArray(m.hand)&&m.hand.length===5&&m.hand.every(c=>CARDS[c])) S.hands[sd]=m.hand.slice();
    if(Array.isArray(m.ohand)&&m.ohand.length===5&&m.ohand.every(c=>CARDS[c])) S.hands[1-sd]=m.ohand.slice();
    if(ANIMALS.includes(m.nm)) S.nm[sd]=m.nm; if(m.onm&&/^CPU（.{2,3}）$/.test(m.onm)) S.nm[1-sd]=m.onm;
    if(Array.isArray(m.log)&&m.log.length>S.log.length) S.log=m.log.map(e=>e.slice());
    if(!M) specBuild(); return; }
  if(m.t==="wmv"){ if(!M||m.g!==S.game||!Array.isArray(m.e)) return;
    const have=M.log.length+M.q.length; if(m.k<have) return; if(m.k>have){ M=null; S.log=[]; specWait("追いついています"); wPost("watch"); return; }   // 手を取りこぼした：今のようすを、もらい直す
    M.q.push(m.e); specPump(); return; }
  if(m.t==="phase"){ if(m.g>S.game){ S.game=m.g; S.hands=[null,null]; S.log=[]; M=null; S.cheer=0; specWait("次の勝負の支度をしています"); } return; }
  if(m.t==="cheer"&&CHEERS[m.s]!==undefined&&Math.abs(Date.now()-(m.at||0))<20000){ cheerShow(m.s,m.nm); return; }
  if(m.t==="end"){ toast("対戦が終わった"); setTimeout(()=>{ if(R&&R.spec) home(); },1500); }
}
// 手札が2人分そろったら、これまでの手を並べ直して、今の盤を作る（博打の目も、同じ順に同じ目が出る）
function specBuild(){
  if(!S.hands[0]||!S.hands[1]) return; window.RULE_RNG=mulberry(S.seed);
  const G={b:Array(9).fill(null),h:[S.hands[0].slice(),S.hands[1].slice()],lost:[0,0]};
  for(const [sd,hi,cid,cell,bar] of S.log){ if(G.h[sd][hi]!==cid) { wPost("watch"); return; } play(G,sd,hi,cell,null,true,typeof bar==="number"?bar:null); }
  for(const i of [0,1]) if(!S.nm[i]) S.nm[i]=i===0?"先に部屋を作った人":"相手";
  R.first=S.first;
  M={game:S.game,G,turn:S.log.length?1-S.log[S.log.length-1][0]:S.first,busy:false,over:G.b.every(x=>x),log:S.log.slice(),k:S.log.length,jk:{done:true},nm:S.nm.map(x=>dn(nmByWire(x),x)),q:[]};
  drawMatch();
}
function specPump(){ if(!M||M.busy||!M.q.length) return; const [sd,hi,cid,cell,bar]=M.q.shift();
  if(M.G.h[sd][hi]!==cid){ M=null; S.log=[]; specWait("追いついています"); wPost("watch"); return; }
  M.busy=true; M.log.push([sd,hi,cid,cell,bar]); const ev=[], pre=M.G.b; play(M.G,sd,hi,cell,ev,true,typeof bar==="number"?bar:null);
  animate(ev,()=>bravo(ev,sd,()=>{ if(!M) return; M.busy=false; M.turn=1-sd; M.over=M.G.b.every(x=>x); drawMatch(); specPump(); }),pre); }
function specTurn(G){ if(M.over){ const a=score(G,0), b=score(G,1); return a===b?`引き分け ${a} 対 ${b}`:`${M.nm[a>b?0:1]}の勝ち ${Math.max(a,b)} 対 ${Math.min(a,b)}`; }
  return `${M.nm[M.turn]}の番`; }
// 観る人だけの「見てるよ」「すごい！」：対戦のじゃまにならないよう、盤の横に小さく浮かんで消える（2秒に1回、1勝負に20回まで）
function cheerBtns(){ const w=el("div","cheers"); CHEERS.forEach((t,i)=>{ const b=el("button","btn cheer",t); b.onclick=()=>{
    const now=Date.now(); if(now-S.last<2000||S.cheer>=20) return; S.last=now; S.cheer++; wPost("cheer",{s:i,nm:MY_NM}); cheerShow(i,MY_NM,MY_ID); SND.se("tap"); }; w.appendChild(b); }); return w; }
function cheerShow(i,nm,id){ const e=el("div","cheerfx"+(i?" wow":""),`<b>${CHEERS[i]}</b>${ANIMALS.includes(nm)?`<small>${dn(id||nmByWire(nm),nm)}</small>`:""}`);
  e.style.right=(10+Math.random()*26)+"px"; document.body.appendChild(e); setTimeout(()=>e.remove(),2600); }
// ---------- CPUと勝負（つながずに、この端末だけで） ----------
const CPU_LV=["よわい","ふつう","つよい"];
function cpuStart(lv){
  if(NET){ NET.close(); NET=null; }
  R={room:null,host:true,side:0,peer:true,game:0,again:[false,false],first:0,seed:0,cpu:true,lv,wroom:code6()};
  wClose(); wOpen(R.wroom); lbOpen();   // CPUと勝負している間も、ロビーにはいる（友だちが来たら知らせ、誘い合える）
  history.replaceState(null,"",location.pathname+(LOCAL?"?local=1":""));
  startGame();
}
// CPUの手札：星の合計が少ないときは、引き直す（よわいは気まぐれ）
function cpuDeal(){ const sum=h=>h.reduce((a,c)=>a+CARDS[c].r,0); let h=deal5(), rd=false;
  if(R.lv===0?Math.random()<0.3:sum(h)<14){ h=deal5(); rd=true; } return {h,rd}; }
// あなたの手札は見えないので、残りの枚数だけ分かったつもりで、でたらめな手札を何通りか考えて読む（つよいは cpuMoveStrong）
// あなたの手札を想像する（覗き見で見えた札が、まだ手札にあれば、それは必ず入れる）
function cpuHands(pool,m,n){ const kn=(M.cpuPeek||[]).filter(([i,c])=>M.G.h[0][i]===c).map(([,c])=>c).slice(0,m), out=[];
  for(let k=0;k<n;k++){ const p=pool.filter(x=>!kn.includes(x)), h=kn.slice(); while(h.length<m) h.push(p.splice(Math.floor(Math.random()*p.length),1)[0]); out.push(h); } return out; }
function cpuMove(){
  if(R.lv===2) return cpuMoveStrong();
  const depth=R.lv+1, mine=M.cpu, G={b:M.G.b,h:[M.G.h[0],mine],lost:M.G.lost,bar:M.G.bar};
  const ms=moves(G,1); if(R.lv===0&&Math.random()<0.35) return ms[Math.floor(Math.random()*ms.length)];
  const m=M.G.h[0].filter(x=>x).length, hands=cpuHands(ALL,m,depth>1?3:1);
  let best=ms[0],bv=-1e9;
  for(const [i,c] of ms){ let v=0; for(const h of hands){ const g={b:G.b,h:[h,mine],lost:G.lost,bar:G.bar}; play(g,1,i,c,null); v+=search(g,0,depth-1,-1e9,1e9); } v=v/hands.length+Math.random()*(R.lv===0?3:0.6); if(v>bv){ bv=v; best=[i,c]; } }
  return best;
}
// つよい：終盤（空きマスが5つ以下）は最後まで読み切る。あなたの手札は、見えている札（盤の札・CPUの手札）を除いて8通り想像する
// 読み切れない先は「取った枚数」と「むき出しの辺が、ふつうの札に負ける見込み」で見る（鉄壁の盾の辺は取られない。不屈は半分）
const CPU_NB=[[-1,0,0],[0,1,1],[1,0,2],[0,-1,3]];
let CPU_BEAT=null;
function cpuBeat(){ if(CPU_BEAT) return CPU_BEAT; const S=[]; for(const k of ALL) for(const v of CARDS[k].n) S.push(v); CPU_BEAT=[]; for(let n=0;n<=12;n++) CPU_BEAT[n]=S.filter(v=>v>n).length/S.length; return CPU_BEAT; }
function cpuEval(G){ const B=cpuBeat(); let v=(cnt(G,1)-cnt(G,0))*10;
  G.b.forEach((c,i)=>{ if(!c) return; const y=Math.floor(i/3),x=i%3; let safe=1;
    for(const [dy,dx,mi] of CPU_NB){ const ny=y+dy,nx=x+dx; if(ny<0||ny>2||nx<0||nx>2||G.b[ny*3+nx]) continue; if(c.w&&c.w.includes(mi)) continue; safe*=1-B[Math.max(0,Math.min(12,c.n[mi]))]; }
    const risk=(1-safe)*(c.g?0.5:1)*5; v+= c.o===1? -risk : risk; });
  return v; }
function cpuMM(G,turn,d,a,b){
  if(G.b.every(x=>x)) return (score(G,1)-score(G,0))*100;
  if(d===0) return cpuEval(G);
  const ms=moves(G,turn); if(!ms.length) return cpuEval(G);
  let v=turn===1?-1e9:1e9;
  for(const [i,c] of ms){ const g={b:G.b,h:[G.h[0],G.h[1]],lost:G.lost,bar:G.bar}; play(g,turn,i,c,null); const x=cpuMM(g,1-turn,d-1,a,b);
    if(turn===1){ v=Math.max(v,x); a=Math.max(a,v); } else { v=Math.min(v,x); b=Math.min(b,v); } if(a>=b) break; }
  return v; }
function cpuMoveStrong(){
  const mine=M.cpu, G={b:M.G.b,h:[M.G.h[0],mine],lost:M.G.lost,bar:M.G.bar}, ms=moves(G,1);
  const m=M.G.h[0].filter(x=>x).length, empt=G.b.filter(x=>!x).length, depth=empt<=5?empt:3;
  const ex=new Set([...mine.filter(x=>x),...G.b.filter(x=>x).map(c=>c.cid)]), pool=ALL.filter(k=>!ex.has(k)), hands=[];
  hands.push(...cpuHands(pool,m,8));
  let best=ms[0],bv=-1e9;
  for(const [i,c] of ms){ let v=0; for(const h of hands){ const g={b:G.b,h:[h,mine],lost:G.lost,bar:G.bar}; play(g,1,i,c,null); v+=cpuMM(g,0,depth-1,-1e9,1e9); }
    v=v/hands.length+Math.random()*0.3; if(v>bv){ bv=v; best=[i,c]; } }
  return best;
}
function waitRoom(){
  if(R.inv) return lbLinking();
  const s=screen("wait"); const box=el("div","lobby");
  box.appendChild(el("div","lbt big2 dots3","友だちを待っています"));
  box.appendChild(el("div","hmnote","友だちがリンクを開くと、そのまま始まります"));
  const sh=el("button","btn gold","もう一度送る"); sh.style.cssText+="width:230px;font-size:18px"; sh.onclick=()=>shareLink(R.room); box.appendChild(sh);
  const bk=el("button","btn","やめる"); bk.style.cssText+="width:230px"; bk.onclick=home; box.appendChild(bk);
  s.appendChild(box);
}
// リンクを開いた友だち：部屋につなぐ（25秒つながらなければ、見つからなかったことにしてタイトルへ）
function joining(){
  if(R.inv) return lbLinking();
  const s=screen("join"); const box=el("div","lobby");
  box.appendChild(el("div","lbt big2 dots3","つないでいます"));
  const bk=el("button","btn","やめる"); bk.style.cssText+="width:230px"; bk.onclick=lobby; box.appendChild(bk);
  s.appendChild(box);
  const r0=R; setTimeout(()=>{ if(R===r0&&!R.peer){ toast("部屋が見つからなかった"); setTimeout(()=>{ if(R===r0&&!R.peer) lobby(); },1300); } },25000);
}

// リンクを開いた友だち：誘った人がCPUとの勝負などをしていて、「勝負する」か「あとで」を選んでいる間
function joinHold(){
  const s=screen("join"); const box=el("div","lobby");
  box.appendChild(el("div","lbt big2 dots3","相手の準備を待っています"));
  const bk=el("button","btn","やめる"); bk.style.cssText+="width:230px"; bk.onclick=lobby; box.appendChild(bk);
  s.appendChild(box);
}

// ---------- 画面：手札を配る（引き直しは1回） ----------
// CPUの手札の支度：引き直すなら、その様子を見せてから「支度できた」に
function cpuReady(rd){ const m0=M, ok=()=>M===m0&&!M.G;
  const done=()=>{ if(!ok()) return; M.opReady=true; if(M.meReady) goMatch(); else drawDeal(); };
  if(!rd){ setTimeout(done,700+Math.random()*500); return; }
  setTimeout(()=>{ if(!ok()) return; opRedraw(); setTimeout(done,900+Math.random()*500); },900+Math.random()*700); }
function opRedraw(){ if(M.opRedrawn) return; M.opRedrawn=true; M.opAnim=true; keep(); SND.se("deal"); if(!M.G) drawDeal(); }
function beginDeal(seed,first,game){
  R.seed=seed; R.first=first; R.game=game; R.again=[false,false];
  M={game,mine:deal5(),redrawn:false,meReady:false,opReady:false,G:null,turn:-1,sel:null,busy:true,inbox:{},k:0,over:false,log:[]};
  if(R.cpu){ const d=cpuDeal(); M.cpu=d.h; M.cpuAll=M.cpu.slice(); cpuReady(d.rd); }
  M.fresh=true; M.opFresh=true; stClear(); SND.bgm("lobby"); keep();
  if(!R.cpu&&game===1) vsShow(); else { SND.se("deal"); drawDeal(); }   // 友だち戦の1戦目：配る前に、顔合わせ（名前と腕前）
  if(wCount()) wPost("phase",{g:game});
}
// ---------- 開戦前の顔合わせ（友だち戦の1戦目だけ）：上に相手・まん中にVS・下に自分。名前と腕前だけ ----------
// 約2秒（タップで飛ばせる）。そのあと、いつもの「札を配る」。見せるだけで、勝負の知らせ・決まりには触らない
// 腕前は記録係から：相手とつながったらすぐ取りに行く。間に合わなければ「…」で出して、届いたら数字にする（少しだけ待つ。勝負は待たせない）
let VSQ=null, VSM=null, VST=0;   // VSQ：取りに行った腕前 {room,op,r:{番号:腕前},fail}／VSM：顔合わせを出している勝負（M）
function vsFetch(){
  if(!REC_URL||!R||R.cpu||R.spec||!okId(R.opDev)||(VSQ&&VSQ.room===R.room&&VSQ.op===R.opDev)) return;
  const q=VSQ={room:R.room,op:R.opDev,r:null,fail:false};
  fetch(recUrl("ids="+MY_ID+","+q.op)).then(x=>x.json()).then(j=>{ if(!(j&&j.ok&&j.p)) throw 0; q.r={}; [MY_ID,q.op].forEach(id=>{ const p=j.p[id]; q.r[id]=p?Math.round(p.rate||0):0; }); q.at=Date.now(); vsPaint(); }).catch(()=>{ q.fail=true; vsPaint(); });
}
function vsShow(){
  vsFetch(); if(VSQ&&VSQ.room!==R.room) VSQ=null; VSM=M; const m0=M, t0=Date.now();
  const s=screen("vs"); s.classList.add("vs0"); s.onclick=()=>vsEnd(m0);
  const w=ANIMALS.includes(R.opNm)?R.opNm:ANIMALS.includes(R.inv)?R.inv:null, oid=R.opId||R.opDev;
  const blk=(cls,nmH,id)=>{ const b=el("div","vsp "+cls); b.appendChild(el("div","vsn",nmH)); if(REC_URL&&okId(oid)){ const r=el("div","rsrate vsr"); r.dataset.id=id; b.appendChild(r); } return b; };
  s.appendChild(blk("op",w&&okId(oid)?dnH(oid,w):opName(),oid));
  s.appendChild(el("div","vsx","VS"));
  s.appendChild(blk("me",dnH(MY_ID,MY_NM),MY_ID));
  vsPaint(); setTimeout(()=>{ if(VSM===m0) SND.se("drum"); },560);   // VS が落ちた瞬間に、太鼓
  // 2.2秒で終わり。腕前がまだ届いていなければ、届いて少し見えるまで（長くても3.6秒）
  const tick=()=>{ if(VSM!==m0) return; const e=Date.now()-t0, q=VSQ, got=!REC_URL||!q||q.fail||(q.r&&q.at);
    if(e>=3600||(e>=2200&&got&&(!q||!q.at||Date.now()-q.at>=800))) vsEnd(m0); else VST=setTimeout(tick,100); };
  clearTimeout(VST); VST=setTimeout(tick,2200);
}
function vsPaint(){ document.querySelectorAll(".vs0 .vsr").forEach(e=>{ const q=VSQ, v=q&&q.r?q.r[e.dataset.id]:undefined;
  const h=v!==undefined?`腕前 <b class="${rateCls(v)}">${fmtRate(v)}</b>`:q&&q.fail?"":"腕前 <b>…</b>";
  if(e.innerHTML!==h){ e.innerHTML=h; if(v!==undefined) e.classList.add("pop"); } }); }
function vsEnd(m0){ if(VSM!==m0) return; VSM=null; clearTimeout(VST); if(!M||M!==m0) return; SND.se("deal"); drawDeal(); }
function drawDeal(){
  if(VSM&&VSM===M) return;   // 顔合わせの途中
  const s=screen("deal");
  const bar=el("div","bar"), lt=el("div",""); lt.style.cssText="display:flex;align-items:center;gap:12px"; lt.appendChild(el("div","title","手札")); lt.appendChild(tutBtn()); bar.appendChild(lt); const x=el("button","btn back","✕"); x.onclick=()=>{ if(confirm("卓を離れる？")) home(); }; const rt=el("div",""); rt.style.cssText="display:flex;gap:8px"; rt.appendChild(sndBtn()); rt.appendChild(x); bar.appendChild(rt); s.appendChild(bar);
  // 札の大きさ：横は3枚、縦は2人分の2段ずつが、ボタンまでに収まる大きさ
  const W=Math.min(440,$app.clientWidth)-40, H=$app.clientHeight||innerHeight;
  const cw=Math.max(56,Math.min(104,Math.floor((W-24)/3),Math.floor((H-300)/4/1.3))), ch=Math.round(cw*1.3);
  const op=el("div","panel op"); const oh=el("div","phead"); oh.appendChild(el("div","",opName()+"の手札")); oh.appendChild(el("div","",M.opReady?"支度できた":M.opRedrawn?"引き直した":"考えている")); op.appendChild(oh);
  const ohand=el("div","hand5 op"); ohand.style.cssText=`max-width:${cw*3+24}px;margin:0 auto`;   // 自分の手札の、上下さかさまの並び（2枚・3枚）。伏せたまま
  const backs=[]; for(let i=0;i<5;i++){ const b=backEl(cw,ch); if(M.opFresh&&!M.opAnim){ b.classList.add("opin"); b.style.animationDelay=(i*70)+"ms"; } backs.push(b); ohand.appendChild(b); }
  if(M.opAnim){ M.opAnim=false;   // 相手が引き直した：5枚が捨てられて、新しい5枚が伏せたまま配られる
    backs.forEach((b,i)=>{ b.classList.add("opout"); b.style.animationDelay=(i*40)+"ms"; });
    setTimeout(()=>backs.forEach((b,i)=>{ b.classList.remove("opout"); void b.offsetWidth; b.classList.add("opin"); b.style.animationDelay=(i*70)+"ms"; }),520); }
  M.opFresh=false; op.appendChild(ohand); s.appendChild(op);
  const mid=el("div","vsmid"); mid.style.cssText+="flex:0 0 auto;padding:0"; mid.innerHTML=`<div class="vs">VS</div>`; s.appendChild(mid); if(R.cpu&&LB.net){ const pl=lbPill(); pl.classList.add("sm","side"); mid.appendChild(pl); }   // CPUと勝負：VSの右に「オンライン」（高さを増やさない）
  const me=el("div","panel me"); const mh=el("div","phead"); mh.appendChild(el("div","","あなたの手札")); mh.appendChild(el("div","lbl",`★${M.mine.reduce((a,c)=>a+CARDS[c].r,0)}`)); me.appendChild(mh);
  const hand=el("div","hand5"); hand.style.cssText=`max-width:${cw*3+24}px;margin:0 auto`;   // 大きく、3枚と2枚の2段で
  const top=Math.max(...M.mine.map(c=>CARDS[c].r));   // 金と虹がいっしょなら、揺れるのは虹だけ（音も虹）
  M.mine.forEach((cid,i)=>{ const c=cardEl(cid,"me",cw,ch); c.onclick=()=>{ if(!EAT) detail(cid); }; if(M.fresh){ c.classList.add("flip"); if(CARDS[cid].r>=5&&CARDS[cid].r===top) c.classList.add("rattle"); } hand.appendChild(c); });
  if(M.fresh&&top>=5) setTimeout(()=>SND.se(top>=6?"rare6":"rare5"),450);   // 金・虹が出たら、めくれ終わりにピコリン（札は小さくコトコト揺れる）
  M.fresh=false;
  me.appendChild(hand); s.appendChild(me);
  const btns=el("div","row"); btns.style.cssText+="gap:10px;margin-top:auto;padding-bottom:6px";
  if(!M.meReady){
    const rd=el("button","btn"+(M.redrawn?" dim":""),M.redrawn?"引き直した":"引き直す"); rd.style.cssText+="width:150px";
    rd.onclick=()=>{ if(M.redrawn) return; M.redrawn=true; M.mine=deal5(); M.fresh=true; SND.se("deal"); post("redraw",{game:M.game}); keep(); drawDeal(); };   // 相手の画面にも、引き直したことを見せる
    const ok=el("button","btn gold","これで勝負"); ok.style.cssText+="width:150px";
    ok.onclick=()=>{ SND.se("ready"); M.meReady=true; post("ready",{game:M.game,st:handStars(M.mine),id:MY_ID}); keep(); if(M.opReady) goMatch(); else drawDeal(); };
    btns.appendChild(rd); btns.appendChild(ok);
  } else btns.appendChild(el("div","st dots3","相手の支度を待っている"));
  s.appendChild(btns);
}

// ---------- スタンプ（対戦中に、気持ちを送る。自分と相手の、両方の画面に出る） ----------
// 絵：img/stamp/ の stamp_番号_名前.png（札の精。Codexで描いた絵を、5枚同じ切り方で余白をつめたもの）
const STAMPS=[{id:"yoroshiku",nm:"よろしく！"},{id:"nice",nm:"ナイス！"},{id:"yatta",nm:"やったー！"},{id:"e",nm:"えっ！？"},{id:"kuyashii",nm:"くやしい〜！"}];
const STAMP_EXT="png", STAMP_SRC=i=>`img/stamp/stamp_${i+1}_${STAMPS[i].id}.${STAMP_EXT}`;
STAMPS.forEach((_,i)=>{ const im=new Image(); im.src=STAMP_SRC(i); });   // 相手から届いたとき、すぐ出せるように先に読んでおく
// 送れる回数：送ったあと3秒は次を送れない。1試合に8回まで（知らせの通り道 ntfy.sh の回数の決まりをこえて、札の知らせが遅れないように）
const ST_GAP=3000, ST_MAX=8; const ST={last:0,sent:0,game:-1,cpu:0};
function stLayer(){ let l=document.getElementById("stl"); if(!l){ l=el("div",""); l.id="stl"; document.body.appendChild(l); } return l; }
function stClear(){ const l=document.getElementById("stl"); if(l) l.innerHTML=""; }
function stLeft(){ if(!M||ST.game!==M.game){ ST.game=M?M.game:-1; ST.sent=0; } return ST_MAX-ST.sent; }
// 吹き出し：相手のは上の名前（CPU／相手）の下に（赤）、自分のは下のスタンプのボタンの上に（青）。出た側を、吹き出しのとがりで指す
function showStamp(side,i){
  const L=stLayer(), old=L.querySelector(".stb."+side); if(old) old.remove();
  const a=document.querySelector(side==="me"?".screen .mebar .stbtn":".screen .opbar .opn"), r=a&&a.getBoundingClientRect();
  const b=el("div","stb "+side,`<img src="${STAMP_SRC(i)}" alt=""><div class="stn">${STAMPS[i].nm}</div>`);
  b.style.left=Math.max(6,(r?r.left:10)-4)+"px";
  if(side==="op") b.style.top=((r?r.bottom:44)+9)+"px"; else b.style.bottom=(innerHeight-(r?r.top:innerHeight-44)+9)+"px";
  L.appendChild(b); SND.se("stamp");
  setTimeout(()=>b.classList.add("out"),2400); setTimeout(()=>b.remove(),2800);
}
function stampBtn(){
  const b=el("button","btn stbtn",'<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3c5 0 9 3.4 9 7.6S17 18.2 12 18.2c-.9 0-1.8-.1-2.6-.3L5 20.5l1.1-3.6C4.2 15.6 3 13.2 3 10.6 3 6.4 7 3 12 3z" fill="currentColor"/><circle cx="9" cy="10" r="1.3" fill="#2a1e25"/><circle cx="15" cy="10" r="1.3" fill="#2a1e25"/><path d="M8.6 12.6q3.4 3 6.8 0" fill="none" stroke="#2a1e25" stroke-width="1.5" stroke-linecap="round"/></svg>');
  b.setAttribute("aria-label","スタンプ");
  const wait=ST_GAP-(Date.now()-ST.last); if(wait>0){ b.classList.add("cool"); setTimeout(()=>b.classList.remove("cool"),wait); }
  if(M&&stLeft()<=0) b.classList.add("cool");
  b.onclick=e=>{ e.stopPropagation(); openPal(b); }; return b;
}
function closePal(){ const l=document.getElementById("stl"); if(l) l.querySelectorAll(".stpal,.stcatch").forEach(e=>e.remove()); }
function openPal(btn){
  const L=stLayer(); if(L.querySelector(".stpal")){ closePal(); return; }
  if(stLeft()<=0){ toast(`スタンプは1試合に${ST_MAX}回まで`); return; }
  if(Date.now()-ST.last<ST_GAP) return;
  SND.se("tap");
  const c=el("div","stcatch"); c.addEventListener("pointerdown",e=>{ e.preventDefault(); closePal(); }); L.appendChild(c);
  const p=el("div","stpal"), r=btn.getBoundingClientRect();
  STAMPS.forEach((s,i)=>{ const k=el("button","",`<img src="${STAMP_SRC(i)}" alt=""><span>${s.nm}</span>`); k.onclick=()=>sendStamp(i); p.appendChild(k); });
  p.style.bottom=(innerHeight-r.top+8)+"px"; L.appendChild(p);
}
function sendStamp(i){
  closePal(); if(!M||!R||stLeft()<=0||Date.now()-ST.last<ST_GAP) return;
  ST.last=Date.now(); ST.sent++;
  showStamp("me",i);
  if(R.cpu) cpuFeel("reply",i); else post("stamp",{game:M.game,s:i,at:ST.last});
  document.querySelectorAll(".stbtn").forEach(b=>{ b.classList.add("cool"); setTimeout(()=>{ if(stLeft()>0) b.classList.remove("cool"); },ST_GAP); });
}
// CPUと勝負のとき：CPUも、ときどきスタンプで返す（一人でも、どう見えるか試せるように）
function cpuFeel(why,x){
  if(!R||!R.cpu||!M) return; const g=M.game, now=Date.now(); if(now-ST.cpu<3500) return;
  let i=-1, p=0;
  if(why==="reply"){ i=[0,2,4,2,2][x]; p=.7; }
  else if(why==="start"){ i=0; p=.5; }
  else if(why==="you"&&x>=2){ i=Math.random()<.5?3:4; p=.5; }      // こちらが2枚以上取った：CPUが驚く／くやしがる
  else if(why==="cpu"&&x>=2){ i=2; p=.5; }                           // CPUが2枚以上取った：よろこぶ
  else if(why==="end"){ const a=score(M.G,1),b=score(M.G,0); i=a>b?2:a<b?4:1; p=.8; }
  if(i<0||Math.random()>=p) return; ST.cpu=now;
  setTimeout(()=>{ if(M&&M.game===g&&R&&R.cpu) showStamp("op",i); },why==="reply"?1300:why==="end"?(M.resDur||1500)+500:500);
}

// ---------- 画面：勝負 ----------
// ---------- 覗き見：勝負が始まるとき、だれでも自分の手札から2枚をこっそり送る。覗き見を持っている側だけ、表にして見る ----------
// （持っていてもいなくても送るので、通信を見ても、だれが覗き見を持っているか分からない。博打の目がずれないよう、そろえた乱数は使わない）
const hasPeek=h=>(h||[]).some(c=>c&&CARDS[c]&&(CARDS[c].q||[]).includes("peek"));
const pkCnt=h=>Math.min(5,2*(h||[]).filter(c=>c&&CARDS[c]&&(CARDS[c].q||[]).includes("peek")).length);   // 覗き見1枚で2枚、2枚で4枚、3枚以上ですべて
// 手札5枚を、でたらめな順に並べて送る（受け取った側が、自分の覗き見の数だけ前から見る）
function pkPick(hand){ const ix=[0,1,2,3,4]; for(let i=4;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [ix[i],ix[j]]=[ix[j],ix[i]]; } return ix.map(i=>[i,hand[i]]); }
const pkVis=()=>(M.pkIn||[]).slice(0,pkCnt(M.mine));   // 覗き見で見えている札
function pkSend(){ M.pkOut=pkPick(M.mine);
  if(R.cpu){ M.pkIn=pkPick(M.cpu); if(hasPeek(M.cpuAll)) M.cpuPeek=M.pkOut.slice(0,pkCnt(M.cpuAll)); } else post("pk",{game:M.game,c:M.pkOut}); keep(); }
// 自分が覗き見を持っていれば、勝負が始まったところで相手の札を表にする（1枚で2枚、2枚で4枚、3枚以上ですべて。相手の画面には何も出ない）
const pkDur=()=>500+160*Math.max(0,pkCnt(M.mine)-1)+230;   // ひっくり返し終わるまで
function pkWill(){ return !!(M&&M.G&&M.jk&&M.jk.done&&!M.peekOn&&M.pkIn&&hasPeek(M.mine)&&M.G.h[R.side].some(c=>c&&(CARDS[c].q||[]).includes("peek"))); }
function pkReveal(tries=0){ if(!pkWill()) return;
  if(M.busy&&tries<12){ setTimeout(()=>pkReveal(tries+1),400); return; }   // 演出の途中なら、終わるのを待つ
  if(window.FX&&FX.css) FX.css();
  M.G.h[R.side].forEach((c,hi)=>{ if(!c||!(CARDS[c].q||[]).includes("peek")) return;   // 覗き見の札すべてに、金の名前
    const hc=document.querySelector(`.handrow [data-hi="${hi}"]`); if(!hc) return;
    hc.classList.add("rgup","fxglow"); const t=el("div","fxlab",QK.peek.nm); hc.appendChild(t); setTimeout(()=>{ t.remove(); hc.classList.remove("fxglow"); },1300); });
  SND.se("chain");
  const v=pkVis();
  v.forEach(([i],k)=>setTimeout(()=>{ const b=document.querySelector(`.oprow [data-slot="${i}"]`); if(b) b.classList.add("pkflipout"); },500+k*160));
  setTimeout(()=>{ if(!pkWill()) return; M.peekOn=true; M.peekNew=true; keep(); SND.se("flip"); if(!M.busy) drawMatch(); },pkDur());
}
function goMatch(){
  SND.bgm("lobby");   // 対戦中も、入口と同じ曲のまま
  const me=R.side, op=1-me;
  const h=[null,null]; h[me]=M.mine.slice(); h[op]=["?","?","?","?","?"];   // 相手の札は、置かれるまで分からない
  M.G={b:Array(9).fill(null),h,lost:[0,0]}; M.turn=-1; M.busy=true; M.k=0;
  window.RULE_RNG=mulberry(R.seed);
  pkSend();
  drawMatch(); jkStart();   // 先攻・後攻は、じゃんけんで決める
}
// ---------- じゃんけん（勝った人が先攻） ----------
// 0=グー 1=チョキ 2=パー。a が b に勝つ ⇔ (b-a+3)%3===1。あいこは「あいこでしょ」で、決まるまで続ける
// 両方の手がそろってから同時に見せる（どちらの画面でも、同じ結果になる）。10秒たっても選ばなければ、でたらめに選ぶ
// 知らせ：{t:"jk", game, rd:何回目, h:手, sd:出した側}（読み直すと自分の古い知らせも届くので、出した側で見分ける。r は部屋の名前に使っているので rd）
const JK=[{im:"img/jk/goo.png",nm:"グー"},{im:"img/jk/choki.png",nm:"チョキ"},{im:"img/jk/paa.png",nm:"パー"}], JK_SEC=10, jkBeats=(a,b)=>(b-a+3)%3===1;
JK.forEach(x=>{ const im=new Image(); im.src=x.im; });   // 手の絵：先に読んでおく
let JKT=null;
const jkNew=()=>({r:0,me:[],op:[],done:false});
function jkStart(){
  if(!M.jk||M.jk.done) M.jk=jkNew();   // 相手の手が先に届いていたら、それは残す
  const J=M.jk; J.dl=Date.now()+JK_SEC*1000; J.show=false; keep();
  if(J.me[J.r]!==undefined&&!R.cpu) post("jk",{game:M.game,rd:J.r,h:J.me[J.r],sd:R.side});   // 読み直したとき：もう選んでいた手を、もう一度知らせる
  jkDraw(); jkTimer(); jkCheck();
}
function jkPick(h){
  const J=M&&M.jk; if(!J||J.done||J.show||J.me[J.r]!==undefined) return; const r=J.r;
  J.me[r]=h; keep(); SND.se("tap");
  if(R.cpu) setTimeout(()=>{ if(M&&M.jk===J&&J.op[r]===undefined){ J.op[r]=Math.floor(Math.random()*3); jkDraw(); jkCheck(); } },400+Math.random()*500);
  else post("jk",{game:M.game,rd:r,h,sd:R.side});
  jkDraw(); jkCheck();
}
function jkTimer(){
  clearInterval(JKT);
  JKT=setInterval(()=>{ const J=M&&M.jk; if(!J||J.done){ clearInterval(JKT); return; }
    const left=J.dl-Date.now(), bar=document.querySelector(".jkbar i"); if(bar) bar.style.transform=`scaleX(${Math.max(0,left/(JK_SEC*1000))})`;
    if(left<=0&&!J.show&&J.me[J.r]===undefined) jkPick(Math.floor(Math.random()*3)); },100);
}
function jkBox(){ const bd=document.querySelector(".board"); if(!bd) return null; let ov=bd.querySelector(".jk"); if(!ov){ ov=el("div","jk"); bd.appendChild(ov); } return ov; }
function jkDraw(){   // 手を選ぶところ（見せている途中は描きかえない）
  const J=M&&M.jk; if(!J||J.done||J.show) return; const ov=jkBox(); if(!ov) return;
  const r=J.r, mine=J.me[r], opd=J.op[r]!==undefined, opn=opName();
  ov.className="jk"+(r?" again":"");
  ov.innerHTML=`<div class="jkt">${r?"あいこでしょ！":"じゃんけん"}</div>`
    +`<div class="jkrow">${JK.map((x,i)=>`<button class="jkc${mine===i?" on":mine!==undefined?" off":""}" data-h="${i}" style="animation-delay:${i*.12}s"><img class="e" src="${x.im}" alt=""><span class="n">${x.nm}</span></button>`).join("")}</div>`
    +`<div class="jks">${mine===undefined?'<div class="jkbar"><i></i></div>':""}<span class="${opd?"ok":""}">${opn}：${opd?"決めた！":"選んでいる…"}</span></div>`;
  ov.querySelectorAll(".jkc").forEach(b=>b.onclick=()=>jkPick(+b.dataset.h));
}
function jkCheck(){   // 両方の手がそろったら、同時に見せる
  const J=M&&M.jk; if(!J||J.done||J.show) return; const r=J.r, a=J.me[r], b=J.op[r]; if(a===undefined||b===undefined) return;
  J.show=true; clearInterval(JKT);
  const ov=jkBox(); if(!ov) return; const tie=a===b, win=!tie&&jkBeats(a,b), opn=opName();
  ov.className="jk show";
  ov.innerHTML=`<div class="jkh op${tie?"":win?" lose":" win"}"><img class="e" src="${JK[b].im}" alt=""><span class="n">${opn}</span></div>`
    +`<div class="jkpon">${r?"しょ！":"ぽん！"}</div><div class="jkh me${tie?"":win?" win":" lose"}"><img class="e" src="${JK[a].im}" alt=""><span class="n">あなた</span></div><div class="jkres"></div>`;
  SND.se(r?"vsho":"vpon");   // 両方の手が出た瞬間に「ぽん」（あいこのあとは「しょ」）
  setTimeout(()=>{ ov.classList.add("decided"); if(tie){ ov.querySelector(".jkres").textContent="あいこで…"; SND.se("miss"); } else SND.se("starhit"); },600);
  setTimeout(()=>{ if(!M||M.jk!==J) return;
    if(tie){ J.r++; J.show=false; J.dl=Date.now()+JK_SEC*1000; keep(); jkDraw(); jkTimer(); jkCheck(); return; }
    R.first=win?R.side:1-R.side; J.done=true; keep(); jkEnd(win); },tie?1200:1250);
}
function jkEnd(win){   // 先攻が決まった：ひとこと出して、そのまま勝負へ（さわると飛ばす）
  const ov=jkBox(), opn=opName(); let fin=false;
  const go=()=>{ if(fin) return; fin=true; if(ov) ov.remove(); if(!M||!M.G) return; M.turn=R.first; M.busy=false; drawMatch(); if(wCount()) wSnap(); if(pkWill()){ setTimeout(pkReveal,250); setTimeout(()=>{ cpuFeel("start"); pump(); },250+pkDur()+380); } else { cpuFeel("start"); pump(); } };   // CPUのあいさつも、覗き見の演出が終わってから（ひっくり返る札に重ならないように）   // 覗き見の演出が終わってから、CPUが動く
  if(!ov){ go(); return; }
  ov.className="jk end";
  ov.innerHTML=`<div class="jkf ${win?"me":"op"}">${win?"あなた":opn}の先攻！</div><div class="jkl">大きい数字で、<br>相手の札をひっくり返せ！</div>`;
  ov.addEventListener("pointerdown",go); setTimeout(go,1800);
}
function dims(){
  const H=$app.clientHeight, W=Math.min(440,$app.clientWidth);
  let ch=Math.min(150,(H-335)/3), cw=Math.round(ch/1.27);
  if(cw*3+24>W-20){ cw=Math.floor((W-44)/3); ch=Math.round(cw*1.27); }
  return {cw:Math.floor(cw),ch:Math.floor(ch)};
}
function drawMatch(fx,bo){ // bo：演出の途中の盤（無ければ今の盤）
  const s=screen("match"); s.classList.add("match"); const G=bo?{b:bo,h:M.G.h,lost:M.G.lost}:M.G, D=dims(), me=R.side, op=1-me;
  const top=el("div","score opbar"); top.appendChild(el("div","opn",`<span style="font-size:14px">${R.spec?M.nm[1]:R.cpu?"CPU（"+CPU_LV[R.lv]+"）":opName()}</span>`+(!R.spec&&wCount()?`<span class="wcnt">観戦 ${wCount()}人</span>`:""))); top.appendChild(el("div","",`<b style="color:var(--opL)">${score(G,op)}</b>`)); s.appendChild(top);
  const or=el("div","row oprow"); or.style.minHeight="88px";   // 相手の手札も、自分の手札と同じ大きさ（観戦する人から見て、つり合うように）
  G.h[op].forEach((cid,i)=>{ if(!cid){ const e=el("div",""); e.style.cssText="width:64px;height:84px"; or.appendChild(e); return; }
    const pk=!R.spec&&M.peekOn&&pkVis().find(([j])=>j===i);   // 覗き見で見えている札
    if(pk){ const c=cardEl(pk[1],"op",64,84); c.appendChild(el("div","pkb","覗")); if(M.peekNew&&!bo) c.classList.add("pkflipin"); c.onclick=()=>{ if(!EAT) detail(pk[1]); }; or.appendChild(c); return; }
    const b=R.spec?cardEl(cid,"op",64,84):backEl(64,84); b.dataset.slot=i; or.appendChild(b); });   // 観戦：相手の手札も表で
  if(!bo) M.peekNew=false;
  s.appendChild(or);
  const bd=el("div","frame board"); bd.style.gridTemplateColumns=`repeat(3,${D.cw}px)`;
  for(let i=0;i<9;i++){
    const ce=el("div","cell"); ce.style.width=D.cw+"px"; ce.style.height=D.ch+"px"; ce.dataset.i=i;
    const c=G.b[i];
    if(c){ const full=CARDS[c.cid].q||[]; const e=cardEl(c.cid,c.o===me?"me":"op",D.cw-4,D.ch-4,{n:c.n.map(v=>v+wb(G,i,c.o)),shield:c.g,q:full,sealed:full.length&&!c.q.length,w:c.w,dim:spent(c,i,G),wait:waiting(c)}); if(fx&&fx[i]) e.classList.add(fx[i]); e.onclick=()=>{ if(!EAT) detail(c.cid,e._st); }; ce.appendChild(e); }
    else if(!bo&&M.pend&&M.pend.cell===i){ const p=M.pend, w=wb(M.G,i,me), e=cardEl(p.cid,"me",D.cw-4,D.ch-4,{n:eff(p.cid,i,M.G,me,false,[]).map(v=>v+w)}); e.classList.add("pend"); e.appendChild(el("div","pendx","✕")); e.onclick=()=>{ if(M.pend!==p) return; M.pend=null; SND.se("tap"); drawMatch(); }; ce.appendChild(e); }   // 結界のマスを選んでいる間：置こうとした札（さわると置き直し）
    else if(!bo&&M.pend&&M.pend.cs.includes(i)){ const p=M.pend; ce.classList.add("barc"); ce.appendChild(FX.mark(p.k,true)); ce.onclick=()=>{ if(M.pend!==p) return; myPlay(p.hi,p.cell,i); }; }   // 選べるマス
    else if(!bo&&G.bar&&G.bar.c===i) ce.appendChild(FX.mark("barrier"));   // 結界：相手が次の1手だけ置けないマス（中に印があるので、札を重ねても置けない）
    else if(!bo&&G.trap&&G.trap.c===i&&(R.spec||G.trap.s!==me)) ce.appendChild(FX.mark("trap"));   // 罠：張った人と観ている人にだけ見える（相手には見せない）
    bd.appendChild(ce);
  }
  s.appendChild(bd);
  const tt=R.spec?specTurn(G):M.turn<0?"":!bo&&M.pend?(M.pend.k==="trap"?"罠を張るマスを選ぶ":"結界を張るマスを選ぶ"):M.turn===me?"あなたの番":"相手の番", tb=el("div","turnbar "+(M.turn===me?"me":"op")+(!tt||(R.spec&&M.over)?" none":""),tt); if(!R.spec&&M.turn!==me&&M.turn>=0) tb.classList.add("dots3"); s.appendChild(tb);   // 番の札：自分は青、相手は赤（観戦の終わりは、色なし）
  const mr=el("div","row handrow"); mr.style.minHeight="88px";
  const canGo=()=>M&&M.G&&!M.busy&&!M.over&&M.turn===me&&!M.pend;
  if(!bo){ const cur=(G.lost||[0,0])[me]; if(cur>(M.rageSeen||0)&&!M.rageT){ M.rageT=Date.now(); M.rageFrom=M.rageSeen||0; setTimeout(()=>{ if(M){ M.rageSeen=cur; M.rageT=0; } },1200); } }
  if(R.spec) G.h[me].forEach(cid=>{ if(!cid){ const e=el("div",""); e.style.cssText="width:64px;height:84px"; mr.appendChild(e); return; } const c=cardEl(cid,"me",64,84,{dim:handDim(cid,G,me),hand:true}); c.onclick=()=>{ if(!EAT) detail(cid,c._st); }; mr.appendChild(c); });
  else G.h[me].forEach((cid,i)=>{ if(!cid||(!bo&&M.pend&&M.pend.hi===i)){ const e=el("div",""); e.style.cssText="width:64px;height:84px"; mr.appendChild(e); return; } const rg=(CARDS[cid].q||[]).includes("rage")?(bo?(M.rageSeen||0):(G.lost||[0,0])[me]):0, c=cardEl(cid,"me",64,84,{...(rg?{n:CARDS[cid].n.map(v=>cl(v+rg))}:{}),dim:handDim(cid,G,me),hand:true}); if(rg){ if(!bo&&M.rageT&&Date.now()-M.rageT<250){   // 怒りで上がった：札が少し浮き、数字が前の数から緑の新しい数へ上がる（すぐ描き直されても、最初の一瞬なら演出をやり直す）
      const up=rg-M.rageFrom, ns=c.querySelectorAll(".n"); ns.forEach((e,k)=>{ e.innerHTML=N(cl(CARDS[cid].n[k]+rg-up)); });
      c.classList.add("rgup"); SND.se("chain"); if(window.FX&&FX.css) FX.css(); const t=el("div","fxlab",QK.rage.nm); c.appendChild(t);
      setTimeout(()=>{ ns.forEach((e,k)=>{ e.innerHTML=N(cl(CARDS[cid].n[k]+rg)); if(window.FX&&FX.bumpN) FX.bumpN(e,k,1); }); },260);
      setTimeout(()=>{ t.remove(); c.classList.remove("rgup"); },1100); } } if(canGo()) c.classList.add("ready");
    c.dataset.hi=i;
    dragOrTap(c,cid,canGo,cell=>{ if(canGo()&&!M.G.b[cell]&&!(M.G.bar&&M.G.bar.s===me&&M.G.bar.c===cell)&&M.G.h[me][i]===cid) place(i,cell); }); mr.appendChild(c); });
  s.appendChild(mr);   // 怒り：手札にあるうちから、上がった数字を見せる
  const bt=el("div","score mebar"), bl=el("div","lft"); if(R.spec){ bl.appendChild(el("div","lbl",M.nm[0])); bl.appendChild(cheerBtns()); } else { bl.appendChild(stampBtn()); bl.appendChild(el("div","lbl",dn(MY_ID,MY_NM)+"（あなた）")); } if(R.cpu&&LB.net){ const pl=lbPill(); pl.classList.add("sm"); bl.appendChild(pl); } bt.appendChild(bl); bt.appendChild(el("div","",`<b style="color:var(--meL)">${score(G,me)}</b>`)); s.appendChild(bt);
  if(M.jk&&!M.jk.done&&!M.jk.show) jkDraw();
  if(R.spec){ const x=el("button","btn wquit","観戦をやめる"); x.onclick=()=>home(); s.appendChild(x); }
}
const EVNM={chainx:"連鎖！",combo:"合計！",seal:"封印",curse:"祟り！",spite:"道連れ！",back:"執念で戻った！",grow:"成長",turn:"回転",debuff:"威圧"};
function animate(ev,done,pre){
  window.FX_ME=R&&R.spec?-1:R?R.side:0;   // 演出で「自分の札」を見分けるため // 起きたことを、ひと場面ずつ見せる（fx.js）
  const put=ev.find(e=>e.t==="put"); ANIM=put&&pre?{cell:put.cell,pre}:null;   // 修正版：この手の演出が終わるまで、置いた札の「置いたときのスキル」は明るいまま
  const m0=M; FX.run(ev,b=>{ if(M!==m0||!M) return el("div","board"); drawMatch(null,b); return document.querySelector(".board"); },()=>{ ANIM=null; if(M!==m0||!M) return; drawMatch(); done(); },pre);   // 途中で画面が変わったら（観戦の追いつき直しなど）、演出だけ止める
}
// 結界・罠の札を置いた：となりの空きマスから、張るマスを選ぶ（置いたあとの空きが1マスだけのときは、選べない＝そのまま置く）
function barChoices(cell){ const G=M.G; if(G.b.filter(x=>!x).length-1<2) return []; return adj(cell).map(([t])=>t).filter(t=>!G.b[t]); }
function place(hi,cell){
  const cid=M.G.h[R.side][hi];
  const q=CARDS[cid].q||[], k=q.includes("barrier")?"barrier":q.includes("trap")?"trap":null;   // 結界・罠：張るマスを選ぶ（1枚の札が両方を持つことはない）
  if(k){ const cs=barChoices(cell); if(cs.length){ M.pend={hi,cell,cid,cs,k}; SND.se("put"); drawMatch(); return; } }
  myPlay(hi,cell);
}
// 自分の番：置いた札と場所を知らせてから、盤に置く（相手の端末でも、同じ順に同じことが起きる）
// bar：結界・罠を張るマス（その札だけ）
function myPlay(hi,cell,bar){
  const me=R.side, cid=M.G.h[me][hi]; M.pend=null;
  M.busy=true; M.sel=null; post("mv",bar!==undefined?{game:M.game,k:M.k,hi,cid,cell,bar}:{game:M.game,k:M.k,hi,cid,cell});
  apply(me,hi,cid,cell,false,bar);
}
// 相手の手：届いた順ではなく、手の番号の順に置く
function pump(){
  if(!M||!M.G||M.busy||M.turn!==1-R.side) return;
  if(R.cpu){ M.busy=true; const g=M.game; setTimeout(()=>{ if(!M||M.game!==g||!R||!R.cpu||M.turn!==1||M.over) return; let hi,cell,tp; try{ [hi,cell]=cpuMove(); }catch(e){ [hi,cell]=moves({b:M.G.b,h:[M.G.h[0],M.cpu],lost:M.G.lost,bar:M.G.bar},1)[0]; } try{ tp=cpuTrap(hi,cell); }catch(e){ tp=undefined; } const cid=M.cpu[hi]; M.cpu=M.cpu.slice(); M.cpu[hi]=null; apply(1,hi,cid,cell,false,tp); },700); return; }   // CPUの考えでつまずいても、止まらずに置く（罠のマスは決まりの選び方に戻す）
  const m=M.inbox[M.k]; if(!m) return; delete M.inbox[M.k];
  M.busy=true; apply(1-R.side,m.hi,m.cid,m.cell,false,m.bar);
}
// CPUの罠：いつも弱い辺の前だと読まれるので、半分はほかのとなりの空きマス（結界は、決まりの選び方のまま）
function cpuTrap(hi,cell){ const cid=M.cpu[hi]; if(!(CARDS[cid].q||[]).includes("trap")) return undefined;
  const cs=barChoices(cell); if(!cs.length) return undefined;
  const g={b:M.G.b,h:[M.G.h[0],M.cpu],lost:M.G.lost}; play(g,1,hi,cell,null,false);   // 先読みと同じ（そろえた乱数を使わない）
  const weak=g.trap?g.trap.c:cs[0], rest=cs.filter(t=>t!==weak);
  return rest.length&&Math.random()<0.5?rest[Math.floor(Math.random()*rest.length)]:weak; }
function apply(side,hi,cid,cell,quiet,bar){
  bar=typeof bar==="number"?bar:null;   // 結界・罠を張るマス（無ければ null。CPU の結界は決まりの選び方で選ぶ）
  M.G.h[side]=M.G.h[side].slice(); M.G.h[side][hi]=cid; M.k++; M.log.push([side,hi,cid,cell,bar]); keep();
  if(!quiet&&wCount()&&(R.cpu||side===R.side)) wPost("wmv",{g:M.game,k:M.log.length-1,e:[side,hi,cid,cell,bar]});   // 観ている人がいれば、置いた手を知らせる
  if(quiet){ play(M.G,side,hi,cell,null,true,bar); return; }
  const ev=[], pre=M.G.b, s0=score(M.G,side); play(M.G,side,hi,cell,ev,true,bar); const got=score(M.G,side)-s0;
  animate(ev,()=>bravo(ev,side,()=>{ M.busy=false; const nx=1-side;
    if(M.G.b.every(x=>x)||!M.G.h[nx].some(x=>x)){ setTimeout(()=>{ M.over=true; keep(); drawResult(); cpuFeel("end"); },500); return; }
    M.turn=nx; drawMatch(); cpuFeel(side===R.side?"you":"cpu",got); pump(); }),pre);
}
// ---------- 大量取り：1手で3枚以上ひっくり返したら、その手の勝負がすべて（スキルも）終わってから、大きく見せる ----------
// 3枚：取った札が1枚ずつ光る → 大きな字「3枚取り！」。4枚：画面が光って、紙吹雪・大きく揺れる。5枚以上：さらに派手に
// 色は、取った側の色（自分は青、相手は赤）。金はスキルの色なので使わない。両方の画面と、観ている人の画面に、同じように出る
// 数えるのは「この1手でひっくり返して、手の終わりにもその色のまま残った札」。道連れで移る札は、ひっくり返したのではないので数えない
//   （例：3枚取ってその中に道連れ → 攻めた札が相手に移っても、取った3枚は残るので3枚取り。追撃の札が道連れで移ったら、その札は外す）
const BRV=3;
function bravo(ev,mover,done){
  const c=[new Set(),new Set()]; ev.forEach(e=>{ if(e.t==="flip"&&(e.side===0||e.side===1)) c[e.side].add(e.cell); });
  c.forEach((s,sd)=>s.forEach(i=>{ if(!M||!M.G.b[i]||M.G.b[i].o!==sd) s.delete(i); }));
  const sd=c[mover].size>=c[1-mover].size?mover:1-mover, cells=[...c[sd]], n=cells.length, m0=M;
  if(n<BRV||!M){ done(); return; }
  const who=sd===R.side?"me":"op", tier=n>=5?3:n>=4?2:1, nm=R.spec?((M.nm||[])[sd]||""):sd===R.side?"あなた":opName();
  const bd=document.querySelector(".board"), r=bd?bd.getBoundingClientRect():null, cy=r?r.top+r.height/2:innerHeight/2;
  const ov=el("div",`brv ${who} t${tier}`); ov.style.setProperty("--cy",cy+"px"); document.body.appendChild(ov);
  SND.se("brv"+Math.min(n,5));
  cells.forEach((i,k)=>setTimeout(()=>{ const x=document.querySelector(`.board .cell[data-i="${i}"] .card`); if(x) x.classList.add("brvc",who); },k*110));
  const t1=Math.min(n,5)*110+120, end=t1+(tier===1?1250:tier===2?1650:2000);
  setTimeout(()=>{ if(!ov.isConnected) return;
    ov.innerHTML=`<div class="ray"></div>${tier>1?'<div class="fl"></div>':""}<div class="in"><div class="tx">${n}枚取り<span class="ex">${"！".repeat(tier)}</span></div>${nm?`<div class="sub">${nm}</div>`:""}</div><div class="bp"></div>`;
    const col=who==="me"?["#7fb0ef","#bfe0ff","#fff"]:["#f08a7e","#ffc8bf","#fff"];
    burst(ov.querySelector(".bp"),tier===1?16:tier===2?30:44,tier===1?col:col.concat(["#ff5f5f","#5fe08a","#5fd0ff","#d07bff","#ffd35a"]));
    const sc=document.querySelector(".screen"); if(sc){ sc.classList.remove("shake","shake1"); void sc.offsetWidth; sc.classList.add(tier>1?"shake":"shake1"); setTimeout(()=>sc.classList.remove("shake","shake1"),600); } },t1);
  setTimeout(()=>ov.classList.add("out"),end);
  setTimeout(()=>{ ov.remove(); document.querySelectorAll(".brvc").forEach(x=>x.classList.remove("brvc","me","op")); if(M===m0&&M) done(); },end+300);
}
// ---------- 勝ち負けの演出：手札の星くらべ → 勝ち負け →（星が少ないほうが勝ったら）下克上 ----------
// 下克上：勝った人の手札の星が、負けた人より4つ以上少ない。8つ以上なら大下克上。両方の画面に、同じように出る
const GEKO=4, GEKO2=8;
const handStars=h=>(h||[]).reduce((a,c)=>a+(CARDS[c]?CARDS[c].r:0),0);
function resultInfo(){
  const me=R.side, a=score(M.G,me), b=score(M.G,1-me), win=a>b, draw=a===b;
  const ms=handStars(M.mine), os=R.cpu?handStars(M.cpuAll):(M.opStars||0);   // 相手が古い版のときは、相手の星が分からない（星くらべは出さない）
  let geko=0, who="";
  if(!draw&&os){ const ws=win?ms:os, ls=win?os:ms; geko=ls-ws>=GEKO2?2:ls-ws>=GEKO?1:0; who=win?"me":"op"; }
  return {a,b,win,draw,ms,os,geko,who};
}
function drawResult(){
  if(M.resAnim){ M.resDirty=true; return; }   // 演出の途中に「もう一勝負」の知らせが来たら、演出が終わってから描き直す
  drawMatch(); const me=R.side, I=resultInfo(), first=!M.resShown; M.resShown=true;
  const v=el("div","veil res"+(first?" anim":"")), T=[], at=(ms,f)=>T.push(setTimeout(f,ms));
  // 手札の星くらべ
  let sv=null;
  if(I.os){ const x=el("div","rsx"), d=Math.abs(I.ms-I.os), opn=opName();
    x.innerHTML=`<div class="sd me"><div class="nm">あなたの手札</div><div class="sv"><i>★</i><b>${I.ms}</b></div></div>`
      +`<div class="mid">${d?`★${d}<br>の差`:"同じ星"}</div>`
      +`<div class="sd op"><div class="nm">${opn}の手札</div><div class="sv"><i>★</i><b>${I.os}</b></div></div>`;
    v.appendChild(x); sv=x.querySelectorAll(".sv b"); }
  const badge=I.geko?el("div","gkb",I.geko===2?"大下克上":"下克上"):null; if(badge) v.appendChild(badge);
  const big=el("div","big"+(I.win?" win":I.draw?"":" lose"),I.win?"勝ち":I.draw?"引き分け":"負け"); v.appendChild(big);
  const sc=el("div","rsc",`<span style="color:var(--meL)">${I.a}</span>　対　<span style="color:var(--opL)">${I.b}</span>`); v.appendChild(sc);
  // 友だち戦：腕前がいくつ動いたか（大金星が変わったら、ひとこと）
  let rt=null; if(REC_URL&&!R.cpu&&!R.spec&&(M.rate||recCan())){ rt=el("div","rsrt",recRateHtml(M.rate)); v.appendChild(rt); recPost(); }
  const bx=el("div","rsbtn"), r=el("div","row"); r.style.gap="10px";
  if(R.cpu){ const a2=el("button","btn gold","もう一勝負"); a2.style.cssText+="width:auto"; a2.onclick=()=>startGame(); r.appendChild(a2); }
  else if(R.again[me]) r.appendChild(el("div","st dots3",R.again[1-me]?"配っている":"相手を待っている"));
  else { const a2=el("button","btn gold",R.again[1-me]?"もう一勝負（相手は待っている）":"もう一勝負"); a2.style.cssText+="width:auto";
    a2.onclick=()=>{ R.again[me]=true; post("again",{game:M.game}); keep(); if(R.again[1-me]&&R.host) startGame(); else drawResult(); };
    r.appendChild(a2); }
  const b2=el("button","btn","やめる"); b2.onclick=home; r.appendChild(b2);
  bx.appendChild(r); const sr=el("div","row"); sr.style.cssText+="gap:8px;align-items:center"; sr.appendChild(el("div","lbl","スタンプ")); sr.appendChild(stampBtn()); if(R.cpu&&LB.net){ const pl=lbPill(); pl.classList.add("sm"); sr.appendChild(pl); } bx.appendChild(sr); v.appendChild(bx);
  document.querySelector(".screen").appendChild(v);
  const tR=1550, tG=2500, tEnd=I.geko?4700:2350; M.resDur=first?tEnd:0;
  if(!first){ setTimeout(()=>SND.bgm("lobby"),0); return; }
  // ここから、はじめて結果を出すときの演出（画面をさわると、最後まで飛ばす。下克上のときだけは飛ばさない）
  M.resAnim=true; [big,sc,rt].forEach(e=>e&&e.classList.add("hide")); if(badge) badge.classList.add("hide"); bx.classList.add("hide");
  const done=()=>{ T.forEach(clearTimeout); M.resAnim=false; v.classList.remove("anim"); v.querySelectorAll(".hide").forEach(e=>e.classList.remove("hide")); const gb=v.querySelector(".gkban"); if(gb) gb.remove();
    if(sv){ sv[0].textContent=I.ms; sv[1].textContent=I.os; } SND.bgm("lobby"); if(M.resDirty){ M.resDirty=false; drawResult(); } };
  v.addEventListener("pointerdown",e=>{ if(M.resAnim&&!e.target.closest("button")){ e.preventDefault(); if(!I.geko) done(); } });   // 下克上・大下克上は、めったにないので飛ばさない（最後まで見せる）
  if(sv){ sv[0].textContent="0"; sv[1].textContent="0"; const N=18;
    for(let k=1;k<=N;k++) at(250+k*50,()=>{ sv[0].textContent=Math.round(I.ms*k/N); sv[1].textContent=Math.round(I.os*k/N); if(k%3===0) SND.se("tick"); });
    at(250+N*50+60,()=>{ SND.se("starhit"); v.querySelector(".rsx").classList.add("set"); }); }
  at(tR,()=>{ big.classList.remove("hide"); big.classList.add("slam"); sc.classList.remove("hide"); sc.classList.add("fin"); if(rt){ rt.classList.remove("hide"); rt.classList.add("fin"); }
    if(I.geko) SND.se("drum"); else SND.jingle(I.win?"win":I.draw?"draw":"lose");
    if(I.win&&!I.geko) burst(v,14,["#ffe08a","#f3d48a","#fff"]); });
  if(I.geko) at(tG,()=>{   // 下克上：光って、帯が回り、大きな字がどんと出る（勝った側・負けた側の、両方の画面で）
    const gb=el("div","gkban"+(I.geko===2?" g2":"")), wsN=I.who==="me"?I.ms:I.os, lsN=I.who==="me"?I.os:I.ms;
    gb.innerHTML=`<div class="ray"></div><div class="fl"></div><div class="tx">${I.geko===2?"大下克上":"下克上"}</div>`
      +`<div class="sub ${I.who}">${I.who==="me"?"あなた":opName()}の${I.geko===2?"大":""}下克上！</div><div class="sub2">★${wsN} の手札で ★${lsN} の手札に勝った</div>`;
    v.appendChild(gb); burst(gb,I.geko===2?40:26,I.geko===2?["#ff5f5f","#ffd35a","#5fe08a","#5fd0ff","#d07bff","#fff"]:["#ffe08a","#ff8a5a","#fff","#ffcf5a"]);
    SND.se(I.geko===2?"gekokujo2":"gekokujo"); const sc0=document.querySelector(".screen"); sc0.classList.add("shake"); setTimeout(()=>sc0.classList.remove("shake"),600);
    at(tEnd-450,()=>{ gb.classList.add("out"); if(badge){ badge.classList.remove("hide"); badge.classList.add("pop"); } }); });
  at(tEnd,done);
}
// 紙吹雪：まん中から外へ飛び散る小さな札
function burst(host,n,cols){ for(let k=0;k<n;k++){ const p=el("i","pt"), a=Math.random()*Math.PI*2, d=110+Math.random()*170;
  p.style.cssText=`--c:${cols[k%cols.length]};--dx:${Math.cos(a)*d}px;--dy:${Math.sin(a)*d-40}px;--r:${Math.round(Math.random()*720-360)}deg;animation-delay:${Math.random()*.12}s`; host.appendChild(p); setTimeout(()=>p.remove(),1800); } }

// 読み直したときの続き：配った札・支度・置いた手を、記録から戻す（置いた手は、もう一度順に置き直して盤を作る）
function resume(m){
  M={game:m.game,mine:m.mine,redrawn:m.redrawn,opRedrawn:m.opRedrawn,pkOut:m.pkOut,pkIn:m.pkIn,peekOn:m.peekOn,meReady:m.meReady,opReady:m.opReady,opStars:m.opStars,rate:m.rate||null,jk:m.jk||{done:true},G:null,turn:-1,sel:null,busy:true,inbox:{},k:0,over:false,log:[]};
  // 読み直す前に送った知らせが、電波のせいで相手に届いていないかもしれない。いまの様子を、もう一度だけ知らせる（相手は、同じ知らせが2回来ても無視する）
  if(!(m.log||[]).length){ if(R.host) post("start",{seed:R.seed,first:R.first,game:R.game,nm:MY_NM,v:APP_VER}); if(M.meReady) post("ready",{game:M.game,st:handStars(M.mine),id:MY_ID}); }
  if(!(M.meReady&&M.opReady)){ drawDeal(); return; }
  const me=R.side, op=1-me, h=[null,null]; h[me]=M.mine.slice(); h[op]=["?","?","?","?","?"];
  M.G={b:Array(9).fill(null),h,lost:[0,0]}; window.RULE_RNG=mulberry(R.seed);
  if(!M.jk.done){ drawMatch(); jkStart(); return; }   // じゃんけんの途中だった
  for(const [side,hi,cid,cell,bar] of m.log||[]) apply(side,hi,cid,cell,true,bar);
  const last=(m.log||[]).length?(m.log[m.log.length-1][0]):1-R.first, nx=1-last;
  M.busy=false;
  if((m.log||[]).length&&last===R.side){ const [,hi,cid,cell,bar]=m.log[m.log.length-1]; post("mv",typeof bar==="number"?{game:M.game,k:m.log.length-1,hi,cid,cell,bar}:{game:M.game,k:m.log.length-1,hi,cid,cell}); }   // 最後の手が自分：届いていないかもしれないので、もう一度
  if(m.over||M.G.b.every(x=>x)||!M.G.h[nx].some(x=>x)){ M.over=true; if(R.again&&R.again[R.side]&&!R.again[1-R.side]) post("again",{game:M.game}); drawResult(); return; }
  M.turn=nx; drawMatch(); pump();
}
// ---------- はじめ ----------
(()=>{ const cl=x=>(x||"").toUpperCase().replace(/[^A-Z0-9]/g,""), r=cl(Q.get("r")), h=cl(Q.get("h"));
  let sv=h.length===6?restore(skey(h,true)):r.length===6?restore(skey(r,false)):restore();
  if(sv&&h.length!==6&&r.length!==6&&sv.m&&sv.m.over) sv=null;   // 開き直したとき：終わった勝負の結果には戻さない（入口から。途中の勝負だけ続きから）
  const w=ANIMALS.includes(Q.get("w"))?Q.get("w"):null;   // CPUと勝負中に誘い合って、読み直したとき：相手の名前
  if(sv) newRoom(sv.room,sv.host,sv);                 // 同じ部屋の続き
  else if(h.length===6) newRoom(h,true,null,w);       // 作った部屋（記録が古いときは、待ち直す）
  else if(r.length===6) newRoom(r,false,null,w);
  if(invRestore()&&!R) home(); else if(!R) lobby();   // リンクで誘っている途中に、画面が読み直された：ホームで「友だちを待っています」から
  setTimeout(recFlush,3000); })();   // 送れていなかった友だち戦の結果を、送り直す

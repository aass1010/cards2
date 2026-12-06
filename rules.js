// ---------- 勝負の決まり（33のスキル） ----------
// 盤の札： {cid,o:持ち主,n:[上,右,下,左],q:[癖],g:踏ん張り,w:鉄壁の辺,gr:成長した数,sp:道連れ,rv:執念,rb:戻る先,home}
// G = {b:[9], h:[[自分の手札],[相手の手札]], lost:[取られた数,取られた数], bar:結界, trap:罠}
// 結界 G.bar = {c:置けないマス, s:置けない側, f:結界の札のマス}（次の1手だけ。その手が終わると消える）
// 罠 G.trap = {c:罠のマス, s:かかる側, f:罠の札のマス}（次の1手だけ。相手には見せない。CPUの先読みにも渡さない）
const NB=[[-1,0,0,2],[0,1,1,3],[1,0,2,0],[0,-1,3,1]]; // [dy,dx,自分の辺,相手の辺]  上・右・下・左
const DG=[[-1,-1],[-1,1],[1,-1],[1,1]];
const CORNER=[0,2,6,8];
const cl=v=>Math.max(1,v);   // 数字は1より下がらない（上は10を超えてもよい）
function qs(cid){ const q=CARDS[cid].q; return q?q:[]; }
function has(x,q){ return (x.q||[]).includes(q); }
function adj(cell){ const y=Math.floor(cell/3),x=cell%3,o=[]; for(const [dy,dx,mi,ti] of NB){ const ny=y+dy,nx=x+dx; if(ny<0||ny>2||nx<0||nx>2) continue; o.push([ny*3+nx,mi,ti]); } return o; }
function diag(cell){ const y=Math.floor(cell/3),x=cell%3,o=[]; for(const [dy,dx] of DG){ const ny=y+dy,nx=x+dx; if(ny<0||ny>2||nx<0||nx>2) continue; o.push(ny*3+nx); } return o; }
function cnt(G,side){ return G.b.filter(c=>c&&c.o===side).length; }
// 点数：盤の自分の色の札＋手札に残った札（後攻は1枚残るので、5対5になる）
function score(G,side){ return cnt(G,side)+G.h[side].filter(x=>x).length; }
function fam(cid){ return CARDS[cid].fam||null; }

// 置くときの数字（場所・流れの癖）
function eff(cid,cell,G,side,real,info){
  const c=CARDS[cid], q=qs(cid); let n=c.n.slice(), add=0;
  const A=(k,v)=>{ add+=v; if(info&&v) info.push([k,v]); };
  const empty=G.b.filter(x=>!x).length;
  if(q.includes("corner")&&CORNER.includes(cell)) A("corner",2);
  if(q.includes("center")&&cell===4) A("center",3);
  if(q.includes("edge")&&!CORNER.includes(cell)&&cell!==4) A("edge",2);
  if(q.includes("lone")&&!adj(cell).some(([t])=>G.b[t]&&G.b[t].o===side)) A("lone",2);
  if(q.includes("pack")) A("pack",cnt(G,side));
  if(q.includes("early")&&empty>=6) A("early",2);   // 先駆け：自分が置くはじめの2枚（先攻は盤0・2枚、後攻は盤1・3枚のとき）
  if(q.includes("late")&&empty<=4) A("late",2);    // 後出し：自分が置く最後の2枚（先攻は4・5枚目、後攻は3・4枚目）
  if(q.includes("under")&&cnt(G,side)<=cnt(G,1-side)-2) A("under",3);
  if(q.includes("upset")&&adj(cell).some(([t])=>G.b[t]&&G.b[t].o!==side&&CARDS[G.b[t].cid].r>c.r)) A("upset",2);   // 下克上：となりに、この札より★が上の相手がいれば
  if(q.includes("rage")) A("rage",(G.lost||[0,0])[side]);
  n=n.map(v=>cl(v+add));
  if(q.includes("gamble")){ n=n.map(v=>cl(v+(real?Math.floor((typeof RULE_RNG==="function"?RULE_RNG:Math.random)()*6):2))); if(info) info.push(["gamble",0]); } // 友だち対戦では、両方の端末で同じ目が出るよう、そろえた乱数を使う
  return n;
}
// 守護：となりにいる「守護」の味方1枚ごとに＋1（盤にいる間ずっと。盤の数字の表示もこの数で出す）
function wb(G,cell,o){ let v=0; for(const [t] of adj(cell)){ const w=G.b[t]; if(w&&w.o===o&&has(w,"ward")&&!w.hold) v++; } return v; }   // hold：見せ方だけの印（置いた守護が、まだ働く前の場面。fx.js が場面の写しに付ける。勝負の盤には付かない）
function val(G,cell,i){ const c=G.b[cell]; return c.n[i]+wb(G,cell,c.o); }
function setc(G,t,o){ G.b[t]=o; }
// 起きたことの記録。演出のために、その時の盤の写しを添える（ev が無いとき＝先読みでは、何もしない）
// st＝「どの札の、どの番の勝負か」の番号。演出は、この番号ごとに1つずつ見せる（中で動いた順と、画面の順をそろえる）
function E(ev,G,o){ if(ev){ o.snap=G.b.slice(); if(CUR&&o.st===undefined) o.st=CUR; ev.push(o); } }
let CUR=0;   // いま勝負している札の番号
function newSt(ev){ return ev?(ev._n=(ev._n||0)+1):0; }

// 1枚を裏返す（鉄壁・踏ん張り・祟り・道連れ・執念）
function flipOne(G,t,side,from,ev,lv,dir){
  const tc=G.b[t];
  if(dir!==undefined&&(Array.isArray(tc.w)?tc.w.includes(dir):tc.w===dir)){ E(ev,G,{t:"guard",cell:t,from,lv,wall:1}); return false; }   // 鉄壁：いちばん小さい数字の辺（置いたときに決まる。同じ数字が並べば、その全部）から攻められても取られない
  if(tc.g){ setc(G,t,{...tc,g:false}); E(ev,G,{t:"guard",cell:t,from,lv}); return false; }
  const prev=tc.o;
  const nt={...tc,o:side};
  if(tc.rv&&tc.rb===undefined){ nt.rb=prev; } else if(tc.rb===side){ nt.rb=undefined; }   // 持ち主が自分で取り返したら、戻る予定は消える
  setc(G,t,nt); G.lost[prev]++;
  E(ev,G,{t:"flip",cell:t,from,side,lv});
  // 祟り・道連れ：攻めた札の勝負が全部終わってから、まとめて働く（修正版。前は取ったその場で働いたので、上→右→下→左のどこにいるかで結果が変わった）
  if(G.b[from]&&(has(tc,"curse")||tc.sp)){ const job={t,from,side,prev,curse:has(tc,"curse"),spite:!!tc.sp}; if(PEND) PEND.push(job); else settle(G,job,ev,lv); }
  return true;
}
let PEND=null;   // いま勝負している札が取った札の、あとで働くスキル（祟り・道連れ）
function settle(G,j,ev,lv){
  const me=G.b[j.from]; if(!me) return;
  if(j.curse){ setc(G,j.from,{...me,n:me.n.map(v=>cl(v-3))}); E(ev,G,{t:"curse",cell:j.from,src:j.t,lv,late:1}); }
  const tc=G.b[j.t];
  if(j.spite&&tc&&tc.sp&&G.b[j.from].o===j.side){ setc(G,j.from,{...G.b[j.from],o:j.prev}); setc(G,j.t,{...tc,sp:false}); G.lost[j.side]++; E(ev,G,{t:"spite",cell:j.from,src:j.t,side:j.prev,lv,late:1}); }
}
// ---------- 勝負の決まり（修正版） ----------
// 札は1枚ずつ動く。1枚が動くときは、まわりの相手と、勝負が始まったときの数字で同時に比べる。
// 取ったときの祟り・道連れは、その札の勝負が終わってから働く。

// 上下左右を比べる（まだ裏返さない）
function cmpSides(G,cell,side,tie){
  const me=G.b[cell], rev=has(me,"rev"), all=[];
  for(const [t,mi,ti] of adj(cell)){ const tc=G.b[t]; if(!tc||tc.o===side) continue;
    const a=val(G,cell,mi), d=val(G,t,ti); all.push([t,mi,ti,a,d,rev?(a<d||(tie&&a===d)):(a>d||(tie&&a===d)),rev]); }
  return all;
}
// 比べた結果のとおりに裏返す
function hitSides(G,cell,side,ev,lv,all,tag,src){
  const out=[];
  for(const [t,mi,ti,a,d,win,rev] of all){
    if(win){ E(ev,G,{t:"duel",cell:t,from:cell,mi,ti,a,d,lv,rev,tag,src}); if(flipOne(G,t,side,cell,ev,lv,ti)) out.push(t); }
    else E(ev,G,{t:"miss",cell:t,from:cell,mi,ti,a,d,lv,tag,src});   // 取れなかった組（演出で ✗ を見せるだけ）
  }
  return out;
}
// 追撃：取った札が、自分の上下左右と比べる（その札の比べ方のスキルだけ。斜め撃・連鎖・吸収は使わない）。その札の祟り・道連れは、この追撃が終わったら
function followUp(G,fc,side,ev,lv,tag,src){
  const me=G.b[fc]; if(!me||me.o!==side) return [];
  const outerP=PEND, outerC=CUR; PEND=[]; CUR=newSt(ev);
  const out=hitSides(G,fc,side,ev,lv,cmpSides(G,fc,side,has(me,"tie")||has(me,"king")),tag,src);
  const jobs=PEND; PEND=outerP; for(const j of jobs) settle(G,j,ev,lv);
  CUR=outerC; return out;
}
// その札の「勝負」：上下左右と斜め撃を同時に比べる → 追撃（取った札が1枚ずつ、取った順）→ 吸収 → 祟り・道連れ
// 置いたときも、号令・仇討ちでもう一度勝負するときも、同じ。置いた瞬間のスキル（角取り・威圧・号令など）は、ここでは働かない
function fight(G,cell,side,ev,lv,tag){
  const me=G.b[cell]; if(!me||me.o!==side) return [];
  const outerP=PEND, outerC=CUR; PEND=[]; CUR=newSt(ev);
  const got=fight1(G,cell,side,ev,lv,tag,me);
  const jobs=PEND; PEND=outerP;
  if(jobs.length){ CUR=newSt(ev); for(const j of jobs) settle(G,j,ev,lv+0.9); }   // この札の勝負（斜め撃・追撃・吸収まで）が全部終わってから、祟り・道連れ
  CUR=outerC; return got;
}
function fight1(G,cell,side,ev,lv,tag,me){
  const tie=has(me,"tie")||has(me,"king"), rev=has(me,"rev");
  // 上下左右と斜めを、勝負が始まったときの数字で同時に比べてから、裏返す
  const sides=cmpSides(G,cell,side,tie), dg=[];
  if(has(me,"diag")) for(const t of diag(cell)){ const tc=G.b[t]; if(!tc||tc.o===side) continue;
    const av=[0,1,2,3].map(k=>val(G,cell,k)), dv=[0,1,2,3].map(k=>val(G,t,k)), a=Math.max(...av), d=Math.min(...dv);
    dg.push([t,av.indexOf(a),dv.indexOf(d),a,d,rev?(a<d||(tie&&a===d)):(a>d||(tie&&a===d))]); }   // 逆さは、斜め撃にも効く（こちらの一番大きい数字が、相手の一番小さい数字より小さければ勝ち）
  let got=hitSides(G,cell,side,ev,lv,sides,tag,cell);
  for(const [t,mi,ti,a,d,win] of dg){
    if(win){ E(ev,G,{t:"duel",cell:t,from:cell,a,d,lv,how:"diag",mi,ti,tag,src:cell}); if(flipOne(G,t,side,cell,ev,lv,ti)) got.push(t); }   // 斜め撃が比べた相手の一番小さい数字の辺が鉄壁なら、取れない
    else E(ev,G,{t:"miss",cell:t,from:cell,a,d,lv,how:"diag",mi,ti,tag,src:cell}); }   // 斜めで取れなかった組も、上下左右と同じく画面に出す
  // 連鎖・王威（追撃）：取った札が1枚ずつ、取った順（上→右→下→左→斜め）に、その時の盤で勝負する（1回だけ。追撃で取った札からは広がらない）
  if(has(me,"chain")||has(me,"king")) for(const fc of got.slice()) got=got.concat(followUp(G,fc,side,ev,lv+0.5,tag,cell));
  // 吸収：この札の勝負で取った分だけ（追撃の分も入る。号令・仇討ちでこの札が勝負したときも入る）
  if(has(me,"drain")&&got.length){ CUR=newSt(ev); setc(G,cell,{...G.b[cell],n:G.b[cell].n.map(v=>cl(v+got.length))}); E(ev,G,{t:"drain",cell,v:got.length,lv:lv+0.75,tag}); }
  return got;
}
// 挟撃（勝負ではない。オセロのように、味方とはさんだ相手を自分の物にする）
// 置いた札の勝負（追撃・吸収・祟り・道連れまで）が全部終わったあと、置いた札がまだ自分の物なら：
//   たて・よこの一列に「置いた札 ― 相手 ― 味方」と並び、置いた札か向こうの味方のどちらかが挟撃を持っていれば、あいだの相手は自分の物になる（2列あれば同時に）
// 勝負で取るのではないので、数字は比べない。鉄壁・不屈・執念・祟り・道連れ・吸収・連鎖・仇討ちは働かない（道連れで持ち主が変わるのと同じ扱い）。怒りの数には入る
// 起きるのは、札を置いたときだけ（追撃・号令・仇討ちでは起きない。相手が自分からあいだに置いても、何も起きない）
function pinchFar(G,cell,t,side,mine){   // 向こうの味方のマス（はさんでいなければ -1）。mine：置く札が挟撃を持っているか
  const py=2*Math.floor(t/3)-Math.floor(cell/3), px=2*(t%3)-cell%3; if(py<0||py>2||px<0||px>2) return -1;
  const f=py*3+px, fc=G.b[f]; return fc&&fc.o===side&&(mine||has(fc,"pinch"))?f:-1;
}
function pinch(G,cell,side,ev){
  const me=G.b[cell]; if(!me||me.o!==side) return [];   // 置いた札が道連れで相手の物になっていたら、起きない
  const hit=[]; for(const [t] of adj(cell)){ const tc=G.b[t]; if(!tc||tc.o===side) continue; const far=pinchFar(G,cell,t,side,has(me,"pinch")); if(far>=0) hit.push([t,far]); }
  if(!hit.length) return [];
  const pre=ev?G.b.slice():null, st=newSt(ev);
  for(const [t] of hit){ const tc=G.b[t]; G.lost[tc.o]++; setc(G,t,{...tc,o:side,rb:tc.rb===side?undefined:tc.rb}); }   // 持ち主だけが変わる（不屈・盾・道連れ・執念は、使われずにそのまま残る）
  for(const [t,far] of hit) E(ev,G,{t:"pinch",cell:t,from:cell,far,side,lv:2,st,pre});
  return hit.map(h=>h[0]);
}
// 置いて裏返せる数（回転の向きを決めるため）
// 修正版：鉄壁の辺に当たるもの・不屈でこらえるものは「取れない」と数える（威圧・封印より前に、上下左右だけで数える）
function countFlips(G,cell,side,n,tie,rev,pin){
  let k=0;
  for(const [t,mi,ti] of adj(cell)){ const tc=G.b[t]; if(!tc||tc.o===side) continue;
    if(pinchFar(G,cell,t,side,pin)>=0) continue;   // 挟撃ではさんでいる相手は、どの向きでも（勝負のあとで）自分の物になるので、数に入れない＝ほかの相手を多く取れる向きを選ぶ
    const d=val(G,t,ti), a=n[mi]+wb(G,cell,side); if(!(rev?(a<d||(tie&&a===d)):(a>d||(tie&&a===d)))) continue;
    if(Array.isArray(tc.w)?tc.w.includes(ti):tc.w===ti) continue;   // 鉄壁
    if(tc.g) continue;                                             // 不屈
    k++; }
  return k;
}
// 結界：置いた札のとなりの空きマスのうち、選べるマス（この手が終わったあとの空きが1マスだけのときは、選べない＝相手が置けなくなるため）
function barCells(G,cell){ if(G.b.filter(x=>!x).length<2) return []; return adj(cell).map(([t])=>t).filter(t=>!G.b[t]); }
// 選ばなかったとき（CPU・先読み）：この札のいちばん小さい数字の辺の前をふさぐ（同じなら 上→右→下→左 の順で先のほう）
// 鉄壁の盾の辺は、もう取られないので、ほかに選べるマスがあれば外す
function pickBar(G,cell,cs){ const me=G.b[cell], w=(me&&me.w)||[]; let best=cs[0], bv=1e9; for(const [t,mi] of adj(cell)){ if(!cs.includes(t)) continue; const v=val(G,cell,mi)+(w.includes(mi)?100:0); if(v<bv){ bv=v; best=t; } } return best; }
// bar：結界・罠を張るマス（その札だけ。1枚の札が両方を持つことはない）
function play(G,side,hi,cell,ev,real,bar){
  const tr=G.trap;
  G.b=G.b.slice(); G.h=[G.h[0],G.h[1]]; G.lost=(G.lost||[0,0]).slice(); G.bar=undefined; G.trap=undefined;   // 前の手の結界・罠は、この手で消える
  const cid=G.h[side][hi]; G.h[side]=G.h[side].slice(); G.h[side][hi]=null;
  const q=qs(cid), info=[]; let n=eff(cid,cell,G,side,real,info);
  const tie=q.includes("tie")||q.includes("king"), rev=q.includes("rev");
  if(q.includes("turn")){ let best=n,bk=-1,br=0; for(let r=0;r<4;r++){ const m=[0,1,2,3].map(i=>n[(i-r+4)%4]); const k=countFlips(G,cell,side,m,tie,rev,q.includes("pinch")); if(k>bk){ bk=k; best=m; br=r; } } if(br) info.push(["turn",br]); n=best; }   // 回ったときだけ「回転」。br：時計回りに何個ぶん回ったか（1〜3。見せるときの、数字が回る動きに使う）
  const pc={cid,o:side,n,q:q.slice(),g:q.includes("guard"),w:q.includes("wall")?n.map((v,i)=>v===Math.min(...n)?i:-1).filter(i=>i>=0):[],sp:q.includes("spite"),rv:q.includes("revive"),home:side};
  setc(G,cell,pc); E(ev,G,{t:"put",cell,side,info});
  // 罠：置く瞬間のスキル（上がる → 回転）で数字・向き・盾が決まったあと、威圧・封印より前に下がる（踏んだ瞬間）。盾の辺は変わらない
  if(tr&&tr.s===side&&tr.c===cell){ setc(G,cell,{...G.b[cell],n:G.b[cell].n.map(v=>cl(v-3))}); E(ev,G,{t:"trap",cell,from:tr.f,side,lv:1}); }
  // 置いた瞬間のスキル：札に書いてある順（左から）に1つずつ働く（威圧・封印）
  let flipped=[];
  for(const k of q){
    if(k==="awe"||k==="seal") for(const [t] of adj(cell)){ const tc=G.b[t]; if(!tc) continue;
      if(k==="awe"&&tc.o!==side){ setc(G,t,{...G.b[t],n:G.b[t].n.map(v=>cl(v-1))}); E(ev,G,{t:"debuff",q:"awe",cell:t,from:cell,lv:1}); }
      if(k==="seal"&&tc.o!==side&&(G.b[t].q||[]).length){ setc(G,t,{...G.b[t],q:[],g:false,w:[],sp:false,rv:false,rb:undefined}); E(ev,G,{t:"seal",q:"seal",cell:t,from:cell,lv:1}); } }
  }
  // 置いた札の勝負
  flipped=flipped.concat(fight(G,cell,side,ev,1,null));
  // 挟撃：置いた札の勝負が全部終わってから（勝負ではないので、仇討ちのきっかけにはならない）
  const pinched=pinch(G,cell,side,ev);
  // 号令：置いた札の勝負のあと、となりの味方が、もう一度勝負する（その味方自身の、勝負のスキルで。この手で取ったばかりの札は動かない）
  if(q.includes("cheer")&&G.b[cell].o===side) adj(cell).forEach(([t])=>{ const tc=G.b[t]; if(tc&&tc.o===side&&!flipped.includes(t)&&!pinched.includes(t)) flipped=flipped.concat(fight(G,t,side,ev,3,"cheer")); });   // 挟撃で自分の物にしたばかりの札も、動かない
  // 仇討ち：味方の札が取られたら、取られた側の「仇討ち」の札が、もう一度勝負する（1手に1回。仕返しへの仕返しは起きない）
  if(flipped.length) G.b.forEach((c,t)=>{ if(c&&c.o!==side&&has(c,"avenge")) fight(G,t,c.o,ev,4,"avenge"); });
  // 成長：相手（こちら）が札を置いたので、相手の成長の札が育つ（勝負が全部終わってから）
  // 修正版：盤が埋まって終わる最後の1手では育たない（執念と同じ。もう勝負が無いので意味がない）
  if(G.b.some(x=>!x)) G.b.forEach((c,t)=>{ if(c&&c.o!==side&&has(c,"grow")){ setc(G,t,{...c,n:c.n.map(v=>cl(v+1)),gr:(c.gr||0)+1}); E(ev,G,{t:"grow",cell:t,lv:5}); } });
  // 執念（戻ってきたら、数字が全部＋1）：次は相手の番。相手の札で、こちらに取られていたものが戻る（盤が埋まって終わるときは、もう番が来ないので戻らない）
  if(G.b.some(x=>!x)) G.b.forEach((c,t)=>{ if(c&&c.rb===1-side&&c.o===side){ setc(G,t,{...c,o:1-side,rb:undefined,rv:false,n:c.n.map(v=>v+1)}); E(ev,G,{t:"back",cell:t,side:1-side,lv:5}); } });
  // 結界：手が全部終わったとき、結界の札がまだ自分の物なら、選んだマスに、相手は次の1手だけ置けない（選べるマスがなければ、働かない）
  const bc=G.b[cell]; if(bc&&bc.o===side&&has(bc,"barrier")){ const cs=barCells(G,cell); if(cs.length){ const b=cs.includes(bar)?bar:pickBar(G,cell,cs); G.bar={c:b,s:1-side,f:cell}; E(ev,G,{t:"barrier",cell:b,from:cell,side,lv:6}); } }
  // 罠：結界と同じ選び方・同じ時機で張る（手が全部終わったとき、罠の札がまだ自分の物なら）。選ばなかったとき（先読み）は、いちばん小さい数字の辺の前
  if(bc&&bc.o===side&&has(bc,"trap")){ const cs=barCells(G,cell); if(cs.length){ const b=cs.includes(bar)?bar:pickBar(G,cell,cs); G.trap={c:b,s:1-side,f:cell}; E(ev,G,{t:"trapset",cell:b,from:cell,side,lv:6}); } }
  return flipped.length;
}

// ---------- 相手の考え ----------
function evalG(G){ // 相手(1)から見た良さ
  let v=(cnt(G,1)-cnt(G,0))*10;
  G.b.forEach((c,i)=>{ if(!c) return; const y=Math.floor(i/3),x=i%3;
    for(const [dy,dx,mi] of NB){ const ny=y+dy,nx=x+dx; if(ny<0||ny>2||nx<0||nx>2) continue; if(G.b[ny*3+nx]) continue;
      const w=(c.n[mi]-5)*0.4; v+= c.o===1? w : -w; }
    if(c.g) v+= c.o===1?1.5:-1.5; });
  return v;
}
function moves(G,side){ const m=[]; const seen={}, blk=G.bar&&G.bar.s===side?G.bar.c:-1; G.h[side].forEach((cid,i)=>{ if(!cid||seen[cid]) return; seen[cid]=1; for(let c=0;c<9;c++) if(!G.b[c]&&c!==blk) m.push([i,c]); }); return m; }   // 結界のマスには置けない
function search(G,side,d,a,b){
  const full=G.b.every(x=>x);
  if(full) return (score(G,1)-score(G,0))*100;
  if(d===0) return evalG(G);
  const ms=moves(G,side); if(!ms.length) return evalG(G);
  if(side===1){ let v=-1e9; for(const [i,c] of ms){ const g={b:G.b,h:[G.h[0],G.h[1]],lost:G.lost,bar:G.bar}; play(g,1,i,c,null); v=Math.max(v,search(g,0,d-1,a,b)); a=Math.max(a,v); if(a>=b) break; } return v; }
  let v=1e9; for(const [i,c] of ms){ const g={b:G.b,h:[G.h[0],G.h[1]],lost:G.lost,bar:G.bar}; play(g,0,i,c,null); v=Math.min(v,search(g,1,d-1,a,b)); b=Math.min(b,v); if(a>=b) break; } return v;
}
if(typeof module!=="undefined") module.exports={play,search,evalG,moves,cnt,score,eff,adj,barCells};

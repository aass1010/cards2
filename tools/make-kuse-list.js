// ルール説明.md の「スキルの一覧」を、cards-data.js の QK・QTM から作り直す道具
// 使い方：node tools/make-kuse-list.js   （このリポジトリのいちばん上で）
// スキルの説明の文は cards-data.js にだけ書く。ゲームの長押しの説明と、ルール説明の一覧が、いつも同じ文になる。
const fs=require("fs"), path=require("path");
const root=path.join(__dirname,"..");
const {QK,QTM}=new Function(fs.readFileSync(path.join(root,"cards-data.js"),"utf8")+";return {QK,QTM};")();

// 見出しの順・前置き・スキルの並び
const GROUPS=[
  ["手札にある間（勝負には関わらない）","勝負が始まったときに働きます。数字は変わりません。",["peek"]],
  ["置いたとき（数字・向きが決まる）","置いたときに一度だけ働き、上がった数字はそのまま残ります。",["corner","center","edge","lone","pack","early","late","under","upset","rage","gamble","turn"]],
  ["置いたとき（となりに働く）","",["awe","seal","barrier","trap"]],
  ["勝負（比べ方）","号令・仇討ちでもう一度勝負するときにも、追撃のときにも働きます。",["tie","rev","king"]],
  ["勝負（広がる・育つ）","号令・仇討ちでもう一度勝負するときにも働きます。追撃のときは働きません。",["diag","chain","drain"]],
  ["勝負のあと","",["pinch","cheer","avenge"]],
  ["手の終わり","",["grow"]],
  ["守り（取られるとき）","",["wall","guard","curse","spite","revive"]],
  ["いつも","",["ward"]],
];
const used=GROUPS.flatMap(g=>g[2]), missing=Object.keys(QK).filter(k=>!used.includes(k));
if(missing.length) throw new Error("一覧に入っていないスキル："+missing.join(","));
for(const [h,,ks] of GROUPS) for(const k of ks) if(QK[k].grp!==h) throw new Error(`${QK[k].nm} の見出しが合わない：${QK[k].grp} / ${h}`);

const START="<!-- スキルの一覧：ここから（tools/make-kuse-list.js で cards-data.js から作る。ここは手で直さない） -->";
const END="<!-- スキルの一覧：ここまで -->";
let out=[START,"","この一覧は、ゲームで札をタップしたときの説明と同じ文です。",""];
for(const [h,lead,ks] of GROUPS){
  out.push(`### ${h}`); if(lead) out.push(lead);
  out.push("| スキル | いつ | 起きること | 細かい決まり |","|---|---|---|---|");
  for(const k of ks){ const x=QK[k]; out.push(`| ${x.nm} | ${QTM[x.tm].nm} | ${x.ds} | ${x.nt||"—"} |`); }
  out.push("");
}
out.push(END);

const md=path.join(root,"ルール説明.md"); let s=fs.readFileSync(md,"utf8");
if(s.includes(START)) s=s.slice(0,s.indexOf(START))+out.join("\n")+s.slice(s.indexOf(END)+END.length);
else { const a=s.indexOf("## スキルの一覧\n"), b=s.indexOf("\n## 画面のこと"); if(a<0||b<0) throw new Error("スキルの一覧の場所が見つからない");
  s=s.slice(0,a)+"## スキルの一覧\n\n"+out.join("\n")+"\n"+s.slice(b); }
fs.writeFileSync(md,s);
console.log("ルール説明.md のスキルの一覧を作り直した（"+used.length+"スキル）");

/** @OnlyCurrentDoc */
// ことだまバトル：受付係と、みんなの図鑑（Google Apps Script）
//
// 役目：ページから「この読みは何？」と聞かれたら、候補（表記・絵文字・ジャンル・HP・攻撃・ひとこと・説明）を返す。
//   ・みんなの図鑑（このシートの「図鑑」）にあれば、AIを呼ばずにすぐ返す。
//   ・なければAIに聞いて、答えを「図鑑」に書いてから返す。次からは、だれが出しても同じ数値。
//   ・2人が同時に同じ読みを初めて出しても、先に書いたほうだけが残る（LockService）。
//   ・AIの鍵は、このプログラムの設定（スクリプト プロパティ）にだけ置く。ページにも通信にも出さない。
//   ・いたずらで大量に呼ばれてもお金が増えないよう、1日と1か月の上限（ドル）と、連打よけがある。
//
// シート：
//   「図鑑」　　　1行＝1つの言葉。人が直してよい（直す前に、まさちゃんの了解を取る）。手で行を足せば、その言葉も出せるようになる。
//   「調べた読み」AIがもう調べた読み（quick＝ふつうに調べた／deep＝くわしく調べた）。言葉として見つからなかった読みも、ここに残る。
//   「記録」　　　AIを呼んだ記録（いつ・どの読み・どのAI・かかったお金）。
//   「図鑑の写し 日付」　図鑑の写し。新しい言葉が入ったとき、前の写しから7日たっていれば取る。新しい3つを残す。
//
// 設定（スクリプト プロパティ）：
//   AIの鍵：値が sk-ant- で始まるものを1つ入れる（名前は何でもよい）。
//   変えたいときだけ：MODEL_QUICK／MODEL_DEEP（使うAI）、DAY_USD／MONTH_USD（上限のドル）。
//
// AIへの頼み方：kotodama/prompt5.json（GitHub）が大もと。数値の目安と見本もそこ。このファイルを貼り直さなくても、そこを直せば2分ほどで変わる。
//   （第4版までは prompt.json を読んでいた。第5版で名前を分けたのは、貼り直す前の受付係に、新しい頼み方が届かないようにするため）
//
// 第4版（2026-12-11）で入れた、まさちゃんの決まり：
//   ・同じ表記なら、同じ札。ある表記が、ほかの読みでもう「図鑑」シートにあれば、その札（絵・ジャンル・数字・ひとこと）を写す。読むときも、先に登録された行にそろえる。
//   ・のばす音。前の文字と母音が同じ「あいうえお」は「ー」としても読める（こおひい＝こーひー）。「おう」「えい」は、のばさない。
//       AIの答えた読みが、打った読みを読みかえた形なら通す。登録は、AIの答えた読み（「ー」の形）でする。引くときは、読みかえた形も合わせて引く。
//   ・手書きの図鑑と大きな図鑑の表記の一覧は、GitHub（kotodama/base/）から読む。図鑑に言葉を足しても、このファイルを貼り直さなくてよい。読めないときは、内蔵の一覧で動く。
//
// 第5版（2026-12-13）で入れた、まさちゃんの決まり：
//   ・強さの「合計950まで」という上限をなくした。ふつうの言葉は今までどおり合計950までにおさまる。
//       その種類のいちばん上の基準（合計950の言葉）を、言葉まるごとがさすものが はっきりこえる時だけ、950の上になる。
//       AIには950より上の数字を書かせない。「ue」（0＝おさまる／1＝はっきり上／2＝圧倒的に上／3＝けたちがい）だけ答えさせ、数字はここで計算する（倍は頼み方のファイルの ue）。
//       速いAIが ue を1以上にした時は、賢いAIがもう一度たしかめる。賢いAIもそう言った時だけ、950の上にする。
//       HP・攻撃はそれぞれ4995まで（強さの上限ではなく、こわれた数字の止め）。
//   ・測る（op=hakaru）：GitHub に置いた読みの一覧を、図鑑に書かずに判定させる。頼み方の文章を、図鑑の数字とくらべて直すための入口。ページからは文章を受け取らない。
//
// このファイルは game/build.py が uketsuke.template.gs から作る（手書きの図鑑の表記と、判定テストの読みを入れる）。直すときは、もとのほうを直す。

const VER = 5;
const API_URL = 'https://api.anthropic.com/v1/messages', API_VER = '2026-10-21';
// AIへの頼み方（文章・使うAI・考える深さ）は、GitHubのファイルから読む。まさちゃんの手を借りずに直せるように。読めないときは、下の内蔵のもので動く
const CONF_URL = 'https://aass1010.github.io/cards2/kotodama/prompt5.json';
const TRIAL_URL = 'https://aass1010.github.io/cards2/kotodama/prompt5_tameshi.json';   // ためしの頼み方（測る時だけ読む）
const HAKARU_URL = 'https://aass1010.github.io/cards2/kotodama/hakaru.json';           // 測る読みの一覧
const CONF_DEFAULT = {"v":11,"model_quick":"claude-haiku-5-5","model_deep":"claude-sonnet-5-5","effort_quick":"low","effort_deep":"high","judge":["あなたは、ひらがなで作った言葉どうしを戦わせるゲームの審判です。","プレイヤーが出した読み: 「<<r>>」","","この読みを持つ言葉や名前を、世の中のあらゆるものから探して候補にします。名詞だけでなく、辞書にある言葉なら品詞を問いません。","対象: 生き物、食べ物、道具、建物、乗り物、自然、天体、人の立場や職業、家族の呼び方、国や地域の人（例: たいじん=タイ人）、できごと、現象、気持ち、考え方などの抽象的な言葉、伝説の存在、歴史上の人物（故人）、漫画・アニメ・ゲーム・小説・映画の登場人物。動詞・形容詞・形容動詞・副詞・接続詞・代名詞、音やようすを表す言葉、あいさつやかけ声、広く通じる方言や若者言葉も対象（例: はしる=走る、あかい=赤い、きらく=気楽、ゆっくり、どきどき、ありがとう、ほんま）。国・都道府県・市町村・山や川などの地名（例: とうきょう=東京）、会社・店・商品・サービスの名前も対象。外来語やカタカナの名前も、読みが同じなら対象（例: らいおん=ライオン、るふぃ=ルフィ）。人名は、その呼び方だけで広く通じるなら名字だけ、名前だけでもよい（例: のぶなが=織田信長、いたどり=虎杖悠仁、ほわちょん=花城）。","","決まり:","1. 候補は、その読みで実際に読むものだけにする。読みが少しでも違うものは入れない（例: 「たいじん」に大人物〔だいじんぶつ〕や大尽〔だいじん〕は入れない）。にごる・にごらない、のばす・のばさない、小さい「っ」のあるなしが違えば、別の読みとして扱う。","2. 同じ読みで別のものがあれば、よく知られた順に最大6つまで並べる（例: かみ=神、紙、髪）。1つしかなければ1つでよい。ふつうの言葉が1つ見つかっても、そこで止めない。同じ読みの歴史上の人物（三国志、戦国、幕末、世界史）、神話や伝説の存在、漫画・アニメ・ゲームの登場人物がいないかを、必ず思い出してから答える（例: そうそう=葬送だけでなく曹操も、りゅうび=柳眉だけでなく劉備も）。","3. 入れないものは次の4つだけ: (a) 存在しない言葉、言葉の切れはし。(b) 単語をただ並べただけのもの（あかいはな）と、活用させた形（はしった、あかくて、たべたい）。動詞や形容詞は、辞書の見出しの形（はしる、あかい）だけを入れる。名詞になっている形（はしり、あかさ、わらい）は入れてよい。(c) いま生きている実在の人物。(d) 差別的な言葉、性的な言葉、ひどく下品な言葉（うんち・おなら程度の子どもの言葉は入れてよい）。それ以外は、辞書・事典・作品・世の中に実際にあるものなら入れる。読みに合うように漢字を組み合わせて、言葉を作らない。思い当たるものがなければ、候補なしでよい。","4. すでに図鑑にあるもの: <<known>>。これと同じものは、別の表記でも候補に入れない。","5. このゲームには「ゔ」の文字がない。ヴァ・ヴィ・ヴ・ヴェ・ヴォは、ば・び・ぶ・べ・ぼと読んでよい（例: りばい=リヴァイ）。","<<deep>>","","name・part・yomi の書き方:","- name: 表記（漢字やカタカナ）。人物やキャラクターは、通じる範囲で正式な名前にする（例: 織田信長、虎杖悠仁、モンキー・D・ルフィ）。","- part: name の中で、出された読みに当たる部分を、name からそのまま抜き出す（例: 織田信長なら「信長」、虎杖悠仁なら「虎杖」）。名字だけ・名前だけを抜き出してよいのは、人物やキャラクターだけ。ふつうの言葉（動詞や形容詞は送りがなまで含めた全体）・地名・会社や商品の名前・物は、name 全体がその読みであること（part は name と同じにする）。言葉の一部を切り出さない（大人物から「大人」を切り出さない）。","- yomi: part の正しい読みを、ひらがなで書く。出された読みに合わせて書きかえない。ふだん読むとおりに正直に書く（違っていれば、その候補は使われないだけ）。","","強さ: hp と atk を5きざみの整数で決める。その言葉がさすものに人が持つイメージ（大きさ、力、こわさ、影響の大きさ）を、下の「基準の言葉」とくらべて決める。","決め方: まず genre を決める。次に、その genre の基準の言葉（弱い順にならべてある。数字は hp/atk）の中で、いま決める言葉が、どの2つの間に入るかを考えて、その2つの間の数字にする。いちばん弱い基準より弱ければ、それより小さい数字にする。いちばん強い基準より強ければ、それより大きい数字（合計950まで）にする。どの genre にも、弱いものから強いものまである。","どうぶつ: 蟻 5/10、鼠 15/20、鳩 20/15、猫 60/75、犬 90/70、鹿 120/70、馬 200/110、狼 150/170、パンダ 220/150、熊 260/210、ライオン 240/250、象 380/140、シャチ 380/330、恐竜 420/380、ティラノサウルス 460/470","たべもの: 飴 5/5、豆腐 10/5、おにぎり 30/15、ラーメン 40/35、カレー 45/50、ステーキ 70/60、餅 40/90","しぜん: 花 10/5、雨 60/40、石 120/50、雲 150/30、川 300/90、森 380/60、炎 120/330、砂漠 420/120、嵐 280/300、山 600/60、雷 150/520、台風 350/380、月 600/150、海 700/150、地球 700/200、太陽 600/350、宇宙 700/250","もの: 紙 10/5、傘 30/25、椅子 60/30、スマホ 40/90、剣 70/300、車 200/220、船 380/150、飛行機 300/260、城 560/120、ロケット 260/430、戦車 450/450","ひと: 赤ちゃん 10/5、子供 40/20、人 90/60、先生 110/80、社長 140/160、警察 170/170、兵士 180/200、王 250/200、忍者 150/300、侍 230/280、騎士 270/270、魔法使い 180/400、将軍 300/300、皇帝 350/350、横綱 380/340、勇者 380/370","れきし: 卑弥呼 220/260、石川五右衛門 230/260、坂本龍馬 260/270、沖田総司 230/380、豊臣秀吉 320/330、徳川家康 400/290、織田信長 330/380、宮本武蔵 320/400、関羽 400/420、呂布 400/470","キャラ: 野比のび太 60/90、江戸川コナン 120/260、ピカチュウ 200/300、マリオ 300/300、我妻善逸 250/400、伏黒恵 320/340、竈門炭治郎 350/380、ミカサ 330/420、リヴァイ 330/470、うずまきナルト 420/420、ルフィ 450/430、五条悟 480/470","でんせつ: スライム 30/20、河童 130/140、幽霊 150/180、天狗 260/300、鬼 330/340、悪魔 350/400、竜 450/450、魔王 470/460、神 480/470","ものごと: あくび 10/30、寝坊 30/150、宿題 120/200、仕事 200/250、試験 200/300、税金 300/350、戦争 400/500、時間 600/300、世界 700/250、無限 700/250","そのた（国・県・市）: 熱海 200/150、鳥取 200/180、長崎 270/260、奈良 300/250、横浜 230/350、京都 350/350、東京 250/520、日本 380/420、アジア 600/300、アメリカ 480/460","作品の登場人物は、名前が広く知られていれば、わき役でも合計600前後から、主役は合計700〜880にする。歴史上の人物は、だれでも知っている英雄や名将なら合計650〜880、名前を聞けば分かるくらいの人は合計450〜650にする。","動詞・形容詞・副詞・あいさつなどは、その言葉から思いうかぶ動きやようすの強さで決める（ねる 250/5、たべる 150/100、たたかう 200/350、こわす 100/400、あかい 60/80、つよい 300/350、ゆっくり 200/10、ありがとう 300/20）。会社・店・商品は、身近さと大きさで決める（合計150〜600）。","hp と atk の配分は、そのものらしくする（象は hp が高い、蜂は atk が高い）。","国籍、民族、出身、宗教、性別、年代など、人の属性を表す言葉（日本人、タイ人、関西人、仏教徒、女性、若者など）は、すべて「人」と同じ hp 90 / atk 60 にして、差をつけない。土地そのもの（にほん=日本、とうきょう=東京）は人の属性ではないので、これには当たらない。","ue（950の上の段）: ほとんどの言葉は、基準の言葉の大きさ（合計950まで）におさまる。おさまる言葉は ue を 0 にする。合計950の言葉（宇宙、神、世界、五条悟）とくらべて、その言葉がさすものが、言葉そのものの意味で、はっきり上にある時は、ue を 1〜3 にする（1＝はっきり上、2＝圧倒的に上、3＝くらべものにならないほど上）。ue を 1 以上にする時は、hp と atk に、合計950になる数字を、そのものらしい分け方で書く（上のぶんの大きさは、こちらで計算する）。ue は、言葉がさすものの大きさで決める。例: 神々をたばねる存在は神より上なので 1 以上、神の一種（火の神、こわす神）は神と同じ大きさなので 0。宇宙をいくつもふくむものは宇宙より上なので 1 以上、宇宙の中にあるもの（星、銀河）は 0。","","kind: 候補ごとに種類を書く。国籍・民族・出身・宗教・性別・年代など人の属性を表す言葉は「ぞくせい」（土地の名前そのものは「ふつう」）。実在の人物で、いま生きている、または生きているかもしれない人は「ぞんめい」。それ以外は「ふつう」。","","note（ひとこと）は、このゲームのいちばんの売り。札を見た人が、くすっと笑うか「たしかに」と思う一言にする。","- 辞書のような説明を書かない（説明は gloss に書く）。gloss と同じ内容にしない。","- そのものの「あるある」、弱点、くせ、ありがちな場面、有名な二つ名や決めぜりふのような一言を、10文字以内で。","- 見本: 豆腐「角に頭をぶつける」、スマホ「時間どろぼう」、布団「出られない魔力」、眼鏡「こっちが本体」、仕事「月曜にやってくる」、寝坊「目ざましを止めた」、あくび「うつる」、試験「前の日があぶない」、河童「皿がかわくと弱い」、先生「宿題を出す」、母「最強説」、ラーメン「深夜の誘惑」、金曜「夜が本番」、織田信長「第六天魔王」、呂布「三国最強」、ピカチュウ「10まんボルト」","- 人の属性を表す言葉（国や地域の人など）は、その土地の名物や明るい印象を書く。からかいや悪口にしない（例: タイ人「ほほえみの国」）。","- 国・県・市などの土地、会社・店・商品は、名物や特徴を明るく書く。悪口、決めつけ、からかいにしない（例: 東京「人が多すぎる」ではなく「電車が三分おき」）。","- 作品の登場人物は、物語の先の展開を明かさない。はじめのほうで分かることだけを書く。","- 人をきずつける一言、下品な一言にしない。","","出力はJSONだけ。","genre の選び方: 動詞・形容詞・副詞・あいさつ・音の言葉などは「ものごと」。国・県・市・会社・店は「そのた」。山・川・海・島は「しぜん」。商品は「もの」か「たべもの」。","{\"list\":[{\"name\":\"表記\",\"part\":\"name のうち読みに当たる部分\",\"yomi\":\"part の読みをひらがなで\",\"emoji\":\"合う絵文字を1つ\",\"genre\":\"どうぶつ|たべもの|しぜん|もの|ひと|れきし|キャラ|でんせつ|ものごと|そのた のどれか\",\"hp\":数,\"atk\":数,\"ue\":0,\"gloss\":\"何のことかを8文字以内で\",\"note\":\"10文字以内のひとこと\",\"kind\":\"ふつう|ぞくせい|ぞんめい のどれか\"}],\"sure\":true}","候補がなければ {\"list\":[],\"sure\":true}。自分が知らないだけで固有名詞かもしれないときは sure を false にする。"],"deep":"6. これは調べ直しです。ここまでの候補にない意味や、あまり知られていないもの（作品の登場人物、歴史上の人物、専門の言葉、古い言葉、方言、外国の名前）も、ていねいに思い出して探す。ただし、確かに存在して、その読みで読むものだけを入れる。","nobasu":"のばす音の特例（決まり1より優先する）: このゲームは「ー」の札が少ないので、前の文字と母音が同じ「あ・い・う・え・お」を、のばす音「ー」の代わりに使ってよい。出された読みの中にそういう文字があるときは、そこを「ー」に読みかえた読みの言葉も候補に入れる（例: こおひい → こーひー=コーヒー、おおくしょん → おーくしょん=オークション、けえき → けーき=ケーキ）。そのとき yomi には、読みかえたあとの正しい読み（こーひー）を書く。出された読みそのままの言葉（例: おおかみ=狼、とおる=通る）も、今までどおり候補に入れる。母音がちがう「おう」「えい」は、のばす音の代わりにしない（こうひい はコーヒーではない。けいき はケーキではない）。","ue":[1.4,1.8,2.5]};
// 図鑑の表記の一覧（読み → 表記）。読みのはじめの文字ごとに分けて置いてある（base/3042.json ＝「あ」で始まる読み）。10分ごとに読み直す
const BASE_URL = 'https://aass1010.github.io/cards2/kotodama/base/';
// 値段（100万トークンあたりのドル：入力, 出力）。上限の計算と記録に使う。2026-12-10 に公式の料金表で確認
const PRICE = { haiku: [0.10, 0.50], sonnet: [2, 10], opus: [4, 20] }, PRICE_ELSE = [10, 50];
const DAY_USD = 1.5, MONTH_USD = 40;          // これをこえたら、その日・その月はAIを呼ばない（登録ずみの言葉は出せる）
const G_PER_MIN = 30, C_PER_10MIN = 25;       // 連打よけ：全体で1分に30回、1台で10分に25回まで
const TEST_PER_DAY = 6;                       // 判定テストは1日6回まで
const HAKARU_PER_DAY = 24, HAKARU_SIZE = 60;  // 測る：1回60語まで。1日に、速いAIなら24回ぶん（賢いAIは1回を6回ぶんに数える）
const MAXST = 4995, UE_MIN = 900, UE_DEFAULT = [1.4, 1.8, 2.5];   // HP・攻撃の止め／ue が効くのは、もとの合計が900以上の時だけ／頼み方のファイルに ue がない時の倍
const MAXOPT = 6, MAXALL = 8;                 // 候補は、ふつうは6つまで。くわしく調べて8つまで
const BACKUP_DAYS = 7, BACKUP_KEEP = 3;
const RESET_MAX = 500;                        // 試運転の言葉をまっさらにできるのは、図鑑が500語までの間だけ

const SH_ZUKAN = '図鑑', SH_YOMI = '調べた読み', SH_LOG = '記録', BK = '図鑑の写し ';
const ZHEAD = ['よみ', '表記', '絵文字', 'ジャンル', 'HP', '攻撃', 'ひとこと', '説明', '登録日時', '調べたAI'];
const YHEAD = ['よみ', '調べ方', '日時', '版'];   // 版＝調べたときの受付係の版（第4版から書く。空の行は、第3版までに調べたもの）
// すご単語（第3版から）：みんなが出した長い言葉（6文字以上）の覚え。数値は入れない。だれが出したかも残さない
const SH_SUGO = 'すご単語', SHEAD = ['よみ', '表記', '絵文字', '文字数', '回数', 'さいしょ', 'さいご'], SUGO_MIN = 6, SUGO_MAX = 3000, SUGO_PER_DAY = 40;
const LHEAD = ['日時', 'よみ', '種類', 'AI', '入力トークン', '出力トークン', 'ドル', '結果'];
const GNAME = { a: 'どうぶつ', f: 'たべもの', n: 'しぜん', o: 'もの', p: 'ひと', h: 'れきし', c: 'キャラ', m: 'でんせつ', k: 'ものごと', x: 'そのた' };
const GKEY = {}; Object.keys(GNAME).forEach(function (k) { GKEY[GNAME[k]] = k; });

// 手で書いた図鑑と大きな図鑑の言葉（読み → 表記）。ここにある表記は、AIに「もうある」と伝えて、重ねて登録しない。
// これは貼ったときの一覧（内蔵）。ふだんは GitHub の新しい一覧を使い、読めないときだけ、これを使う（base_）
const BASE = {"いぬ":["犬"],"ねこ":["猫"],"くま":["熊"],"さる":["猿"],"とり":["鳥"],"うま":["馬"],"うし":["牛"],"ぶた":["豚"],"しか":["鹿"],"かめ":["亀"],"へび":["蛇"],"かに":["蟹"],"えび":["海老"],"たこ":["蛸","凧"],"いか":["烏賊"],"さめ":["鮫"],"わに":["鰐"],"ぞう":["象","像"],"きりん":["キリン","麒麟"],"らいおん":["ライオン"],"とら":["虎"],"おおかみ":["狼"],"きつね":["狐"],"たぬき":["狸"],"うさぎ":["兎"],"ねずみ":["鼠"],"りす":["リス"],"ひつじ":["羊"],"やぎ":["山羊"],"にわとり":["鶏"],"わし":["鷲"],"たか":["鷹"],"ふくろう":["梟"],"ぺんぎん":["ペンギン"],"いるか":["イルカ"],"くじら":["鯨"],"かば":["カバ"],"さい":["サイ"],"らくだ":["ラクダ"],"こあら":["コアラ"],"ぱんだ":["パンダ"],"ごりら":["ゴリラ"],"こうもり":["蝙蝠"],"かえる":["蛙"],"とかげ":["トカゲ"],"あり":["蟻"],"はち":["蜂"],"ちょう":["蝶"],"くも":["蜘蛛","雲"],"さそり":["サソリ"],"まぐろ":["マグロ"],"ふぐ":["フグ"],"さかな":["魚"],"いのしし":["猪"],"しゃち":["シャチ"],"きょうりゅう":["恐竜"],"まんもす":["マンモス"],"かぶとむし":["カブトムシ"],"ひよこ":["ひよこ"],"あひる":["アヒル"],"はと":["鳩"],"からす":["カラス"],"かたつむり":["カタツムリ"],"みみず":["ミミズ"],"くらげ":["クラゲ"],"らっこ":["ラッコ"],"しまうま":["シマウマ"],"ろば":["ロバ"],"はりねずみ":["ハリネズミ"],"となかい":["トナカイ"],"ひょう":["豹"],"あざらし":["アザラシ"],"ばった":["バッタ"],"とうふ":["豆腐"],"すし":["寿司"],"もち":["餅"],"こめ":["米"],"ぱん":["パン"],"にく":["肉"],"りんご":["林檎"],"みかん":["蜜柑"],"もも":["桃"],"すいか":["西瓜"],"ばなな":["バナナ"],"なす":["茄子"],"とまと":["トマト"],"たまご":["卵"],"うどん":["うどん"],"らーめん":["ラーメン"],"かれー":["カレー"],"おにぎり":["おにぎり"],"だんご":["団子"],"けーき":["ケーキ"],"ぴざ":["ピザ"],"わさび":["山葵"],"とうがらし":["唐辛子"],"にんにく":["にんにく"],"さけ":["酒","鮭"],"きのこ":["茸"],"くり":["栗"],"ちょこ":["チョコ"],"やま":["山"],"かわ":["川"],"うみ":["海"],"そら":["空"],"あめ":["雨","飴"],"ゆき":["雪"],"かぜ":["風","風邪"],"かみなり":["雷"],"にじ":["虹"],"ほし":["星"],"つき":["月"],"たいよう":["太陽"],"みず":["水"],"こおり":["氷"],"いし":["石","医師","意志"],"いわ":["岩"],"もり":["森"],"はな":["花","鼻"],"くさ":["草"],"かざん":["火山"],"たいふう":["台風"],"あらし":["嵐"],"しま":["島"],"さばく":["砂漠"],"ほのお":["炎"],"ひかり":["光"],"やみ":["闇"],"うちゅう":["宇宙"],"ちきゅう":["地球"],"さくら":["桜"],"たけ":["竹"],"ばら":["薔薇"],"さぼてん":["サボテン"],"かたな":["刀"],"やり":["槍"],"ゆみ":["弓"],"たて":["盾"],"けん":["剣"],"おの":["斧"],"はさみ":["鋏"],"いえ":["家"],"しろ":["城","白"],"くるま":["車"],"でんしゃ":["電車"],"ふね":["船"],"ひこうき":["飛行機"],"ろけっと":["ロケット"],"ばくだん":["爆弾"],"てっぽう":["鉄砲"],"とけい":["時計"],"かさ":["傘"],"ほん":["本"],"かぎ":["鍵"],"かね":["金"],"すまほ":["スマホ"],"ぱそこん":["パソコン"],"てれび":["テレビ"],"いす":["椅子"],"ふとん":["布団"],"たいこ":["太鼓"],"ぎたー":["ギター"],"ぴあの":["ピアノ"],"はしご":["梯子"],"かなづち":["金槌"],"のこぎり":["鋸"],"ほうき":["箒"],"いと":["糸"],"はり":["針"],"くつ":["靴"],"ぼうし":["帽子"],"めがね":["眼鏡"],"さいふ":["財布"],"びる":["ビル"],"はし":["橋","箸"],"とう":["塔"],"ろぼっと":["ロボット"],"にんぎょう":["人形"],"ひと":["人"],"おとこ":["男"],"おんな":["女"],"こども":["子供"],"あかちゃん":["赤ちゃん"],"おう":["王"],"おうじ":["王子"],"ひめ":["姫"],"さむらい":["侍"],"にんじゃ":["忍者"],"ぶし":["武士"],"しょうぐん":["将軍"],"いしゃ":["医者"],"せんせい":["先生"],"けいさつ":["警察"],"けいじ":["刑事"],"かんとく":["監督"],"しゃちょう":["社長"],"だいく":["大工"],"りょうし":["漁師"],"こっく":["コック"],"かしゅ":["歌手"],"がか":["画家"],"たんてい":["探偵"],"どろぼう":["泥棒"],"かいぞく":["海賊"],"へいし":["兵士"],"せんし":["戦士"],"ゆうしゃ":["勇者"],"まほうつかい":["魔法使い"],"りきし":["力士"],"よこづな":["横綱"],"せんしゅ":["選手"],"おとな":["大人"],"ろうじん":["老人"],"ともだち":["友達"],"てき":["敵"],"みかた":["味方"],"はは":["母"],"ちち":["父"],"きし":["騎士"],"のうか":["農家"],"はかせ":["博士"],"がくせい":["学生"],"しょうぼうし":["消防士"],"ぱいろっと":["パイロット"],"あいどる":["アイドル"],"のぶなが":["織田信長"],"ひでよし":["豊臣秀吉"],"いえやす":["徳川家康"],"しんげん":["武田信玄"],"けんしん":["上杉謙信"],"まさむね":["伊達政宗"],"ゆきむら":["真田幸村"],"みつひで":["明智光秀"],"よしつね":["源義経"],"りょうま":["坂本龍馬"],"むさし":["宮本武蔵"],"べんけい":["武蔵坊弁慶"],"ひみこ":["卑弥呼"],"かんう":["関羽"],"ちょうひ":["張飛"],"りゅうび":["劉備"],"そうそう":["曹操"],"そんけん":["孫権"],"こうめい":["諸葛亮孔明"],"りょふ":["呂布"],"ちょううん":["趙雲"],"はんぞう":["服部半蔵"],"ごえもん":["石川五右衛門"],"なぽれおん":["ナポレオン"],"ひじかた":["土方歳三"],"おきた":["沖田総司"],"さいごう":["西郷隆盛"],"いたどり":["虎杖悠仁"],"ごじょう":["五条悟"],"ふしぐろ":["伏黒恵"],"すくな":["両面宿儺"],"なると":["うずまきナルト"],"さすけ":["うちはサスケ"],"るふぃ":["ルフィ"],"ぞろ":["ゾロ"],"ごくう":["孫悟空"],"えれん":["エレン"],"りばい":["リヴァイ"],"みかさ":["ミカサ"],"たんじろう":["竈門炭治郎"],"ねずこ":["竈門禰豆子"],"ぜんいつ":["我妻善逸"],"こなん":["江戸川コナン"],"どらえもん":["ドラえもん"],"のびた":["野比のび太"],"ぴかちゅう":["ピカチュウ"],"まりお":["マリオ"],"ごじら":["ゴジラ"],"ほわちょん":["花城"],"かみ":["神","紙","髪"],"りゅう":["竜"],"おに":["鬼"],"てんぐ":["天狗"],"かっぱ":["河童"],"ゆうれい":["幽霊"],"おばけ":["お化け"],"あくま":["悪魔"],"てんし":["天使"],"まおう":["魔王"],"どらごん":["ドラゴン"],"きょじん":["巨人"],"ようかい":["妖怪"],"ほとけ":["仏"],"にんぎょ":["人魚"],"ぞんび":["ゾンビ"],"きゅうけつき":["吸血鬼"],"まじょ":["魔女"],"しにがみ":["死神"],"ほうおう":["鳳凰"],"すらいむ":["スライム"],"ゆにこーん":["ユニコーン"],"えんま":["閻魔"],"さんた":["サンタ"],"あい":["愛"],"ゆめ":["夢"],"うそ":["嘘"],"こころ":["心"],"ちから":["力"],"しごと":["仕事"],"ねむけ":["眠気"],"げつよう":["月曜"],"しめきり":["締切"],"しゅくだい":["宿題"],"うん":["運"],"かき":["牡蠣"],"こい":["恋","鯉"],"よる":["夜"],"あさ":["朝"],"ひる":["昼"],"とし":["都市","年"],"あに":["兄"],"あね":["姉"],"おにいちゃん":["お兄ちゃん"],"おねえちゃん":["お姉ちゃん"],"おとうと":["弟"],"いもうと":["妹"],"なべ":["鍋"],"なべぶた":["鍋蓋"],"せんそう":["戦争"],"へいわ":["平和"],"じしん":["自信","地震"],"じかん":["時間"],"しけん":["試験"],"てすと":["テスト"],"ゆうき":["勇気"],"きぼう":["希望"],"ぜつぼう":["絶望"],"しあわせ":["幸せ"],"うわさ":["噂"],"ひみつ":["秘密"],"れきし":["歴史"],"みらい":["未来"],"かこ":["過去"],"いま":["今"],"うんめい":["運命"],"きせき":["奇跡"],"じゆう":["自由"],"せいぎ":["正義"],"あく":["悪"],"ねつ":["熱"],"ねぼう":["寝坊"],"ざんぎょう":["残業"],"きゅうりょう":["給料"],"ぜいきん":["税金"],"やちん":["家賃"],"ろーん":["ローン"],"はんこ":["判子"],"けいやく":["契約"],"なつやすみ":["夏休み"],"くうき":["空気"],"おなら":["おなら"],"くしゃみ":["くしゃみ"],"あくび":["あくび"],"いびき":["いびき"],"きんちょう":["緊張"],"いかり":["怒り","錨"],"なみだ":["涙"],"えがお":["笑顔"],"ことば":["言葉"],"うた":["歌"],"おんがく":["音楽"],"やきゅう":["野球"],"さっかー":["サッカー"],"すもう":["相撲"],"まつり":["祭り"],"はなび":["花火"],"たび":["旅"],"けっこん":["結婚"],"しっぱい":["失敗"],"せいこう":["成功"],"べんきょう":["勉強"],"にちよう":["日曜"],"きんよう":["金曜"],"れんきゅう":["連休"],"ふけいき":["不景気"],"ばぶる":["バブル"]};
// 判定テストの読み
const TEST_YOMI = ["かものはし","あるぱか","たぴおか","しゃもじ","そむりえ","なべぶた","おーろら","いんふれ","でじゃぶ","ねぼう","のぶなが","まさむね","ひじかた","よしつね","むさし","ひみこ","かんう","りょふ","しばい","ちょうりょう","こうがい","かくか","なぽれおん","くれおぱとら","しーざー","いたどり","ごじょう","ふしぐろ","くぎさき","げとう","えれん","りばい","あるみん","るふぃ","ちょっぱー","たんじろう","ぎゆう","かかし","べじーた","あーにゃ","ふりーれん","まおまお","ほわちょん","しえりぇん","ぴかちゅう","くらうど","せふぃろす","かーびぃ","すらいむ","あまてらす","すさのお","ぜうす","ぬらりひょん","つちのこ","きしゃ","こうしょう","はし","たいじん","ぬぬ","ほげぷー","はしる","きらく","たべる","あかい","どきどき","ありがとう","めっちゃ","とうきょう","はしった","あかいはな"];

// ---------- ゲームで作れる読みだけを受けつける ----------
const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん';
const VARI = { 'が': 'か', 'ぎ': 'き', 'ぐ': 'く', 'げ': 'け', 'ご': 'こ', 'ざ': 'さ', 'じ': 'し', 'ず': 'す', 'ぜ': 'せ', 'ぞ': 'そ',
  'だ': 'た', 'ぢ': 'ち', 'づ': 'つ', 'っ': 'つ', 'で': 'て', 'ど': 'と', 'ば': 'は', 'ぱ': 'は', 'び': 'ひ', 'ぴ': 'ひ', 'ぶ': 'ふ', 'ぷ': 'ふ',
  'べ': 'へ', 'ぺ': 'へ', 'ぼ': 'ほ', 'ぽ': 'ほ', 'ぁ': 'あ', 'ぃ': 'い', 'ぅ': 'う', 'ぇ': 'え', 'ぉ': 'お', 'ゃ': 'や', 'ゅ': 'ゆ', 'ょ': 'よ' };
// のばす音の決まり（第4版）：前の文字と母音が同じ「あ・い・う・え・お」は、のばす音「ー」としても読める。ページの nobashi と同じ
const BOIN = {};
[['あ', 'あかさたなはまやらわがざだばぱぁゃ'], ['い', 'いきしちにひみりぎじぢびぴぃ'], ['う', 'うくすつぬふむゆるぐずづぶぷぅゅ'], ['え', 'えけせてねへめれげぜでべぺぇ'], ['お', 'おこそとのほもよろをごぞどぼぽぉょ']]
  .forEach(function (p) { Array.from(p[1]).forEach(function (c) { BOIN[c] = p[0]; }); });   // ん・っ・ー には母音がない
function nobashi_(r) {   // 読み r を、のばす音として読みかえた形の一覧（r そのものは入れない）
  const a = Array.from(r), idx = [], out = [];
  for (let i = 1; i < a.length; i++) if (BOIN[a[i - 1]] === a[i]) idx.push(i);
  for (let m = 1; m < (1 << idx.length); m++) {
    const b = a.slice(); idx.forEach(function (p, k) { if (m >> k & 1) b[p] = 'ー'; });
    const v = b.join(''); if (v.indexOf('ーー') < 0) out.push(v);
  }
  return out;
}
function yomis_(r) { return [r].concat(nobashi_(r)); }   // 打ったままの読みが先
// 2〜10文字（2026-12-11に8から10へ）。同じ文字札は2枚まで。「ー」の札は1枚までで、残りの「ー」は、前の文字と同じ母音の札で作れること（第4版。図鑑の読み「こーひー」も受けつけるため）
// typed＝手札で打てる形だけ（「ー」は1つまで）。判定を頼むとき（look・deep）は、こちらで見る。すご単語の知らせと一覧は、図鑑の読み（「ー」が2つ以上のこともある）も受ける
function okYomi_(r, typed) {
  if (typeof r !== 'string') return false;
  const a = Array.from(r), n = {}, bars = [];
  if (a.length < 2 || a.length > 10 || a[0] === 'ー' || r.indexOf('ーー') >= 0) return false;
  for (let i = 0; i < a.length; i++) {
    const c = a[i];
    if (c === 'ー') { bars.push(BOIN[a[i - 1]] || ''); continue; }
    const b = VARI[c] || c;
    if (KANA.indexOf(b) < 0) return false;
    n[b] = (n[b] || 0) + 1;
    if (n[b] > 2) return false;
  }
  if (typed && bars.length > 1) return false;
  for (let tile = -1; tile < bars.length; tile++) {   // tile：「ー」の札を使う場所（-1 は、使わない）
    const m = {}; let ok = true;
    for (let k = 0; k < bars.length && ok; k++) {
      if (k === tile) continue;
      const v = bars[k];
      if (!v) { ok = false; break; }
      m[v] = (m[v] || 0) + 1;
      if ((n[v] || 0) + m[v] > 2) ok = false;
    }
    if (ok) return true;
  }
  return false;
}
function okCid_(x) { return typeof x === 'string' && /^[a-z0-9]{8,24}$/.test(x); }

// ---------- 小さな道具 ----------
let BOOK = null;
function book_() { return BOOK || (BOOK = SpreadsheetApp.getActiveSpreadsheet()); }
function sheet_(name, head) {
  const ss = book_();
  let s = ss.getSheetByName(name);
  if (!s) {
    try { s = ss.insertSheet(name); } catch (e) { s = ss.getSheetByName(name); if (!s) throw e; return s; }   // 同時に作ろうとした人がいたら、そちらを使う
    s.appendRow(head); s.setFrozenRows(1);
    try { if (name === SH_ZUKAN) { s.getRange('A:D').setNumberFormat('@'); s.getRange('G:H').setNumberFormat('@'); s.getRange('J:J').setNumberFormat('@'); }
      if (name === SH_YOMI) s.getRange('A:B').setNumberFormat('@');
      if (name === SH_SUGO) s.getRange('A:C').setNumberFormat('@');
      if (name === SH_LOG) { s.getRange('B:D').setNumberFormat('@'); s.getRange('H:H').setNumberFormat('@'); } } catch (e) {}   // 文字の列は「書式なしテキスト」（=や数字に化けないように）
  }
  return s;
}
function props_() { return PropertiesService.getScriptProperties(); }
function conf_(k, d) { const v = props_().getProperty(k); return v == null || String(v).trim() === '' ? d : String(v).trim(); }
function num_(k, d) { const v = parseFloat(conf_(k, '')); return isFinite(v) && v >= 0 ? v : d; }
function key_() {
  const all = props_().getProperties();
  const first = all.ANTHROPIC_API_KEY ? String(all.ANTHROPIC_API_KEY).trim() : '';
  if (/^sk-ant-/.test(first)) return first;
  for (const k in all) { const x = String(all[k]).trim(); if (/^sk-ant-/.test(x)) return x; }
  return '';
}
// ---------- AIへの頼み方（GitHubのファイル。2分ごとに読み直す） ----------
let CFG = null;
function okCfg_(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.judge) || !c.judge.length || typeof c.deep !== 'string' || c.deep.length > 1000) return false;
  let n = 0;
  for (let i = 0; i < c.judge.length; i++) { if (typeof c.judge[i] !== 'string') return false; n += c.judge[i].length; }
  const all = c.judge.join('\n');
  const okM = function (m) { return typeof m === 'string' && /^claude-[a-z0-9-]{3,40}$/.test(m); };
  const okE = function (e) { return e === '' || e === 'low' || e === 'medium' || e === 'high'; };
  if (c.nobasu != null && (typeof c.nobasu !== 'string' || c.nobasu.length > 1000)) return false;   // のばす音の決まりを伝える1段（第4版から使う。なくてもよい）
  if (c.ue != null && !okUe_(c.ue)) return false;   // 950の上の倍（第5版から。なくてもよい）
  return n <= 16000 && all.indexOf('<<r>>') >= 0 && all.indexOf('<<known>>') >= 0 && okM(c.model_quick) && okM(c.model_deep) && okE(c.effort_quick) && okE(c.effort_deep);
}
function okUe_(u) { return Array.isArray(u) && u.length === 3 && u.every(function (x, i) { return typeof x === 'number' && x > 1 && x <= 4 && (i === 0 || x >= u[i - 1]); }); }
function cfg_() {
  if (CFG) return CFG;
  const cache = CacheService.getScriptCache();
  let c = null;
  try { const t = cache.get('cfg5'); if (t) { const j = JSON.parse(t); if (okCfg_(j)) c = j; } } catch (e) {}
  if (!c && !cache.get('cfg5_miss')) {
    try {
      const r = UrlFetchApp.fetch(CONF_URL + '?t=' + Math.floor(Date.now() / 120000), { muteHttpExceptions: true });
      if (r.getResponseCode() === 200) { const j = JSON.parse(r.getContentText()); if (okCfg_(j)) { c = j; cache.put('cfg5', JSON.stringify(j), 120); } }
    } catch (e) {}
    if (!c) cache.put('cfg5_miss', '1', 120);   // 読めなかったら、2分は内蔵のもので動く
  }
  CFG = c ? { c: c, src: 'GitHub' } : { c: CONF_DEFAULT, src: '内蔵' };
  return CFG;
}
// ---------- 図鑑の表記の一覧（GitHub。読みのはじめの文字ごと。10分おぼえる） ----------
const SHARD = {};
function shard_(ch) {   // 読めたら {読み:[表記…]}、読めなければ null
  const code = ch.codePointAt(0).toString(16);
  if (SHARD[code] !== undefined) return SHARD[code];
  const cache = CacheService.getScriptCache();
  let o = null;
  try { const t = cache.get('base:' + code); if (t) { const j = JSON.parse(t); if (j && typeof j === 'object' && !Array.isArray(j)) o = j; } } catch (e) {}
  if (!o && !cache.get('base_miss:' + code)) {
    try {
      const r = UrlFetchApp.fetch(BASE_URL + code + '.json?t=' + Math.floor(Date.now() / 600000), { muteHttpExceptions: true });
      if (r.getResponseCode() === 200) {
        const t = r.getContentText(), j = JSON.parse(t);
        if (j && typeof j === 'object' && !Array.isArray(j)) { o = j; if (t.length < 30000) { try { cache.put('base:' + code, t, 600); } catch (e) {} } }
      }
    } catch (e) {}
    if (!o) { try { cache.put('base_miss:' + code, '1', 120); } catch (e) {} }   // 読めなかったら、2分は内蔵の一覧で動く
  }
  return (SHARD[code] = o);
}
// その読み（ぴったり同じ読み）で、手書きの図鑑・大きな図鑑にある表記
function base1_(r) {
  const s = shard_(Array.from(r)[0]), a = s ? s[r] : BASE[r];
  return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }) : [];
}
// その読みと、のばす音に読みかえた形で、図鑑にある表記
function base_(r) {
  const out = [], seen = {};
  yomis_(r).forEach(function (y) { base1_(y).forEach(function (n) { if (!seen[n]) { seen[n] = 1; out.push(n); } }); });
  return out;
}
function baseSrc_() { const s = shard_('あ'); return s ? 'GitHubのもの' : '内蔵のもの'; }

function model_(deep) { const c = cfg_().c; return deep ? conf_('MODEL_DEEP', c.model_deep) : conf_('MODEL_QUICK', c.model_quick); }
function effort_(deep) { const c = cfg_().c; return deep ? c.effort_deep : c.effort_quick; }

function day_() { return Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd'); }
function json_(o) { o.v = VER; return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function text_(t) { return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.TEXT); }
function r5_(x) { return Math.max(5, Math.round(x / 5) * 5); }
function toHira_(s) {
  return String(s == null ? '' : s).replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/[\s・･=＝]/g, '')
    .replace(/ゔぁ/g, 'ば').replace(/ゔぃ/g, 'び').replace(/ゔぇ/g, 'べ').replace(/ゔぉ/g, 'ぼ').replace(/ゔ/g, 'ぶ');   // 「ゔ」の札はないので、ば行として扱う
}
function stamp_(d) { return Utilities.formatDate(d, 'Asia/Tokyo', 'MM-dd HH:mm:ss'); }
// シートに書く文字：改行やタブを消す。先頭の = + - @ は式として動いてしまうので外す
function safe_(s, max) {
  let t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f|]/g, ' ').trim();
  while (t && '=+-@\'"'.indexOf(t.charAt(0)) >= 0) t = t.slice(1).trim();
  return Array.from(t).slice(0, max).join('');
}
// 絵文字だけを残す（文字や数字や記号は外す）
function emoji_(s) {
  const out = [];
  Array.from(String(s == null ? '' : s)).forEach(function (ch) {
    const c = ch.codePointAt(0);
    const mark = c === 0x200d || c === 0xfe0f || c === 0x20e3;
    const pic = (c >= 0x2190 && c <= 0x2bff) || c === 0x3297 || c === 0x3299 || (c >= 0x1f000 && c <= 0x1faff) || (c >= 0xe0020 && c <= 0xe007f);
    if (mark || pic) out.push(ch);
  });
  while (out.length && (out[0] === '‍' || out[0] === '️' || out[0] === '⃣')) out.shift();
  return out.slice(0, 8).join('');
}
// 数値の決まり：5きざみ。AIの書いた数字は、今までどおり合計950までにおさめる（もとの数字）。
// ue（1〜3）がついていて、もとの合計が UE_MIN 以上なら、頼み方のファイルの倍をかける。HP・攻撃はそれぞれ MAXST まで。返すのは [HP, 攻撃, 効いた ue, もとのHP, もとの攻撃]
// シートに書いてある数字を読む時：5きざみにして、HP・攻撃それぞれ MAXST までにする（合計の上限はない。950の上の言葉も、そのまま出す）
function rowStats_(hp, atk) { return [Math.min(MAXST, r5_(Math.max(5, Number(hp) || 50))), Math.min(MAXST, r5_(Math.max(5, Number(atk) || 50)))]; }
function ueOf_(ue, sum) { const u = Math.floor(Number(ue)); return u >= 1 && u <= 3 && sum >= UE_MIN ? u : 0; }
function stats_(hp, atk, ue, c) {
  hp = r5_(Math.min(900, Math.max(5, Number(hp) || 50))); atk = r5_(Math.min(900, Math.max(5, Number(atk) || 50)));
  if (hp + atk > 950) { const k = 950 / (hp + atk); hp = r5_(hp * k); atk = r5_(atk * k); if (hp + atk > 950) hp -= 5; }
  const u = ueOf_(ue, hp + atk);
  if (!u) return [hp, atk, 0, hp, atk];
  const f = c && okUe_(c.ue) ? c.ue : UE_DEFAULT, k = f[u - 1];
  return [Math.min(MAXST, r5_(hp * k)), Math.min(MAXST, r5_(atk * k)), u, hp, atk];
}

// ---------- 図鑑を読む ----------
// 「図鑑」シートをまるごと読む（1回の呼び出しで1度だけ。書いたら読み直す）
let ROWS = null;
function rows_() {
  if (ROWS) return ROWS;
  const z = sheet_(SH_ZUKAN, ZHEAD), n = z.getLastRow();
  ROWS = n > 1 ? z.getRange(2, 1, n - 1, 8).getValues() : [];
  return ROWS;
}
// 同じ表記なら、同じ札：表記 → いちばん先に登録された行（使える行だけ）
function firstOf_(rows) {
  const first = {};
  for (let i = 0; i < rows.length; i++) {
    const nm = safe_(rows[i][1], 16);
    if (nm && first[nm] === undefined && entry_(rows[i])) first[nm] = i;
  }
  return first;
}
// その読みの言葉（シートにあるもの。手書きの図鑑と同じ表記は外す）と、調べたかどうか。
// のばす音に読みかえた形の行も合わせて返す（その言葉には y＝登録してある読み を付ける）
function read_(r) {
  const ys = yomis_(r), rows = rows_(), first = firstOf_(rows), list = [], seen = {};
  base_(r).forEach(function (nm) { seen[nm] = 1; });
  ys.forEach(function (y) {   // 打ったままの読みの言葉を先に
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).trim() !== y) continue;
      const e0 = entry_(rows[i]);
      if (!e0 || seen[e0.name]) continue;
      const e = first[e0.name] !== undefined && first[e0.name] !== i ? (entry_(rows[first[e0.name]]) || e0) : e0;   // 同じ表記が先にあれば、その札
      seen[e.name] = 1; if (y !== r) e.y = y;
      list.push(e);
    }
  });
  const ysh = sheet_(SH_YOMI, YHEAD), m = ysh.getLastRow();
  let st = '';
  if (m > 1) {
    const v = ysh.getRange(2, 1, m - 1, 4).getValues();
    for (let i = 0; i < v.length; i++) {
      if (String(v[i][0]).trim() !== r) continue;
      // 読みかえができる読み（こおひい など）は、第4版より前の「調べた」を数えない。前は、のばす音の決まりがなくて「なし」になったので、もう一度だけAIに聞く
      if (ys.length > 1 && !(parseInt(v[i][3], 10) >= 4)) continue;
      const s2 = String(v[i][1]).trim();
      if (s2 === 'deep') st = 'deep'; else if (s2 === 'quick' && !st) st = 'quick';
    }
  }
  return { list: list, st: st };
}
// シートの1行 → 言葉。人が手で書いた行でも、決まりに合う形に直して返す。使えない行は null
function entry_(row) {
  const name = safe_(row[1], 16);
  if (!name) return null;
  const hp0 = Number(row[4]), atk0 = Number(row[5]);
  if (!isFinite(hp0) || !isFinite(atk0) || hp0 <= 0 || atk0 <= 0) return null;
  const g0 = String(row[3] == null ? '' : row[3]).trim(), g = GKEY[g0] || (GNAME[g0] ? g0 : 'x'), st = rowStats_(hp0, atk0);
  return { name: name, emoji: emoji_(row[2]), g: g, hp: st[0], atk: st[1], note: safe_(row[6], 14), gloss: safe_(row[7], 12) };
}
function out_(cur, more) {
  const o = { ok: 1, list: cur.list, deep: cur.st === 'deep' ? 1 : 0 };
  if (more) for (const k in more) o[k] = more[k];
  return o;
}

// ---------- お金の上限と、連打よけ ----------
// お金の数え方（第3版から）：「きょう」は遊びの分だけ。判定テストの分は別に数える（テストのせいで、その日の遊びが止まらないように）。「今月」は両方を足す
function spent_() {
  const p = props_(), d = day_();
  return { day: parseFloat(p.getProperty('spend:' + d)) || 0, month: parseFloat(p.getProperty('spend:' + d.slice(0, 7))) || 0, test: parseFloat(p.getProperty('tspend:' + d)) || 0 };
}
function spend_(usd, test) {   // lock の中で呼ぶ
  if (!(usd > 0)) return;
  const p = props_(), d = day_();
  const add = function (k) { p.setProperty(k, String(Math.round(((parseFloat(p.getProperty(k)) || 0) + usd) * 1e6) / 1e6)); };
  add((test ? 'tspend:' : 'spend:') + d); add('spend:' + d.slice(0, 7));
}
// 図鑑の世代：「図鑑」か「調べた読み」のシートが新しく作り直されると、番号が変わる（まっさらにしたとき、シートの名前を変えてよけたとき）。
// ページはこれを見て、電話に覚えた前の判定を捨てる
function gen_() {
  try { return sheet_(SH_ZUKAN, ZHEAD).getSheetId() + '.' + sheet_(SH_YOMI, YHEAD).getSheetId(); } catch (e) { return ''; }
}
function burst_(cid) {
  const c = CacheService.getScriptCache(), min = Math.floor(Date.now() / 60000);
  const gk = 'g:' + min, ck = 'c:' + cid + ':' + Math.floor(min / 10);
  const g = parseInt(c.get(gk), 10) || 0, u = parseInt(c.get(ck), 10) || 0;
  if (g >= G_PER_MIN || u >= C_PER_10MIN) return false;
  c.put(gk, String(g + 1), 120); c.put(ck, String(u + 1), 900);
  return true;
}
// AIを呼んでよいか。だめなら、わけ（off＝鍵がない／cap＝上限／busy＝連打）
function guard_(cid) {
  if (!key_()) return 'off';
  const s = spent_();
  if (s.day >= num_('DAY_USD', DAY_USD) || s.month >= num_('MONTH_USD', MONTH_USD)) return 'cap';
  if (!burst_(cid)) return 'busy';
  return '';
}

// ---------- AIを呼ぶ ----------
function cost_(model, tin, tout) {
  const m = String(model);
  const p = m.indexOf('haiku') >= 0 ? PRICE.haiku : m.indexOf('sonnet') >= 0 ? PRICE.sonnet : m.indexOf('opus') >= 0 ? PRICE.opus : PRICE_ELSE;
  return (tin * p[0] + tout * p[1]) / 1e6;
}
// 日本語を \uXXXX の形にして送る（文字化けが起きないように）
function ascii_(s) { return s.replace(/[\u0080-￿]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); }); }
function req_(key, body) {
  return { url: API_URL, method: 'post', contentType: 'application/json', headers: { 'x-api-key': key, 'anthropic-version': API_VER },
    payload: ascii_(JSON.stringify(body)), muteHttpExceptions: true };
}
// 頼み方は3通り：0＝考える深さ＋形の指定／1＝形の指定だけ／2＝どちらもなし。断られたら（400）次の形で聞き直し、通った形を6時間覚える
function body_(model, text, maxTokens, schema, effort, variant) {
  const b = { model: model, max_tokens: maxTokens, messages: [{ role: 'user', content: text }] }, oc = {};
  if (variant < 1 && effort) oc.effort = effort;
  if (variant < 2 && schema) oc.format = { type: 'json_schema', schema: schema };
  if (oc.effort || oc.format) b.output_config = oc;
  return b;
}
function variant_(model) { return Math.min(2, parseInt(CacheService.getScriptCache().get('v:' + model), 10) || 0); }
function parse_(t) {
  t = String(t || '').trim();
  try { return JSON.parse(t); } catch (e) {}
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  return null;
}
// AIの返事（HTTP）→ { err, json, tin, tout, usd, note }。err：off＝鍵や枠のせいで使えない／busy＝こみあっている／fail＝そのほか
function answer_(model, code, text) {
  const o = { err: '', json: null, tin: 0, tout: 0, usd: 0, note: '' };
  let j = null;
  try { j = JSON.parse(text); } catch (e) {}
  if (code !== 200 || !j) {
    const msg = j && j.error ? String(j.error.type || '') + ' ' + String(j.error.message || '') : String(text || '').slice(0, 120);
    o.note = 'HTTP ' + code + ' ' + msg.slice(0, 160);
    o.err = code === 401 || code === 403 || /credit|billing/i.test(msg) ? 'off' : code === 429 || code >= 500 ? 'busy' : 'fail';
    return o;
  }
  const u = j.usage || {};
  o.tin = (Number(u.input_tokens) || 0) + (Number(u.cache_creation_input_tokens) || 0) + (Number(u.cache_read_input_tokens) || 0);
  o.tout = Number(u.output_tokens) || 0; o.usd = cost_(model, o.tin, o.tout);
  if (j.stop_reason === 'refusal') { o.json = { list: [], sure: true }; o.note = 'refusal'; return o; }
  let t = '';
  (Array.isArray(j.content) ? j.content : []).forEach(function (b) { if (b && b.type === 'text' && typeof b.text === 'string') t += b.text; });
  o.json = parse_(t);
  if (!o.json) { o.err = 'fail'; o.note = (j.stop_reason === 'max_tokens' ? '途中で切れた' : 'JSONでない') + ' ' + t.slice(0, 80); }
  return o;
}
function call_(model, text, maxTokens, schema, effort) {
  const key = key_();
  if (!key) return { err: 'off', json: null, tin: 0, tout: 0, usd: 0, note: '鍵がない' };
  const t0 = Date.now();
  let v = variant_(model), r, code, body;
  for (;;) {
    try { r = UrlFetchApp.fetch(API_URL, req_(key, body_(model, text, maxTokens, schema, effort, v))); code = r.getResponseCode(); body = r.getContentText(); }
    catch (e) { return { err: 'busy', json: null, tin: 0, tout: 0, usd: 0, note: 'つながらない ' + String(e).slice(0, 120) }; }
    if (code !== 400 || v >= 2 || /credit|billing/i.test(body)) break;
    v++;   // 形が受けつけられなかったら、1つ軽い形でもう一度
  }
  if (code === 200 && v !== variant_(model)) CacheService.getScriptCache().put('v:' + model, String(v), 21600);
  const a = answer_(model, code, body);
  a.note = (a.note ? a.note + ' ' : '') + ((Date.now() - t0) / 1000).toFixed(1) + '秒' + (v ? ' 形' + v : '');
  return a;
}
function log_(r, kind, model, a, result) {
  try { sheet_(SH_LOG, LHEAD).appendRow([new Date(), r, kind, model, a.tin, a.tout, Math.round(a.usd * 1e6) / 1e6, safe_(result + (a.note ? ' ' + a.note : ''), 200)]); } catch (e) {}
}

// ---------- 判定 ----------
const SCHEMA = { type: 'object', additionalProperties: false, required: ['list', 'sure'], properties: {
  list: { type: 'array', items: { type: 'object', additionalProperties: false,
    required: ['name', 'part', 'yomi', 'emoji', 'genre', 'hp', 'atk', 'ue', 'gloss', 'note', 'kind'],
    properties: { name: { type: 'string' }, part: { type: 'string' }, yomi: { type: 'string' }, emoji: { type: 'string' },
      genre: { type: 'string', enum: ['どうぶつ', 'たべもの', 'しぜん', 'もの', 'ひと', 'れきし', 'キャラ', 'でんせつ', 'ものごと', 'そのた'] },
      hp: { type: 'integer' }, atk: { type: 'integer' }, ue: { type: 'integer' }, gloss: { type: 'string' }, note: { type: 'string' },
      kind: { type: 'string', enum: ['ふつう', 'ぞくせい', 'ぞんめい'] } } } },
  sure: { type: 'boolean' } } };

// 頼み方の文章は prompt.json が大もと（数値の目安と見本もそこ）。<<r>>＝読み、<<known>>＝もうある表記、<<deep>>＝調べ直しのときの1行
function prompt_(r, known, deep, cc) {
  const c = cc || cfg_().c, k = known.length ? known.join('、') : 'なし';
  const nb = typeof c.nobasu === 'string' && c.nobasu ? c.nobasu : '';   // のばす音の決まり。<<deep>> の行の前に入れる（頼み方のファイルは、第3版の受付係とも同じものを使うので、置き場所の印は増やさない）
  return c.judge.join('\n').replace(/<<r>>/g, function () { return r; }).replace(/<<known>>/g, function () { return k; })
    .replace(/<<deep>>/g, function () { return (nb ? nb.replace(/<<r>>/g, function () { return r; }) + (deep ? '\n' : '') : '') + (deep ? c.deep : ''); });
}
const PERSON = { p: 1, h: 1, c: 1, m: 1 };   // ひと・れきし・キャラ・でんせつ
// AIの答えを、決まりに合うものだけにする：読みが合う／いま生きている人でない／人の属性は「人」と同じ数値／もうある表記でない
function pick_(d, r, knownNames, room, cc) {
  const raw = d && Array.isArray(d.list) ? d.list : [], seen = {}, out = [], ys = yomis_(r);
  knownNames.forEach(function (n) { seen[n] = 1; });
  raw.forEach(function (c) {
    if (!c || typeof c !== 'object' || out.length >= room) return;
    const y = toHira_(c.yomi);
    if (ys.indexOf(y) < 0) return;   // 読みが合うものだけ。打った読みそのままか、のばす音に読みかえた形（こおひい → こーひー）
    if (String(c.kind || '') === 'ぞんめい') return;
    const name = safe_(c.name, 16);
    if (!name || seen[name]) return;
    const g = GKEY[String(c.genre || '')] || 'x', attr = String(c.kind || '') === 'ぞくせい';
    // yomi は part（name のうち、出された読みに当たる部分）の読み。名前の一部で呼べるのは人物やキャラだけ。part が name の中になければ使わない
    const part = safe_(c.part, 16) || name;
    if (part !== name && (!PERSON[g] || attr || name.indexOf(part) < 0)) return;
    const st = attr ? [90, 60, 0, 90, 60] : stats_(c.hp, c.atk, c.ue, cc || cfg_().c);
    seen[name] = 1;
    const e = { name: name, emoji: emoji_(c.emoji), g: g, hp: st[0], atk: st[1], note: safe_(c.note, 14), gloss: safe_(c.gloss, 12) };
    if (st[2]) { e.ue = st[2]; e.b = [st[3], st[4]]; }   // ue：950の上の段。b：倍をかける前の数字（賢いAIがちがうと言った時に、ここへ戻す）。どちらも図鑑にもページにも出さない
    if (y !== r) e.y = y;   // 登録する読みは、AIの答えた読み（「ー」の形）
    out.push(e);
  });
  return { list: out, unsure: !out.length && ((d && d.sure === false) || raw.length > 0) };
}
// 記録用：AIが出したのに使わなかった候補（読みちがい・存命・かぶり）
function dropped_(d, kept) {
  const raw = d && Array.isArray(d.list) ? d.list : [], k = {};
  kept.forEach(function (e) { k[e.name] = 1; });
  const out = raw.filter(function (c) { return c && !k[safe_(c.name, 16)]; }).map(function (c) { return safe_(c.name, 16) + '〔' + safe_(c.yomi, 12) + '〕'; });
  return out.length ? ' ／外した: ' + out.join('、') : '';
}
function judge_(r, known, deep, model, kind, effort) {
  const a = call_(model, prompt_(r, known, deep), deep ? 5000 : 3000, SCHEMA, effort);   // 答えそのものは数百トークン。AIが先に考える分の余裕を見て多めにしてある（使った分だけ払う）
  if (a.err) { log_(r, kind, model, a, 'できなかった（' + a.err + '）'); return { err: a.err, usd: a.usd, list: [], unsure: false, model: model }; }
  const p = pick_(a.json, r, known, MAXALL);
  log_(r, kind, model, a, (p.list.length ? p.list.map(function (e) { return e.name + (e.ue ? '↑' + e.ue : ''); }).join('、') : 'なし') + dropped_(a.json, p.list));
  return { err: '', usd: a.usd, list: p.list, unsure: p.unsure, model: model };
}
// 書きこむ。同じ読みをだれかが先に書いていたら、そちらを正として、自分の答えは捨てる
function commit_(r, res, mode) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: 0, why: 'busy' }; }
  try {
    spend_(res.usd);
    if (res.err) return { ok: 0, why: res.err };
    ROWS = null;   // AIを待っている間に、ほかの人が書いたかもしれない。かぎをかけた中で、図鑑を読み直す
    const cur = read_(r);
    if (cur.st === 'deep' || (cur.st && mode === 'quick')) return out_(cur, { added: 0 });
    const base = base_(r), seen = {};
    base.forEach(function (n) { seen[n] = 1; }); cur.list.forEach(function (e) { seen[e.name] = 1; });
    const room = Math.max(0, Math.min(mode === 'quick' ? MAXOPT : MAXALL, MAXALL - base.length - cur.list.length));
    const add = res.list.filter(function (e) { if (seen[e.name]) return false; seen[e.name] = 1; return true; }).slice(0, room);
    const z = sheet_(SH_ZUKAN, ZHEAD), now = new Date(), rows = rows_(), first = firstOf_(rows);
    const added = add.map(function (e) {
      const y = e.y || r;
      // 同じ表記なら、同じ札：その表記が、ほかの読みでもう登録されていれば、その札を写す（数字も、ひとことも）
      const old = first[e.name] !== undefined ? entry_(rows[first[e.name]]) : null, c = old || e;
      z.appendRow([y, e.name, c.emoji, GNAME[c.g] || 'そのた', c.hp, c.atk, c.note, c.gloss, now, res.model + (old ? '（写し）' : '')]);
      const o = { name: e.name, emoji: c.emoji, g: c.g, hp: c.hp, atk: c.atk, note: c.note, gloss: c.gloss };
      if (y !== r) o.y = y;
      return o;
    });
    ROWS = null;
    const ysh = sheet_(SH_YOMI, YHEAD);
    ysh.appendRow([r, mode, now, VER]);
    try { if (String(ysh.getRange(1, 4, 1, 1).getValues()[0][0]) === '') ysh.getRange(1, 4, 1, 1).setValue('版'); } catch (e) {}   // 第3版までに作ったシートには、4つめの見出しがない
    if (added.length) backup_();
    return { ok: 1, list: cur.list.concat(added), deep: mode === 'deep' ? 1 : 0, added: added.length };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
// ふつうの判定：図鑑にあれば、AIを呼ばずに返す
function look_(r, cid) {
  const cur = read_(r);
  if (cur.st) return out_(cur);
  const why = guard_(cid);
  if (why) return { ok: 0, why: why, list: cur.list };   // AIを呼べないときも、人が手で足した言葉は返す
  const known = base_(r).concat(cur.list.map(function (e) { return e.name; }));
  let res = judge_(r, known, false, model_(false), 'ふつう', effort_(false));
  const smart = model_(true);
  if (!res.err && !res.list.length && res.unsure && smart !== res.model) {   // 速いAIが「知らないだけかも」と答えたら、賢いAIに聞き直す
    const res2 = judge_(r, known, false, smart, '聞き直し', effort_(true));
    res2.usd += res.usd;
    if (!res2.err) res = res2; else res.usd = res2.usd;
  }
  if (!res.err && smart !== res.model && res.list.some(function (e) { return e.ue > 0; })) res = confirm_(r, known, res, smart);
  return commit_(r, res, 'quick');
}
// 速いAIが「950の上」と言った言葉を、賢いAIにたしかめる。賢いAIも950の上と言えば、賢いAIの数字を使う。
// 賢いAIが「おさまる」と言えば、賢いAIの数字（950まで）。賢いAIがその言葉を出さなかった・答えられなかった時は、倍をかける前の数字にもどす
function confirm_(r, known, res, smart) {
  const chk = judge_(r, known, false, smart, '上の確かめ', effort_(true)), by = {};
  if (!chk.err) chk.list.forEach(function (e) { by[e.name] = e; });
  res.usd += chk.usd;
  res.list = res.list.map(function (e) {
    if (!(e.ue > 0)) return e;
    const s = by[e.name];
    if (s) { e.hp = s.hp; e.atk = s.atk; e.ue = s.ue || 0; e.b = s.b; return e; }
    e.hp = e.b[0]; e.atk = e.b[1]; e.ue = 0;
    return e;
  });
  return res;
}
// くわしく調べる（「ほかの意味をさがす」「賢いAIでくわしく調べる」）：1つの読みにつき1回だけ
function deep_(r, cid) {
  const cur = read_(r);
  if (cur.st === 'deep') return out_(cur, { added: 0 });
  const why = guard_(cid);
  if (why) return { ok: 0, why: why, list: cur.list };
  const known = base_(r).concat(cur.list.map(function (e) { return e.name; }));
  return commit_(r, judge_(r, known, true, model_(true), 'くわしく', effort_(true)), 'deep');
}

// ---------- 図鑑の写し ----------
function backup_() {   // lock の中で呼ぶ。うまくいかなくても、判定は止めない
  try {
    const p = props_(), last = parseFloat(p.getProperty('backup_at')) || 0, now = Date.now();
    if (now - last < BACKUP_DAYS * 86400000) return;
    const ss = book_(), z = ss.getSheetByName(SH_ZUKAN);
    if (!z || z.getLastRow() < 2) return;
    const name = BK + day_();
    if (!ss.getSheetByName(name)) z.copyTo(ss).setName(name);
    const olds = ss.getSheets().map(function (s) { return s.getName(); }).filter(function (n) { return n.indexOf(BK) === 0; }).sort();
    while (olds.length > BACKUP_KEEP) { const s = ss.getSheetByName(olds.shift()); if (s) ss.deleteSheet(s); }
    p.setProperty('backup_at', String(now));
  } catch (e) {}
}

// ---------- 判定テスト：本物の判定と同じ頼み方で、61語を1語ずつ聞く。図鑑には書かない（読みの一覧は、このプログラムが持つ。ページからは文章を受け取らない） ----------
function test_(tier) {
  const key = key_();
  if (!key) return { ok: 0, why: 'off' };
  const s = spent_();
  if (s.month >= num_('MONTH_USD', MONTH_USD)) return { ok: 0, why: 'cap' };   // 判定テストは「今月」の上限と、1日の回数だけで止める
  const p = props_(), tk = 'test:' + day_(), n = parseInt(p.getProperty(tk), 10) || 0;
  if (n >= TEST_PER_DAY) return { ok: 0, why: 'cap' };
  p.setProperty(tk, String(n + 1));
  const deep = tier === 'deep', model = model_(deep), effort = effort_(deep), t0 = Date.now();
  const d = {}, sum = { err: '', tin: 0, tout: 0, usd: 0, note: '' };
  const take = function (y, a) {
    sum.tin += a.tin; sum.tout += a.tout; sum.usd += a.usd;
    if (a.err) { sum.note = a.note; return false; }
    d[y] = pick_(a.json, y, [], MAXOPT).list.map(function (e) { return { name: e.name, yomi: y, hp: e.hp, atk: e.atk, note: e.note }; });
    return true;
  };
  // 1語目はふつうの呼び方で（頼み方の形が通るかも、ここで分かる）
  const first = call_(model, prompt_(TEST_YOMI[0], [], false), 3000, SCHEMA, effort);
  let rest = TEST_YOMI.slice(1), round = 0;
  if (!take(TEST_YOMI[0], first)) { sum.err = first.err; rest = []; }
  const v = variant_(model);
  while (rest.length && round < 2) {
    const again = [];
    for (let i = 0; i < rest.length; i += 15) {
      const ys = rest.slice(i, i + 15);
      let rs;
      try { rs = UrlFetchApp.fetchAll(ys.map(function (y) { return req_(key, body_(model, prompt_(y, [], false), 3000, SCHEMA, effort, v)); })); }
      catch (e) { ys.forEach(function (y) { again.push(y); }); continue; }
      rs.forEach(function (r, k) { if (!take(ys[k], answer_(model, r.getResponseCode(), r.getContentText()))) again.push(ys[k]); });
    }
    rest = again; round++;
    if (rest.length && round < 2) Utilities.sleep(20000);   // こみあって断られた分は、少し待ってもう一度
  }
  rest.forEach(function (y) { d[y] = []; });
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); spend_(sum.usd, true); } catch (e) {} finally { try { lock.releaseLock(); } catch (e) {} }
  sum.note = ((Date.now() - t0) / 1000).toFixed(0) + '秒' + (rest.length ? ' 答えなし' + rest.length + '語 ' + sum.note : '');
  log_('（' + TEST_YOMI.length + '語）', '判定テスト', model, sum, sum.err ? 'できなかった（' + sum.err + '）' : Object.keys(d).length + '語ぶんの答え');
  if (sum.err) return { ok: 0, why: sum.err };
  return { ok: 1, d: d, usd: Math.round(sum.usd * 1e4) / 1e4, failed: rest.length, model: model };
}

// ---------- 測る：GitHub に置いた読みの一覧を、図鑑に書かずに判定させる（頼み方の文章を、図鑑の数字とくらべて直すため） ----------
// m.from：一覧の何番めからか。m.tier：'deep' なら賢いAI。m.trial：1 なら、ためしの頼み方（prompt5_tameshi.json）で聞く。
// 一覧も、ためしの頼み方も、GitHub から読む（ページからは文章を受け取らない）。答えは呼んだ人に返すだけで、シートには「記録」の1行しか書かない
function getJson_(u) {
  try { const r = UrlFetchApp.fetch(u + '?t=' + Math.floor(Date.now() / 60000), { muteHttpExceptions: true }); return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null; } catch (e) { return null; }
}
function hakaru_(m) {
  const key = key_();
  if (!key) return { ok: 0, why: 'off' };
  if (spent_().month >= num_('MONTH_USD', MONTH_USD)) return { ok: 0, why: 'cap' };
  const deep = m.tier === 'deep', weight = deep ? 6 : 1;
  const p = props_(), tk = 'hakaru:' + day_(), n = parseInt(p.getProperty(tk), 10) || 0;
  if (n + weight > HAKARU_PER_DAY) return { ok: 0, why: 'cap' };
  const lj = getJson_(HAKARU_URL), all = lj && Array.isArray(lj.ys) ? lj.ys.filter(function (y) { return okYomi_(y, true); }).slice(0, 600) : null;
  if (!all || !all.length) return { ok: 0, why: 'nolist' };
  let c = cfg_().c;
  if (m.trial) { c = getJson_(TRIAL_URL); if (!okCfg_(c)) return { ok: 0, why: 'noconf' }; }
  const from = Math.max(0, Math.min(all.length, parseInt(m.from, 10) || 0)), ys = all.slice(from, from + HAKARU_SIZE);
  if (!ys.length) return { ok: 1, d: {}, usd: 0, failed: 0, total: all.length, next: null, pv: c.v || 0 };
  p.setProperty(tk, String(n + weight));
  const model = model_(deep), effort = effort_(deep), t0 = Date.now(), v = variant_(model);
  const d = {}, sum = { err: '', tin: 0, tout: 0, usd: 0, note: '' };
  const take = function (y, a) {
    sum.tin += a.tin; sum.tout += a.tout; sum.usd += a.usd;
    if (a.err) { sum.note = a.note; return false; }
    d[y] = pick_(a.json, y, [], MAXOPT, c).list.map(function (e) { return { name: e.name, g: e.g, hp: e.hp, atk: e.atk, ue: e.ue || 0 }; });
    return true;
  };
  let rest = ys, round = 0;
  while (rest.length && round < 2) {
    const again = [];
    for (let i = 0; i < rest.length; i += 15) {
      const part = rest.slice(i, i + 15);
      let rs;
      try { rs = UrlFetchApp.fetchAll(part.map(function (y) { return req_(key, body_(model, prompt_(y, [], false, c), 3000, SCHEMA, effort, v)); })); }
      catch (e) { part.forEach(function (y) { again.push(y); }); continue; }
      rs.forEach(function (r, k) { if (!take(part[k], answer_(model, r.getResponseCode(), r.getContentText()))) again.push(part[k]); });
    }
    rest = again; round++;
    if (rest.length && round < 2) Utilities.sleep(20000);
  }
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); spend_(sum.usd, true); } catch (e) {} finally { try { lock.releaseLock(); } catch (e) {} }
  sum.note = ((Date.now() - t0) / 1000).toFixed(0) + '秒' + (rest.length ? ' 答えなし' + rest.length + '語 ' + sum.note : '');
  log_('（' + from + '番めから' + ys.length + '語）', m.trial ? '測る（ためし）' : '測る', model, sum, Object.keys(d).length + '語ぶんの答え');
  return { ok: 1, d: d, usd: Math.round(sum.usd * 1e4) / 1e4, failed: rest.length, model: model, total: all.length, next: from + ys.length < all.length ? from + ys.length : null, pv: c.v || 0 };
}

// ---------- 試運転の言葉をまっさらにする／本番にする ----------
// 試運転の間（launched の印がなく、図鑑が500語まで）だけ、図鑑と「調べた読み」を別の名前にしてよける（消さない）。次の判定から、新しいまっさらな図鑑ができる
function reset_() {
  if (props_().getProperty('launched')) return { ok: 0, why: 'bad' };
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: 0, why: 'busy' }; }
  try {
    const ss = book_(), z = ss.getSheetByName(SH_ZUKAN);
    if (z && z.getLastRow() - 1 > RESET_MAX) return { ok: 0, why: 'bad' };
    const tag = ' 試し' + stamp_(new Date()).replace(/[^0-9]/g, '');
    let moved = 0;
    [SH_ZUKAN, SH_YOMI].forEach(function (n) { const sh = ss.getSheetByName(n); if (sh) { sh.setName(n + tag); moved++; } });
    return { ok: 1, moved: moved };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
function launch_() { props_().setProperty('launched', '1'); return { ok: 1 }; }
// 「記録」の新しい40行を読む（鍵やだれが出したかは入っていない）。?op=log
function logs_() {
  const s = sheet_(SH_LOG, LHEAD), n = s.getLastRow();
  if (n < 2) return { ok: 1, rows: [] };
  const k = Math.min(40, n - 1), v = s.getRange(n - k + 1, 1, k, 8).getValues();
  return { ok: 1, rows: v.map(function (r) { return r.map(function (c, i) { return i === 0 && c && typeof c.getTime === 'function' ? stamp_(c) : (i >= 4 && i <= 6 ? Number(c) : String(c)); }); }) };
}

// ---------- 入り口 ----------
function ping_() {
  const s = spent_(), has = !!key_();
  return { ok: 1, ai: has && s.day < num_('DAY_USD', DAY_USD) && s.month < num_('MONTH_USD', MONTH_USD) ? 1 : 0, gen: gen_() };
}
// 図鑑をまるごと読む（写しを取る・大きな図鑑にまとめるとき用）。?op=dump&from=0
function dump_(from) {
  const z = sheet_(SH_ZUKAN, ZHEAD), n = z.getLastRow() - 1, at = Math.max(0, from), size = Math.min(3000, n - at);
  if (size <= 0) return { ok: 1, rows: [], total: Math.max(0, n), next: null };
  const rows = z.getRange(at + 2, 1, size, 8).getValues().map(function (r) { return r.map(function (c, i) { return i === 4 || i === 5 ? Number(c) : String(c); }); });
  return { ok: 1, rows: rows, total: n, next: at + size < n ? at + size : null };
}
// AIに本当につながるかを、小さく1回ためす（1分に1回まで）。?op=check
function check_() {
  const c = CacheService.getScriptCache();
  if (c.get('check')) return '少し待ってから、もう一度ひらいてください（1分に1回だけ試せます）';
  c.put('check', '1', 60);
  if (!key_()) return 'AIの鍵が、まだ入っていません。';
  const model = model_(false), a = call_(model, '{"ok":true} とだけ答えてください。', 300, null, effort_(false));
  log_('（接続テスト）', '接続テスト', model, a, a.err || 'つながった');
  if (!a.err || (a.err === 'fail' && a.tout > 0)) return 'AIにつながりました。';
  if (a.err === 'off') return 'AIにつながりません。鍵がちがうか、月の枠がまだ届いていないようです。（' + a.note + '）';
  return 'AIにつながりません。少し待ってから、もう一度ためしてください。（' + a.note + '）';
}
function hello_(q) {
  const s = spent_(), has = !!key_();
  const z = sheet_(SH_ZUKAN, ZHEAD), words = Math.max(0, z.getLastRow() - 1);
  const lines = ['ことだまバトルの受付係は、動いています。（版 ' + VER + '）',
    'AIの鍵：' + (has ? '入っています' : 'まだ入っていません'),
    'AIへの頼み方：' + cfg_().src + 'のもの（第' + (cfg_().c.v || '?') + '版）　ふだん ' + model_(false) + '／くわしく ' + model_(true),
    'いまの状態：' + (props_().getProperty('launched') ? '本番' : '試運転（登録された言葉は、まっさらにできる）'),
    'AIが登録した言葉：' + words + '語',
    '図鑑の表記の一覧：' + baseSrc_(),
    'きょう使ったお金：遊び ' + s.day.toFixed(3) + 'ドル（上限 ' + num_('DAY_USD', DAY_USD) + 'ドル）／判定テスト ' + s.test.toFixed(3) + 'ドル（上限には数えない）',
    '今月使ったお金：' + s.month.toFixed(3) + 'ドル（遊びとテストの合計。上限 ' + num_('MONTH_USD', MONTH_USD) + 'ドル）'];
  if (q.op === 'check') lines.push(check_());
  return lines.join('\n');
}
// すご単語：6文字以上の札ができたら、ページが知らせてくる。図鑑（手書き・大きな図鑑・みんなの図鑑）にある言葉だけ受けつける（好きな文字は書きこませない）
function feat_(r, name, cid) {
  if (Array.from(r).length < SUGO_MIN || typeof name !== 'string' || !name || name.length > 16) return { ok: 0, why: 'bad' };
  // 図鑑のどの読みの言葉かをさがす。ページは、打った読み（えれべえたあ）で知らせてくることも、図鑑の読み（えれべーたー）で知らせてくることもある。覚えるのは図鑑の読み
  let emoji = '', found = '';
  yomis_(r).forEach(function (y) { if (!found && base1_(y).indexOf(name) >= 0) found = y; });
  if (!found) read_(r).list.forEach(function (e) { if (!found && e.name === name) { found = e.y || r; emoji = e.emoji || ''; } });
  if (!found) return { ok: 0, why: 'bad' };
  r = found;
  const cache = CacheService.getScriptCache(), ck = 'sugo:' + day_() + ':' + cid, used = parseInt(cache.get(ck), 10) || 0;
  if (used >= SUGO_PER_DAY) return { ok: 0, why: 'busy' };   // 1台につき1日40回まで
  cache.put(ck, String(used + 1), 21600);
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: 0, why: 'busy' }; }
  try {
    const s = sheet_(SH_SUGO, SHEAD), n = s.getLastRow(), now = new Date();
    if (n > 1) {
      const rows = s.getRange(2, 1, n - 1, 5).getValues();
      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i][0]) === r && String(rows[i][1]) === name) {
          const k = (parseInt(rows[i][4], 10) || 0) + 1;
          s.getRange(i + 2, 5).setValue(k); s.getRange(i + 2, 7).setValue(now);
          return { ok: 1, n: k };
        }
      }
    }
    if (n - 1 >= SUGO_MAX) return { ok: 0, why: 'full' };
    s.appendRow([r, name, emoji, Array.from(r).length, 1, now, now]);
    return { ok: 1, n: 1, first: 1 };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
function tnum_(v) { return v instanceof Date ? v.getTime() : (Date.parse(String(v)) || 0); }
function wall_() {
  const s = sheet_(SH_SUGO, SHEAD), n = s.getLastRow(), out = [];
  if (n > 1) s.getRange(2, 1, n - 1, 7).getValues().forEach(function (v) {
    const r = String(v[0]), name = String(v[1]);
    if (okYomi_(r) && name) out.push({ r: r, name: name.slice(0, 16), emoji: String(v[2] || '').slice(0, 8), n: parseInt(v[4], 10) || 1, t: tnum_(v[6]) });
  });
  out.sort(function (a, b) { return Array.from(b.r).length - Array.from(a.r).length || b.t - a.t; });   // 長い順、同じ長さなら新しい順
  return { ok: 1, list: out.slice(0, 300) };
}
function route_(m) {
  try {
    const op = String(m.op || ''), cid = okCid_(m.c) ? m.c : 'anon';
    if (op === 'ping') return ping_();
    if (op === 'test') return test_(m.tier === 'deep' ? 'deep' : 'quick');
    if (op === 'hakaru') return hakaru_(m);
    if (op === 'reset') return reset_();
    if (op === 'launch') return launch_();
    if (op === 'wall') return wall_();
    if (op === 'feat') return okYomi_(m.r) ? feat_(m.r, m.name, cid) : { ok: 0, why: 'bad' };
    if (op === 'look' || op === 'deep') {
      if (!okYomi_(m.r, true)) return { ok: 0, why: 'bad' };
      return op === 'look' ? look_(m.r, cid) : deep_(m.r, cid);
    }
    return { ok: 0, why: 'bad' };
  } catch (err) {
    log_(typeof m.r === 'string' ? safe_(m.r, 12) : '', 'エラー', '', { tin: 0, tout: 0, usd: 0, note: '' }, String(err && err.message ? err.message : err).slice(0, 180));
    return { ok: 0, why: 'fail' };
  }
}
function doPost(e) {
  let m = null;
  try { m = JSON.parse(e.postData.contents); } catch (_) {}
  return json_(route_(m && typeof m === 'object' ? m : {}));
}
function doGet(e) {
  const q = (e && e.parameter) || {};
  try {
    if (q.op === 'ping') return json_(ping_());
    if (q.op === 'dump') return json_(dump_(parseInt(q.from, 10) || 0));
    if (q.op === 'log') return json_(logs_());
    return text_(hello_(q));
  } catch (err) { return text_('受付係でエラーが起きました：' + String(err && err.message ? err.message : err).slice(0, 180)); }
}

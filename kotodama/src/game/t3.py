import sys, re, glob
from playwright.sync_api import sync_playwright
from PIL import Image
W, H = int(sys.argv[1]), int(sys.argv[2]); tag = sys.argv[3]
STUB = """
window.claude = { use: function(name){
  if (name !== 'sample') return Promise.resolve(null);
  var f = function(){ return Promise.resolve({text:'', truncated:false}); };
  f.json = function(p, o){
    window.__calls = (window.__calls||[]); window.__calls.push((p.match(/読み: 「(.+?)」/)||[])[1] + ':' + (o && o.modelTier) + ':' + ((p.match(/すでに図鑑にあるもの: (.+?)。/)||[])[1]));
    return new Promise(function(res){ setTimeout(function(){
      if (p.indexOf('読み: 「たいじん」') >= 0) res({list:[
        {name:'大人物',yomi:'だいじんぶつ',emoji:'🧑',genre:'ひと',hp:350,atk:350,gloss:'器の大きな人',note:'x'},
        {name:'対人',yomi:'たいじん',emoji:'🤝',genre:'ものごと',hp:60,atk:60,gloss:'人に対すること',note:'関係がむずかしい'},
        {name:'退陣',yomi:'たいじん',emoji:'🚪',genre:'ものごと',hp:60,atk:100,gloss:'役をおりること',note:'引きぎわが大事'},
        {name:'タイ人',yomi:'タイジン',emoji:'🧑',genre:'ひと',hp:90,atk:60,gloss:'タイの人',note:'ほほえみの国'},
        {name:'大人',yomi:'たいじん',emoji:'🧓',genre:'ひと',hp:200,atk:150,gloss:'徳の高い人',note:'うつわが大きい'}],sure:true});
      else if (p.indexOf('読み: 「かみ」') >= 0) res({list:[{name:'上',yomi:'かみ',emoji:'⬆️',genre:'ものごと',hp:100,atk:50,gloss:'うえのほう',note:'川上'},{name:'神',yomi:'かみ',emoji:'⛩️',genre:'でんせつ',hp:480,atk:470,gloss:'神様',note:'dup'}],sure:true});
      else if (p.indexOf('読み: 「ぬぬ」') >= 0) res({list:[],sure:true});
      else res({list:[],sure:true});
    }, 250); });
  };
  return Promise.resolve(f);
}};
"""
STRESS = ".v,.n,.pt,.s,.rr b,.dmg b,.big,.rt,.logo{letter-spacing:.24em}"  # stand-in for the wide display font
CHECK = """() => { var bad = []; var app = document.getElementById('app').getBoundingClientRect();
 document.querySelectorAll('.scr.on *').forEach(function(e){ if (e.children.length) return; var t = (e.textContent||'').trim(); if (!t) return;
   var r = e.getBoundingClientRect(); if (!r.width || !r.height) return; if (e.classList.contains('pn')) return;
   var box = e.closest('.card,.mini,.pip,.pocket,.opt,.btn,.rr div'); var b = box ? box.getBoundingClientRect() : app;
   if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1 || e.scrollWidth > e.clientWidth + 1)
     bad.push((e.className||e.tagName) + ':' + t.slice(0, 10) + ' x[' + Math.round(r.left) + ',' + Math.round(r.right) + '] box[' + Math.round(b.left) + ',' + Math.round(b.right) + '] sw' + e.scrollWidth + '/' + e.clientWidth);
 }); return bad; }"""
errs = []; n = [0]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--disable-background-networking","--disable-sync","--disable-component-update","--no-first-run"])
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.add_init_script(STUB)
    pg.goto("file:///home/claude/game/test/index.html"); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }");   # 前からある検査は、大きな図鑑なし・時計ゆるめで（受付係とのやりとりや見た目を見るため） pg.add_style_tag(content=STRESS); pg.wait_for_timeout(300)
    def snap(label):
        n[0] += 1; pg.screenshot(path=f"shots/{tag}_{n[0]:02d}.png")
        bad = pg.evaluate(CHECK)
        print(("OK  " if not bad else "BAD ") + label, bad if bad else "")
    tap = lambda ch, where="#hand": pg.locator(f"{where} .tile", has_text=ch).first.click(force=True)
    hand = lambda a: pg.evaluate("a => window.__t.hand(a)", a)
    snap("title")
    pg.click("#bStart"); pg.wait_for_timeout(200)
    hand(list("たいしんかみくまとり"))
    for ch in "たいしん": tap(ch)
    pg.locator("#word .pill", has_text="じ").click(); pg.click("#bSubmit"); pg.wait_for_timeout(600)
    snap("choose たいじん"); print("  options:", pg.locator("#opts .on").all_inner_texts())
    pg.locator("#opts .opt", has_text="タイ人").click(); pg.wait_for_timeout(400); snap("card タイ人")
    tap("か"); pg.wait_for_timeout(200)
    hand(list("かみくまとりさるいぬ"))
    tap("か"); tap("み"); pg.click("#bSubmit"); pg.wait_for_timeout(600); snap("choose かみ"); print("  options:", pg.locator("#opts .on").all_inner_texts())
    pg.click("#bClear"); pg.wait_for_timeout(100); print("  back to edit:", pg.evaluate("() => window.__t.S().phase"))
    pg.click("#bSubmit"); pg.wait_for_timeout(300); pg.locator("#opts .opt", has_text="神").click(); pg.wait_for_timeout(300)
    tap("く"); pg.wait_for_timeout(200)
    hand(list("ぬぬうちゆうくまとり"))
    tap("ぬ"); pg.locator("#hand .tile", has_text="ぬ").first.click(force=True); pg.click("#bSubmit"); pg.wait_for_timeout(500); snap("reject ぬぬ")
    pg.click("#bClear")
    for ch in "うちゆう": pg.locator("#hand .tile", has_text=ch).first.click(force=True)
    pg.locator("#word .pill", has_text="ゅ").click(); pg.click("#bSubmit"); pg.wait_for_timeout(600); snap("done うちゅう")
    print("  fighters:", pg.evaluate("() => window.__t.S().fighters.map(function(f){return f.name+' '+f.hp+'/'+f.atk;})"))
    pg.evaluate("() => { var S = window.__t.S(); S.cpu.forEach(function(f){ f.hp = 1290; f.atk = 1255; f.total = 2545; f.name = '諸葛亮孔明'; }); }")
    pg.click("#bSubmit"); pg.wait_for_timeout(300)
    for i in range(3): pg.mouse.click(W/2, H/2); pg.wait_for_timeout(1700)
    snap("battle pair3 (big numbers)")
    pg.mouse.click(W/2, H/2); pg.wait_for_timeout(1500); snap("attack (negative numbers)"); pg.wait_for_timeout(900); snap("result")
    print("ai calls:", pg.evaluate("() => window.__calls"))
    print("registry:", pg.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('kotodama.zukan.v2')||'{}'))"))
    b.close()
print("errors:", errs)
fs = sorted(glob.glob(f"shots/{tag}_*.png"))
ims = [Image.open(f).convert("RGB").resize((W, H)) for f in fs]
s = Image.new("RGB", ((W + 8) * len(ims), H), "#666")
for i, im in enumerate(ims): s.paste(im, (i * (W + 8), 0))
s.save(f"shots/sheet_{tag}.png")

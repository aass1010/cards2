# Numeric check of the synthesized audio: render each sound offline and measure it.
from playwright.sync_api import sync_playwright
JS = """
async () => {
  const mk = window.__kotodama.makeKit, sr = 44100, out = {};
  async function render(dur, fn){
    const c = new OfflineAudioContext(2, Math.ceil(sr * dur), sr); const k = mk(c); fn(k); const b = await c.startRendering();
    const L = b.getChannelData(0), R = b.getChannelData(1); let peak = 0, sum = 0, first = -1, last = 0, low = 0, prev = 0, lp = 0;
    for (let i = 0; i < L.length; i++){ const v = (L[i] + R[i]) / 2, a = Math.abs(v); if (a > peak) peak = a; sum += v * v; if (a > 0.01){ if (first < 0) first = i; last = i; }
      lp += 0.0418 * (v - lp); const hp = v - lp; low += hp * hp; }
    return {peak: +peak.toFixed(3), rms: +Math.sqrt(sum / L.length).toFixed(4), start_ms: Math.round(first / sr * 1000), end_ms: Math.round(last / sr * 1000), above300Hz: +(low / (sum || 1)).toFixed(2), rms_above300: +Math.sqrt(low / L.length).toFixed(4)};
  }
  const one = {click:[0.3], place:[0.5, 0], place_last:[0.5, 7], remove:[0.4], pill:[0.4], shuffle:[0.8], submit:[0.5], reject:[0.7], choose:[0.6],
    card1:[1.0, 1], card2:[1.0, 2], card3:[1.2, 3], card4:[1.5, 4], card5:[2.2, 5], don:[1.4], count:[1.4, 0.6], clash:[1.6], duel0:[0.9, 0], duel1:[0.9, 1], win:[2.6], lose:[2.8], draw:[1.4]};
  for (const name in one){ const a = one[name], fn = name.replace(/\\d$|_last$/, ''); out[name] = await render(a[0], k => k[fn](0.02, a[1])); }
  // BGM: 16 bars of the main loop, and 4 bars of the battle groove
  const sdM = 60 / 126 / 2, sdB = 60 / 150 / 2;
  out.bgm_main = await render(128 * sdM + 1, k => { for (let s = 0; s < 128; s++) k.bgm(0.05 + s * sdM + ((s % 2) ? sdM * 0.16 : 0), 'main', s, sdM); });
  out.bgm_battle = await render(32 * sdB + 1, k => { for (let s = 0; s < 32; s++) k.bgm(0.05 + s * sdB, 'battle', s, sdB); });
  // per-bar loudness of the main loop (no silent bars?)
  {
    const c = new OfflineAudioContext(1, Math.ceil(sr * (128 * sdM + 1)), sr); const k = mk(c);
    for (let s = 0; s < 128; s++) k.bgm(0.05 + s * sdM, 'main', s, sdM);
    const b = await c.startRendering(), d = b.getChannelData(0), bars = [];
    for (let bar = 0; bar < 16; bar++){ let sum = 0; const a = Math.floor((0.05 + bar * 8 * sdM) * sr), e = Math.floor((0.05 + (bar + 1) * 8 * sdM) * sr); for (let i = a; i < e; i++) sum += d[i] * d[i]; bars.push(+Math.sqrt(sum / (e - a)).toFixed(3)); }
    out.bgm_bars = bars;
  }
  // worst case stack: battle groove + don + count + star-5 fanfare at once
  out.worst_battle = await render(2.5, k => { for (let s = 0; s < 12; s++) k.bgm(0.05 + s * sdB, 'battle', s, sdB); k.clash(0.05); k.duel(1.2, 0); });
  out.worst_build = await render(2.5, k => { for (let s = 0; s < 10; s++) k.bgm(0.05 + s * sdM, 'main', s, sdM); k.card(0.05, 5); k.place(0.05, 7); });
  return out;
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--disable-background-networking","--disable-sync","--disable-component-update","--no-first-run","--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto("file:///home/claude/game/test/index.html"); pg.evaluate("() => { window.__t.times(99000, 99000, 99000); window.__t.big(false); }");   # 前からある検査は、大きな図鑑なし・時計ゆるめで（受付係とのやりとりや見た目を見るため） pg.wait_for_timeout(200)
    res = pg.evaluate(JS)
    for k, v in res.items(): print(f"{k:13s}", v)
    print("errors:", errs); b.close()

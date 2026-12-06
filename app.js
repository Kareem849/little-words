{
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ART = window.LW_ART;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDay = s => { const d = parseDay(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

// ---------------- Storage: everything on this phone ----------------
let profile = null;
try { profile = JSON.parse(localStorage.getItem('lw-profile') || 'null'); } catch (e) {}
const saveProfile = () => { try { localStorage.setItem('lw-profile', JSON.stringify(profile)); } catch (e) {} };

let db = null, WORDS = [];
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('little-words', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('words', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = (mode, fn) => new Promise((res, rej) => { const t = db.transaction('words', mode); const st = t.objectStore('words'); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); });
async function loadWords() { WORDS = (await tx('readonly', st => st.getAll())) || []; }
const putWord = w => tx('readwrite', st => st.put(w));
const delWord = id => tx('readwrite', st => st.delete(id));
const clearWords = () => tx('readwrite', st => st.clear());

// ---------------- Audio capture (16 kHz mono) ----------------
let actx = null, stream = null, srcNode = null;
async function ensureMic() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') await actx.resume();
  if (!stream) { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); srcNode = actx.createMediaStreamSource(stream); }
}
let stopRec = null;
function record(maxSec = 5) {
  return new Promise(resolve => {
    const proc = actx.createScriptProcessor(4096, 1, 1), chunks = [];
    let spoke = false, quiet = 0, noise = 0, frames = 0, live = true;
    const t0 = performance.now();
    proc.onaudioprocess = ev => {
      if (!live) return;
      const d = ev.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
      let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; const r = Math.sqrt(s / d.length);
      if (++frames <= 3) { noise = Math.max(noise, r); return; }
      if (r > Math.max(0.02, noise * 2.5)) { spoke = true; quiet = 0; } else if (spoke) quiet += d.length / actx.sampleRate;
      if ((spoke && quiet > 0.7) || (performance.now() - t0) / 1000 > maxSec) finish();
    };
    srcNode.connect(proc); proc.connect(actx.destination);
    const timer = setTimeout(finish, maxSec * 1000 + 500);
    function finish() {
      if (!live) return; live = false; clearTimeout(timer); stopRec = null;
      try { srcNode.disconnect(proc); proc.disconnect(); } catch (e) {}
      const len = chunks.reduce((n, c) => n + c.length, 0), all = new Float32Array(len); let o = 0;
      for (const c of chunks) { all.set(c, o); o += c.length; }
      resolve(trim(resample(all, actx.sampleRate)));
    }
    stopRec = finish;
  });
}
function resample(d, from) {
  if (from === 16000) return d; const ratio = from / 16000, n = Math.floor(d.length / ratio), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i * ratio, i0 = Math.floor(x), f = x - i0; out[i] = (d[i0] || 0) * (1 - f) + (d[i0 + 1] || 0) * f; }
  return out;
}
function trim(a) {
  const w = 320, rms = i => { let s = 0, e = Math.min(i + w, a.length); for (let k = i; k < e; k++) s += a[k] * a[k]; return Math.sqrt(s / w); };
  let peak = 0; for (let i = 0; i < a.length; i += w) peak = Math.max(peak, rms(i));
  const th = Math.max(0.01, peak * 0.12); let s = 0, e = a.length;
  while (s < a.length && rms(s) < th) s += w;
  while (e > s && rms(Math.max(0, e - w)) < th) e -= w;
  const out = a.slice(Math.max(0, s - 1600), Math.min(a.length, e + 1600));
  let mx = 0; for (const v of out) mx = Math.max(mx, Math.abs(v));
  if (mx > 0.01) for (let i = 0; i < out.length; i++) out[i] = out[i] / mx * 0.9;
  return { pcm: out, peak };
}
function toWav(pcm) {
  const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Blob([b], { type: 'audio/wav' });
}
let player = null;
function playBlob(blob) { if (!blob) return; try { if (player) player.pause(); player = new Audio(URL.createObjectURL(blob)); player.play().catch(() => {}); } catch (e) {} }

// ---------------- Sound matching on the phone (MFCC + DTW) ----------------
const NFFT = 512, FL = 400, HOP = 160, NMEL = 26, NC = 12;
const HAMM = Float32Array.from({ length: FL }, (_, i) => 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (FL - 1)));
const MEL = (() => {
  const mel = f => 2595 * Math.log10(1 + f / 700), inv = m => 700 * (10 ** (m / 2595) - 1);
  const lo = mel(100), hi = mel(7600), pts = Array.from({ length: NMEL + 2 }, (_, i) => inv(lo + (hi - lo) * i / (NMEL + 1)));
  const bins = pts.map(f => Math.floor((NFFT + 1) * f / 16000));
  return Array.from({ length: NMEL }, (_, m) => { const w = new Float32Array(NFFT / 2 + 1);
    for (let k = bins[m]; k < bins[m + 1]; k++) w[k] = (k - bins[m]) / Math.max(1, bins[m + 1] - bins[m]);
    for (let k = bins[m + 1]; k < bins[m + 2]; k++) w[k] = (bins[m + 2] - k) / Math.max(1, bins[m + 2] - bins[m + 1]);
    return w; });
})();
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
        re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
function mfcc(pcm) {
  const n = Math.max(1, Math.floor((pcm.length - FL) / HOP) + 1), out = new Float32Array(n * NC);
  const re = new Float32Array(NFFT), im = new Float32Array(NFFT), logm = new Float32Array(NMEL);
  for (let f = 0; f < n; f++) {
    re.fill(0); im.fill(0);
    for (let i = 0; i < FL; i++) { const x = pcm[f * HOP + i] || 0, p = pcm[f * HOP + i - 1] || 0; re[i] = (x - 0.97 * p) * HAMM[i]; }
    fft(re, im);
    for (let m = 0; m < NMEL; m++) { let s = 0; const w = MEL[m]; for (let k = 0; k <= NFFT / 2; k++) if (w[k]) s += w[k] * (re[k] * re[k] + im[k] * im[k]); logm[m] = Math.log(s + 1e-8); }
    for (let c = 1; c <= NC; c++) { let s = 0; for (let m = 0; m < NMEL; m++) s += logm[m] * Math.cos(Math.PI * c * (m + 0.5) / NMEL); out[f * NC + c - 1] = s; }
  }
  for (let c = 0; c < NC; c++) { let mu = 0; for (let f = 0; f < n; f++) mu += out[f * NC + c]; mu /= n; for (let f = 0; f < n; f++) out[f * NC + c] -= mu; }
  return { f: out, n };
}
function dtw(A, B) {
  const n = A.n, m = B.n, INF = 1e18; let prev = new Float64Array(m + 1).fill(INF), cur = new Float64Array(m + 1); prev[0] = 0;
  const band = Math.max(Math.abs(n - m) + 10, Math.floor(Math.max(n, m) * 0.4));
  for (let i = 1; i <= n; i++) { cur.fill(INF);
    const jl = Math.max(1, Math.floor(i * m / n) - band), jh = Math.min(m, Math.ceil(i * m / n) + band);
    for (let j = jl; j <= jh; j++) { let d = 0; for (let c = 0; c < NC; c++) { const x = A.f[(i - 1) * NC + c] - B.f[(j - 1) * NC + c]; d += x * x; }
      cur[j] = Math.sqrt(d) + Math.min(prev[j], cur[j - 1], prev[j - 1]); }
    [prev, cur] = [cur, prev]; }
  return prev[m] / (n + m);
}
function match(feat) {
  return WORDS.filter(w => w.templates && w.templates.length)
    .map(w => ({ w, d: Math.min(...w.templates.map(t => dtw(feat, t))) }))
    .sort((a, b) => a.d - b.d);
}

// ---------------- Voice ----------------
let voice = null;
function pickVoice() { const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); voice = vs.find(v => /Samantha|Karen|Moira|Tessa|Google UK English Female/i.test(v.name)) || vs.find(v => v.localService) || vs[0] || null; }
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text, pitch = 1.45) { if (!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice; u.pitch = pitch; u.rate = 0.95; speechSynthesis.speak(u); }

// ---------------- Baby & fun ----------------
function babyState(s) { document.querySelectorAll('.baby').forEach(b => { b.classList.remove('laugh', 'listen'); if (s) { void b.getBoundingClientRect(); b.classList.add(s); } }); }
function confetti(host, n = 18) {
  const cols = ['#ff5f8f', '#ffc531', '#8b6cf0', '#5fd4a8', '#59b8ff']; let h = '';
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 120;
    h += `<i style="background:${cols[i % cols.length]};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 60}px;animation-delay:${i * 20}ms"></i>`; }
  host.innerHTML = h; setTimeout(() => { host.innerHTML = ''; }, 1400);
}
const bubble = t => { $('bubble').textContent = t; };
const name = () => (profile && profile.name) || 'Baby';

// ---------------- Result card ----------------
let lastHeard = null; // { pcm, feat }
function showResult(w, opts = {}) {
  const alts = opts.alts || [];
  const pic = ART.pic(w.meaning);
  $('resultPanel').innerHTML = `
    <div class="pic">${pic}</div>
    <p class="said">${esc(name())} said <b>“${esc(w.sound)}”</b></p>
    <div class="means">${esc(cap(w.meaning))}!</div>
    <div class="row">
      ${w.wav ? '<button class="btn soft" data-a="playOrig">Hear baby</button>' : ''}
      <button class="btn soft" data-a="sayAgain">Say it again</button>
    </div>
    ${opts.guess ? `<div class="row"><button class="btn" data-a="yes" data-id="${esc(w.id)}">Yes, that's it!</button></div>
      <div class="alts"><b>Not right? It was…</b><div class="chips">${alts.map(a => `<button class="chip" data-a="pick" data-id="${esc(a.id)}">${ART.pic(a.meaning)}${esc(a.meaning)}</button>`).join('')}
      <button class="chip" data-a="newFromHeard">${ART.pic('+')}A new word</button></div></div>`
    : `<div class="row"><button class="btn" data-a="close">Yay!</button></div><div class="row"><button class="btn soft" data-a="del" data-id="${esc(w.id)}" style="font-size:14px;min-height:40px">Delete this word</button></div>`}`;
  $('resultPanel').dataset.id = w.id;
  $('resultSheet').classList.add('on');
  babyState('laugh'); confetti($('burst'));
  bubble(`${cap(w.sound)}! ${cap(w.meaning)}!`);
  setTimeout(() => say(`${cap(w.meaning)}!`), 250);
}
const closeSheets = () => { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); babyState(null); };

async function learn(w) { if (!lastHeard) return; w.templates = (w.templates || []).concat([lastHeard.feat]).slice(-6); w.hits = (w.hits || 0) + 1; await putWord(w); }

// ---------------- Translate ----------------
let listening = false;
async function listen() {
  if (listening) { stopRec && stopRec(); return; }
  const usable = WORDS.filter(w => w.templates && w.templates.length);
  if (!usable.length) { bubble('Teach me a word first!'); $('hint').textContent = 'Go to Words, tap "+ New word" and record one.'; return; }
  try { await ensureMic(); } catch (e) { bubble('I need the microphone!'); $('hint').textContent = 'Allow it in Settings › Safari › Microphone, then try again.'; return; }
  listening = true; speechSynthesis.cancel();
  $('listenBtn').classList.add('rec'); $('listenBtn').textContent = "I'm listening…"; babyState('listen'); bubble('Shhh… listening!');
  const { pcm, peak } = await record(5);
  listening = false; $('listenBtn').classList.remove('rec'); $('listenBtn').textContent = 'What did baby say?'; babyState(null);
  if (peak < 0.015 || pcm.length < 2400) { bubble("I didn't hear anything. Try again!"); return; }
  const feat = mfcc(pcm); lastHeard = { pcm, feat };
  const ranked = match(feat);
  const best = ranked[0];
  showResult(best.w, { guess: true, alts: ranked.slice(1, 4).map(r => r.w) });
}

// ---------------- Words ----------------
function renderQuick() {
  const ws = WORDS.slice().sort((a, b) => (b.hits || 0) - (a.hits || 0) || b.date.localeCompare(a.date)).slice(0, 8);
  $('quick').innerHTML = ws.length ? ws.map(w => `<button class="chip" data-a="open" data-id="${esc(w.id)}">${ART.pic(w.meaning)}${esc(w.sound)}</button>`).join('')
    : '<p class="muted">No words yet. Add the first one in the Words tab!</p>';
}
function renderWords() {
  const ws = WORDS.slice().sort((a, b) => b.date.localeCompare(a.date));
  $('wordCount').textContent = ws.length ? `${ws.length} word${ws.length > 1 ? 's' : ''} in ${name()}'s own language` : '';
  $('wordList').innerHTML = ws.length ? ws.map(w => `<div class="word" data-a="open" data-id="${esc(w.id)}" role="button" tabindex="0">${ART.pic(w.meaning)}
      <div><b>“${esc(w.sound)}”</b><span>${esc(w.meaning)}</span><br><small>First said ${esc(fmtDay(w.date))}</small></div>
      ${w.wav ? `<button class="play" data-a="play" data-id="${esc(w.id)}" aria-label="Play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button>` : '<span></span>'}</div>`).join('')
    : `<div class="empty card">${ART.baby}<p><b>No words yet!</b><br><span class="muted">When ${esc(name())} says something new, tap “+ New word”.</span></p></div>`;
}
let draft = null;
function openAdd(prefill) {
  draft = { pcm: prefill ? prefill.pcm : null, feat: prefill ? prefill.feat : null };
  $('fSound').value = ''; $('fMeaning').value = ''; $('fDate').value = today(); $('fDate').max = today();
  $('recState').textContent = draft.pcm ? 'Got it! Recorded from just now.' : 'Tap to record, it stops by itself.';
  renderPreview(); $('addSheet').classList.add('on');
}
function renderPreview() {
  const m = $('fMeaning').value.trim(), s = $('fSound').value.trim();
  $('preview').innerHTML = m ? `${ART.pic(m)}<div><b>“${esc(s || '…')}”</b> means <b>${esc(m)}</b>${ART.has(m) ? '' : '<br><span class="muted">I will show a letter picture for this one.</span>'}</div>` : '';
}
async function recordDraft() {
  if (stopRec) { stopRec(); return; }
  try { await ensureMic(); } catch (e) { $('recState').textContent = 'Microphone blocked. Allow it in Settings › Safari › Microphone.'; return; }
  $('recBtn').classList.add('rec'); $('recState').textContent = 'Recording… say the word now.';
  const { pcm, peak } = await record(4);
  $('recBtn').classList.remove('rec');
  if (peak < 0.015 || pcm.length < 2400) { $('recState').textContent = "I didn't hear it. Tap to try again."; return; }
  draft.pcm = pcm; draft.feat = mfcc(pcm);
  $('recState').innerHTML = 'Got it! <button class="btn soft" data-a="playDraft" style="min-height:40px;padding:6px 14px">Play</button>';
}
async function saveDraft() {
  const sound = $('fSound').value.trim(), meaning = $('fMeaning').value.trim();
  if (!sound || !meaning) { $('recState').textContent = 'Please fill in how baby says it and what it means.'; return; }
  const w = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), sound, meaning, date: $('fDate').value || today(),
    wav: draft.pcm ? toWav(draft.pcm) : null, templates: draft.feat ? [draft.feat] : [], hits: 0, created: Date.now() };
  await putWord(w); WORDS.push(w); closeSheets(); refresh();
  showResult(w);
}

// ---------------- Growth ----------------
function ageMonths() {
  if (!profile || !profile.birth) return null; const b = parseDay(profile.birth), n = new Date();
  let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth(); if (n.getDate() < b.getDate()) m--; return Math.max(0, m);
}
const ageText = m => m == null ? '' : m < 24 ? `${m} months` : `${Math.floor(m / 12)} yrs ${m % 12 ? (m % 12) + ' mo' : ''}`.trim();
function renderGrowth() {
  const n = WORDS.length, ym = today().slice(0, 7);
  $('total').textContent = n;
  const tm = WORDS.filter(w => w.date.startsWith(ym)).length;
  $('thisMonth').textContent = tm ? `+${tm} this month` : 'Add words as they come!';
  drawChart();
  const age = ageMonths(), count = n, twoWord = WORDS.some(w => w.meaning.trim().split(/\s+/).length >= 2);
  const special = WORDS.some(w => /\b(mama|mommy|mum|mom|mummy|dada|daddy|dad|papa)\b/i.test(w.meaning));
  const MS = [
    { m: 12, t: 'Calls a parent "mama", "dada" or another special name', ok: special },
    { m: 15, t: 'Tries to say one or two words besides "mama" or "dada"', ok: count >= 2 },
    { m: 18, t: 'Tries to say three or more words besides "mama" or "dada"', ok: count >= 4 },
    { m: 24, t: 'Says at least two words together, like "more milk"', ok: twoWord },
    { m: 30, t: 'Says about 50 words', ok: count >= 50 },
    { m: 36, t: 'Talks with you in short back-and-forth conversations', ok: null },
  ];
  $('milestones').innerHTML = MS.map(x => {
    let cls = 'wait', mark = '·', note = `Around ${x.m} months`;
    if (x.ok) { cls = 'ok'; mark = '✓'; note += ' · done!'; }
    else if (age != null && age >= x.m + 2 && x.ok === false) { cls = 'watch'; mark = '!'; note += ' · not in the diary yet. If it is not happening, mention it at the next check-up.'; }
    return `<div><span class="dot ${cls}">${mark}</span><span><b>${esc(x.t)}</b><br><span class="muted">${esc(note)}</span></span></div>`;
  }).join('');
  const tl = WORDS.slice().sort((a, b) => a.date.localeCompare(b.date));
  $('timeline').innerHTML = tl.length ? tl.map(w => `<div class="tl"><time>${esc(fmtDay(w.date))}</time><span><b>“${esc(w.sound)}”</b> · ${esc(w.meaning)}</span>
    ${w.wav ? `<button class="play" data-a="play" data-id="${esc(w.id)}" aria-label="Play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button>` : '<span></span>'}</div>`).join('')
    : '<p class="muted">The first word will appear here.</p>';
}
let chartRO = null;
function drawChart() {
  const s = $('chartSvg'), W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const now = new Date(); let start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  if (WORDS.length) { const first = WORDS.map(w => parseDay(w.date)).sort((a, b) => a - b)[0]; const f = new Date(first.getFullYear(), first.getMonth(), 1); if (f < start) start = f; }
  const months = []; for (let d = new Date(start); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
  const show = months.slice(-12), key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const vals = show.map(d => WORDS.filter(w => w.date.slice(0, 7) <= key(d)).length), max = Math.max(5, ...vals);
  const pad = 22, bw = (W - 8) / show.length, cols = ['#ff5f8f', '#ffc531', '#8b6cf0', '#5fd4a8'];
  s.innerHTML = show.map((d, i) => { const h = (H - pad - 22) * vals[i] / max, x = 4 + i * bw + bw * 0.15, y = H - pad - h;
    return `<rect x="${x}" y="${y}" width="${bw * 0.7}" height="${Math.max(h, 3)}" rx="${Math.min(10, bw * 0.3)}" fill="${cols[i % 4]}"/>
      ${vals[i] ? `<text x="${x + bw * 0.35}" y="${y - 6}" text-anchor="middle" font-size="13" font-weight="700" fill="#3a2a48">${vals[i]}</text>` : ''}
      <text x="${x + bw * 0.35}" y="${H - 4}" text-anchor="middle" font-size="12" fill="#8a7a96">${W < 360 && i % 2 ? '' : MONTHS[d.getMonth()]}</text>`; }).join('');
}

// ---------------- App shell ----------------
function refresh() {
  $('hello').textContent = profile ? `${profile.name}'s words` : 'Little Words';
  $('ageTag').textContent = ageText(ageMonths());
  renderQuick(); renderWords();
  if ($('v-growth').classList.contains('on')) renderGrowth();
}
function go(v) {
  document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === v));
  if (v === 'growth') renderGrowth();
  if (v === 'me' && profile) { $('sName').value = profile.name; $('sBirth').value = profile.birth; }
  window.scrollTo(0, 0);
}
const byId = id => WORDS.find(w => w.id === id);

document.addEventListener('click', async e => {
  if (e.target.closest('.sheet') && !e.target.closest('.panel')) { if (stopRec) stopRec(); closeSheets(); return; }
  const t = e.target.closest('[data-a],[data-v],button'); if (!t) return;
  if (t.dataset.v) return go(t.dataset.v);
  const a = t.dataset.a, id = t.dataset.id;
  if (a === 'play') { e.stopPropagation(); const w = byId(id); if (w) playBlob(w.wav); return; }
  if (a === 'open') { const w = byId(id); if (w) { lastHeard = null; showResult(w); } return; }
  if (a === 'playOrig') { const w = byId($('resultPanel').dataset.id); if (w) playBlob(w.wav); return; }
  if (a === 'sayAgain') { const w = byId($('resultPanel').dataset.id); if (w) { say(cap(w.meaning) + '!'); babyState('laugh'); } return; }
  if (a === 'yes') { const w = byId(id); if (w) { await learn(w); closeSheets(); bubble(`Yay! I'm learning ${name()}'s words!`); renderQuick(); } return; }
  if (a === 'pick') { const w = byId(id); if (w) { await learn(w); showResult(w); renderQuick(); } return; }
  if (a === 'newFromHeard') { const h = lastHeard; closeSheets(); openAdd(h); return; }
  if (a === 'close') { closeSheets(); return; }
  if (a === 'del') { t.outerHTML = `<span>Delete “${esc(byId(id)?.sound)}” for good?</span> <button class="btn" data-a="delYes" data-id="${esc(id)}">Delete</button>`; return; }
  if (a === 'delYes') { await delWord(id); WORDS = WORDS.filter(w => w.id !== id); closeSheets(); refresh(); return; }
  if (a === 'playDraft') { if (draft && draft.pcm) playBlob(toWav(draft.pcm)); return; }
  switch (t.id) {
    case 'listenBtn': return listen();
    case 'addBtn': return openAdd(null);
    case 'addCancel': if (stopRec) stopRec(); return closeSheets();
    case 'recBtn': return recordDraft();
    case 'addSave': return saveDraft();
    case 'saveProfile': profile = { name: $('sName').value.trim() || name(), birth: $('sBirth').value || (profile && profile.birth) }; saveProfile(); refresh(); t.textContent = 'Saved!'; setTimeout(() => { t.textContent = 'Save'; }, 1200); return;
    case 'delAll': $('delWrap').innerHTML = '<p><b>Delete all words, recordings and the profile from this phone?</b></p><button class="btn" id="delAllYes">Yes, delete everything</button> <button class="btn soft" id="delAllNo">Cancel</button>'; return;
    case 'delAllNo': $('delWrap').innerHTML = '<button class="btn soft" id="delAll">Delete everything</button>'; return;
    case 'delAllYes': await clearWords(); WORDS = []; try { localStorage.removeItem('lw-profile'); } catch (x) {} location.reload(); return;
  }
});
['fMeaning', 'fSound'].forEach(i => $(i).addEventListener('input', renderPreview));
$('onbForm').addEventListener('submit', e => { e.preventDefault(); profile = { name: $('oName').value.trim(), birth: $('oBirth').value }; saveProfile(); $('onb').classList.remove('on'); refresh(); bubble(`Hi! I'm ready to learn ${name()}'s words!`); });

$('babyWrap').innerHTML = ART.baby; $('onbBaby').innerHTML = ART.baby;
$('oBirth').max = today();
chartRO = new ResizeObserver(() => { if ($('v-growth').classList.contains('on')) drawChart(); }); chartRO.observe($('chart'));
(async () => {
  try { db = await openDB(); await loadWords(); } catch (e) { bubble('Storage is not available in this mode.'); }
  if (!profile) $('onb').classList.add('on');
  refresh();
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

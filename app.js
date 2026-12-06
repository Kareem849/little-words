{
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ART = window.LW_ART, LEX = window.LW_LEX;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDay = s => { const d = parseDay(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

// ---------------- Storage: everything stays on this phone ----------------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let profile = load('lw-profile', null);
let personal = load('lw-personal', {}); // heard sound -> { word: times confirmed }

let db = null, MOMENTS = []; // each time baby said a word: { id, word, heard, date, wav }
function openDB() {
  return new Promise((res, rej) => { const r = indexedDB.open('little-words', 2);
    r.onupgradeneeded = () => { const d = r.result; if (d.objectStoreNames.contains('words')) d.deleteObjectStore('words'); if (!d.objectStoreNames.contains('moments')) d.createObjectStore('moments', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
const tx = (mode, fn) => new Promise((res, rej) => { const t = db.transaction('moments', mode), out = fn(t.objectStore('moments')); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); });
const putMoment = m => tx('readwrite', s => s.put(m));
const delMomentsOf = async word => { for (const m of MOMENTS.filter(x => x.word === word)) await tx('readwrite', s => s.delete(m.id)); MOMENTS = MOMENTS.filter(x => x.word !== word); };

// Diary = one entry per word, first time it was heard.
function diary() {
  const by = {};
  for (const m of MOMENTS.slice().sort((a, b) => a.date.localeCompare(b.date) || a.t - b.t)) {
    if (!by[m.word]) by[m.word] = { word: m.word, first: m.date, heard: m.heard, wav: m.wav, times: 0 };
    by[m.word].times++;
  }
  return Object.values(by);
}

// ---------------- Listening model (runs on this phone) ----------------
let ready = false;
const pending = new Map(); let reqId = 0;
const worker = new Worker('worker.js?v=3', { type: 'module' });
worker.onmessage = e => {
  const m = e.data;
  if (m.type === 'progress') {
    $('loadBar').style.width = (m.total ? Math.min(100, m.loaded / m.total * 100) : 0) + '%';
    $('loadText').textContent = `Getting my ears ready (first time only): ${(m.loaded / 1048576).toFixed(0)}${m.total ? ' of ' + (m.total / 1048576).toFixed(0) : ''} MB`;
  } else if (m.type === 'ready') {
    ready = true; $('loadBar').style.width = '100%'; $('loadText').textContent = 'My ears are ready, even offline!';
    setTimeout(() => { $('load').style.display = 'none'; }, 2500);
  } else if (m.type === 'error') { $('loadText').textContent = m.text; }
  else if (m.type === 'heard') { const r = pending.get(m.id); if (r) { pending.delete(m.id); r(m); } }
};
worker.postMessage({ type: 'load' });
const hear = audio => new Promise(res => { const id = ++reqId; pending.set(id, res); worker.postMessage({ type: 'hear', id, audio }, [audio.buffer]); });

// ---------------- Microphone (16 kHz) ----------------
let actx = null, stream = null, srcNode = null, stopRec = null;
async function ensureMic() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') await actx.resume();
  if (!stream) { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); srcNode = actx.createMediaStreamSource(stream); }
}
function record(maxSec = 6) {
  return new Promise(resolve => {
    const proc = actx.createScriptProcessor(4096, 1, 1), chunks = []; let spoke = false, quiet = 0, noise = 0, frames = 0, live = true; const t0 = performance.now();
    proc.onaudioprocess = ev => { if (!live) return; const d = ev.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
      let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; const r = Math.sqrt(s / d.length);
      if (++frames <= 3) { noise = Math.max(noise, r); return; }
      if (r > Math.max(0.02, noise * 2.5)) { spoke = true; quiet = 0; } else if (spoke) quiet += d.length / actx.sampleRate;
      if ((spoke && quiet > 0.8) || (performance.now() - t0) / 1000 > maxSec) finish(); };
    srcNode.connect(proc); proc.connect(actx.destination);
    const timer = setTimeout(finish, maxSec * 1000 + 500);
    function finish() { if (!live) return; live = false; clearTimeout(timer); stopRec = null; try { srcNode.disconnect(proc); proc.disconnect(); } catch (e) {}
      const len = chunks.reduce((n, c) => n + c.length, 0), all = new Float32Array(len); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
      resolve(trim(resample(all, actx.sampleRate))); }
    stopRec = finish;
  });
}
function resample(d, from) { if (from === 16000) return d; const r = from / 16000, n = Math.floor(d.length / r), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i * r, i0 = Math.floor(x), f = x - i0; o[i] = (d[i0] || 0) * (1 - f) + (d[i0 + 1] || 0) * f; } return o; }
function trim(a) {
  const w = 320, rms = i => { let s = 0, e = Math.min(i + w, a.length); for (let k = i; k < e; k++) s += a[k] * a[k]; return Math.sqrt(s / w); };
  let peak = 0; for (let i = 0; i < a.length; i += w) peak = Math.max(peak, rms(i));
  const th = Math.max(0.01, peak * 0.12); let s = 0, e = a.length;
  while (s < a.length && rms(s) < th) s += w; while (e > s && rms(Math.max(0, e - w)) < th) e -= w;
  const out = a.slice(Math.max(0, s - 2400), Math.min(a.length, e + 2400));
  let mx = 0; for (const v of out) mx = Math.max(mx, Math.abs(v)); if (mx > 0.01) for (let i = 0; i < out.length; i++) out[i] = out[i] / mx * 0.9;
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
function playBlob(b) { if (!b) return; try { if (player) player.pause(); player = new Audio(URL.createObjectURL(b)); player.play().catch(() => {}); } catch (e) {} }

// ---------------- Voice & baby ----------------
let voice = null;
function pickVoice() { const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); voice = vs.find(v => /Samantha|Karen|Moira|Tessa|Google UK English Female/i.test(v.name)) || vs.find(v => v.localService) || vs[0] || null; }
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(t) { if (!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); if (voice) u.voice = voice; u.pitch = 1.45; u.rate = 0.95; speechSynthesis.speak(u); }
function babyState(s) { document.querySelectorAll('.baby').forEach(b => { b.classList.remove('laugh', 'listen'); if (s) { void b.getBoundingClientRect(); b.classList.add(s); } }); }
function confetti(n = 18) { const cols = ['#ff5f8f', '#ffc531', '#8b6cf0', '#5fd4a8', '#59b8ff']; let h = '';
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 120; h += `<i style="background:${cols[i % 5]};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 60}px;animation-delay:${i * 20}ms"></i>`; }
  $('burst').innerHTML = h; setTimeout(() => { $('burst').innerHTML = ''; }, 1400); }
const bubble = t => { $('bubble').textContent = t; };
const name = () => (profile && profile.name) || 'Baby';

// ---------------- Translate ----------------
let last = null; // { heard, key, pcm, guesses }
let listening = false;
async function listen() {
  if (listening) { stopRec && stopRec(); return; }
  if (!ready) { bubble('My ears are still loading…'); return; }
  try { await ensureMic(); } catch (e) { bubble('I need the microphone!'); $('hint').textContent = 'Allow it in Settings › Safari › Microphone, then try again.'; return; }
  listening = true; speechSynthesis.cancel();
  const btn = $('listenBtn'); btn.classList.add('rec'); btn.textContent = "I'm listening… (tap to stop)"; babyState('listen'); bubble('Shhh… listening!');
  const { pcm, peak } = await record(6);
  listening = false; btn.classList.remove('rec'); btn.textContent = 'What did baby say?';
  if (peak < 0.015 || pcm.length < 2400) { babyState(null); bubble("I didn't hear anything. Closer to baby?"); return; }
  bubble('Hmm, thinking…');
  const keep = pcm.slice();
  const res = await hear(pcm);
  babyState(null);
  const heard = String(res.text || '').toLowerCase().trim();
  const guesses = LEX.decode(heard, personal);
  last = { heard, key: LEX.key(heard), pcm: keep, guesses };
  if (!heard || !guesses.length || guesses[0].score < 0.55) {
    bubble(heard ? `I heard "${heard}"… but I'm not sure!` : "I couldn't catch that one!");
    openPicker(true); return;
  }
  showResult(guesses[0].word, { guess: true, heard, alts: guesses.slice(1, 4).map(g => g.word), wav: null });
}

function showResult(word, o = {}) {
  const sure = !o.guess;
  $('resultPanel').innerHTML = `
    <div class="pic">${ART.pic(word)}</div>
    ${o.heard ? `<p class="said">${esc(name())} said <b>“${esc(o.heard)}”</b></p>` : ''}
    <div class="means">${esc(cap(word))}!</div>
    <div class="row">${o.guess ? '<button class="btn soft" data-a="playLast">Hear baby</button>' : o.wav ? '<button class="btn soft" data-a="playWord">Hear baby</button>' : ''}
      <button class="btn soft" data-a="sayAgain">Say it again</button></div>
    ${o.guess ? `<div class="row"><button class="btn" data-a="confirm" data-w="${esc(word)}">Yes, that's it!</button></div>
      <div class="alts"><b>Not right? Maybe…</b><div class="chips">${o.alts.map(w => `<button class="chip" data-a="confirm" data-w="${esc(w)}">${ART.pic(w)}${esc(w)}</button>`).join('')}
      <button class="chip" data-a="picker">${ART.pic('…')}Something else</button></div></div>`
      : `<div class="row"><button class="btn" data-a="close">Yay!</button></div>`}`;
  $('resultPanel').dataset.w = word;
  $('pickSheet').classList.remove('on'); $('resultSheet').classList.add('on');
  babyState('laugh'); confetti(); bubble(`${cap(word)}!`);
  setTimeout(() => say(cap(word) + '!'), 250);
}
function openPicker(fromListen) {
  const words = LEX.words.slice().sort();
  $('pickGrid').innerHTML = words.map(w => `<button data-a="confirm" data-w="${esc(w)}">${ART.pic(w)}${esc(w)}</button>`).join('');
  $('resultSheet').classList.remove('on'); $('pickSheet').classList.add('on');
}
async function confirmWord(word) {
  if (!last) return;
  if (last.key) { const p = personal[last.key] || (personal[last.key] = {}); p[word] = (p[word] || 0) + 1; store('lw-personal', personal); }
  const m = { id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), word, heard: last.heard || '', date: today(), t: Date.now(), wav: toWav(last.pcm) };
  try { await putMoment(m); } catch (e) {}
  MOMENTS.push(m);
  const isNew = MOMENTS.filter(x => x.word === word).length === 1;
  last = null; closeSheets(); refresh();
  bubble(isNew ? `New word! ${cap(word)} is in the diary!` : `${cap(word)}! Saved.`);
  if (isNew) { babyState('laugh'); confetti(26); }
}
const closeSheets = () => { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); babyState(null); };

// ---------------- Words & growth ----------------
function renderQuick() {
  const d = diary().sort((a, b) => b.times - a.times).slice(0, 8);
  $('quick').innerHTML = d.length ? d.map(x => `<button class="chip" data-a="open" data-w="${esc(x.word)}">${ART.pic(x.word)}${esc(x.word)}</button>`).join('')
    : '<p class="muted">Nothing yet. Tap the pink button next time your little one talks!</p>';
}
function renderWords() {
  const d = diary().sort((a, b) => b.first.localeCompare(a.first));
  $('wordCount').textContent = d.length ? `${d.length} word${d.length > 1 ? 's' : ''} so far` : '';
  $('wordList').innerHTML = d.length ? d.map(x => `<div class="word" data-a="open" data-w="${esc(x.word)}" role="button" tabindex="0">${ART.pic(x.word)}
      <div><b>${esc(cap(x.word))}</b>${x.heard ? `<span class="muted">“${esc(x.heard)}”</span>` : ''}<br><small>First heard ${esc(fmtDay(x.first))} · ${x.times}×</small></div>
      <button class="play" data-a="play" data-w="${esc(x.word)}" aria-label="Play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button></div>`).join('')
    : `<div class="empty card">${ART.baby}<p><b>No words yet!</b><br><span class="muted">Words appear here by themselves when you translate.</span></p></div>`;
}
function ageMonths() { if (!profile || !profile.birth) return null; const b = parseDay(profile.birth), n = new Date(); let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth(); if (n.getDate() < b.getDate()) m--; return Math.max(0, m); }
const ageText = m => m == null ? '' : m < 24 ? `${m} months` : `${Math.floor(m / 12)} yrs ${m % 12 ? (m % 12) + ' mo' : ''}`.trim();
function renderGrowth() {
  const d = diary(), n = d.length, ym = today().slice(0, 7);
  $('total').textContent = n;
  const tm = d.filter(x => x.first.startsWith(ym)).length; $('thisMonth').textContent = tm ? `+${tm} new this month` : 'New words show up as you translate.';
  drawChart(d);
  const age = ageMonths(), has = w => d.some(x => x.word === w), special = ['mama', 'dada', 'grandma', 'grandpa'].some(has);
  const other = d.filter(x => !['mama', 'dada'].includes(x.word)).length, two = d.some(x => x.word.includes(' '));
  const MS = [
    { m: 12, t: 'Calls a parent "mama", "dada" or another special name', ok: special },
    { m: 15, t: 'Tries to say one or two words besides "mama" or "dada"', ok: other >= 1 },
    { m: 18, t: 'Tries to say three or more words besides "mama" or "dada"', ok: other >= 3 },
    { m: 24, t: 'Says at least two words together, like "more milk"', ok: two ? true : null },
    { m: 30, t: 'Says about 50 words', ok: n >= 50 ? true : null },
    { m: 36, t: 'Talks with you in short back-and-forth conversations', ok: null },
  ];
  $('milestones').innerHTML = MS.map(x => { let c = 'wait', k = '·', note = `Around ${x.m} months`;
    if (x.ok) { c = 'ok'; k = '✓'; note += ' · done!'; }
    else if (age != null && age >= x.m + 3 && x.ok === false) { c = 'watch'; k = '!'; note += ' · not heard by the app yet. If it is not happening at home either, mention it at the next check-up.'; }
    return `<div><span class="dot ${c}">${k}</span><span><b>${esc(x.t)}</b><br><span class="muted">${esc(note)}</span></span></div>`; }).join('');
  const tl = d.slice().sort((a, b) => a.first.localeCompare(b.first));
  $('timeline').innerHTML = tl.length ? tl.map(x => `<div class="tl"><time>${esc(fmtDay(x.first))}</time><span><b>${esc(cap(x.word))}</b>${x.heard ? ` · “${esc(x.heard)}”` : ''}</span>
    <button class="play" data-a="play" data-w="${esc(x.word)}" aria-label="Play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button></div>`).join('')
    : '<p class="muted">The first word will appear here, in baby\'s own voice.</p>';
}
function drawChart(d) {
  const s = $('chartSvg'), W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const now = new Date(), months = []; for (let i = 5; i >= 0; i--) months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
  const key = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
  const vals = months.map(m => d.filter(x => x.first.slice(0, 7) <= key(m)).length), max = Math.max(5, ...vals), pad = 22, bw = (W - 8) / months.length, cols = ['#ff5f8f', '#ffc531', '#8b6cf0', '#5fd4a8'];
  s.innerHTML = months.map((m, i) => { const h = (H - pad - 22) * vals[i] / max, x = 4 + i * bw + bw * 0.15, y = H - pad - h;
    return `<rect x="${x}" y="${y}" width="${bw * 0.7}" height="${Math.max(h, 3)}" rx="${Math.min(10, bw * 0.3)}" fill="${cols[i % 4]}"/>${vals[i] ? `<text x="${x + bw * 0.35}" y="${y - 6}" text-anchor="middle" font-size="13" font-weight="700" fill="#3a2a48">${vals[i]}</text>` : ''}<text x="${x + bw * 0.35}" y="${H - 4}" text-anchor="middle" font-size="12" fill="#8a7a96">${MONTHS[m.getMonth()]}</text>`; }).join('');
}

// ---------------- Shell ----------------
function refresh() {
  $('hello').textContent = profile ? `${profile.name}'s words` : 'Little Words';
  $('ageTag').textContent = ageText(ageMonths());
  renderQuick(); renderWords(); if ($('v-growth').classList.contains('on')) renderGrowth();
}
function go(v) {
  document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === v));
  if (v === 'growth') renderGrowth(); if (v === 'me' && profile) { $('sName').value = profile.name; $('sBirth').value = profile.birth; }
  window.scrollTo(0, 0);
}
const entry = w => diary().find(x => x.word === w);
document.addEventListener('click', async e => {
  if (e.target.closest('.sheet') && !e.target.closest('.panel')) { closeSheets(); return; }
  const t = e.target.closest('[data-a],[data-v],button'); if (!t) return;
  if (t.dataset.v) return go(t.dataset.v);
  const a = t.dataset.a, w = t.dataset.w;
  if (a === 'play') { e.stopPropagation(); const x = entry(w); if (x) playBlob(x.wav); return; }
  if (a === 'open') { const x = entry(w); if (x) { last = null; showResult(x.word, { heard: x.heard, wav: x.wav }); } return; }
  if (a === 'playLast') { if (last) playBlob(toWav(last.pcm)); return; }
  if (a === 'playWord') { const x = entry($('resultPanel').dataset.w); if (x) playBlob(x.wav); return; }
  if (a === 'sayAgain') { say(cap($('resultPanel').dataset.w) + '!'); babyState('laugh'); return; }
  if (a === 'confirm') return confirmWord(w);
  if (a === 'picker') return openPicker(false);
  if (a === 'close') { closeSheets(); return; }
  switch (t.id) {
    case 'listenBtn': return listen();
    case 'saveProfile': profile = { name: $('sName').value.trim() || name(), birth: $('sBirth').value || (profile && profile.birth) }; store('lw-profile', profile); refresh(); t.textContent = 'Saved!'; setTimeout(() => { t.textContent = 'Save'; }, 1200); return;
    case 'delAll': $('delWrap').innerHTML = '<p><b>Delete all words, recordings and the profile from this phone?</b></p><button class="btn" id="delAllYes">Yes, delete everything</button> <button class="btn soft" id="delAllNo">Cancel</button>'; return;
    case 'delAllNo': $('delWrap').innerHTML = '<button class="btn soft" id="delAll">Delete everything</button>'; return;
    case 'delAllYes': try { await tx('readwrite', s => s.clear()); ['lw-profile', 'lw-personal'].forEach(k => localStorage.removeItem(k)); } catch (x) {} location.reload(); return;
  }
});
$('onbForm').addEventListener('submit', e => { e.preventDefault(); profile = { name: $('oName').value.trim(), birth: $('oBirth').value }; store('lw-profile', profile); $('onb').classList.remove('on'); refresh(); bubble(`Hi! Let's hear what ${name()} says!`); });
$('babyWrap').innerHTML = ART.baby; $('onbBaby').innerHTML = ART.baby; $('oBirth').max = today();
new ResizeObserver(() => { if ($('v-growth').classList.contains('on')) drawChart(diary()); }).observe($('chart'));
(async () => { try { db = await openDB(); MOMENTS = (await tx('readonly', s => s.getAll())) || []; } catch (e) { bubble('Storage is not available in this mode.'); }
  if (!profile) $('onb').classList.add('on'); refresh(); })();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

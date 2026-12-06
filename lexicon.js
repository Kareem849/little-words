// Little Words — toddler decoder.
// Common first words (English) with how toddlers often say them. Extra variants are
// generated from typical toddler sound patterns (r/l -> w, k/g -> t/d, s -> t, th -> d/f,
// dropped final sounds, repeated syllables).
window.LW_LEX = (() => {
  // word | rough sound spelling | known toddler forms (space separated)
  const RAW = `
mama|mama|mama mamma mam mum ma mumma mommy
dada|dada|dada da dadda daddy papa
baby|beibi|bebe baybay beebee bebi baba
water|wota|wawa wata wawer wa wawo awa
milk|milk|mik mi mook milt mih
bottle|botl|baba bobo bah boboo bata bot
juice|dus|doos dus joo juju
banana|banana|nana nane bana nanana
apple|apl|appo appa apo aba
cookie|kuki|tootie tuti cookie keekee
cracker|kraka|tata taka cacka
cheese|tiz|cheese teetee tee chee
egg|eg|eh egg eggy
bread|bred|bed beh bwed
yogurt|yogat|yoyo yoga
ball|bol|ba baw bow bo bawl
book|buk|boo bu boot
car|kar|ta ka cah tar
bus|bas|ba bah bu
truck|trak|tut tuck tuh
dog|dog|dod do doggy goggy woof wuwu daw
cat|kat|tat ta tat kitty titty meow
duck|dak|duck duh tuck dut quack
bird|bad|bi bubba birdie tweet
fish|fis|fi fit fishy
cow|kau|tau cow moo
horse|hors|hoss hor neigh
sheep|sip|seep tee baa
pig|pig|bi pi oink
bear|ber|bea beh teddy
bunny|bani|buh bubby bunbun
shoe|su|soo shoo tu
sock|sok|tot sot so
hat|hat|ha at
coat|kot|tot toe
bath|baf|ba baf bat
nappy|napi|nana nappy
diaper|daipa|dipe dipa
bed|bed|beh beddy
night night|nait nait|nigh nigh nai nai nini nite nite
sleep|slip|seep see sip
up|ap|uh uppy uh-p
down|daun|dow da
more|mor|mo mow mo-mo mowa
no|no|no na nono nah
yes|yes|yeh ya yah yeth
hi|hai|hi hiya ha haya
bye bye|bai bai|bye bai bai baba bybye
please|pliz|pease peas pee
thank you|tenk yu|tank oo tatu tata dankoo
uh oh|aoh|uhoh oh-oh ohoh
all done|ol dan|a da adun oh dun
mine|main|mai mi my
hot|hot|ha ho hah
eat|it|ee ea num numnum
drink|drink|dink di
hug|hag|hu hah hugga
kiss|kis|ki tit kit
go|go|go dough doh
open|opan|opa opo opeh
help|help|hep heh
nose|noz|no noh
eyes|aiz|eye ai
mouth|maus|mou mouf
hair|her|hai hea
hand|hand|han ha
foot|fut|foo fut
tummy|tami|tummy tum tumtum
moon|mun|moo mun
sun|san|tun su
star|star|tah ta tar
flower|flaua|fowa fower fawa
tree|tri|tee twee
cup|kap|tup ca cuppa
spoon|spun|poon boon poo
door|dor|doh do
phone|fon|fo pone fone
teddy|tedi|tetty teh dedde
grandma|granma|nana ganma gamma gaga
grandpa|granpa|papa bampa gampa
brother|brada|bubba buba bruvva
sister|sista|sissy sisa
`;
  const ENTRIES = RAW.trim().split('\n').map(l => { const [w, ph, v] = l.split('|'); return { word: w.trim(), ph: ph.trim(), forms: v.trim().split(/\s+/) }; });

  // Rough sound key: what both the speech model's letters and the toddler forms are reduced to.
  function key(s) {
    return String(s || '').toLowerCase().replace(/[^a-z]/g, '')
      .replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/x/g, 'ks')
      .replace(/ee|ea|ie|ey/g, 'i').replace(/oo|ou|ew/g, 'u').replace(/ay|ai|ei/g, 'e').replace(/ow|aw|au/g, 'o').replace(/oa|oe/g, 'o')
      .replace(/y$/, 'i').replace(/h(?![aeiou])/g, '').replace(/(.)\1+/g, '$1');
  }
  // Toddler sound patterns applied to the rough spelling.
  function variants(ph) {
    const out = new Set([ph]);
    const rules = [
      s => s.replace(/r/g, 'w'), s => s.replace(/l/g, 'w'), s => s.replace(/[kg]/g, m => m === 'k' ? 't' : 'd'),
      s => s.replace(/s/g, 't'), s => s.replace(/th|f/g, 'd'), s => s.replace(/[^aeiou]+$/, ''),
      s => s.replace(/^([^aeiou ]*[aeiou])[^ ]*/, '$1$1'), s => s.replace(/^[^aeiou]([^aeiou])/, '$1'),
      s => s.replace(/([^aeiou])[lrw]/g, '$1'),
    ];
    for (let pass = 0; pass < 2; pass++) for (const v of [...out]) for (const r of rules) out.add(r(v));
    return [...out];
  }
  ENTRIES.forEach((e, i) => { e.prior = 0.03 * (1 - i / ENTRIES.length); e.fkeys = new Set([e.word, ...e.forms].map(key)); });
  for (const e of ENTRIES) e.keys = [...new Set([e.word, ...e.forms, ...variants(e.ph)].map(key).filter(Boolean))];

  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let p = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[n];
  }
  // personal: { heardKey: { word: count } } learned from the parent's taps.
  function decode(heard, personal = {}) {
    const words = String(heard || '').toLowerCase().split(/\s+/).filter(Boolean);
    const cands = new Set([key(heard), ...words.map(key)]); cands.delete('');
    if (!cands.size) return [];
    const scores = ENTRIES.map(e => {
      let best = 0;
      for (const c of cands) for (const k of e.keys) { const s = 1 - lev(c, k) / Math.max(c.length, k.length, 2) + (e.fkeys.has(k) ? 0.06 : 0); if (s > best) best = s; }
      best += e.prior;
      let boost = 0; for (const c of cands) if (personal[c] && personal[c][e.word]) boost = Math.max(boost, Math.min(0.35, 0.15 * personal[c][e.word]));
      return { word: e.word, score: best + boost };
    });
    return scores.sort((a, b) => b.score - a.score);
  }
  return { decode, key, words: ENTRIES.map(e => e.word) };
})();

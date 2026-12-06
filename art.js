// Little Words — original illustrations (inline SVG). Matched to meanings by keyword.
window.LW_ART = (() => {
  const S = (inner, bg) => `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="${bg}"/>${inner}</svg>`;
  const pics = [
    { k: ['water', 'drink', 'juice', 'cup'], svg: S(`<path d="M38 32h44l-6 62a6 6 0 0 1-6 5H50a6 6 0 0 1-6-5z" fill="#fff"/><path d="M42 54h36l-4 40a5 5 0 0 1-5 4H51a5 5 0 0 1-5-4z" fill="#59b8ff"/><circle cx="54" cy="70" r="4" fill="#bfe5ff"/><circle cx="64" cy="82" r="3" fill="#bfe5ff"/>`, '#dff1ff') },
    { k: ['milk'], svg: S(`<path d="M44 44l8-14h16l8 14v52H44z" fill="#fff" stroke="#9bb7d9" stroke-width="3"/><path d="M44 62h32v34H44z" fill="#7fb2ff"/><path d="M52 74c4-6 12-6 16 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`, '#e8f0ff') },
    { k: ['bottle', 'baba'], svg: S(`<rect x="46" y="44" width="28" height="54" rx="10" fill="#fff" stroke="#f4a3c0" stroke-width="3"/><rect x="44" y="38" width="32" height="10" rx="4" fill="#f4a3c0"/><path d="M54 38c0-10 2-16 6-16s6 6 6 16z" fill="#ffd2a8"/><path d="M48 70h24v22a6 6 0 0 1-6 6H54a6 6 0 0 1-6-6z" fill="#fff6e8"/>`, '#ffe6ef') },
    { k: ['banana', 'nana'], svg: S(`<path d="M34 46c4 32 30 50 56 38-22-4-38-18-44-44z" fill="#ffd43b"/><path d="M34 46l-4-6 6 2z" fill="#7a5a2a"/><path d="M46 52c6 16 18 26 34 30" stroke="#e8b800" stroke-width="3" fill="none"/>`, '#fff6cc') },
    { k: ['apple'], svg: S(`<path d="M60 44c-14-10-34 0-30 22 3 20 16 34 30 28 14 6 27-8 30-28 4-22-16-32-30-22z" fill="#ff5d5d"/><path d="M60 44c0-8 2-14 6-18" stroke="#7a4b2a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M64 34c8-8 18-4 18-4s-4 10-18 4z" fill="#3fbf6f"/><ellipse cx="44" cy="62" rx="5" ry="9" fill="#ff9a9a"/>`, '#ffe3e3') },
    { k: ['ball'], svg: S(`<circle cx="60" cy="62" r="32" fill="#ff7a59"/><path d="M28 62h64" stroke="#fff" stroke-width="6"/><path d="M60 30c-14 16-14 48 0 64" stroke="#ffd43b" stroke-width="6" fill="none"/>`, '#ffe9e2') },
    { k: ['dog', 'doggy', 'puppy', 'woof'], svg: S(`<ellipse cx="60" cy="66" rx="28" ry="26" fill="#d9a066"/><ellipse cx="34" cy="56" rx="10" ry="18" fill="#8a5a33"/><ellipse cx="86" cy="56" rx="10" ry="18" fill="#8a5a33"/><circle cx="50" cy="60" r="4" fill="#2a2030"/><circle cx="70" cy="60" r="4" fill="#2a2030"/><ellipse cx="60" cy="74" rx="7" ry="5" fill="#2a2030"/><path d="M60 79v6m-6 0c3 4 9 4 12 0" stroke="#2a2030" stroke-width="2.5" fill="none"/>`, '#f7ead8') },
    { k: ['cat', 'kitty', 'meow'], svg: S(`<path d="M34 46l6-22 16 14h8l16-14 6 22c6 30-10 46-26 46S28 76 34 46z" fill="#9aa4b8"/><circle cx="50" cy="58" r="4.5" fill="#2a2030"/><circle cx="70" cy="58" r="4.5" fill="#2a2030"/><path d="M56 70l4 4 4-4z" fill="#ff9ab0"/><path d="M40 70h-14m14 6h-12m54-6h14m-14 6h12" stroke="#2a2030" stroke-width="2"/>`, '#eceff6') },
    { k: ['car', 'vroom', 'truck'], svg: S(`<path d="M24 72v-10l12-4 10-14h28l12 14 10 4v10z" fill="#4a7dff"/><path d="M50 48h10v12H42zm14 0h8l8 12H64z" fill="#cfe2ff"/><circle cx="40" cy="76" r="9" fill="#2a2030"/><circle cx="80" cy="76" r="9" fill="#2a2030"/><circle cx="40" cy="76" r="3" fill="#fff"/><circle cx="80" cy="76" r="3" fill="#fff"/>`, '#e3ecff') },
    { k: ['book', 'story', 'read'], svg: S(`<path d="M24 38c12-4 24-2 36 6v50c-12-8-24-10-36-6z" fill="#ff8fb1"/><path d="M96 38c-12-4-24-2-36 6v50c12-8 24-10 36-6z" fill="#ffb3c9"/><path d="M32 52c8-2 14 0 20 2m-20 8c8-2 14 0 20 2m16-10c6-2 12-4 20-2m-20 10c6-2 12-4 20-2" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`, '#ffe8f0') },
    { k: ['shoe', 'shoes', 'sock'], svg: S(`<path d="M30 52h24l6 12 24 6c8 2 10 8 10 14H30z" fill="#ffb238"/><path d="M30 84h64v6H30z" fill="#8a5a33"/><path d="M58 62l6-4m0 10l6-4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`, '#fff0d9') },
    { k: ['bath', 'duck', 'ducky', 'quack'], svg: S(`<ellipse cx="62" cy="74" rx="28" ry="18" fill="#ffd43b"/><circle cx="46" cy="50" r="16" fill="#ffd43b"/><path d="M30 52l-10 2 10 4z" fill="#ff8a3d"/><circle cx="42" cy="46" r="3" fill="#2a2030"/><path d="M70 66c8 0 14 4 16 10" stroke="#e8b800" stroke-width="3" fill="none"/><path d="M20 94c10-6 20 6 30 0s20 6 30 0 20 6 30 0" stroke="#59b8ff" stroke-width="5" fill="none"/>`, '#e2f5ff') },
    { k: ['sleep', 'night', 'bed', 'nap', 'night night', 'moon'], svg: S(`<path d="M74 28a34 34 0 1 0 18 52A28 28 0 0 1 74 28z" fill="#ffd95a"/><circle cx="40" cy="38" r="3" fill="#fff"/><circle cx="88" cy="34" r="2.5" fill="#fff"/><path d="M80 46h12l-12 12h12" stroke="#fff" stroke-width="3" fill="none" stroke-linejoin="round"/>`, '#5b5fc7') },
    { k: ['more', 'again'], svg: S(`<ellipse cx="60" cy="74" rx="32" ry="12" fill="#fff"/><path d="M28 72a32 22 0 0 0 64 0z" fill="#7bd389"/><path d="M60 26v28M46 40h28" stroke="#ff7a59" stroke-width="8" stroke-linecap="round"/>`, '#e6f8ea') },
    { k: ['no', 'stop', 'nope'], svg: S(`<path d="M42 92V54c0-4 6-4 6 0v-14c0-4 6-4 6 0v-4c0-4 6-4 6 0v4c0-4 6-4 6 0v18c0-4 6-4 6 0v20c0 12-8 18-18 18s-18-4-18-4z" fill="#ffcfa6"/><circle cx="60" cy="60" r="44" fill="none" stroke="#ff5d5d" stroke-width="6"/>`, '#ffeaea') },
    { k: ['hi', 'hello', 'hiya', 'bye', 'bye bye', 'goodbye'], svg: S(`<path d="M40 90V58c0-5 7-5 7 0V38c0-5 7-5 7 0v-6c0-5 7-5 7 0v6c0-5 7-5 7 0v26l6-8c3-4 9-1 7 4l-8 18c-4 10-10 16-22 16-8 0-16-4-16-4z" fill="#ffcfa6"/><path d="M22 40c-2 8 0 16 4 22m70-30c4 6 6 14 4 22" stroke="#ffb238" stroke-width="4" fill="none" stroke-linecap="round"/>`, '#fff3dc') },
    { k: ['mama', 'mommy', 'mum', 'mom', 'mummy', 'dada', 'daddy', 'dad', 'papa', 'baba dad', 'love', 'kiss', 'hug'], svg: S(`<path d="M60 92C24 70 22 46 36 36c10-7 20-2 24 8 4-10 14-15 24-8 14 10 12 34-24 56z" fill="#ff6f91"/><ellipse cx="44" cy="50" rx="5" ry="8" fill="#ffa5ba" transform="rotate(-30 44 50)"/>`, '#ffe6ee') },
    { k: ['up', 'carry', 'hold'], svg: S(`<path d="M60 96V44" stroke="#9b7bff" stroke-width="8" stroke-linecap="round"/><path d="M38 60l22-24 22 24" stroke="#9b7bff" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="86" cy="34" r="10" fill="#ff7a59"/><path d="M86 44q-4 10 2 20" stroke="#bbb" stroke-width="2" fill="none"/>`, '#efe8ff') },
    { k: ['cookie', 'biscuit', 'snack'], svg: S(`<circle cx="60" cy="62" r="30" fill="#d99a52"/><circle cx="50" cy="52" r="4" fill="#5a3a1a"/><circle cx="70" cy="56" r="4" fill="#5a3a1a"/><circle cx="56" cy="72" r="4" fill="#5a3a1a"/><circle cx="72" cy="74" r="3" fill="#5a3a1a"/><circle cx="44" cy="68" r="3" fill="#5a3a1a"/>`, '#fbeedd') },
    { k: ['bird', 'birdie', 'tweet'], svg: S(`<ellipse cx="58" cy="64" rx="26" ry="22" fill="#59c3ff"/><circle cx="76" cy="50" r="14" fill="#59c3ff"/><path d="M88 50l12 4-12 4z" fill="#ffb238"/><circle cx="78" cy="47" r="3" fill="#2a2030"/><path d="M40 58c8 8 20 10 30 4" stroke="#2f8fd6" stroke-width="4" fill="none"/>`, '#e2f5ff') },
    { k: ['fish', 'fishy'], svg: S(`<ellipse cx="56" cy="60" rx="28" ry="18" fill="#ff9b3d"/><path d="M82 60l16-14v28z" fill="#ff9b3d"/><circle cx="42" cy="56" r="4" fill="#2a2030"/><path d="M56 46c4 8 4 20 0 28" stroke="#ffd0a0" stroke-width="3" fill="none"/>`, '#dff6ff') },
    { k: ['flower', 'flowers'], svg: S(`<path d="M60 64v30" stroke="#3fbf6f" stroke-width="5"/><g fill="#ff8fb1"><circle cx="60" cy="38" r="11"/><circle cx="76" cy="50" r="11"/><circle cx="70" cy="68" r="11"/><circle cx="50" cy="68" r="11"/><circle cx="44" cy="50" r="11"/></g><circle cx="60" cy="54" r="9" fill="#ffd43b"/>`, '#e9f9ee') },
    { k: ['sun', 'outside', 'park'], svg: S(`<circle cx="60" cy="60" r="20" fill="#ffc531"/><g stroke="#ffc531" stroke-width="6" stroke-linecap="round"><path d="M60 22v10M60 88v10M22 60h10M88 60h10M33 33l7 7M80 80l7 7M33 87l7-7M80 40l7-7"/></g>`, '#fff6d6') },
    { k: ['teddy', 'bear'], svg: S(`<circle cx="38" cy="38" r="12" fill="#b07a4a"/><circle cx="82" cy="38" r="12" fill="#b07a4a"/><circle cx="60" cy="62" r="30" fill="#c98f5a"/><ellipse cx="60" cy="72" rx="12" ry="9" fill="#ecc9a0"/><circle cx="50" cy="56" r="4" fill="#2a2030"/><circle cx="70" cy="56" r="4" fill="#2a2030"/><circle cx="60" cy="68" r="4" fill="#2a2030"/>`, '#f7eadc') },
    { k: ['eat', 'food', 'hungry', 'yum', 'num num'], svg: S(`<circle cx="60" cy="64" r="30" fill="#fff" stroke="#e0e6f0" stroke-width="3"/><circle cx="60" cy="64" r="18" fill="#ffd28a"/><path d="M24 34v24m-6-24v12a6 6 0 0 0 12 0V34M96 34c-8 6-8 18 0 24v34" stroke="#9aa4b8" stroke-width="4" fill="none" stroke-linecap="round"/>`, '#fff1e0') },
  ];
  const palette = ['#ffe6ef', '#e2f5ff', '#fff6cc', '#e6f8ea', '#efe8ff', '#fff0d9'];
  function find(meaning) {
    const m = String(meaning || '').toLowerCase().replace(/[^a-z ]/g, ' ').trim();
    if (!m) return null;
    const words = m.split(/\s+/);
    for (const p of pics) if (p.k.includes(m)) return p.svg;
    for (const p of pics) if (p.k.some(k => words.includes(k))) return p.svg;
    return null;
  }
  function letter(meaning) {
    const m = String(meaning || '?').trim();
    const ch = (m[0] || '?').toUpperCase().replace(/[<>&"']/g, '?');
    const bg = palette[m.length % palette.length];
    return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="${bg}"/><text x="60" y="78" text-anchor="middle" font-family="Baloo 2, ui-rounded, sans-serif" font-size="56" font-weight="800" fill="#6b4fd8">${ch}</text></svg>`;
  }
  const pic = meaning => find(meaning) || letter(meaning);

  // The baby: original character. Classes toggle states: .blink (always), .laugh, .talk
  const baby = `<svg class="baby" viewBox="0 0 220 220" aria-hidden="true">
    <ellipse cx="110" cy="206" rx="62" ry="8" fill="rgba(80,40,90,.15)"/>
    <path d="M58 200c0-40 22-62 52-62s52 22 52 62z" fill="#ffd43b"/>
    <path d="M84 150c8 10 44 10 52 0" stroke="#f2b800" stroke-width="4" fill="none"/>
    <g class="head">
      <circle cx="42" cy="104" r="16" fill="#ffc9a3"/><circle cx="178" cy="104" r="16" fill="#ffc9a3"/>
      <circle cx="110" cy="96" r="70" fill="#ffd6b8"/>
      <path d="M100 30c-6-12 6-22 16-14-10 2-8 10-2 14" fill="none" stroke="#7a4b2a" stroke-width="6" stroke-linecap="round"/>
      <g class="eyes">
        <ellipse class="eye" cx="84" cy="96" rx="9" ry="11" fill="#2a2030"/><ellipse class="eye" cx="136" cy="96" rx="9" ry="11" fill="#2a2030"/>
        <circle cx="87" cy="92" r="3" fill="#fff"/><circle cx="139" cy="92" r="3" fill="#fff"/>
      </g>
      <path class="happy" d="M74 96q10-12 20 0M126 96q10-12 20 0" stroke="#2a2030" stroke-width="6" fill="none" stroke-linecap="round"/>
      <circle cx="66" cy="118" r="12" fill="#ff9aa8" opacity=".55"/><circle cx="154" cy="118" r="12" fill="#ff9aa8" opacity=".55"/>
      <path class="smile" d="M96 124q14 12 28 0" stroke="#c9505f" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path class="open" d="M92 120q18 30 36 0z" fill="#c9505f"/>
    </g>
  </svg>`;
  return { pic, baby, has: m => !!find(m) };
})();

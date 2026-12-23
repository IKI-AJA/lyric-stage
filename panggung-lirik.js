(() => {
  "use strict";

  const id = "panggung-lirik";
  const extensionScriptUrl = document.currentScript?.src;
  let latinModule;
  let latinModuleRequest;

  function loadLatinModule() {
    const script = extensionScriptUrl || new URL("extensions/panggung-lirik.js", document.baseURI);
    const moduleUrl = new URL("./node_modules/panggung-lirik-readings/latin.mjs", script);
    latinModuleRequest ??= import(moduleUrl.href)
      .then((module) => { latinModule = module; return module; })
      .catch((error) => {
        latinModuleRequest = undefined;
        throw error;
      });
    return latinModuleRequest;
  }

  const scenes = {
    mirror: { label: "Black Mirror", palette: "mirror" },
    water: { label: "Still Water", palette: "water" },
    stack: { label: "Neon Stack", palette: "ink" },
    book: { label: "Book Page", palette: "paper" },
    line: { label: "Silk Ribbon", palette: "silk", line: true },
    frame: { label: "Vinyl", palette: "ink" },
    reverse: { label: "Vertical Slide", palette: "acid" },
    echo: { label: "Word Pattern", palette: "print" },
    rose: { label: "Red Pulse", palette: "rose" },
    mono: { label: "Monochrome", palette: "mono-dark" },
    editorial: { label: "Ink Stroke", palette: "paper", line: true },
    word: { label: "Word by Word", palette: "acid" },
    napas: { label: "Breath", palette: "linen", line: true },
  };
  const rotation = ["stack", "book", "line", "editorial", "frame", "reverse", "echo", "rose", "mono", "word", "napas", "mirror", "water"];
  // Cue points follow the opening sequence in the reference, relative to its first lyric.
  const referenceCues = [
    [0, "stack"], [4750, "book"], [7900, "mirror"], [10750, "line"], [13500, "book"],
    [16400, "frame"], [18750, "reverse"], [20500, "stack"], [23150, "echo"], [25000, "rose"],
    [27200, "water"], [30200, "line"], [32300, "word"], [33600, "stack"], [37000, "book"], [39750, "mirror"],
  ];
  const monochromeSequence = [
    { phraseWords: 2, invert: true },
    { phraseWords: Infinity, light: true },
    { phraseWords: 0, invert: true },
    { phraseWords: Infinity },
    { phraseWords: 0, light: true, invert: true },
    { phraseWords: Infinity },
    { phraseWords: 0, invert: true },
    { phraseWords: 2, light: true },
    { phraseWords: 0, light: true, invert: true },
  ];
  const troublemakerBeatMs = 60000 / 106;
  const estimatedLead = 75;
  const cueLead = { word: 120, reverse: 120, line: 120 };
  const hangul = /\p{Script=Hangul}/u;
  const kana = /[\p{Script=Hiragana}\p{Script=Katakana}\uff66-\uff9f]/u;
  const kanji = /\p{Script=Han}/u;
  const styles = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    dialog {
      position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none;
      margin: 0; padding: 0; border: 0; background: #2413d2; overflow: hidden; color: inherit;
    }
    :host([data-suspended]) {display:none!important}
    dialog::backdrop { background: #101010; }
    dialog[data-docked] { width: auto; height: auto; border-radius: 8px; z-index: 8; }
    .shell {
      --field: #2814e5; --text: #eeff38; --mark: #eeff38; --on-mark: #2814e5;
      position: relative; isolation: isolate; display: grid; place-items: center; width: 100%; height: 100%; container-type: size;
      overflow: hidden; background: var(--field); color: var(--text);
      font-family: Arial, sans-serif; transition: background-color 190ms ease, color 160ms ease;
    }
    .shell:focus { outline: none; }
    .shell[data-blending="true"], .shell.scene-out { transition:none }
    .shell.scene-out { position:absolute; inset:0; z-index:0; pointer-events:none; overflow:hidden }
    .book-viewport { z-index:1 }

    .shell[data-palette="acid"] { --field: #eaff37; --text: #2713dc; --mark: #2713dc; --on-mark: #eaff37; }
    .shell[data-palette="paper"] { --field: #eee7d7; --text: #252924; --mark: #dfff37; --on-mark: #203f18; }
    .shell[data-palette="cream"] { --field: #f3efdb; --text: #20271a; --mark: #dfff23; --on-mark: #101b10; }
    .shell[data-palette="print"] { --field: #efeedc; --text: #503abc; --mark: #503abc; --on-mark: #f5f1e4; }
    .shell[data-palette="rose"] { --field: #ff2156; --text: #221019; --mark: #221019; --on-mark: #ff3a64; }
    .shell[data-palette="lilac"] { --field: #bca9fd; --text: #211b33; --mark: #f5ff52; --on-mark: #211b33; }
    .shell[data-palette="linen"] { --field: #e5e0d6; --text: #23211d; --mark: #23211d; --on-mark: #23211d; }
    .shell[data-palette="mono-dark"] { --field: #050505; --text: #fdfdfd; --mark: #fdfdfd; }
    .shell[data-palette="mono-light"] { --field: #fdfdfd; --text: #050505; --mark: #050505; }
    .shell[data-album="true"][data-cover="true"]:is([data-scene="stack"],[data-scene="frame"],[data-scene="word"],[data-scene="echo"],[data-scene="reverse"],[data-scene="rose"]) {
      --field:var(--deep); --text:var(--light); --mark:var(--accent); --on-mark:var(--deep);
    }
    .shell[data-album="true"][data-cover="true"]:is([data-scene="word"],[data-scene="reverse"],[data-scene="rose"]) {
      --field:var(--light); --text:var(--deep);
    }
    .grain { position:absolute; inset:0; z-index:2; pointer-events:none; }
    .shell[data-side="left"] .active { width:78%; justify-self:start; justify-content:flex-start; text-align:left; }
    .shell[data-side="right"] .active { width:78%; justify-self:end; justify-content:flex-end; text-align:right; }
    .shell[data-side="right"] .context {text-align:right}
    .shell[data-side="left"] .context {text-align:left}
    .shell[data-hook="true"] .lyric { text-shadow:0 0 .16em color-mix(in srgb,currentColor 24%,transparent); }
    .effects {border-top:1px solid #ffffff21;margin-top:9px;padding-top:8px}
    .effects input[type="range"] {width:44%;min-width:0}
    .effects button {grid-column:1/-1}
    .shell::before {
      content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      background: radial-gradient(ellipse at 50% 42%, transparent 34%, #160c4323 125%),
        repeating-linear-gradient(0deg, #17122f09 0 1px, transparent 1px 4px);
    }
    .stage {
      position: relative; display: grid; grid-template: minmax(0, 1fr) minmax(0, 3.25fr) minmax(0, 1fr) / minmax(0, 1fr);
      width: 100%; height: 100%; min-width: 0; gap: clamp(5px, 1.5cqh, 16px);
      padding: var(--stage-top, 62px) 5cqw var(--stage-bottom, 68px); text-align: center;
    }
    .scenery { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    .active, .context, .status { position: relative; grid-column: 1; min-width: 0; min-height: 0; }
    .active {
      z-index: 1; grid-row: 2; width: 100%; display: flex; align-items: center; justify-content: center;
      overflow: hidden; perspective: 800px;
    }
    .context {
      z-index: 1; display: flex; flex-direction: column; justify-content: end; gap: .28em; overflow: hidden;
      font: 750 clamp(10px, min(3.4cqw, 3.1cqh), 30px)/1.15 Arial, sans-serif;
      opacity: .62; overflow-wrap: anywhere;
    }
    .before { grid-row: 1; }
    .after { grid-row: 3; justify-content: start; }
    .context p { width: 100%; margin: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .context p + p { opacity: .64; }
    .lyric { max-width: 100%; margin: 0; font-family: "Arial Black", Arial, sans-serif; font-weight: 900; letter-spacing: -.064em; }
    .line { max-width: min(100%, 18em); font-size: clamp(21px, min(9.3cqw, 13cqh), 145px); line-height: 1.08; text-wrap: balance; overflow-wrap: anywhere; }
    .line[data-long] { font-size: clamp(19px, min(6.8cqw, 9.3cqh), 105px); }
    .line .token { opacity: .44; border-radius: .06em; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
    .line .sung { opacity: 1; }
    .line .current {
      opacity: 1; color: var(--on-mark);
      background: linear-gradient(var(--mark), var(--mark)) 0 50% / var(--paint, 100%) 100% no-repeat;
    }
    /* Keep glyph overhang and negative tracking inside the measured box. */
    .lyric.word, .lyric.mono-text {
      flex: none; width: max-content; max-width: none; padding: .23em .12em;
    }
    .shell .active:has(> .word) { overflow: visible; }
    .shell[data-side="left"] .word { transform-origin: left center; }
    .shell[data-side="right"] .word { transform-origin: right center; }
    .word { font-size: clamp(36px, min(23cqw, 40cqh), 400px); line-height: 1.02; white-space: nowrap; }
    .word[data-long] { font-size: clamp(29px, min(14cqw, 32cqh), 270px); }
    .word[data-extra] { font-size: clamp(20px, min(8.5cqw, 23cqh), 170px); }
    :is([data-scene="stack"], [data-scene="frame"]) .word {
      font-size: clamp(30px, min(12cqw, 24cqh), 210px);
    }
    :is([data-scene="stack"]) .stage {
      grid-template-rows: minmax(0, 1fr) minmax(0, .64fr) minmax(0, 1fr);
    }
    [data-scene="stack"] .context { font-weight: 900; opacity: .88; }
    [data-scene="stack"] .before p:first-child { opacity: .58; transform: scale(.76); }
    [data-scene="stack"] .before p:last-child { opacity: .88; }
    .shell[data-scene="mirror"] {--field:#0b0b0c;--text:#f1eae0}
    .shell[data-scene="water"] {--field:#36414b;--text:#f8ecda}
    .shell[data-album="true"][data-cover="true"][data-scene="mirror"] {
      --field:color-mix(in srgb,var(--deep) 40%,#060609);--text:var(--light)
    }
    .shell[data-album="true"][data-cover="true"][data-scene="water"] {
      --field:color-mix(in srgb,var(--deep) 67%,#414954);--text:var(--light)
    }
    .shell:is([data-scene="mirror"],[data-scene="water"])::before {
      background:radial-gradient(ellipse at 50% 48%,#ffffff08,transparent 65%),linear-gradient(transparent 52%,#0003 100%)
    }
    .shell:is([data-scene="mirror"],[data-scene="water"])[data-interlude="false"] .stage {
      padding:0 5cqw;grid-template-rows:1fr 4fr 1fr;gap:0
    }
    .shell:is([data-scene="mirror"],[data-scene="water"]) .stage .active {
      overflow:visible;justify-content:center
    }
    .shell:is([data-scene="mirror"],[data-scene="water"]):is([data-side="left"],[data-side="right"]) .active {width:62%}
    .shell .lyric.reflect {position:relative;line-height:1;font-size:clamp(22px,min(16cqw,30cqh),300px);
      text-shadow:none;transform-origin:center;letter-spacing:-.058em}
    .reflect canvas {position:absolute;left:0;width:100%;pointer-events:none;transform-origin:50% 0;
      mask-image:linear-gradient(#000 0%,#0009 40%,transparent 98%)}
    [data-scene="mirror"] .reflect canvas {filter:blur(.009em)}
    [data-scene="water"] .reflect canvas {filter:blur(.004em)}
    .shell[data-scene="water"][data-interlude="false"] .scenery {
      top:52%;background:linear-gradient(#ffffff09,transparent 22%,#05081047),
      repeating-linear-gradient(179deg,#fff1 0,transparent 1px 7px,#0001 8px,transparent 10px 18px);
      mask-image:linear-gradient(#000,transparent 94%)
    }
    .shell[data-scene="frame"] {--field:#cf1018;--text:#fff4d4}
    .shell[data-album="true"][data-cover="true"][data-scene="frame"] {--field:var(--vinyl);--text:var(--light)}
    .shell[data-scene="frame"][data-interlude="false"] .stage {
      grid-template-rows:1fr minmax(0,4fr) 1fr;padding:0 5cqw;gap:0
    }
    .shell[data-scene="frame"] .stage .active {
      justify-content:center;justify-self:center;text-align:center;width:82%;overflow:visible;
    }
    .shell[data-scene="frame"][data-side="left"] .stage .active {
      width:51%;justify-self:start
    }
    .shell[data-scene="frame"][data-side="right"] .stage .active {
      width:51%;justify-self:end
    }
    .shell[data-scene="frame"][data-side=""][data-interlude="false"] .active {translate:0 -7cqh}
    .vinyl {position:absolute;left:50%;top:calc(78% + 43cqw);width:86cqw;aspect-ratio:1;
      translate:-50% -50%;border-radius:50%;overflow:hidden;background:
      repeating-radial-gradient(circle,#0000 0 1.1px,#ffffff12 1.2px 1.7px,#0006 1.9px 2.8px),
      repeating-radial-gradient(circle,#111114 0 5cqw,#060609 5.1cqw 5.45cqw);
      box-shadow:inset 0 0 0 3px #111,0 0 0 1px #fff4,0 10px 36px #19030755}
    [data-side="left"] .vinyl {left:98%;top:64%}
    [data-side="right"] .vinyl {left:2%;top:64%}
    .vinyl::before,.vinyl::after {content:"";position:absolute;inset:0;border-radius:50%}
    .vinyl::before {background:repeating-conic-gradient(from 25deg,#fff0 0deg,#fff1 16deg,#fff5 27deg,#fff1 35deg,#fff0 58deg,#0006 100deg,#fff0 180deg);
      animation:record-turn 9s linear infinite}
    .vinyl::after {inset:37%;background:radial-gradient(circle,#111 0 4%,transparent 4.6%),conic-gradient(var(--text) 0 76%,color-mix(in srgb,var(--field) 30%,var(--text)) 76% 79%,var(--text) 79%);
      box-shadow:0 0 0 1cqw #070708;animation:record-turn 4.4s linear infinite}
    .shell[data-playing="false"] .vinyl::before,.shell[data-playing="false"] .vinyl::after {animation-play-state:paused}
    @media(prefers-reduced-motion:reduce) {
      .vinyl::before,.vinyl::after {animation-duration:18s}
    }

    .shell[data-scene="mono"] { transition: none; }
    .shell[data-scene="mono"]::before { content: none; }
    [data-scene="mono"] .active { position: absolute; inset: 0; grid-area: auto; perspective: none; }
    .mono-text {
      flex: none; width: max-content; max-width: none; white-space: nowrap;
      font: 700 clamp(22px, 7.3cqh, 92px)/1 Arial, sans-serif;
      letter-spacing: -.041em; scale: var(--mono-width, 1) 1;
      transform: scale(min(var(--mono-zoom, 1), var(--safe-zoom, 1)));
    }
    .mono-text[data-emphasis] {
      font: 700 clamp(72px, 53.5cqh, 760px)/.86 Arial, sans-serif;
      letter-spacing: -.022em; text-transform: uppercase;
    }
    [data-scene="book"]::before {
      background:
        radial-gradient(ellipse at 43% 38%, #fffdf486 0%, transparent 72%),
        linear-gradient(90deg, #76552f20, transparent 3% 97%, #76552f22),
        radial-gradient(ellipse at 2px 5px, #725c2f21 0 .42px, transparent .8px) 0 0 / 9px 13px,
        radial-gradient(ellipse at 4px 2px, #fff9e6b0 0 .55px, transparent 1px) 0 0 / 13px 11px,
        repeating-linear-gradient(115deg, #846a360d 0 .55px, transparent 1px 6px);
    }
    .book-viewport {
      position: absolute; inset: 0; overflow: hidden; pointer-events: none;
    }
    .book-page {
      position: absolute; top: 0; left: 0; width: 100%; margin: 0; padding-inline: clamp(4px, .9cqw, 15px);
      font: 400 clamp(14px, min(4cqw, 5.45cqh), 72px)/1.19 Georgia, "Times New Roman", serif;
      letter-spacing: -.013em; text-align: justify; overflow-wrap: anywhere; will-change: transform;
    }
    .book-focus {
      font-family: "Arial Black", Arial, sans-serif; font-weight: 900; letter-spacing: -.032em;
      font-size: .94em; color:#472e24;
    }
    .shell[data-scene="book"] {--text:#48483e}
    .book-word { position:relative; display:inline-block; max-width:100%; overflow-wrap:anywhere; vertical-align:baseline }
    .book-word.sung:not(.current)::after {
      content:"";position:absolute;left:-.08em;right:-.13em;bottom:.04em;height:.06em;
      border-bottom: max(1px,.035em) solid #996c4ba8;border-radius:45%;transform:rotate(-.55deg)
    }
    .book-word svg {display:none}
    .book-word.current svg {
      display:block;position:absolute;inset:0 auto auto -.14em;width:calc(100% + .28em);height:100%;
      pointer-events:none;overflow:visible;transform:rotate(-2deg)
    }
    .book-word path {stroke:#7b422f;stroke-width:clamp(1.2px,.12cqw,3px);fill:none;
      vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:var(--pen,0)}
    .shell[data-scene="line"] { --field:#36191f; --text:#fff0d7; --mark:#f7ce92 }
    .shell[data-scene="line"]::before {background:radial-gradient(ellipse at 48% 41%,#85384229,transparent 72%),linear-gradient(#15060809,#10020432)}
    [data-scene="line"] .context {font-weight:800;opacity:.54;color:#f2d6cd}
    [data-scene="line"] .after {align-self:stretch;justify-content:center;gap:.32em}
    [data-scene="line"] .after p + p {opacity:.72}
    .shell[data-scene="line"] .line {
      font:italic 400 clamp(22px,min(7.7cqw,12cqh),134px)/1.32 Georgia,serif;
      letter-spacing:-.025em;max-width:min(100%,22em);padding-inline:.12em;text-shadow:none
    }
    [data-scene="line"] .line .token {display:inline-block;position:relative;max-width:100%;opacity:1;color:#c6a19c;background:none}
    [data-scene="line"] .line .sung {color:#f5dac5}
    [data-scene="line"] .line .current {color:#fff3de}
    .shell[data-album="true"][data-cover="true"][data-scene="line"] {
      --field:color-mix(in srgb,var(--deep) 83%,#090811); --text:var(--light); --mark:var(--accent);
    }
    .shell[data-album="true"][data-cover="true"][data-scene="line"]::before {
      background:radial-gradient(ellipse at 48% 41%,color-mix(in srgb,var(--accent) 12%,transparent),transparent 72%),linear-gradient(transparent,#04030930);
    }
    .shell[data-album="true"][data-cover="true"][data-scene="line"] .context {color:var(--light);opacity:.67}
    .shell[data-album="true"][data-cover="true"][data-scene="line"] .token {color:color-mix(in srgb,var(--light) 64%,var(--field))}
    .shell[data-album="true"][data-cover="true"][data-scene="line"] .sung {color:var(--light)}
    .shell[data-album="true"][data-cover="true"][data-scene="line"] .current {color:color-mix(in srgb,var(--light) 35%,white)}
    .silk-stroke {
      position:absolute;left:0;top:0;width:100px;height:12px;z-index:1;pointer-events:none;
      transform-origin:0 0;will-change:transform;
      background:linear-gradient(100deg,var(--mark),color-mix(in srgb,var(--mark) 50%,white) 42%,var(--mark));
      clip-path:polygon(0 60%,12% 36%,25% 22%,38% 18%,52% 30%,68% 50%,81% 56%,92% 47%,100% 35%,96% 54%,84% 76%,69% 80%,52% 62%,38% 52%,24% 53%,8% 65%);
    }
    .shell[data-scene="editorial"] {--field:#efe8d8;--text:#302a22}
    .shell[data-scene="editorial"]::before {
      background:radial-gradient(ellipse,#fff8e950,transparent 72%),radial-gradient(#79522218 .55px,transparent .9px) 0 0/7px 9px
    }
    [data-scene="editorial"] .line { max-width: min(100%, 22em); font: 400 clamp(20px, min(6.6cqw, 10cqh), 123px)/1.32 Georgia, serif;letter-spacing:-.025em;text-shadow:none }
    [data-scene="editorial"] .line .token {
      position:relative;isolation:isolate;display:inline-block;max-width:100%;opacity:1;color:inherit;background:none
    }
    .shell[data-album="true"][data-cover="true"][data-scene="editorial"] {
      --field:color-mix(in srgb,var(--light) 65%,#fff6df);
      --text:color-mix(in srgb,var(--deep) 58%,#14100e);
      --ink:color-mix(in srgb,var(--accent) 62%,var(--deep));
    }
    [data-scene="editorial"] .silk-stroke {
      background:repeating-linear-gradient(179deg,transparent 0 1.5px,#ffffff20 1.6px 1.9px),
        linear-gradient(177deg,#fff3,transparent 52%,#fff2 91%,#0001),var(--ink,#edb737);
      opacity:.69;
      clip-path:polygon(2% 6%,98% 0,100% 9%,99% 24%,100% 58%,98% 94%,68% 99%,32% 96%,0 100%,1% 53%,0 48%)
    }
    .shell[data-scene="napas"]::before { background: radial-gradient(ellipse at 45% 30%, #ffffff30, transparent 70%); }
    [data-scene="napas"] .line {
      max-width: min(100%, 27em); font: 400 clamp(21px, min(5.8cqw, 8.5cqh), 100px)/1.24 Georgia, "Times New Roman", serif;
      letter-spacing: .045em;
    }
    [data-scene="napas"] .line[data-long] { font-size: clamp(19px, min(4.9cqw, 7.3cqh), 85px); }
    [data-scene="napas"] .line .token {
      display: inline-block; max-width: 100%; opacity: .68; transition: opacity 140ms ease;
    }
    [data-scene="napas"] .line .sung { opacity: .87; }
    [data-scene="napas"] .line .current {
      opacity: 1; color: inherit; background: none; -webkit-text-stroke: .012em currentColor;
      transform: scaleX(calc(1 + var(--breath, 0)));
    }
    .pattern {
      display: flex; flex-direction: column; justify-content: center; align-items: center;
      gap: .27em; width: 100%; height: 100%; overflow: hidden;
      font: 900 clamp(19px, min(6.2cqw, 9cqh), 89px)/.97 "Arial Black", Arial, sans-serif; letter-spacing: -.068em;
    }
    .pattern-band { flex: none; opacity: .24; white-space: pre; }
    .pattern-band:nth-child(even) { translate: .46em 0; opacity: .42; }
    .pattern .pattern-focus { flex: none; font-size: 1.32em; }
    .status {
      grid-row: 2; align-self: center; justify-self: center; z-index: 2; max-width: min(100%, 700px); margin: 0;
      font-size: clamp(16px, 3.5cqw, 32px); font-weight: 750; text-wrap: balance;
    }
    .shell[data-interlude="true"] .stage {
      grid-template-rows: minmax(0, 1fr) minmax(0, 5fr) minmax(0, 1fr);
    }
    .record-wrap {
      --disc: color-mix(in srgb, var(--field) 30%, #11101a);
      --label: color-mix(in srgb, var(--mark) 47%, #f1dfa1);
      --glint: #d7dcff72;
      --record-motion: paused;
      position: relative; width: min(46cqw, 41cqh, 390px); aspect-ratio: 1; flex: none;
      display: grid; place-items: center; isolation: isolate;
    }
    .shell[data-playing="true"] .record-wrap { --record-motion: running; }
    .record-float {
      position: absolute; inset: 0;
      animation: record-float 4.6s ease-in-out -.7s infinite;
      animation-play-state: var(--record-motion);
    }
    .record-platter {
      position: absolute; inset: 0; display: grid; place-items: center; border-radius: 50%;
      background:
        repeating-radial-gradient(circle, #0000 0 1.5px, #100c2028 1.5px 2px, #ffffff10 2px 2.5px),
        conic-gradient(from 14deg, transparent 14deg, var(--glint) 41deg, transparent 65deg,
          transparent 189deg, var(--glint) 222deg, transparent 249deg),
        radial-gradient(circle, color-mix(in srgb, var(--disc) 88%, #fff) 19%, var(--disc) 61%, #08071433 100%), var(--disc);
      box-shadow: inset 0 0 0 1px #fff3, 0 8px 28px #0f092633;
      animation: record-turn 7.5s linear infinite;
      animation-play-state: var(--record-motion);
    }
    .record-label {
      position: relative; display: grid; place-items: center; width: 24%; aspect-ratio: 1; border-radius: 50%;
      background: var(--label); box-shadow: inset 0 0 0 1px #ffffff3c;
    }
    .record-label::before {
      content: ""; position: absolute; inset: 11% 47% auto; height: 24%; border-radius: 99px;
      background: color-mix(in srgb, var(--disc) 57%, var(--label));
    }
    .record-label::after { content: ""; width: 10%; aspect-ratio: 1; border-radius: 50%; background: var(--disc); }
    @keyframes record-float {
      0%, 100% { transform: translateY(.6%) scale(.992); }
      50% { transform: translateY(-3.4%) scale(1.016); }
    }
    @keyframes record-turn { to { transform: rotate(360deg); } }
    :is([data-scene="stack"], [data-scene="frame"]) .record-wrap {
      --disc: #171483; --label: #e8d98d;
    }
    [data-palette="acid"] .record-wrap { --disc: #242197; --label: #efea87; --glint: #c6c9ff76; }
    [data-palette="linen"] .record-wrap { --disc: #a29481; --label: #f1e4cc; --glint: #fdf0d973; }
    [data-palette="paper"] .record-wrap { --disc: #504b43; --label: #e7d7b8; --glint: #e3d4ad62; }
    [data-palette="cream"] .record-wrap { --disc: #4e4c37; --label: #d6e27b; --glint: #eee4aa71; }
    [data-palette="print"] .record-wrap { --disc: #514781; --label: #f4e8d8; }
    [data-palette="rose"] .record-wrap { --disc: #331526; --label: #df8093; --glint: #ff9b8b75; }
    [data-palette="lilac"] .record-wrap { --disc: #a889b3; --label: #f9efdc; --glint: #fce7ec85; }
    [data-scene="stack"] .record-wrap::after,
    [data-scene="stack"] .record-wrap::before {
      content: ""; position: absolute; z-index: -1; left: 15%; width: 70%; bottom: -4%; height: 2%;
      background: radial-gradient(ellipse, #d8e6ff90 12%, #879bff51 43%, transparent 74%); filter: blur(1px);
      animation: record-reflection 4.6s ease-in-out -.7s infinite;
      animation-play-state: var(--record-motion);
    }
    [data-scene="stack"] .record-wrap::after {
      left: 23%; width: 54%; bottom: -12%;
      background: radial-gradient(ellipse, #f1e48397 12%, #e4e68349 43%, transparent 74%);
      animation-delay: -.26s;
    }
    @keyframes record-reflection {
      0%, 100% { opacity: .94; transform: scaleX(.8); }
      50% { opacity: .39; transform: translateY(5px) scaleX(1.18); }
    }
    /* Smoked glass: static highlights, no live backdrop filter. */
    .shell {
      --glass-base:#24252d;
      --glass-key:#fff3df;
    }
    .shell[data-album="true"][data-cover="true"] {
      --glass-base:color-mix(in srgb,var(--deep) 46%,#24252d);
      --glass-key:color-mix(in srgb,var(--accent) 37%,#fff9ef);
    }
    .hud, .scene-settings {
      --glass:linear-gradient(175deg,#ffffff16,transparent 70%),color-mix(in srgb,var(--glass-base) 95%,transparent);
      --edge:inset 0 1px #ffffff20,0 4px 12px #0003;
      --keycap:linear-gradient(#ffffff16,#ffffff08);
    }
    .hud {
      position: absolute; z-index: 3; display: flex; flex-wrap: wrap; align-items: center; justify-content: center;
      gap: 6px; max-width: calc(100% - 24px); padding: 7px; border: 1px solid #ffffff2e; border-radius: 18px;
      background:var(--glass);color:#fff;box-shadow:var(--edge); transition: opacity 160ms ease;
    }
    .hud.top {background:none;border:0;box-shadow:none;padding:1px;gap:7px}
    .hud.top :is(button,select) {
      border:1px solid #ffffff38;border-radius:11px;background:var(--glass);
      box-shadow:var(--edge);font:600 13px/1 "Segoe UI",sans-serif;
    }
    .hud.top :is(button,select):hover,.hud.top [aria-expanded="true"] {
      background:linear-gradient(#ffffff24,#ffffff12),var(--glass-base);
    }
    .hud.bottom {padding:9px 10px;gap:7px;border-color:#ffffff38;border-radius:19px}
    .bottom .icon,.bottom .offset {background:var(--keycap);box-shadow:inset 0 0 0 1px #ffffff18,0 2px 4px #0002}
    .bottom .icon {padding:0;width:35px;min-width:35px;font:20px/1 "Segoe UI",sans-serif}
    .bottom .icon.play,.hud.top .latin-toggle[aria-pressed="true"] {
      background:var(--glass-key);color:#16161c;box-shadow:inset 0 1px #ffffff90,0 2px 5px #0004;
    }
    .bottom .icon.play {border-radius:50%;font:bold 15px/1 "Segoe UI Symbol",sans-serif}
    .bottom .icon.play:hover:not(:disabled),.hud.top .latin-toggle[aria-pressed="true"]:hover {background:white}
    .bottom .metadata {font:13px/1.3 "Segoe UI",sans-serif}
    .bottom .metadata span,.bottom .clock {color:#ffffffd9}
    .bottom .source {border:0;width:26px}
    .bottom .source::before {box-shadow:0 0 4px currentColor;width:10px;height:10px}
    .bottom .source[data-state="exact"] {color:#70e88d}
    .bottom .offset output {font:600 12px/1 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
    .top { top: max(14px, env(safe-area-inset-top)); right: 14px; }
    .scene-settings {
      position: absolute; z-index: 5; top: var(--stage-top, 62px); right: 14px; width: min(320px, calc(100% - 28px));
      max-height: max(72px, calc(100% - var(--stage-top, 62px) - var(--stage-bottom, 68px)));
      overflow: auto; padding: 11px; margin: 0; border: 1px solid #ffffff2e; border-radius: 16px;
      background:var(--glass);color:#fff;box-shadow:var(--edge); font: 600 13px/1.25 Arial, sans-serif;
    }
    .scene-settings-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
    .scene-settings-title { margin: 0; font-weight: 750; }
    .scene-settings-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 3px; }
    .scene-settings-list label {
      display: flex; align-items: center; gap: 7px; min-height: 32px; padding: 4px 6px; border-radius: 8px; cursor: pointer;
    }
    .scene-settings-list label:hover { background: #ffffff16; }
    .scene-settings-list input { flex: none; margin: 0; accent-color: var(--glass-key); cursor: pointer; }
    .bottom { bottom: max(15px, env(safe-area-inset-bottom)); left: 50%; translate: -50% 0; width: max-content; }
    .metadata { min-width: 0; max-width: min(24vw, 225px); margin: 0 7px 0 4px; font-size: 13px; line-height: 1.25; }
    .metadata span, .metadata strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .metadata span, .clock, .source { color: #ceccd9; }
    .clock, .source { font: 12px/1.2 Arial, sans-serif; white-space: nowrap; }
    .clock, .offset { font-variant-numeric: tabular-nums; }
    .source {display:grid;place-items:center;width:32px;height:24px;border-inline:1px solid #ffffff25;flex:none}
    .source::before {content:"";width:11px;height:11px;border:2px solid currentColor;border-radius:50%;box-shadow:0 0 7px currentColor,inset 0 0 3px currentColor}
    .source[data-state="exact"] {color:#baff58}
    .source[data-state="estimate"] {color:#d3c9ff}
    .source[data-state="busy"] {color:#ffd06c}
    .source[data-state="busy"]::before {animation:syncPulse 1.25s ease-in-out infinite alternate}
    @keyframes syncPulse {from{opacity:.52}to{opacity:1}}
    .source[data-state="empty"] {color:#9795a1}
    .source span {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .hud [data-action="refresh"] {font:22px/1 Arial,sans-serif}
    button, select, .offset {
      min-height: 35px; padding: 0 10px; border: 0; border-radius: 10px; background: #ffffff12; color: inherit;
      font: 600 13px/1 Arial, sans-serif; white-space: nowrap;
    }
    button, select { cursor: pointer; }
    button:hover:not(:disabled), select:hover { background: #ffffff2c; }
    .latin-toggle[aria-pressed="true"] { background: #eaff37; color: #201d26; }
    .latin-toggle[aria-pressed="true"]:hover:not(:disabled) { background: #f2ff81; }
    button:disabled, input:disabled { opacity: .45; cursor: default; }
    button:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--glass-key); outline-offset: 2px; }
    select option { color: #fff; background: #201e29; }
    .icon { font-size: 15px; min-width: 37px; }

    .seek {appearance:none;background:transparent;height:32px;width:clamp(78px,18vw,275px);margin:0 6px;cursor:pointer}
    .seek::-webkit-slider-runnable-track {height:4px;border-radius:8px;background:linear-gradient(to right,var(--glass-key) var(--fill,0%),#ffffff3d var(--fill,0%))}
    .seek::-webkit-slider-thumb {appearance:none;width:12px;height:12px;border-radius:50%;margin-top:-4px;background:var(--glass-key);box-shadow:0 1px 3px #0007}
    .offset { display: flex; align-items: center; gap: 3px; padding: 0 2px; }
    .offset button { min-width: 28px; background: transparent; padding: 0 6px; }
    .offset output { min-width: 51px; text-align: center; font-size: 11px; }
    dialog[data-docked] .shell:not(:fullscreen) .native-control { display: none; }
    .shell[data-idle="true"] .hud:not(:hover):not(:has(:focus-visible)) { opacity: 0; pointer-events: none; }
    .shell[data-idle="true"] { cursor: none; }
    .shell:fullscreen .top { transition: opacity 145ms ease, visibility 0s linear; }
    .shell:fullscreen[data-top-idle="true"] .top {
      opacity: 0; visibility: hidden; pointer-events: none; transition-delay: 0s, 145ms;
    }
    .shell:fullscreen[data-top-idle="true"] .top:has(select:open) {
      opacity: 1; visibility: visible; pointer-events: auto; transition-delay: 0s;
    }
    .notice {
      position: absolute; z-index: 4; left: 50%; top: 65px; translate: -50% 0; width: max-content;
      max-width: calc(100% - 36px); padding: 10px 16px; border-radius: 12px; text-align: center;
      background: #15141d; color: #fff; font: 600 13px/1.35 Arial, sans-serif;
    }
    @media (max-width: 660px) {
      .top { right: 12px; left: 12px; }
      .bottom { gap: 5px; }
      .seek { width: 19vw; }
    }
    @container (max-width: 395px) {
      .top { justify-content: center; left: 10px; right: 10px; gap: 4px; padding: 5px; }
      .top button, .top select { padding-inline: 7px; min-width: 28px; }
      .source { font-size: 10px; }
      .bottom { bottom: 10px; }
    }
    @container (max-width: 250px) {
      .scene-settings-list { grid-template-columns: minmax(0, 1fr); }
    }
    @container (max-height: 400px) {
      .stage { grid-template-rows: minmax(0, .7fr) minmax(0, 4fr) minmax(0, .7fr); }
      .record-wrap { width: min(46cqw, 32cqh, 390px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .shell, .hud, [data-scene="napas"] .line .token { transition: none; }
      .shell[data-palette="mono-light"] { --field: #050505; --text: #fdfdfd; --mark: #fdfdfd; }
      .record-float, .record-platter, [data-scene="stack"] .record-wrap::before,
      [data-scene="stack"] .record-wrap::after { animation: none; }
    }
  `;

  function splitWords(text) {
    const words = text.match(/\S+/gu) ?? [];
    if (words.length !== 1 || !/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(text)) {
      return words;
    }
    if (!Intl.Segmenter) return words;
    return Array.from(new Intl.Segmenter(undefined, { granularity: "word" }).segment(text), ({ segment }) => segment);
  }

  function lrcTime(minutes, seconds, fraction = "") {
    return Number(minutes) * 60000 + Number(seconds) * 1000 + Number(fraction.padEnd(3, "0"));
  }

  function ttmlTime(value) {
    if (/^\d+(?:\.\d+)?$/.test(value)) return Math.round(Number(value) * 1000);
    const offset = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(value);
    if (offset) return Math.round(Number(offset[1]) * (offset[2] === "s" ? 1000 : 1));
    const clock = /^(?:(\d+):)?(\d+):([0-5]?\d(?:\.\d+)?)$/.exec(value);
    return clock ? Math.round(((Number(clock[1] || 0) * 60 + Number(clock[2])) * 60 + Number(clock[3])) * 1000) : NaN;
  }

  function parseTtml(xml) {
    if (xml.length > 300000 || /<!DOCTYPE/i.test(xml)) return [];
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.documentElement.localName !== "tt") return [];
    const lines = [];
    const groups = new Set(Array.from(doc.getElementsByTagNameNS("*","agent"))
      .filter(a => a.getAttribute("type") === "group").map(a => a.getAttribute("xml:id")).filter(Boolean));
    for (const p of doc.getElementsByTagNameNS("*", "p")) {
      const words = [];
      let raw = "", complete = true;
      function visit(node) {
        if (node.nodeType === 3 || node.nodeType === 4) {
          if (!node.data.trim() && /[\r\n]/.test(node.data)) return;
          raw += node.data;
          if (node.data.trim()) complete = false;
          return;
        }
        if (node.nodeType !== 1) return;
        if (/^(x-bg|x-translation|x-roman|x-transliteration)$/.test(node.getAttribute("ttm:role"))) return;
        const at = ttmlTime(node.getAttribute("begin"));
        const end = ttmlTime(node.getAttribute("end"));
        if (node.localName === "span" && Number.isFinite(at) && !node.childElementCount) {
          const chunk = node.textContent;
          const text = chunk.trim();
          const prev = words.at(-1);
          if (text) {
            if (!(end > at) || (prev && at < prev.at)) complete = false;
            // A single Latin word may be split into multiple sung syllables.
            if (prev && /[\p{Script=Latin}'’-]$/u.test(raw) && /^[\p{Script=Latin}'’-]/u.test(chunk)) {
              prev.text += text;
              prev.end = end;
            } else words.push({ text, at, end });
          }
          raw += chunk;
        } else {
          for (const child of node.childNodes) visit(child);
        }
      }
      visit(p);
      const text = raw.trim().replace(/\s+/gu, " ");
      if (!text) continue;
      const timed = complete && words.length > 0;
      const start = timed ? words[0].at : ttmlTime(p.getAttribute("begin"));
      const end = timed ? words.at(-1).end : ttmlTime(p.getAttribute("end"));
      const agent = p.getAttribute("ttm:agent") || p.parentElement?.getAttribute("ttm:agent");
      if (Number.isFinite(start)) lines.push({ start, end, text, words: timed ? words : undefined,
        agent, together: groups.has(agent) || /^(both|all|duet|group)$/i.test(agent || "") || /[ ,]/.test(agent || ""),
        chorus: /^(chorus|refrain|hook)$/i.test(p.getAttribute("itunes:song-part") || p.parentElement?.getAttribute("itunes:song-part") || "") });
    }
    return lines;
  }

  const lyricCache = new Map();
  const limits = new Map();
  async function communityLyrics(provider, trackId, signal, query, fresh = false) {
    const key = provider + ":" + trackId;
    const cached = lyricCache.get(key);
    if (!fresh && cached && cached.until > Date.now()) return cached.lines;
    const url = provider === "Better Lyrics"
      ? "https://api.betterlyrics.org/getLyrics?" + new URLSearchParams(query)
      : query
      ? "https://lyricsdb.kollod.dev/api/lyrics/fuzzy?" + new URLSearchParams(query)
      : provider === "LyricsDB"
      ? "https://lyricsdb.kollod.dev/api/lyrics?platform=spotify&id=" + trackId + "&format=ttml"
      : "https://raw.githubusercontent.com/amll-dev/amll-ttml-db/refs/heads/main/spotify-lyrics/" + trackId + ".ttml";
    const host = new URL(url).hostname;
    const left = (limits.get(host) || 0) - Date.now();
    if (left > 0) throw new Error("server cooldown " + Math.ceil(left/1000) + " s");
    const response = await fetch(url, { signal, cache:fresh ? "reload" : "default", credentials: "omit", referrerPolicy: "no-referrer" });
    if (response.status === 429) {
      const detail = await response.json().catch(() => ({}));
      const header = response.headers.get("retry-after") || detail.retryAfter || 0;
      const wait = Number(header) || Math.ceil((Date.parse(header)-Date.now())/1000) || 0;
      if (wait > 0) limits.set(host,Date.now()+wait*1000);
      throw Object.assign(new Error("HTTP 429"), { wait });
    }
    if (!response.ok && response.status !== 404) throw new Error("HTTP " + response.status);
    if (Number(response.headers.get("content-length")) > 300000) throw new Error("invalid file size");
    const xml = !response.ok ? "" : provider === "Better Lyrics"
      ? (await response.json()).ttml : await response.text();
    const lines = typeof xml === "string" && xml ? parseTtml(xml) : [];
    if (response.ok && !lines.length) throw new Error("invalid file format");
    if (lyricCache.size >= 24) lyricCache.delete(lyricCache.keys().next().value);
    lyricCache.set(key, { lines, until: Date.now() + (lines.length ? 3600000 : 600000) });
    return lines;
  }

  function spotifyLine(line, nextStart) {
    const raw = String(line.words ?? "");
    const row = {start: Number(line.startTimeMs), end: Number(line.endTimeMs), text: raw.trim()};
    const pieces = line.syllables;
    if (!Array.isArray(pieces) || !pieces.length || !row.text) return row;
    const chars = Array.from(raw);
    const words = [];
    let offset = 0, previous = -1, separated = true;
    for (const part of pieces) {
      const at = Number(part.startTimeMs);
      const count = Number(part.numChars ?? part.numCharacters);
      if (!Number.isInteger(count) || count < 1 || offset + count > chars.length ||
          !Number.isFinite(at) || at < row.start || at < previous || at >= nextStart) return row;
      const chunk = chars.slice(offset, offset + count).join("");
      offset += count;
      previous = at;
      const text = chunk.trim();
      if (!text) { separated = true; continue; }
      if (/\s/u.test(text)) return row;
      const end = Number(part.endTimeMs);
      const last = words.at(-1);
      if (last && !separated && !/^\s/u.test(chunk) && /[\p{Script=Latin}\p{Script=Hangul}]/u.test(text)) {
        last.text += text;
      } else words.push({text, at});
      words.at(-1).end = end > at && end <= nextStart ? end : undefined;
      separated = /\s$/u.test(chunk);
    }
    if (chars.slice(offset).join("").trim() || !words.length ||
        words.some((word,i) => i && word.at <= words[i-1].at)) return row;
    row.words = words;
    if (words.at(-1).end) row.end = words.at(-1).end;
    return row;
  }

  // Reuse the relative rhythm of an identical, timed refrain only for estimates.
  function fillRefrains(lines) {
    const key = line => line.words.map(w => w.text.toLowerCase()).join(" ");
    const samples = new Map();
    for (const line of lines) {
      if (line.timed && line.words.length > 1 && line.end > line.words.at(-1).at)
        samples.set(key(line), line);
    }
    if (!samples.size) return lines;
    for (const line of lines) {
      if (line.timed || line.words.length < 2) continue;
      const sample = samples.get(key(line));
      if (!sample || sample.words.length !== line.words.length) continue;
      const scale = (line.end - line.start) / (sample.end - sample.start);
      if (scale < .75 || scale > 1.3) continue;
      line.words.forEach((word,i) => {
        word.at = line.start + (sample.words[i].at - sample.start) * scale;
      });
    }
    return lines;
  }

  async function lineFallback(title, artist, duration, signal, fresh) {
    const query = new URLSearchParams({track_name:title, artist_name:artist, duration:Math.round(duration / 1000)});
    const response = await fetch("https://lrclib.net/api/get?" + query,
      {signal, cache:fresh ? "reload" : "default", credentials:"omit", referrerPolicy:"no-referrer"});
    if (!response.ok) return [];
    const data = await response.json();
    const norm = value => String(value).trim().toLowerCase();
    if (norm(data.trackName) !== norm(title) || norm(data.artistName) !== norm(artist) ||
        !(Math.abs(Number(data.duration) * 1000 - duration) <= 2000) ||
        typeof data.syncedLyrics !== "string" || data.syncedLyrics.length > 300000) return [];
    return parseLrc(data.syncedLyrics);
  }

  function addMissingWords(base, extra) {
    const clean = text => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const candidates = extra.filter(row => row.words?.length);
    return base.map((row,i) => {
      if (row.words?.length || !clean(row.text)) return row;
      const match = candidates.find(other => Math.abs(other.start - row.start) <= 1200 &&
        clean(other.text) === clean(row.text) && other.start > (base[i-1]?.start ?? -1) &&
        other.words.at(-1).at < (base[i+1]?.start ?? Infinity));
      return match || row;
    });
  }

  function matchingRecording(rows, spotify) {
    const clean = text => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const anchors = spotify.filter(row => clean(row.text).length >= 6);
    if (!anchors.length) return false;
    const matches = anchors.filter(row => rows.some(other =>
      Math.abs(other.start - row.start) < 2500 && clean(other.text) === clean(row.text)));
    return matches.length >= Math.min(3, anchors.length) && matches.length >= anchors.length * .45;
  }

  function parseLrc(text) {
    const offset = Number(text.match(/^\s*\[offset:\s*([+-]?\d{1,6})\s*\]/im)?.[1] ?? 0);
    const lines = [];
    for (const row of text.split(/\r?\n/)) {
      const prefix = row.trim().match(/^(?:\[\d{1,3}:[0-5]\d(?:[.:]\d{1,3})?\])+/);
      if (!prefix) continue;
      const starts = Array.from(prefix[0].matchAll(/\[(\d+):(\d+)(?:[.:](\d+))?\]/g),
        ([, m, s, f]) => lrcTime(m, s, f));
      const content = row.trim().slice(prefix[0].length).trim();
      const tags = Array.from(content.matchAll(/<(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?>/g));
      for (const start of starts) {
        let plainText = content;
        let words;
        if (tags.length) {
          words = [];
          let position = 0;
          let at = start;
          plainText = "";
          for (const tag of [...tags, { index: content.length, 0: "" }]) {
            const chunk = content.slice(position, tag.index);
            plainText += chunk;
            for (const word of splitWords(chunk)) words.push({ text: word, at: Math.max(0, at - offset) });
            if (!tag[0]) break;
            at = Math.max(start, lrcTime(tag[1], tag[2], tag[3]) + start - starts[0]);
            position = tag.index + tag[0].length;
          }
          const lastTag = tags.at(-1);
          const trailingTime = lrcTime(lastTag[1], lastTag[2], lastTag[3]) + start - starts[0] - offset;
          const end = trailingTime > (words.at(-1)?.at ?? start - offset) ? trailingTime : undefined;
          lines.push({ start: Math.max(0, start - offset), end, text: plainText.trim(), words });
        } else {
          lines.push({ start: Math.max(0, start - offset), text: plainText });
        }
      }
    }
    return lines;
  }

  function isInstrumentalCue(text) {
    if (/^[\s♪♫♬♩🎵🎶\uFE0E\uFE0F]+$/u.test(text) && /[♪♫♬♩🎵🎶]/u.test(text)) return true;
    const bracketed = (text.startsWith("[") && text.endsWith("]")) || (text.startsWith("(") && text.endsWith(")"));
    if (!bracketed) return false;
    const label = text.slice(1, -1).trim();
    return /^(?:instrumental(?: break)?|instrumen|musik(?: saja)?|jeda instrumental|music(?: only| break)?)$/iu.test(label);
  }

  function makeTimeline(raw, duration) {
    const sorted = raw.filter((line) => Number.isFinite(line.start) && line.start >= 0 && line.start < (duration || Infinity))
      .sort((a, b) => a.start - b.start);
    const unique = new Map();
    for (const line of sorted) {
      const text = line.text.trim();
      if (!text) continue;
      const instrumental = isInstrumentalCue(text);
      if (instrumental && unique.has(line.start)) continue;
      const other = unique.get(line.start);
      const together = line.together || other?.together || (other?.agent && line.agent && other.agent !== line.agent);
      unique.set(line.start, { ...line, together, instrumental, text: instrumental ? "" : text });
    }
    const cues = Array.from(unique.values())
      .filter((line, index, entries) => !line.instrumental || !entries[index - 1]?.instrumental);
    const lines = cues.flatMap((line, index) => {
      if (!line.instrumental) return [line];
      const previous = cues[index - 1];
      const next = cues[index + 1]?.start ?? (duration || Infinity);
      const end = line.end > line.start ? Math.min(next, line.end) : next;
      // Leave time for the end of a vocal phrase before switching to the disc.
      const start = previous?.text ? Math.max(line.start + 350, (previous.end || 0) + 150) : line.start;
      return end - start >= 650 ? [{ ...line, start }] : [];
    });
    let ordinal = -1;
    return lines.map((line, index) => {
      const { text, instrumental } = line;
      if (text) ordinal++;
      const tokens = splitWords(text);
      const next = lines[index + 1]?.start ?? (duration || line.start + 8000);
      const timed = text && line.words?.length ? [...line.words].sort((a, b) => a.at - b.at) : null;
      const hold = Math.min(8500, Math.max(4600, tokens.length * 620 + 800));
      const guessedEnd = instrumental ? next : Math.max(line.start + hold, (timed?.at(-1).at ?? 0) + 750);
      const end = Math.min(next, line.end > line.start ? line.end : guessedEnd);
      const weights = tokens.map((word) => {
        const length = Array.from(word.replace(/[^\p{L}\p{N}]/gu, "")).length;
        const vowels = word.normalize("NFD").match(/[aeiou]/gi)?.length ?? 0;
        const units = word.match(/[\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/gu)?.length ?? 0;
        const rhythm = units || vowels || Math.max(1, length / 3);
        return 1.8 + .32 * Math.min(10, length) + Math.min(6, rhythm) + (/[,;:!?]$/u.test(word) ? .9 : 0);
      });
      const total = weights.reduce((sum, length) => sum + length, 0);
      let elapsed = 0;
      const words = timed ?? tokens.map((word, wordIndex) => {
        const at = line.start + (end - line.start) * .91 * elapsed / total;
        elapsed += weights[wordIndex];
        return { text: word, at };
      });
      return { start: line.start, end, text, words, timed: Boolean(timed), ordinal, instrumental, agent:line.agent, together:line.together, vocalEnd:line.end, chorus:line.chorus };
    });
  }

  function lastAt(items, progress, field) {
    let low = 0;
    let high = items.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (items[middle][field] <= progress) low = middle + 1;
      else high = middle;
    }
    return low - 1;
  }

  function beatTimes(items) {
    if (!Array.isArray(items)) return [];
    const times = items.map((marker) => marker?.start)
      .filter((start) => Number.isFinite(start) && start >= 0)
      .map((start) => Math.round(start * 1000));
    return [...new Set(times)].sort((left, right) => left - right);
  }

  function analyzedBeatGrid(analysis) {
    const beats = beatTimes(analysis?.beats);
    if (beats.length < 2) return undefined;
    const bars = beatTimes(analysis.bars);
    const meter = Number.isInteger(analysis.track?.time_signature) && analysis.track.time_signature > 0
      ? analysis.track.time_signature : 4;
    let bar = -1;
    let firstBeatOfBar = 0;
    return beats.map((at, index) => {
      // Bar and beat markers can be reported a few milliseconds apart.
      while (bars[bar + 1] <= at + 50) {
        bar++;
        firstBeatOfBar = index;
      }
      const next = beats[index + 1];
      const duration = next === undefined ? at - beats[index - 1] : next - at;
      return { at, duration, phase: (index - firstBeatOfBar) % meter };
    });
  }

  function troublemakerBeatGrid(lines, duration) {
    const starts = lines.filter(({ text }) => text).slice(0, 24).map(({ start }) => start);
    if (!starts.length || !Number.isFinite(duration) || duration <= 0) return undefined;
    const radiansPerMs = 2 * Math.PI / troublemakerBeatMs;
    let x = 0;
    let y = 0;
    for (const start of starts) {
      x += Math.cos(start * radiansPerMs);
      y += Math.sin(start * radiansPerMs);
    }
    // Use a line anchor when lyric entrances do not cluster around one beat phase.
    const origin = Math.hypot(x, y) < starts.length * .35 ? starts[0] : Math.atan2(y, x) / radiansPerMs;
    const first = ((origin % troublemakerBeatMs) + troublemakerBeatMs) % troublemakerBeatMs;
    const beats = [];
    for (let at = first; at < duration; at += troublemakerBeatMs) {
      beats.push({ at, duration: troublemakerBeatMs, phase: beats.length % 4 });
    }
    return beats;
  }

  function profileLyrics(lines, rewriteDuet = false) {
    const vocals = lines.filter(l => l.text);
    const singers = [...new Set(vocals.filter(l => !l.together).map(l => l.agent).filter(Boolean))];
    const pairs = new Map();
    const key = l => l.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    let units = 0, seconds = 0;
    vocals.forEach((l,i) => {
      // The cast recording labels the joint final chorus as a single voice.
      const jointChorus = rewriteDuet && l.start >= 154500 && l.start < 194000;
      l.side = !jointChorus && !l.together && singers.length === 2 && l.agent ? (l.agent === singers[0] ? "left" : "right") : "";
      l.sharedUntil = 0;
      for (let j=i-1; j>=0 && j>=i-8; j--) {
        const prev = vocals[j];
        if (prev.agent && l.agent && prev.agent !== l.agent && prev.vocalEnd - l.start >= 250)
          l.sharedUntil = Math.max(l.sharedUntil, prev.vocalEnd);
      }
      l.refrain = l.chorus;
      units += l.words.length;
      seconds += Math.max(.2, (l.end-l.start)/1000);
      if (!i || vocals[i-1].end + 7000 < l.start) return;
      const pair = key(vocals[i-1]) + "/" + key(l);
      if (pair.length < 9) return;
      const first = pairs.get(pair);
      if (first === undefined) pairs.set(pair,i);
      else if (i-first >= 2) for (const n of [first-1,first,i-1,i]) vocals[n].refrain = true;
    });
    return units / Math.max(1,seconds);
  }

  function albumColors(data) {
    const bins = new Map();
    for (let i=0; i<data.length; i+=4) {
      if (data[i+3]<180) continue;
      const [r,g,b] = data.subarray(i,i+3);
      const k = (r>>5)*64+(g>>5)*8+(b>>5);
      const bin = bins.get(k) || [0,0,0,0,0];
      bin[0]+=r; bin[1]+=g; bin[2]+=b; bin[3]++;
      bin[4]+=1+(Math.max(r,g,b)-Math.min(r,g,b))/48;
      bins.set(k,bin);
    }
    const dominant = [...bins.values()].sort((a,b)=>b[4]-a[4])[0];
    if (!dominant) return;
    const rgb = dominant.slice(0,3).map(x=>x/dominant[3]);
    const tint = (base,weight) => "rgb("+rgb.map(x=>Math.round(x*weight+base*(1-weight))).join(",")+")";
    const peak = Math.max(...rgb,1);
    const vinyl = "rgb("+rgb.map(x=>Math.round(8+x*(rgb[0]>rgb[1]*1.8 && rgb[0]>rgb[2]*1.8 ? 165 : 86)/peak)).join(",")+")";
    return [tint(5,.32),tint(255,.19),tint(255,.42),vinyl];
  }


  function selectScene(mode, ordinal, referenceTime, enabled = rotation) {
    if (enabled.includes(mode)) return mode;
    if (referenceTime >= 0 && referenceTime < 42500) {
      const scene = referenceCues[lastAt(referenceCues, referenceTime, 0)][1];
      if (enabled.includes(scene)) return scene;
    }
    return enabled.length ? enabled[Math.max(0, ordinal ?? 0) % enabled.length] : null;
  }

  function lyricPosition(timeline, time) {
    let index = lastAt(timeline, time, "start");
    const upcoming = timeline[index + 1];
    const current = timeline[index];
    if (upcoming?.text && !upcoming.timed && upcoming.start <= time + estimatedLead && (!current?.timed || time >= current.end)) {
      index++;
    }
    const line = timeline[index];
    const position = time + (line?.text && !line.timed ? estimatedLead : 0);
    return { index, position };
  }

  function wordCue(line, position, scene) {
    let index = lastAt(line.words, position, "at");
    const next = line.words[index + 1];
    const maximumLead = cueLead[scene];
    if (line.timed || !maximumLead) return { index, position };
    if (next) {
      const previous = line.words[index]?.at ?? line.start;
      if (position + Math.min(maximumLead, (next.at - previous) * .42) >= next.at) index++;
    }
    const current = line.words[index];
    const previous = line.words[index - 1]?.at ?? line.start;
    return { index, position: current ? position + Math.min(maximumLead, (current.at - previous) * .42) : position };
  }

  function formatTime(ms) {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function dockedInsets(main, bar, launcher, width, height) {
    const playerTop = bar?.top > 0 ? bar.top : launcher?.top > 8 ? launcher.top - 8 : height - 96;
    const bottomEdge = Math.max(0, Math.min(height, playerTop, main?.bottom ?? height));
    return [
      Math.floor(Math.max(0, Math.min(main?.top ?? 0, bottomEdge))),
      Math.ceil(Math.max(0, width - (main?.right ?? width))),
      Math.ceil(height - bottomEdge),
      Math.floor(Math.max(0, main?.left ?? 0)),
    ].map((gap) => `${gap}px`).join(" ");
  }

  function fitStageText(visual, availableWidth, availableHeight = Infinity) {
    if (!visual?.classList.contains("lyric") || availableWidth <= 2 || availableHeight <= 2) return;
    if (visual.classList.contains("mono-text")) {
      const emphasis = visual.hasAttribute("data-emphasis");
      const maxScale = emphasis ? .64 : 1;
      const width = Math.max(1, visual.scrollWidth);
      const height = Math.max(1, visual.scrollHeight);
      const capacity = availableWidth * (emphasis ? .94 : .86);
      const stretch = Math.min(maxScale, capacity / width);
      const safe = Math.min(1.65, availableWidth * .98 / (width * stretch), availableHeight * .96 / height);
      visual.style.setProperty("--mono-width", String(stretch));
      visual.style.setProperty("--safe-zoom", String(safe));
      return;
    }
    visual.style.fontSize = "";
    const ratio = Math.min(1, (availableWidth - 2) / visual.scrollWidth, (availableHeight - 4) / visual.scrollHeight);
    if (ratio < 1) {
      const originalSize = parseFloat(getComputedStyle(visual).fontSize);
      visual.style.fontSize = `${Math.max(1, Math.floor(originalSize * ratio))}px`;
    }
  }

  function createStage({ Player, CosmosAsync, getAudioData }, { launcher, docked = false, onClose }) {
    const opener = launcher ?? document.activeElement;
    const host = document.createElement("div");
    host.id = id;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>${styles}</style>
      <dialog aria-label="Lyric Stage">
        <main class="shell" tabindex="-1">
          <div class="grain" aria-hidden="true"></div>
          <div class="silk-stroke" aria-hidden="true" hidden></div>
          <div class="book-viewport" hidden><p class="book-page" dir="auto"></p></div>
          <div class="stage">
            <div class="scenery" aria-hidden="true"></div>
            <div class="context before" aria-hidden="true"></div>
            <div class="active"></div>
            <div class="context after" aria-hidden="true"></div>
            <p class="status" role="status"></p>
            <p class="status styles-empty" role="status" hidden>Enable a style in the Styles menu.</p>
          </div>
          <div class="hud top">
            <select aria-label="Animation style">
              <option value="auto">Automatic</option>
              ${Object.entries(scenes).map(([name, { label }]) => `<option value="${name}">${label}</option>`).join("")}
            </select>
            <button data-action="styles" aria-label="Manage active styles" aria-controls="panggung-scene-settings" aria-expanded="false">Styles</button>
            <button class="latin-toggle" data-action="latin" aria-label="Romanization" aria-pressed="false" title="Show Korean and Japanese lyrics in Latin script" hidden>Romanize</button>
            <button data-action="import">Import LRC/TTML</button>
            <button data-action="reset" hidden>Auto lyrics</button>
            <button class="icon" data-action="fullscreen" aria-label="Full screen" title="Full screen (F)">⛶</button>
            <button class="icon" data-action="close" aria-label="Close Lyric Stage" title="Close (Esc)">×</button>
            <input type="file" accept=".lrc,.ttml,.xml,text/plain,application/ttml+xml" hidden>
          </div>
          <div class="scene-settings" id="panggung-scene-settings" aria-labelledby="panggung-scene-title" role="group" hidden>
            <div class="scene-settings-header">
              <p class="scene-settings-title" id="panggung-scene-title">Active styles</p>
              <button class="icon" data-action="close-styles" aria-label="Close style settings">×</button>
            </div>
            <div class="scene-settings-list">
              ${Object.entries(scenes).map(([name, { label }]) => `<label><input type="checkbox" value="${name}" checked>${label}</label>`).join("")}
            </div>
            <div class="scene-settings-list effects">
              <label><input type="checkbox" data-effect="album">Dynamic Palette</label>
              <label><input type="checkbox" data-effect="mood">Song mood</label>
              <label><input type="checkbox" data-effect="kinetic">Kinetic typography</label>
              <label><input type="checkbox" data-effect="chorus">Chorus emphasis</label>
              <label><input type="checkbox" data-effect="duet">Duet</label>
              <label style="grid-column:1/-1">Film grain <input type="range" data-effect="grain" min="0" max="100"><span class="grain-value"></span></label>
            </div>
          </div>
          <div class="hud bottom">
            <div class="metadata native-control"><strong></strong><span></span></div>
            <button class="icon native-control" data-action="back" aria-label="Previous track" title="Previous track">‹</button>
            <button class="icon play native-control" data-action="play" aria-label="Play">▶</button>
            <button class="icon native-control" data-action="next" aria-label="Next track" title="Next track">›</button>
            <input type="range" class="seek native-control" min="0" max="1000" step="1" value="0" aria-label="Playback position">
            <span class="clock native-control" aria-hidden="true">0:00 / 0:00</span>
            <div class="offset" aria-label="Lyric offset">
              <button data-action="delay" aria-label="Delay lyrics by 50 ms" title="Delay lyrics by 50 ms">−</button>
              <output aria-label="Lyric offset">0 ms</output>
              <button data-action="advance" aria-label="Advance lyrics by 50 ms" title="Advance lyrics by 50 ms">+</button>
            </div>
            <span class="source" role="status" tabindex="0"><span></span></span>
            <button data-action="refresh" class="icon" title="Refresh lyrics" aria-label="Refresh lyrics">↻</button>
          </div>
          <div class="notice" role="status" hidden></div>
        </main>
      </dialog>`;
    const get = (selector) => shadow.querySelector(selector);
    const button = (action) => get(`[data-action="${action}"]`);
    const dialog = get("dialog");
    const shell = get(".shell");
    const bookViewport = get(".book-viewport");
    const bookPage = get(".book-page");
    const active = get(".active");
    const scenery = get(".scenery");
    const before = get(".before");
    const after = get(".after");
    const topHud = get(".top");
    const bottomHud = get(".bottom");
    const status = get(".status");
    const stylesEmpty = get(".styles-empty");
    const stylesPanel = get(".scene-settings");
    const stylesButton = button("styles");
    const latinButton = button("latin");
    const styleCheckboxes = [...stylesPanel.querySelectorAll('input[type="checkbox"][value]')];
    const notice = get(".notice");
    const file = get('input[type="file"]');
    const seek = get(".seek");
    const playButton = button("play");
    const clock = get(".clock");
    const modeInput = get("select");
    const offsetValue = get(".offset output");
    const ring = get(".source");
    const sourceLabel = get(".source span");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const effects = {album:true, mood:true, kinetic:!reducedMotion.matches, chorus:true, duet:true, grain:18};
    const effectKey = id + ":visuals-v1";
    try {
      const saved = JSON.parse(localStorage.getItem(effectKey));
      for (const name of Object.keys(effects)) {
        if (typeof saved?.[name] === typeof effects[name]) effects[name] = saved[name];
      }
    } catch {}
    if (reducedMotion.matches) get('[data-effect="kinetic"]').title = "Animate text even when Windows reduces motion";
    let density = 0;
    const grain = get(".grain");
    function updateEffects(save, textureOnly = false) {
      for (const control of shadow.querySelectorAll("[data-effect]")) {
        const name = control.dataset.effect;
        if (name === "grain") control.value = effects.grain;
        else control.checked = effects[name];
      }
      get(".grain-value").textContent = effects.grain + "%";
      shell.dataset.album = String(effects.album);
      if (effects.grain && !grain.style.backgroundImage && document.createElement("canvas").getContext) {
        const tile = document.createElement("canvas");
        tile.width = tile.height = 156;
        const ctx = tile.getContext("2d");
        if (ctx) {
          const noise = ctx.createImageData(156,156);
          for (let i=0; i<noise.data.length; i+=4) {
            noise.data[i]=noise.data[i+1]=noise.data[i+2]=Math.random()*255;
            noise.data[i+3]=255;
          }
          ctx.putImageData(noise,0,0);
          grain.style.backgroundImage = "url("+tile.toDataURL()+")";
        }
      }
      grain.style.opacity = effects.grain / 520;
      if (save) {
        try { localStorage.setItem(effectKey, JSON.stringify(effects)); } catch {}
        if (!textureOnly) { drawKey = ""; draw(); }
      }
    }
    for (const control of shadow.querySelectorAll("[data-effect]")) {
      control.addEventListener("input", () => {
        const key = control.dataset.effect;
        effects[key] = key === "grain" ? Number(control.value) : control.checked;
        updateEffects(true, key === "grain");
        if (key === "album" && effects.album) loadColors(Player.data?.item);
        if ((key === "mood" || key === "kinetic") && effects[key]) prepareMonochromeBeats();
      });
    }
    updateEffects(false);

    function loadColors(item) {
      const song = track;
      shell.dataset.cover = "false";
      if (!effects.album || !song || typeof Image === "undefined") return;
      const raw = item?.metadata?.image_small_url || item?.metadata?.image_url || item?.album?.images?.[0]?.url || "";
      const url = raw.replace(/^spotify:image:/,"https://i.scdn.co/image/");
      if (!/^https:\/\/[\w.-]+\.scdn\.co\//.test(url)) return;
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.referrerPolicy = "no-referrer";
      image.onload = () => {
        if (closed || track !== song || !effects.album) return;
        try {
          const c = document.createElement("canvas");
          c.width = c.height = 32;
          const ctx = c.getContext("2d");
          ctx.drawImage(image,0,0,32,32);
          const colors = albumColors(ctx.getImageData(0,0,32,32).data);
          if (!colors) return;
          ["--deep","--light","--accent","--vinyl"].forEach((name,i)=>shell.style.setProperty(name,colors[i]));
          shell.dataset.cover = "true";
          if (reflection) resizeLyrics();
        } catch { /* Original palette stays active. */ }
      };
      image.src = url;
    }

    function autoScene(line, base) {
      if (!line?.text || stageMode !== "auto" || track?.reference || !enabledStyles.length) return base;
      const energy = track?.tempo || 0;
      const fast = energy ? energy >= 115 : density > 2.65;
      const slow = energy ? energy < 92 : density < 1.75;
      const hook = effects.chorus && line.refrain;
      if (!hook && (!effects.mood || (!fast && !slow) || line.ordinal % 3 === 2)) return base;
      const pool = (hook ? (fast ? ["mono","rose","reverse"] : ["frame","line","water"])
        : fast ? ["reverse","stack","rose","echo","word","mono"] : ["frame","book","water","editorial","mirror","napas","line"])
        .filter(name=>enabledStyles.includes(name));
      return pool.length ? pool[line.ordinal % pool.length] : base;
    }

    const localFiles = new Map();
    let syncRequest;
    let syncDetail = "";
    let syncEnabled = true;
    try { syncEnabled = localStorage.getItem(id + ":amll") !== "off"; } catch {}
    let stageMode = "auto";
    let disabledStyles = new Set();
    let enabledStyles = rotation;
    let track = null;
    let generation = 0;
    let timeline = [];
    let originalTimeline = timeline;
    let latinTimeline;
    let latinConversion;
    let latinEnabled = false;
    let japaneseLyrics = false;
    let firstLyric = 0;
    let offset = 0;
    let drawKey = "";
    let lastWord = -2;
    let monochromeBeat;
    let monochromeZoom = 0;
    let wordNodes = [];
    let visual;
    let patternBands = [];

    let bookLines = [];
    let bookContext;
    let bookFocus;
    let bookScroll = null;
    let bookTarget = 0;
    let previousPosition = null;
    let lastFrame = 0;
    let lastPaint = -1;
    let idleTimer, topIdleTimer, noticeTimer, frame, pausedTick, fileTrack;
    let pointerX, pointerY;
    let pointerSeek = false;
    let seekTarget = null;
    let closed = false;
    let layoutObserver;
    let stageObserver;
    let mainView;
    let playerBar;

    function resizeStage() {
      if (docked) updateDockedBounds();
      resizeLyrics();
    }

    const ribbon = get(".silk-stroke");
    let silk = null;
    function positionRibbon(box) {
      ribbon.style.transform = "translate3d(" + (box.x-box.w/2) + "px," + box.y + "px,0) scale(" + box.w/100 + "," + box.h/12 + ")";
    }

    function slideRibbon(node, ms, duration) {
      if (!node) { ribbon.hidden = true; silk = null; return; }
      const rect = node.getBoundingClientRect();
      const stage = shell.getBoundingClientRect();
      const ink = shell.dataset.scene === "editorial";
      const height = ink ? rect.height*.59 : Math.max(5,rect.height*.095);
      const target = {x:rect.left-stage.left+rect.width/2, y:ink ? rect.top-stage.top+rect.height*.29 : rect.bottom-stage.top-height*1.1,
        w:Math.max(4,rect.width)+(ink ? rect.height*.09 : 0), h:height};
      const origin = duration && silk ? silk.current : target;
      silk = {ink,origin,target,current:origin,start:ms,duration:origin===target ? 0 : duration};
      ribbon.hidden = false;
      if (ink) positionRibbon(origin);
    }

    function glideRibbon(ms, progress = 0) {
      if (!silk || (silk.ink && !silk.duration)) return;
      const {origin:a,target:b,start,duration} = silk;
      const t = duration ? Math.min(1, Math.max(0,(ms-start)/duration)) : 1;
      const u = t*t*(3-2*t);
      if (!silk.ink) {
        // Let the tip lead the trailing edge, then settle on the syllable boundary.
        silk.progress = progress;
        const wrap = Math.abs(b.y-a.y)>4*b.h;
        const flex = reducedMotion.matches ? .42 : 1;
        const arc = Math.sin(Math.PI*u);
        const eased = progress + .62*progress*(1-progress)*(2*progress-1);
        const width = b.w*(.055+.945*eased);
        const from = a.x-a.w/2, to = b.x-b.w/2;
        const lag = wrap ? 0 : .46*flex*u*(1-u);
        const left = from+(to-from)*(u-lag);
        const right = from+a.w+(to+width-from-a.w)*(u+lag);
        const w = Math.max(2,(right-left)*(wrap ? 1-.66*arc : 1));
        const flow = Math.sin(Math.PI*progress)*flex;
        const y = a.y+(b.y-a.y)*u-b.h*.32*arc*flex;
        silk.current = {x:(left+right)/2,y,w,h:a.h*(1-u)+b.h*u*(1+.13*flow-.16*arc)};
        if (t>=1) silk.duration=0;
        positionRibbon(silk.current);
        return;
      }
      const bend = Math.sin(Math.PI*u);
      const wrap = Math.abs(b.y-a.y)>b.h*(silk.ink ? .8 : 4);
      const w = a.w+(b.w-a.w)*u;
      // Stretch on a single row, taper for the return to the next row.
      silk.current = {
        x:a.x+(b.x-a.x)*u,
        y:a.y+(b.y-a.y)*u+b.h*bend*(silk.ink ? .035 : wrap?1.3:.18),
        w:w + bend*(wrap ? -.58*w : Math.min(w*.23,Math.abs(b.x-a.x)*.16)),
        h:a.h+(b.h-a.h)*u
      };
      if (t>=1) silk.duration=0;
      positionRibbon(silk.current);
    }

    function resizeLyrics() {
      const top = `${topHud.offsetHeight + topHud.offsetTop + 8}px`;
      const bottom = `${bottomHud.offsetHeight + 24}px`;
      if (shell.style.getPropertyValue("--stage-top") !== top) shell.style.setProperty("--stage-top", top);
      if (shell.style.getPropertyValue("--stage-bottom") !== bottom) shell.style.setProperty("--stage-bottom", bottom);
      if (reflection) {
        reflection.canvas.remove();
        fitStageText(visual, active.clientWidth, active.clientHeight);
        prepareReflection(shell.dataset.scene, visual.textContent);
        paintReflection(Player.getProgress());
      } else fitStageText(visual, active.clientWidth, active.clientHeight);
      if (silk) {
        const fraction = silk.progress ?? 0;
        slideRibbon(wordNodes[lastWord],0,0);
        if (silk && !silk.ink) glideRibbon(0,fraction);
      }
      if (!bookViewport.hidden && bookFocus) {
        fillBookContext();
        targetBookWord(true);
      }
    }

    function updateDockedBounds() {
      const main = document.querySelector(".Root__main-view, [data-testid='main-view-container']");
      const barSelector = "[data-testid='now-playing-bar'], .main-nowPlayingBar-container, .Root__now-playing-bar";
      const bar = launcher?.closest(barSelector) ?? document.querySelector(barSelector);
      if (main !== mainView || bar !== playerBar) {
        mainView = main;
        playerBar = bar;
        layoutObserver.disconnect();
        for (const element of [main, bar]) {
          if (element) layoutObserver.observe(element);
        }
      }
      dialog.style.inset = dockedInsets(main?.getBoundingClientRect(), bar?.getBoundingClientRect(),
        launcher?.getBoundingClientRect(), window.innerWidth, window.innerHeight);
    }

    try {
      const saved = localStorage.getItem(`${id}:mode`);
      if (Object.hasOwn(scenes, saved)) stageMode = saved;
      const disabled = JSON.parse(localStorage.getItem(`${id}:disabled-scenes`) ?? "[]");
      if (Array.isArray(disabled)) disabledStyles = new Set(disabled.filter((name) => Object.hasOwn(scenes, name)));
      latinEnabled = localStorage.getItem(`${id}:latin`) === "true";
    } catch { /* Settings are optional. */ }
    refreshStyles();

    function refreshStyles() {
      enabledStyles = rotation.filter((name) => !disabledStyles.has(name));
      if (disabledStyles.has(stageMode)) stageMode = "auto";
      for (const option of modeInput.options) {
        option.hidden = disabledStyles.has(option.value);
        option.disabled = option.hidden;
      }
      modeInput.value = stageMode;
      for (const checkbox of styleCheckboxes) checkbox.checked = !disabledStyles.has(checkbox.value);
    }

    function saveMode() {
      try { localStorage.setItem(`${id}:mode`, stageMode); } catch { /* Settings are optional. */ }
    }

    function showStyles(open, restoreFocus = true) {
      stylesPanel.hidden = !open;
      stylesButton.setAttribute("aria-expanded", String(open));
      if (open) styleCheckboxes[0]?.focus({ preventScroll: true });
      else if (restoreFocus) stylesButton.focus({ preventScroll: true });
      wakeControls();
    }

    function notify(message) {
      notice.textContent = message;
      notice.hidden = false;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { notice.hidden = true; }, 3300);
    }

    function setStatus(message = "") {
      if (status.textContent !== message) status.textContent = message;
      status.hidden = !message;
    }

    function wakeControls() {
      shell.dataset.idle = "false";
      shell.dataset.topIdle = "false";
      clearTimeout(idleTimer);
      clearTimeout(topIdleTimer);
      if (shadow.fullscreenElement === shell) {
        topIdleTimer = setTimeout(() => {
          if (stylesPanel.hidden) shell.dataset.topIdle = "true";
        }, 1700);
      }
      idleTimer = setTimeout(() => {
        if (stylesPanel.hidden && timeline.length && Player.isPlaying()) shell.dataset.idle = "true";
      }, 2800);
    }

    function displayTimeline(lines) {
      if (timeline === lines) return;
      timeline = lines;
      firstLyric = timeline.find((line) => line.text)?.start ?? 0;
      bookLines = [];
      bookContext = undefined;
      bookFocus = undefined;
      bookScroll = null;
      bookPage.replaceChildren();
      drawKey = "";
    }

    function cancelLatinConversion() {
      latinConversion?.abort();
      latinConversion = undefined;
    }

    async function updateLatin() {
      latinButton.setAttribute("aria-pressed", String(latinEnabled && !latinButton.hidden));
      if (!latinEnabled || latinButton.hidden) {
        if (!latinEnabled) {
          cancelLatinConversion();
          latinModule?.releaseDictionary();
        }
        latinButton.removeAttribute("aria-busy");
        displayTimeline(originalTimeline);
        return;
      }
      if (latinTimeline) {
        displayTimeline(latinTimeline);
        return;
      }
      if (latinConversion) return;
      const source = originalTimeline;
      const useJapanese = japaneseLyrics;
      const conversion = new AbortController();
      latinConversion = conversion;
      latinButton.setAttribute("aria-busy", "true");
      try {
        const reader = await loadLatinModule();
        conversion.signal.throwIfAborted();
        const lines = await reader.convertTimeline(source, useJapanese, conversion.signal);
        if (conversion.signal.aborted) return;
        latinTimeline = lines;
        displayTimeline(lines);
      } catch {
        if (!conversion.signal.aborted) notify("Could not load romanization. Try turning it on again.");
      } finally {
        if (latinConversion === conversion) {
          latinConversion = undefined;
          latinButton.removeAttribute("aria-busy");
        }
      }
    }

    let searching = false;
    function updateRing() {
      const vocals = originalTimeline.filter(row=>row.text);
      const state = searching ? "busy" : !vocals.length ? "empty" : vocals.every(row=>row.timed) ? "exact" : "estimate";
      ring.dataset.state = state;
      const detail = [sourceLabel.textContent, syncDetail].filter(Boolean);
      ring.title = [...new Set(detail)].join(" · ") || "No lyrics yet";
      ring.setAttribute("aria-label",ring.title);
    }
    function refreshLyrics() {
      if (!button("reset").hidden) {
        notify("Using imported lyrics. Select Auto lyrics to switch sources.");
        return;
      }
      if (!Player.data?.item?.uri) { notify("Play a track first."); return; }
      void loadTrack(true);
    }
    button("refresh").addEventListener("click", refreshLyrics);

    function setSource(label, raw, language = "") {
      const source = fillRefrains(makeTimeline(raw, track?.duration));
      density = profileLyrics(source, track?.rewriteDuet);
      originalTimeline = source;
      latinTimeline = undefined;
      cancelLatinConversion();
      japaneseLyrics = /^ja(?:[-_]|panese|$)/i.test(language) || Boolean(track?.japanese) || source.some((line) => kana.test(line.text));
      latinButton.hidden = !source.some((line) => hangul.test(line.text) || kana.test(line.text) || (japaneseLyrics && kanji.test(line.text)));
      displayTimeline(originalTimeline);
      void updateLatin();
      if (!source.length) {
        sourceLabel.textContent = "";
        updateRing();
        return false;
      }
      const vocalLines = source.filter((line) => line.text);
      const timing = !vocalLines.length ? "instrumental"
        : vocalLines.every((line) => line.timed) ? "word timing" : vocalLines.some(line => line.timed) ? "mixed timing" : "estimated word timing";
      sourceLabel.textContent = `${label} · ${timing}`;
      if (label !== "Spotify") syncDetail = sourceLabel.textContent;
      if (label === "TTML" || label === "LRC") searching = false;
      updateRing();
      setStatus();
      return true;
    }

    async function loadTrack(trigger) {
      const item = Player.data?.item;
      const uri = item?.uri ?? "";
      const fresh = trigger === true && track?.uri === uri;
      if (!fresh && track?.uri === uri) return;
      syncRequest?.abort();
      const version = ++generation;
      const metadata = item?.metadata ?? {};
      const title = item?.name || metadata.title || "Spotify";
      const artists = item?.artists?.map?.((artist) => artist.name).join(", ") || metadata.artist_name || "";
      const duration = Math.max(0, Number(Player.getDuration()) || Number(item?.duration?.milliseconds) || 0);
      const reference = /^god['’]s plan$/i.test(title.trim()) && /^drake$/i.test(artists.trim());
      const troublemaker = /^troublemaker(?:\s*\((?:feat|ft)\.?[^)]*\))?$/i.test(title.trim()) && /\bolly murs\b/i.test(artists);
      const rewriteDuet = /^rewrite the stars\b/i.test(title.trim()) && /zac efron|zendaya/i.test(artists)
        && Math.abs(duration - 217000) < 3000;
      searching = false;
      if (!fresh) {
        track = { uri, duration, reference, troublemaker, rewriteDuet, japanese: kana.test(title) || kana.test(artists) };
        previousPosition = null;
        offset = 0;
        if (uri) {
          try { offset = Math.max(-5000, Math.min(5000, Number(localStorage.getItem(`${id}:offset:${uri}`)) || 0)); }
          catch { /* A session can run without persisted settings. */ }
        }
        showOffset();
        seekTarget = null;
        pointerSeek = false;
        seek.value = 0;
        updateSeekFill();
        get(".metadata strong").textContent = title;
        get(".metadata span").textContent = artists;
        button("import").disabled = !uri;
        button("reset").hidden = true;
        syncDetail = syncEnabled ? "Waiting for playback" : "Additional sources disabled";
        setSource("", []);
        wakeControls();
        loadColors(item);
        if ((stageMode === "mono" || effects.mood || effects.kinetic) && uri) prepareMonochromeBeats();
      }
      if (!uri) {
        setStatus("Play a track on Spotify to get started.");
        return;
      }
      const fileKey = `${id}:lrc:${uri}`;
      let custom = localFiles.get(uri);
      try { custom ??= localStorage.getItem(fileKey); } catch { /* Storage can be blocked. */ }
      const xml = custom?.trimStart().startsWith("<");
      if (custom && setSource(xml ? "TTML" : "LRC", xml ? parseTtml(custom) : parseLrc(custom))) {
        button("reset").hidden = false;
        return;
      }
      const spotifyId = /^spotify:track:([A-Za-z0-9]{22})$/.exec(uri)?.[1];
      if (!spotifyId) {
        setStatus("Import an LRC or TTML file for this track.");
        return;
      }
      if (!fresh || !originalTimeline.length) setStatus("Loading Spotify lyrics…");
      searching = true;
      syncDetail = fresh ? "Refreshing lyrics…" : "Finding lyrics…";
      updateRing();
      const keep = fresh && originalTimeline.some(row=>row.timed);
      let pending = syncEnabled ? 2 : 1;
      function done() {
        if (closed || generation !== version || --pending) return;
        searching = false;
        if (!syncEnabled) syncDetail = "Additional sources disabled";
        else if (originalTimeline.some(l=>l.text) && originalTimeline.every(l=>!l.text || l.timed))
          syncDetail = sourceLabel.textContent;
        updateRing();
      }
      let upgraded = false;
      let spotifyRows = [];
      const artist = item.artists?.[0]?.name || artists;
      const album = item.album?.name || metadata.album_title || "";
      let finishSpotify;
      const spotifyReady = new Promise(resolve => { finishSpotify = resolve; });
      if (syncEnabled) {
        void (async () => {
          const results = [];
          const stale = () => closed || generation !== version || upgraded;
          const providers = ["AMLL", "LyricsDB", "LyricsDB judul", "Better Lyrics"];
          let skipTitle = false;
          let partial = null;
          for (const provider of providers) {
            const byTitle = provider === "LyricsDB judul";
            if (byTitle && skipTitle) continue;
            const better = provider === "Better Lyrics";
            if (byTitle || better) {
              await spotifyReady;
              if (stale()) return;
              if (!artist) break;
              if (!spotifyRows.length && duration) {
                const controller = syncRequest = new AbortController();
                const timer = setTimeout(() => controller.abort(), 6500);
                try {
                  const fallback = await lineFallback(title, artist, duration, controller.signal, fresh);
                  if (stale()) return;
                  if (!keep && fallback.length && setSource("LRCLIB", fallback)) {
                    spotifyRows = fallback;
                    if (originalTimeline.every(line => !line.text || line.timed)) return;
                  }
                } catch { if (stale()) return; }
                finally { clearTimeout(timer); }
              }
              if (!spotifyRows.length) break;
            }
            const query = better ? {s:title, a:artist, al:album, d:Math.round(duration / 1000)}
              : byTitle ? {title, artist, format:"ttml"} : null;
            for (let attempt = 0; attempt < 2; attempt++) {
              if (stale()) return;
              syncDetail = "Looking for word timing on " + provider + "…";
              updateRing();
              const request = syncRequest = new AbortController();
              const timer = setTimeout(() => request.abort(), provider === "AMLL" ? 5000 : 14000);
              try {
                const rows = await communityLyrics(provider, spotifyId, request.signal, query, fresh);
                if (stale()) return;
                const vocals = rows.filter(row => !isInstrumentalCue(row.text));
                if (!vocals.length) results.push(provider + " returned no lyrics");
                else if (!vocals.some(row => row.words?.length > 1 || (row.words?.length && !/\s/.test(row.text)))) {
                  results.push(provider + " only has line timing");
                } else if (duration && vocals.some(row => row.start >= duration || row.end > duration + 2000)) {
                  results.push(provider + " has a different duration");
                } else if ((byTitle || better) && !matchingRecording(vocals, spotifyRows)) {
                  results.push("Lyrics version mismatch");
                } else {
                  const label = byTitle ? "LyricsDB" : provider;
                  if (vocals.every(row => row.words?.length)) {
                    if (setSource(label, rows)) { upgraded = true; return; }
                  } else {
                    await spotifyReady;
                    if (stale()) return;
                    if (!spotifyRows.length) spotifyRows = rows;
                    partial = addMissingWords(partial || rows, [...rows, ...spotifyRows]);
                    if ((!keep || partial.every(row=>row.words?.length)) && setSource("Gabungan", partial) && originalTimeline.every(line => !line.text || line.timed)) {
                      upgraded = true;
                      return;
                    }
                  }
                }
              } catch (error) {
                if (stale()) return;
                if (!fresh && !attempt && error.wait > 0 && error.wait <= 60) {
                  clearTimeout(timer);
                  const seconds = Math.ceil(error.wait) + 1;
                  syncDetail = provider + " rate limit reached. Retrying in " + seconds + " s.";
                  updateRing();
                  await new Promise(resolve => {
                    const delay = setTimeout(resolve, seconds * 1000);
                    request.signal.addEventListener("abort", () => { clearTimeout(delay); resolve(); }, {once:true});
                  });
                  continue;
                }
                const reason = request.signal.aborted ? "timed out" : error instanceof TypeError ? "connection failed" : error.message;
                results.push(provider + " " + reason);
                if (provider === "LyricsDB" && (error.message === "HTTP 429" || error instanceof TypeError)) skipTitle = true;
              } finally {
                clearTimeout(timer);
              }
              break;
            }
          }
          if (stale()) return;
          syncDetail = originalTimeline.some(line => line.timed)
            ? "Mixed timing · some word timings are estimated."
            : results.join(" · ") + ". Word timing is unavailable.";
        })().finally(done);
      }
      let timeout;
      try {
        const request = CosmosAsync.get(`https://spclient.wg.spotify.com/color-lyrics/v2/track/${spotifyId}?format=json&vocalRemoval=false&market=from_token`);
        const reply = await Promise.race([request, new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error("Request timed out")), 9500);
        })]);
        if (closed || generation !== version || upgraded) return;
        const lyrics = reply?.lyrics;
        const lines = Array.isArray(lyrics?.lines) && /^(LINE|SYLLABLE)_SYNCED$/.test(lyrics.syncType)
          ? lyrics.lines.map((line, i) => spotifyLine(line,
              Number(lyrics.lines[i+1]?.startTimeMs) || duration || Infinity)) : [];
        spotifyRows = lines;
        if (fresh && originalTimeline.length && (!lines.length || (keep && !lines.every(l=>l.words?.length)))) return;
        if (!setSource("Spotify", lines, lyrics?.language)) {
          setStatus("Synced lyrics are unavailable. Import an LRC or TTML file.");
        } else if (originalTimeline.some(line => line.text) && originalTimeline.every(line => !line.text || line.timed)) {
          upgraded = true;
          syncRequest?.abort();
          syncDetail = sourceLabel.textContent;
        }
      } catch {
        if (!closed && generation === version && !upgraded && !originalTimeline.length) setStatus("Could not load Spotify lyrics. Replay the track or import an LRC or TTML file.");
      } finally {
        finishSpotify();
        done();
        clearTimeout(timeout);
      }
    }

    function animate(element, from, time, elapsed = 0) {
      if (reducedMotion.matches || time < 65 || !element.animate) return;
      for (const running of element.getAnimations()) running.cancel();
      if (elapsed >= time) return;
      const motion = element.animate([from, { opacity: 1, transform: "none" }], {
        duration: time, easing: "cubic-bezier(.19, .85, .24, 1)",
      });
      if (elapsed > 0) motion.currentTime = elapsed;
    }

    function neighboringLines(index, direction, limit) {
      const lines = [];
      for (let cursor = index + direction; cursor >= 0 && cursor < timeline.length && lines.length < limit; cursor += direction) {
        if (timeline[cursor].text) lines.push(timeline[cursor]);
      }
      return lines;
    }

    function contextText(container, lines) {
      container.replaceChildren(...lines.map((text) => {
        const paragraph = document.createElement("p");
        paragraph.dir = "auto";
        paragraph.textContent = text;
        return paragraph;
      }));
    }

    function placeWords(container, line, className) {
      const spaced = /\s/u.test(line.text);
      return line.words.map(({ text }, index) => {
        if (index && spaced) container.append(" ");
        const span = document.createElement("span");
        span.className = className;
        span.textContent = text;
        container.append(span);
        return span;
      });
    }

    function fillBookContext() {
      const viewportHeight = bookViewport.clientHeight;
      if (!bookContext || !viewportHeight) return;
      const { before, after, lyrics, first, last } = bookContext;
      const reserve = viewportHeight * .6;
      while (bookContext.count < 16384) {
        const page = bookPage.getBoundingClientRect();
        const above = first.getBoundingClientRect().top - page.top;
        const below = page.bottom - last.getBoundingClientRect().bottom;
        if (above >= reserve && below >= reserve) return;

        const count = Math.max(8, 2 * bookContext.count);
        const tail = (lyrics.length - count % lyrics.length) % lyrics.length;
        const previous = Array.from({ length: count }, (_, i) => lyrics[(tail + i) % lyrics.length]);
        const upcoming = Array.from({ length: count }, (_, i) => lyrics[i % lyrics.length]);
        before.textContent = `${previous.join(" ")} `;
        after.textContent = upcoming.join(" ");
        bookContext.count = count;
      }
    }

    function composeBookLine(line, index) {
      if (!bookLines.length) {
        const before = document.createElement("span");
        const after = document.createElement("span");
        for (const context of [before, after]) {
          context.dir = "auto";
          context.setAttribute("aria-hidden", "true");
        }
        bookPage.append(before);
        bookLines = timeline.map(({ text }) => {
          if (!text) return null;
          const phrase = document.createElement("span");
          phrase.dir = "auto";
          phrase.textContent = text;
          bookPage.append(phrase, " ");
          return phrase;
        });
        bookPage.append(after);
        const phrases = bookLines.filter(Boolean);
        bookContext = {
          before, after, first: phrases[0], last: phrases.at(-1),
          lyrics: phrases.map((phrase) => phrase.textContent), count: 0,
        };
      }
      if (bookFocus) {
        bookFocus.phrase.classList.remove("book-focus");
        bookFocus.phrase.textContent = bookFocus.text;
      }
      const phrase = bookLines[index];
      phrase.classList.add("book-focus");
      phrase.replaceChildren();
      wordNodes = placeWords(phrase, line, "book-word");
      bookFocus = { phrase, text: line.text };
      if (bookScroll === null) fillBookContext();
    }

    function targetBookWord(immediate = false) {
      const anchor = wordNodes[lastWord] ?? bookFocus?.phrase;
      if (!anchor || !bookViewport.clientHeight) return;
      const viewportHeight = bookViewport.clientHeight;
      const focusRect = anchor.getBoundingClientRect();
      const pageRect = bookPage.getBoundingClientRect();
      const middle = focusRect.top - pageRect.top + focusRect.height / 2;
      // Let the first and last lyric reach the center even at the edges of the page.
      bookTarget = viewportHeight / 2 - middle;
      if (immediate || bookScroll === null || Math.abs(bookTarget - bookScroll) > viewportHeight * .5) {
        bookScroll = bookTarget;
        bookPage.style.transform = `translate3d(0, ${bookScroll}px, 0)`;
      }
    }

    function glideBook(delta) {
      if (bookScroll === null || bookScroll === bookTarget) return;
      const gap = bookTarget - bookScroll;
      bookScroll = Math.abs(gap) < .3 ? bookTarget : bookScroll + gap * (1 - Math.exp(-delta / 75));
      bookPage.style.transform = `translate3d(0, ${bookScroll}px, 0)`;
    }

    function prepareMonochromeBeats() {
      if (!track) return;
      const song = track;
      if (song.troublemaker && !song.referenceBeats && !song.beats) {
        song.referenceBeats = troublemakerBeatGrid(originalTimeline, song.duration);
      }
      if (song.beatsRequested || typeof getAudioData !== "function" || !/^spotify:track:[A-Za-z0-9]{22}$/.test(song.uri)) return;
      song.beatsRequested = true;
      void Promise.resolve()
        .then(() => getAudioData(song.uri))
        .then((analysis) => {
          if (closed || track !== song) return;
          song.beats = analyzedBeatGrid(analysis);
          song.tempo = Number(analysis?.track?.tempo) || 0;
          song.accents = (Array.isArray(analysis?.segments) ? analysis.segments : [])
            .filter(a=>Number.isFinite(a.start) && Number.isFinite(a.loudness_max))
            .map(a=>({at:a.start*1000, strength:Math.min(1,Math.max(0,(a.loudness_max+24)/22))}));
          if (song.beats) song.referenceBeats = undefined;
        })
        .catch(() => { /* Keep the visual timing fallback when analysis is unavailable. */ });
    }

    function startScene(line, index, scene, showRecord = false, shared = false) {
      const configuration = scenes[scene];
      if (!line || scene !== shell.dataset.scene || (scene !== "line" && scene !== "editorial")) slideRibbon(null);
      reflection = null;
      visual = undefined;
      lastWord = -2;
      lastPaint = -1;
      monochromeZoom = 0;
      wordNodes = [];
      patternBands = [];

      const keepArtwork = line && scene === "frame" &&
        shell.dataset.scene === scene && scenery.childElementCount > 0;
      for (const container of [active, before, after]) container.replaceChildren();
      if (!keepArtwork) scenery.replaceChildren();
      if (scene !== "mono" || shell.dataset.scene !== "mono") {
        shell.dataset.palette = configuration?.palette ?? "ink";
        monochromeBeat = undefined;
      }
      shell.dataset.scene = scene ?? "interlude";
      shell.dataset.side = !shared && effects.duet && line?.side && !["book","mono","echo"].includes(scene) ? line.side : "";
      shell.dataset.hook = String(Boolean(effects.chorus && line?.refrain));
      shell.dataset.interlude = String(showRecord);
      if (scene !== "book" || !line) {
        bookViewport.hidden = true;
        bookScroll = null;
      }
      if (!line) {
        if (showRecord) {
          const record = document.createElement("div");
          record.className = "record-wrap";
          record.setAttribute("aria-hidden", "true");
          const floating = document.createElement("span");
          floating.className = "record-float";
          const platter = document.createElement("span");
          platter.className = "record-platter";
          const label = document.createElement("span");
          label.className = "record-label";
          platter.append(label);
          floating.append(platter);
          record.append(floating);
          active.append(record);
        }
        return;
      }

      if (scene === "book") {
        bookViewport.hidden = false;
        composeBookLine(line, index);
        return;
      }

      visual = document.createElement("p");
      visual.className = `lyric ${configuration.line ? "line" : "word"}`;
      visual.dir = "auto";
      if (scene === "mirror" || scene === "water") visual.classList.add("reflect");
      if (scene === "mono") {
        visual.className = "lyric mono-text";
        prepareMonochromeBeats();
      }
      if (!keepArtwork && scene === "frame") {
        const layer = document.createElement("div");
        layer.className = "vinyl";
        scenery.append(layer);
        // Keep the same phase across lyric changes and after seeking.
        const phase = Number(Player.getProgress()) || 0;
        for (const motion of scenery.getAnimations?.({subtree:true}) ?? []) motion.currentTime = phase;
      }
      if (configuration.line) {
        visual.toggleAttribute("data-long", line.text.length > 65);
        wordNodes = placeWords(visual, line, "token");
  
        if (scene !== "napas" && scene !== "editorial") contextText(after, neighboringLines(index, 1, 2).map(({ text }) => text));
      }

      if (scene === "echo") {
        const pattern = document.createElement("div");
        pattern.className = "pattern";
        visual.classList.add("pattern-focus");
        patternBands = Array.from({ length: 4 }, () => {
          const band = document.createElement("div");
          band.className = "pattern-band";
          band.setAttribute("aria-hidden", "true");
          return band;
        });
        pattern.append(patternBands[0], patternBands[1], visual, patternBands[2], patternBands[3]);
        active.append(pattern);
      } else {
        active.append(visual);
      }

      if (configuration.line) {
        fitStageText(visual, active.clientWidth, active.clientHeight);
      }
    }

    function paintMonochrome(line, word) {
      const pattern = monochromeSequence[line.ordinal % monochromeSequence.length];
      const phrase = word < pattern.phraseWords;
      const separator = /\s/u.test(line.text) ? " " : "";
      const text = phrase
        ? line.words.slice(0, word + 1).map(({ text }) => text).join(separator).toLowerCase()
        : line.words[word]?.text ?? "";
      visual.toggleAttribute("data-emphasis", word >= 0 && !phrase);
      visual.textContent = text;
      fitStageText(visual, active.clientWidth, active.clientHeight);
    }

    function updateMonochromeMotion(line, word, lyricTime, playbackTime, moving) {
      const grid = track?.beats ?? track?.referenceBeats;
      const beat = grid?.[lastAt(grid, playbackTime, "at")];
      const pattern = monochromeSequence[line.ordinal % monochromeSequence.length];
      const accent = word >= pattern.phraseWords;
      const offbeat = beat && (beat.duration < 350 ? beat.phase % 4 >= 2 : beat.phase % 2 === 1);
      if (!beat || monochromeBeat !== beat) {
        // Choose the color at the audio beat even when the lyric changes between beats.
        const at = beat ? beat.at + offset : lyricTime;
        const onBeat = beat ? timeline[lastAt(timeline, at, "start")] : line;
        const colorLine = onBeat?.text && at < onBeat.end ? onBeat : line;
        const colorPattern = monochromeSequence[colorLine.ordinal % monochromeSequence.length];
        const colorWord = beat ? wordCue(colorLine, at + (colorLine.timed ? 0 : estimatedLead), "mono").index : word;
        const colorAccent = colorWord >= colorPattern.phraseWords;
        const flip = colorPattern.invert && colorAccent &&
          (beat ? offbeat : colorWord >= Math.max(1, Math.floor(colorLine.words.length * .66)));
        const palette = Boolean(colorPattern.light) !== Boolean(flip) ? "mono-light" : "mono-dark";
        if (shell.dataset.palette !== palette) shell.dataset.palette = palette;
        monochromeBeat = beat;
      }

      let zoom = 0;
      if (moving && word >= 0 && !reducedMotion.matches) {
        const wordStart = line.words[word]?.at ?? line.start;
        const elapsed = beat ? playbackTime - beat.at : lyricTime - wordStart;
        const length = beat ? Math.min(185, beat.duration * .45) : 150;
        if (elapsed >= 0 && elapsed < length) {
          const attack = 1 - elapsed / length;
          const strong = beat
            ? beat.phase === 0 || (pattern.invert ? offbeat : beat.phase % 2 === 0)
            : word === 0 || word === pattern.phraseWords;
          const strength = accent ? (strong ? 65 : 25) : (strong ? 12 : 6);
          zoom = Math.round(strength * attack * attack);
        }
      }
      if (monochromeZoom !== zoom) {
        monochromeZoom = zoom;
        visual.style.setProperty("--mono-zoom", String(1 + zoom / 100));
      }
    }

    let reflection = null;
    function prepareReflection(scene, text) {
      if (!text || !visual.offsetWidth) { reflection = null; return; }
      const water = scene === "water";
      const style = getComputedStyle(visual);
      const size = parseFloat(style.fontSize);
      const width = Math.ceil(visual.offsetWidth);
      const source = reflection?.source || document.createElement("canvas");
      const canvas = reflection?.canvas || document.createElement("canvas");
      const ink = source.getContext("2d");
      const ctx = canvas.getContext("2d");
      if (!ink || !ctx) { reflection = null; return; }
      const font = style.fontWeight + " " + size + "px " + style.fontFamily;
      ink.font = font;
      const metrics = ink.measureText(text);
      const descent = Math.max(0,metrics.actualBoundingBoxDescent);
      const height = Math.ceil(metrics.actualBoundingBoxAscent + descent + 2);
      const baseline = document.createElement("span");
      baseline.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      visual.append(baseline);
      const edge = baseline.offsetTop + descent + Math.max(1,size*.012);
      baseline.remove();
      // Put the lowest ink edge at the waterline, including descenders.
      visual.style.translate = "0 calc(2cqh + " + (visual.offsetHeight/2-edge) + "px)";
      canvas.setAttribute("aria-hidden","true");
      canvas.style.top = edge + "px";
      canvas.style.height = height*(water ? .94 : .84) + "px";
      source.width = canvas.width = width;
      source.height = canvas.height = height;
      ink.font = font;
      ink.letterSpacing = style.letterSpacing;
      ink.textAlign = "center";
      ink.direction = style.direction;
      ink.fillStyle = style.color;
      ink.setTransform(1,0,0,-1,0,descent+1);
      ink.fillText(text,width/2,0);
      visual.append(canvas);
      reflection = {canvas,source,ctx,water,last:-Infinity};
    }

    function paintReflection(ms) {
      const r = reflection;
      if (!r || Math.abs(ms-r.last)<16) return;
      const {canvas,source,ctx,water} = r;
      const {width:w,height:h} = canvas;
      const t = ms * (reducedMotion.matches ? .00054 : .001);
      if (!water) {
        if (r.last === -Infinity) ctx.drawImage(source,0,0);
        canvas.style.transform = "scaleY(" + (.96+.04*Math.sin(t*1.6)) + ")";
        canvas.style.opacity = String(.31+.065*Math.sin(t*1.85));
      } else {
        ctx.clearRect(0,0,w,h);
        const step = Math.max(1,Math.ceil(h/90));
        for (let y=0; y<h; y+=step) {
          const d = y/h;
          const wave = Math.sin(74*d-t*3.2)+.54*Math.sin(133*d+t*2.1)+.32*Math.sin(215*d-t*4);
          const shift = h*(.006+.069*d)*wave;
          const sy = Math.max(0,Math.min(h-step,y+h*d*.037*Math.sin(98*d-t*2.6)));
          ctx.globalAlpha = .61+.17*Math.cos(144*d-t*3)+.1*Math.sin(235*d+t*4);
          ctx.drawImage(source,0,sy,w,step,shift,y,w,step+.45);
        }
      }
      r.last = ms;
    }

    function paintWord(line, index, word, scene, position, moving) {
      const now = line.words[word];
      const elapsed = Math.max(0, position - (now?.at ?? line.start));
      const time = Math.min(260, ((line.words[word + 1]?.at ?? line.end) - (now?.at ?? line.start)) * .69);
      if (wordNodes.length) {
        wordNodes.forEach((node, token) => {
          node.classList.toggle("sung", token <= word);
          node.classList.toggle("current", token === word);
        });
        if (scene === "book") {
          const node = wordNodes[word];
          if (node && !node.querySelector("svg")) {
            const ns = "http://www.w3.org/2000/svg";
            const ring = document.createElementNS(ns,"svg");
            ring.setAttribute("viewBox","0 0 100 50");
            ring.setAttribute("preserveAspectRatio","none");
            ring.setAttribute("aria-hidden","true");
            const stroke = document.createElementNS(ns,"path");
            stroke.setAttribute("pathLength","1");
            stroke.setAttribute("d","M8 39 C-12 14 19 2 51 2 C82 1 103 12 98 29 C93 50 29 54 8 37 C-3 26 10 9 33 6");
            ring.append(stroke);
            node.append(ring);
          }
          targetBookWord(!moving || reducedMotion.matches);
        }
        return;
      }
      const text = now?.text ?? "";
      if (scene === "stack") {
        const earlier = neighboringLines(index, -1, 1)[0]?.words ?? [];
        const context = [...earlier.slice(-2), ...line.words.slice(0, Math.max(0, word))].slice(-2);
        contextText(before, context.map((term) => term.text));
      }

      if (scene === "echo") {
        const bandText = `${text}  `.repeat(11);
        for (const band of patternBands) band.textContent = bandText;
      }
      const letters = Array.from(text);
      visual.textContent = text;
      visual.toggleAttribute("data-long", letters.length >= 8);
      visual.toggleAttribute("data-extra", letters.length >= 17);
      fitStageText(visual, active.clientWidth, active.clientHeight);
      if (scene === "mirror" || scene === "water") {
        prepareReflection(scene,text);
        return;
      }
      if (!text || !moving) return;

      if (scene === "stack") animate(visual, { opacity: .91, transform: "translateY(.16em) rotateX(-26deg) scale(.86)" }, time, elapsed);
      else if (scene === "reverse") {
        animate(visual, { transform: "translateY(-.07em) scaleY(.94)" }, Math.min(time, 145), elapsed);
      } else if (scene === "rose") animate(visual, { opacity: .88, transform: "translateY(.04em) skewX(-6deg) scale(.93)" }, time, elapsed);
      else if (scene === "frame") animate(visual, { opacity: .94, transform: "scale(.975)" }, Math.min(time, 175), elapsed);
      else if (scene === "echo") animate(visual, { opacity: .88, transform: "translateX(.06em)" }, time, elapsed);
      else animate(visual, { transform: "translateY(.07em) scale(.93)" }, Math.min(time, 145), elapsed);
    }

    // Retain only the previous backdrop. Never duplicate lyric nodes, HUD or book text.
    let backdrop, fade, entrance, leaving;
    function clearBlend() {
      fade?.cancel();
      entrance?.cancel();
      backdrop?.remove();
      fade = entrance = backdrop = undefined;
      if (shell.dataset.blending === "true") shell.dataset.blending = "false";
    }

    function prepareBlend() {
      const layer = shell.cloneNode(false);
      layer.classList.add("scene-out");
      layer.removeAttribute("tabindex");
      layer.setAttribute("aria-hidden","true");
      layer.inert = true;
      // Move live artwork so the disc keep their animation phase.
      const art = scenery.cloneNode(false);
      const style = getComputedStyle(scenery);
      art.style.background = style.background;
      art.style.top = style.top;
      art.style.maskImage = style.maskImage;
      const times = scenery.getAnimations({subtree:true}).map(a => a.currentTime);
      while (scenery.firstChild) art.append(scenery.firstChild);
      layer.append(art);
      shell.dataset.blending = "true";
      shell.append(layer);
      art.getAnimations({subtree:true}).forEach((a,i) => {
        if (times[i] != null) a.currentTime = times[i];
      });
      backdrop = layer;
    }

    function revealScene(scene, line, ms) {
      const layer = backdrop;
      const remaining = (line?.words?.find(w => w.at > ms + 30)?.at ?? line?.end ?? ms+800)-ms;
      const duration = Math.max(105, Math.min(reducedMotion.matches ? 185 : 285, remaining*.65));
      const target = scene === "book" && line?.text ? bookViewport : active;
      const options = { duration, easing:"cubic-bezier(.25,.62,.32,1)" };
      fade = layer.animate([{opacity:1},{opacity:0}],options);
      entrance = target.animate([{opacity:.48},{opacity:1}],{...options,duration:duration*.8});
      fade.onfinish = () => {
        if (backdrop === layer) clearBlend();
      };
    }

    function softenExit(line,index,scene,ms,moving) {
      const next = timeline[index+1];
      let opacity = 1;
      if (moving && line && next && !track?.reference) {
        const start = next.start - (next.text && !next.timed ? estimatedLead : 0);
        const left = start-ms;
        const span = Math.min(110,(next.start-line.start)*.2);
        if (left>0 && left<span && (!next.text || !line.text ||
            autoScene(next,selectScene(stageMode,next.ordinal,-1,enabledStyles)) !== scene)) {
          const t = 1-left/span;
          opacity = 1-.55*t*t*(3-2*t);
        }
      }
      const target = scene === "book" && line?.text ? bookViewport : active;
      if (leaving && (target !== leaving || opacity === 1)) {
        leaving.style.opacity = "";
        leaving = undefined;
      }
      if (opacity < 1) {
        target.style.opacity = opacity.toFixed(3);
        leaving = target;
      }
    }

    function showLyrics(playbackTime, moving, delta) {
      const ms = playbackTime + offset;
      const { index, position } = lyricPosition(timeline, ms);
      const line = timeline[index];
      // The word-timing end can be estimated. A lyric stays visible until the next cue.
      const inLine = Boolean(line?.text);
      const showRecord = Boolean(line?.instrumental && ms < line.end);
      let colorLine = line;
      if (!inLine && !colorLine?.text) {
        for (let cursor = index - 1; cursor >= 0; cursor--) {
          if (!timeline[cursor].text) continue;
          colorLine = timeline[cursor];
          break;
        }
      }
      const sceneTime = !inLine && colorLine?.text ? Math.min(ms, Math.max(colorLine.start, colorLine.end - 1)) : ms;
      const base = selectScene(stageMode, colorLine?.ordinal, track?.reference ? sceneTime - firstLyric : -1, enabledStyles);
      const scene = !track?.reference && drawKey && inLine && drawKey.startsWith(index + ":") ? shell.dataset.scene : autoScene(colorLine, base);
      if (!scene) {
        if (drawKey !== "styles-off") {
          clearBlend();
          if (leaving) { leaving.style.opacity = ""; leaving = undefined; }
          drawKey = "styles-off";
          startScene(null, index, null);
        }
        stylesEmpty.hidden = !timeline.length;
        return;
      }
      if (!stylesEmpty.hidden) stylesEmpty.hidden = true;
      const shared = effects.duet && inLine && ms < line.sharedUntil;
      const key = inLine ? `${index}:${scene}${shared ? ":shared" : ""}` : `${showRecord ? "instrumental" : "waiting"}:${scene}`;
      const cue = inLine ? wordCue(line, position, scene) : null;
      if (key !== drawKey) {
        const change = shell.dataset.scene !== scene || (shell.dataset.interlude === "true") !== showRecord;
        const blend = change && moving && drawKey && drawKey !== "styles-off" && !seekTarget && shell.animate;
        clearBlend();
        if (blend) prepareBlend();
        drawKey = key;
        startScene(inLine ? line : null, index, scene, showRecord, shared);
        if (blend) revealScene(scene,line,ms);
      } else if (!moving && backdrop) clearBlend();
      softenExit(line,index,scene,ms,moving);
      if (!inLine) return;
      const word = cue.index;
      if (scene === "line" || scene === "editorial") {
        const w = line.words[word];
        const start = w?.at ?? ms;
        const next = line.words[word+1]?.at ?? line.end;
        const end = w?.end > start ? Math.min(next,w.end) : next;
        const span = Math.max(1,end-start);
        if (scene === "editorial" && moving) glideRibbon(ms);
        if (word !== lastWord || !silk || (!moving && silk.duration && Player.isPlaying())) {
          const duration = !moving ? 0 : scene === "line"
            ? Math.min(reducedMotion.matches ? 135 : 185,span*.34)
            : Math.min(reducedMotion.matches ? 145 : 220, Math.max(50,(next-start)*.58));
          slideRibbon(wordNodes[word],ms,duration);
        }
        if (scene === "line") glideRibbon(ms,Math.max(0,Math.min(1,(cue.position-start)/span)));
      }
      if (word !== lastWord) {
        lastWord = word;
        lastPaint = -1;
        if (scene === "mono") paintMonochrome(line, word);
        else paintWord(line, index, word, scene, cue.position, moving);
      }
      if (scene === "line" || scene === "editorial") return;
      if (scene === "mono") {
        updateMonochromeMotion(line, word, cue.position, playbackTime, moving);
        return;
      }
      if (reflection) paintReflection(playbackTime);
      if (scene === "book") glideBook(delta);
      if (visual && scene !== "editorial" && !reflection && word >= 0 && (effects.kinetic || (effects.chorus && line.refrain && !reducedMotion.matches)) && scene !== "napas") {
        const w = line.words[word];
        const length = Math.max(1,(w.end ?? line.words[word+1]?.at ?? line.end)-w.at);
        const phase = Math.min(1,Math.max(0,(cue.position-w.at)/length));
        const accents = track?.accents;
        const attack = accents?.[lastAt(accents,w.at+85,"at")];
        const stress = attack && Math.abs(attack.at-w.at)<200 ? attack.strength : Math.min(1,length/850);
        const hook = effects.chorus && line.refrain;
        const pulse = (effects.kinetic ? .018 + .045*stress : 0) + (hook ? .028 : 0);
        const scale = 1 - pulse*(1-Math.sin(Math.PI*phase))*(scenes[scene]?.line ? .45 : 1);
        const value = scale.toFixed(3);
        if (visual.style.scale !== value) visual.style.scale = value;
      }
      if (wordNodes[word]) {
        const start = line.words[word].at;
        const span = (line.words[word].end ?? line.words[word + 1]?.at ?? line.end) - start;
        if (scene === "napas") {
          const phase = Math.max(0, Math.min(1, (cue.position - start) / Math.max(1, span)));
          const expansion = moving && !reducedMotion.matches ? Math.round(Math.sin(Math.PI * phase) * 45) : 0;
          if (expansion !== lastPaint) {
            lastPaint = expansion;
            wordNodes[word].style.setProperty("--breath", String(expansion / 1000));
          }
          return;
        }
        if (scene === "book") {
          const phase = Math.max(0,Math.min(1,(cue.position-start)/Math.max(1,span)));
          const value = Math.round(100*Math.min(1,.08+phase*1.38));
          if (value !== lastPaint) {
            lastPaint = value;
            wordNodes[word].style.setProperty("--pen",String(1-value/100));
          }
          return;
        }
      }
    }

    let displayedSecond = -1, displayedDuration = -1;
    function draw(now = performance.now()) {
      if ((Player.data?.item?.uri ?? "") !== track?.uri) void loadTrack();
      const duration = track?.duration || 0;
      const current = Math.max(0, Number(Player.getProgress()) || 0);
      const playing = Player.isPlaying();
      const playback = String(Boolean(playing));
      if (shell.dataset.playing !== playback) shell.dataset.playing = playback;
      let position = current;
      if (seekTarget) {
        const elapsed = Math.max(0, now - seekTarget.stamp);
        const expected = seekTarget.at + (playing ? elapsed : 0);
        if (Math.abs(expected - current) < 160 || elapsed > 900) seekTarget = null;
        else position = expected;
      }
      if (duration) position = Math.min(position, duration);
      const moving = playing && previousPosition !== null && position >= previousPosition - 30 && position - previousPosition < 260;
      previousPosition = position;
      const playState = playing ? "Pause" : "Play";
      if (playButton.getAttribute("aria-label") !== playState) {
        playButton.setAttribute("aria-label", playState);
        playButton.title = `${playState} (Space)`;
        playButton.textContent = playing ? "Ⅱ" : "▶";
        if (!playing) wakeControls();
      }
      if (seek.disabled !== !duration) seek.disabled = !duration;
      if (!pointerSeek) {
        const value = duration ? Math.round(position / duration * 1000) : 0;
        if (Number(seek.value) !== value) { seek.value = value; updateSeekFill(); }
      }
      const displayPosition = pointerSeek ? duration * Number(seek.value) / 1000 : position;
      const second = Math.floor(displayPosition / 1000);
      if (second !== displayedSecond || duration !== displayedDuration) {
        displayedSecond = second;
        displayedDuration = duration;
        const time = formatTime(displayPosition) + " / " + formatTime(duration);
        clock.textContent = time;
        seek.setAttribute("aria-valuetext", time);
      }
      const delta = Math.max(0, Math.min(48, now - lastFrame));
      lastFrame = now;
      showLyrics(position, moving, delta);
      return playing || (!bookViewport.hidden && bookScroll !== null && bookScroll !== bookTarget);
    }

    let nextPaint = 0;
    function tick(now) {
      if (closed || suspended || document.hidden || !dialog.open) return;
      if (now + 1 < nextPaint) {
        frame = requestAnimationFrame(tick);
        return;
      }
      nextPaint = (now - nextPaint > 16 ? now : nextPaint) + 1000 / 60;
      if (draw(now)) frame = requestAnimationFrame(tick);
      else pausedTick = setTimeout(() => tick(performance.now()), 500);
    }

    function wakePlayback() {
      if (closed || !dialog.open) return;
      clearTimeout(pausedTick);
      cancelAnimationFrame(frame);
      nextPaint = 0;
      if (!suspended && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function seekToInput() {
      const duration = track?.duration;
      if (!duration) return;
      const proportion = Number(seek.value) / 1000;
      const at = duration * proportion;
      seekTarget = { at, stamp: performance.now() };
      Player.seek(proportion);
      draw();
    }

    let nativeHandoff = false, suspended = false, nativeFrame = 0, stopHistory;
    const search = 'input[type="search"],[role="searchbox"],[data-testid="search-input"],.Root__globalNav input,.main-globalNav-searchContainer input,.main-topBar-searchBar input';
    const nativeMode = '[data-testid="fullscreen-mode-button"],[data-testid="video-player-fullscreen"],[data-testid="lyrics-button"],[data-testid="fullscreen-lyric"]';
    function yieldStage() {
      if (closed || !dialog.open) return;
      nativeHandoff = true;
      closeStage();
      cleanupStage();
    }
    function handleNativeAction(event) {
      if (closed) return;
      if (event.type === "keydown") {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" &&
            (!docked || shadow.fullscreenElement)) yieldStage();
        return;
      }
      if (event.target !== host && event.target?.closest?.(nativeMode)) yieldStage();
    }
    // Persistent Spotify panels must never suppress a newly opened stage.
    const existingPopups = new WeakSet();
    function visiblePopups() {
      return [...document.querySelectorAll('[role="menu"],[role="dialog"][aria-modal="true"],dialog[open],.main-globalNav-searchContainer [role="listbox"]')]
        .filter(el => {
          if (el.closest('[hidden],[aria-hidden="true"],[inert]')) return false;
          const box = el.getBoundingClientRect();
          if (!box.width || !box.height || box.bottom <= 0 || box.right <= 0 ||
              box.left >= innerWidth || box.top >= innerHeight) return false;
          const css = getComputedStyle(el);
          return css.visibility === "visible" && css.pointerEvents !== "none";
        });
    }
    function checkNativeUI() {
      nativeFrame = 0;
      if (closed || !dialog.open || !docked) return;
      if (!host.isConnected) { yieldStage(); return; }
      if (shadow.fullscreenElement === shell) return;
      const activeElement = document.activeElement;
      const hide = Boolean((document.fullscreenElement && document.fullscreenElement !== host &&
          document.fullscreenElement !== document.documentElement && document.fullscreenElement !== document.body) ||
        activeElement?.matches?.(search) || visiblePopups().some(el => !existingPopups.has(el)));
      if (hide===suspended) return;
      suspended=hide;
      host.toggleAttribute("data-suspended",hide);
      if (hide) {
        clearTimeout(pausedTick);
        cancelAnimationFrame(frame);
        clearBlend();
      } else {
        previousPosition=null;
        resizeStage();
        wakePlayback();
      }
    }
    function scheduleNativeCheck() {
      if (!closed && !nativeFrame) nativeFrame=requestAnimationFrame(checkNativeUI);
    }
    const nativeEvents = ["focusin","focusout","fullscreenchange","pointerup","keyup"];
    let nativeObserver;
    function watchNativeUI() {
      document.addEventListener?.("click",handleNativeAction,true);
      document.addEventListener?.("keydown",handleNativeAction,true);
      if (!docked || !document.addEventListener) return;
      for (const name of nativeEvents) document.addEventListener(name,scheduleNativeCheck,true);
      for (const el of visiblePopups()) existingPopups.add(el);
      const history = window.Spicetify?.Platform?.History;
      const originalPath = history?.location?.pathname;
      if (originalPath && typeof history.listen === "function") {
        stopHistory=history.listen(event=>{
          const path=event?.location?.pathname ?? event?.pathname ?? history.location?.pathname;
          if (path && path!==originalPath && !shadow.fullscreenElement) yieldStage();
        });
      }
      nativeObserver = new MutationObserver(scheduleNativeCheck);
      for (const node of new Set([document.body,host.parentElement,host.parentElement?.parentElement,
        document.querySelector(".Root__globalNav"),document.querySelector("#context-menu")])) {
        if (node) nativeObserver.observe(node,{childList:true,subtree:node.matches(".Root__globalNav,#context-menu")});
      }
      scheduleNativeCheck();
    }

    function closeStage() {
      if (!dialog.open) return;
      dialog.close();
    }

    async function fullScreen() {
      try {
        if (shadow.fullscreenElement === shell) await document.exitFullscreen();
        else await shell.requestFullscreen();
      } catch {
        notify("Full screen is unavailable in this Spotify window.");
      }
    }

    function showOffset() {
      offsetValue.textContent = `${offset > 0 ? "+" : ""}${offset} ms`;
    }

    function changeOffset(step) {
      offset = Math.max(-5000, Math.min(5000, offset + step));
      if (track?.uri) {
        try { localStorage.setItem(`${id}:offset:${track.uri}`, String(offset)); }
        catch { /* The adjustment still applies for this session. */ }
      }
      showOffset();
      draw();
    }

    button("close").addEventListener("click", closeStage);
    button("fullscreen").addEventListener("click", fullScreen);
    button("back").addEventListener("click", () => Player.back());
    button("next").addEventListener("click", () => Player.next());
    button("play").addEventListener("click", () => Player.togglePlay());
    button("delay").addEventListener("click", () => changeOffset(-50));
    button("advance").addEventListener("click", () => changeOffset(50));
    button("import").addEventListener("click", () => {
      fileTrack = track?.uri;
      file.click();
    });
    button("reset").addEventListener("click", () => {
      localFiles.delete(track.uri);
      try { localStorage.removeItem(`${id}:lrc:${track.uri}`); } catch { /* Storage can be blocked. */ }
      track = null;
      void loadTrack();
    });
    file.addEventListener("change", async () => {
      const selected = file.files?.[0];
      const uri = fileTrack;
      file.value = "";
      if (!selected || !uri) return;
      if (selected.size > 300000) {
        notify("Choose an LRC or TTML file under 300 KB.");
        return;
      }
      try {
        const text = await selected.text();
        if (closed) return;
        if (track?.uri !== uri) {
          notify("The track changed. Return to the original track and import again.");
          return;
        }
        const isXml = text.trimStart().startsWith("<");
        const raw = isXml ? parseTtml(text) : parseLrc(text);
        if (!makeTimeline(raw, track?.duration).length) {
          notify("No compatible timed lyrics found in this file.");
          return;
        }
        syncRequest?.abort();
        generation++;
        localFiles.set(uri, text);
        try {
          localStorage.setItem(`${id}:lrc:${uri}`, text);
          notify("Lyrics saved for this track.");
        } catch {
          notify("Lyrics loaded. Local storage is unavailable.");
        }
        button("reset").hidden = false;
        setSource(isXml ? "TTML" : "LRC", raw);
        draw();
      } catch {
        notify("Could not read the LRC or TTML file.");
      }
    });
    modeInput.addEventListener("change", () => {
      stageMode = modeInput.value;
      saveMode();
      drawKey = "";
      draw();
    });
    stylesButton.addEventListener("click", () => showStyles(stylesPanel.hidden));
    latinButton.addEventListener("click", () => {
      latinEnabled = !latinEnabled;
      try { localStorage.setItem(`${id}:latin`, String(latinEnabled)); } catch { /* Settings are optional. */ }
      void updateLatin();
    });
    button("close-styles").addEventListener("click", () => showStyles(false));
    for (const checkbox of styleCheckboxes) {
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) disabledStyles.delete(checkbox.value);
        else disabledStyles.add(checkbox.value);
        refreshStyles();
        try { localStorage.setItem(`${id}:disabled-scenes`, JSON.stringify([...disabledStyles])); }
        catch { /* The selection still applies for this session. */ }
        saveMode();
        drawKey = "";
        draw();
      });
    }
    function updateSeekFill() {
      seek.style.setProperty("--fill", Number(seek.value)/10 + "%");
    }
    seek.addEventListener("input", updateSeekFill);
    seek.addEventListener("pointerdown", () => { pointerSeek = true; });
    for (const event of ["pointerup", "pointercancel", "blur"]) {
      seek.addEventListener(event, () => { pointerSeek = false; });
    }
    seek.addEventListener("change", seekToInput);
    shell.addEventListener("pointermove", ({ clientX, clientY }) => {
      if (clientX === pointerX && clientY === pointerY) return;
      pointerX = clientX;
      pointerY = clientY;
      wakeControls();
    });
    shell.addEventListener("pointerdown", (event) => {
      if (!stylesPanel.hidden && !stylesPanel.contains(event.target) && !stylesButton.contains(event.target)) {
        showStyles(false, false);
      } else {
        wakeControls();
      }
    });
    dialog.addEventListener("fullscreenchange", () => {
      if (shadow.fullscreenElement === shell) shell.focus({ preventScroll: true });
      resizeStage();
      wakeControls();
    });
    shell.addEventListener("keydown", (event) => {
      wakeControls();
      if (event.key === "Escape") {
        if (!stylesPanel.hidden) {
          event.preventDefault();
          showStyles(false);
        } else if (docked && !shadow.fullscreenElement) {
          event.preventDefault();
          closeStage();
        }
        event.stopPropagation();
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (event.key.toLowerCase() === "f" && !event.target.matches("input, select")) {
        event.preventDefault();
        event.stopPropagation();
        void fullScreen();
      }
      if (event.code === "Space" && event.target === shell) {
        event.preventDefault();
        event.stopPropagation();
        Player.togglePlay();
      }
    });
    dialog.addEventListener("close", cleanupStage, { once: true });
    function cleanupStage() {
      if (closed) return;
      closed = true;
      clearBlend();
      syncRequest?.abort();
      cancelLatinConversion();
      latinModule?.releaseDictionary();
      clearTimeout(idleTimer);
      clearTimeout(topIdleTimer);
      clearTimeout(noticeTimer);
      clearTimeout(pausedTick);
      cancelAnimationFrame(frame);
      document.removeEventListener?.("visibilitychange", wakePlayback);
      nativeObserver?.disconnect();
      if (typeof stopHistory === "function") stopHistory();
      cancelAnimationFrame(nativeFrame);
      document.removeEventListener?.("click",handleNativeAction,true);
      document.removeEventListener?.("keydown",handleNativeAction,true);
      for (const name of nativeEvents) document.removeEventListener?.(name,scheduleNativeCheck,true);
      layoutObserver?.disconnect();
      stageObserver?.disconnect();
      window.removeEventListener("resize", resizeStage);
      Player.removeEventListener("songchange", loadTrack);
      Player.removeEventListener("onplaypause", wakePlayback);
      if (shadow.fullscreenElement === shell) void document.exitFullscreen().catch(() => {});
      host.remove();
      if (!nativeHandoff) opener?.focus?.({ preventScroll: true });
      onClose();
    }
    document.body.append(host);
    if (docked) {
      dialog.dataset.docked = "";
      layoutObserver = new ResizeObserver(resizeStage);
      updateDockedBounds();
      dialog.show();
    } else {
      dialog.showModal();
    }
    document.addEventListener?.("visibilitychange", wakePlayback);
    watchNativeUI();
    window.addEventListener("resize", resizeStage);
    stageObserver = new ResizeObserver(resizeLyrics);
    for (const element of [shell, topHud, bottomHud]) stageObserver.observe(element);
    resizeLyrics();
    shell.focus({ preventScroll: true });
    Player.addEventListener("songchange", loadTrack);
    Player.addEventListener("onplaypause", wakePlayback);
    tick(performance.now());
    return closeStage;
  }

  function initialize() {
    const api = window.Spicetify;
    if (!api?.Topbar?.Button || !api?.Playbar?.Button || !api?.Player?.getProgress || !api?.CosmosAsync?.get || !document.body) {
      setTimeout(initialize, 300);
      return;
    }
    const icon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M3 5h18v2H3zm0 5h12v2H3zm0 5h8v2H3zm14-5v7.1a2.5 2.5 0 1 0 2 2.45V13h3v-3z"/></svg>';
    let closeStage;
    function toggleStage(launcher, docked) {
      if (closeStage) {
        closeStage();
        return;
      }
      if (document.getElementById(id)) return;
      closeStage = createStage(api, { launcher, docked, onClose: () => {
        closeStage = null;
        playbarButton.active = false;
        playbarButton.element.setAttribute("aria-pressed", "false");
      } });
      playbarButton.active = true;
      playbarButton.element.setAttribute("aria-pressed", "true");
    }

    const playbarButton = new api.Playbar.Button("Lyric Stage", icon, (self) => toggleStage(self.element, true));
    playbarButton.element.setAttribute("aria-label", "Lyric Stage");
    playbarButton.element.setAttribute("aria-pressed", "false");
    let watchedParent;
    const barObserver = new MutationObserver(restorePlaybarButton);
    function restorePlaybarButton() {
      const button = playbarButton.element;
      if (button.isConnected && watchedParent && watchedParent === button.parentElement) return;
      const controls = document.querySelector(".main-nowPlayingBar-right > div") ??
        document.querySelector(".main-nowPlayingBar-extraControls");
      if (!button.isConnected) controls?.prepend(button);
      barObserver.disconnect?.();
      watchedParent = button.parentElement;
      if (!watchedParent) {
        barObserver.observe(document.body, {childList:true, subtree:true});
        return;
      }
      // Follow direct ancestors only, including replacement of the whole footer.
      for (let node = watchedParent; node; node = node.parentElement) {
        barObserver.observe(node, {childList:true});
      }
    }
    restorePlaybarButton();
    new api.Topbar.Button("Lyric Stage", icon, (self) => toggleStage(self.element, false));
  }

  initialize();
})();

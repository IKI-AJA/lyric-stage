const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const filename = path.join(__dirname, "panggung-lirik.js");
const original = fs.readFileSync(filename, "utf8");
const instrumented = original.replace(/  initialize\(\);\s*\}\)\(\);\s*$/, `
  globalThis.exposed = { parseLrc, makeTimeline, lastAt, formatTime, dockedInsets, fitStageText, selectScene, lyricPosition, wordCue, initialize };
})();`);
assert.notEqual(original, instrumented);

class Element {
  constructor() {
    this.attributes = new Map();
    this.children = new Map();
    this.events = new Map();
    const values = new Map();
    this.style = { getPropertyValue: (name) => values.get(name), setProperty: (name, value) => values.set(name, value) };
    this.offsetHeight = 36;
    this.offsetTop = 12;
    this.dataset = {};
    this.options = [];
  }
  querySelector(selector) {
    if (!this.children.has(selector)) this.children.set(selector, new Element());
    return this.children.get(selector);
  }
  querySelectorAll() { return []; }
  setAttribute(key, value) { this.attributes.set(key, value); }
  removeAttribute(key) { this.attributes.delete(key); }
  getAttribute(key) { return this.attributes.get(key); }
  addEventListener(event, callback) { this.events.set(event, callback); }
  focus() { document.activeElement = this; }
  replaceChildren() { this.children.clear(); }
  attachShadow() { return this.shadowRoot = new Element(); }
  show() { this.open = true; this.modal = false; }
  showModal() { this.open = true; this.modal = true; }
  close() { this.open = false; this.events.get("close")?.(); }
  remove() { host = null; }
}

let host;
let topbarButton;
let playbarButton;
let watchPlaybar;
const mountedControls = { prepend: (button) => { button.isConnected = true; } };
const main = { getBoundingClientRect: () => ({ top: 65, bottom: 689, left: 220, right: 1102 }) };
const bar = { getBoundingClientRect: () => ({ top: 668 }) };
const document = {
  body: { append: (element) => { host = element; } },
  getElementById: () => host,
  querySelector: (selector) => selector.includes("main-view") ? main : selector.includes("Bar-right") ? mountedControls : bar,
  createElement: () => new Element(),
};
class Button {
  constructor(label, icon, callback) {
    this.label = label;
    this.icon = icon;
    this.click = () => callback(this);
    this.element = new Element();
    this.element.closest = () => bar;
    this.element.getBoundingClientRect = () => ({ top: 686 });
  }
}
const playerEvents = new Map();
const sandbox = {
  document,
  window: { innerWidth: 1280, innerHeight: 720, addEventListener() {}, removeEventListener() {}, Spicetify: {
    Topbar: { Button: class extends Button { constructor(...args) { super(...args); topbarButton = this; } } },
    Playbar: { Button: class extends Button { constructor(...args) { super(...args); playbarButton = this; } } },
    Player: {
      getProgress: () => 0, getDuration: () => 0, isPlaying: () => false,
      addEventListener: (event, callback) => playerEvents.set(event, callback),
      removeEventListener: (event) => playerEvents.delete(event),
    },
    CosmosAsync: { get: async () => ({}) },
  } },
  ResizeObserver: class { disconnect() {} observe() {} },
  MutationObserver: class { constructor(callback) { watchPlaybar = callback; } observe() {} },
  matchMedia: () => ({ matches: false }),
  getComputedStyle: () => ({ fontSize: "65px" }),
  performance: { now: () => 0 }, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  setTimeout: () => 1, clearTimeout() {},
};
vm.runInNewContext(instrumented, sandbox, { filename });
const { parseLrc, makeTimeline, lastAt, formatTime, dockedInsets, fitStageText, selectScene, lyricPosition, wordCue, initialize } = sandbox.exposed;
const copy = (value) => JSON.parse(JSON.stringify(value));

initialize();
assert.equal(topbarButton.label, "Lyric Stage");
assert.equal(playbarButton.label, "Lyric Stage");
assert.equal(playbarButton.element.isConnected, true);
playbarButton.element.isConnected = false;
watchPlaybar();
assert.equal(playbarButton.element.isConnected, true);
assert.match(playbarButton.icon, /^<svg /);
assert.equal(playbarButton.element.getAttribute("aria-pressed"), "false");
playbarButton.click();
let dialog = host.shadowRoot.querySelector("dialog");
assert.ok(dialog.open && !dialog.modal);
assert.equal(dialog.style.inset, "65px 178px 52px 220px");
assert.equal(playbarButton.element.getAttribute("aria-pressed"), "true");
assert.equal(playerEvents.size, 2);
playbarButton.click();
assert.equal(host, null);
assert.equal(playbarButton.element.getAttribute("aria-pressed"), "false");
assert.equal(playerEvents.size, 0);
topbarButton.click();
dialog = host.shadowRoot.querySelector("dialog");
assert.ok(dialog.open && dialog.modal);
dialog.close();
assert.equal(host, null);
assert.equal(dockedInsets(null, null, { top: 686 }, 1280, 720), "0px 0px 42px 0px");
assert.equal(dockedInsets(null, null, null, 1280, 720), "0px 0px 96px 0px");
const wordVisual = { classList: new Set(["lyric", "word"]), style: {}, scrollWidth: 294, scrollHeight: 65 };
wordVisual.classList.contains = wordVisual.classList.has.bind(wordVisual.classList);
fitStageText(wordVisual, 236);
assert.equal(wordVisual.style.fontSize, "51px");
fitStageText(wordVisual, 305);
assert.equal(wordVisual.style.fontSize, "");
fitStageText(wordVisual, 305, 50);
assert.equal(wordVisual.style.fontSize, "46px");
const automatic = Array.from({ length: 13 }, (_, i) => selectScene("auto", i, -1));
assert.equal(new Set(automatic).size, 13);
assert.equal(selectScene("auto", 13, -1), automatic[0]);
assert.equal(selectScene("napas", 0, -1), "napas");
assert.equal(selectScene("stack", 0, 0, ["napas"]), "napas");
assert.equal(selectScene("auto", 2, 4750, []), null);
assert.deepEqual([0, 4750, 7900, 10750, 23150, 39750].map((ms) => selectScene("auto", 0, ms)),
  ["stack", "book", "mirror", "line", "echo", "mirror"]);
assert.equal(selectScene("rose", 7, 7900), "rose");
const timings = makeTimeline(parseLrc("[00:01.00]Malam sudah tiba\n[00:03.00]<00:03.00>Mulai <00:03.55>lagi<00:04.25>"), 5500);
assert.deepEqual(copy(lyricPosition(timings, 900)), { index: -1, position: 900 });
assert.deepEqual(copy(lyricPosition(timings, 950)), { index: 0, position: 1025 });
assert.equal(lyricPosition(timings, 2960).index, 0);
assert.deepEqual(copy(lyricPosition(timings, 3500)), { index: 1, position: 3500 });
assert.equal(lastAt(timings[1].words, 3500, "at"), 0);
assert.equal(lastAt(timings[1].words, 3550, "at"), 1);
const phrase = { start: 1000, timed: false, words: [{ at: 1000 }, { at: 1500 }, { at: 1575 }] };
for (const scene of ["word", "reverse", "line"]) {
  assert.equal(wordCue(phrase, 1379, scene).index, 0);
  assert.deepEqual(copy(wordCue(phrase, 1380, scene)), { index: 1, position: 1500 });
  assert.equal(wordCue(phrase, 1530, scene).index, 1);
  assert.equal(wordCue(phrase, 1544, scene).index, 2);
  assert.deepEqual(copy(wordCue({ ...phrase, timed: true }, 1380, scene)), { index: 0, position: 1380 });
}
assert.deepEqual(copy(wordCue(phrase, 1380, "book")), { index: 0, position: 1380 });

const raw = parseLrc([
  "[ar:Senja]",
  "[offset:100]",
  "[00:04.00]<00:04.00>Malam <00:04.65>turun <00:05.36>perlahan<00:06.30>",
  "[00:07.10][00:11.1]Lampu kota mulai menyala",
  "[00:09.50]",
  "[00:14]♪",
].join("\r\n"));
assert.equal(raw[0].start, 3900);
assert.equal(raw[0].end, 6200);
assert.equal(raw[0].text, "Malam turun perlahan");
assert.deepEqual(copy(raw[0].words), [{ text: "Malam", at: 3900 }, { text: "turun", at: 4550 }, { text: "perlahan", at: 5260 }]);
assert.deepEqual(copy(raw).slice(1).map(({ start }) => start), [7000, 11000, 9400, 13900]);
assert.equal(parseLrc("[00:04:20]Biru")[0].start, 4200);
assert.equal(parseLrc("[offset:-150]\n[00:01.00]Biru")[0].start, 1150);
assert.equal(parseLrc("[00:92.0]Invalid\nNo timing").length, 0);

const lines = makeTimeline(raw, 20000);
assert.equal(lastAt(lines, 3899, "start"), -1);
assert.equal(lastAt(lines, 3900, "start"), 0);
assert.equal(lastAt(lines[0].words, 4550, "at"), 1);
assert.equal(lastAt(lines[0].words, 5259, "at"), 1);
assert.equal(lines[0].timed, true);
assert.equal(lines[1].timed, false);
assert.equal(lines[1].words[0].at, 7000);
assert.ok(lines[1].words.at(-1).at < lines[1].end);
assert.equal(lines[2].start, 11000);
assert.equal(lines[2].ordinal, lines[1].ordinal + 1);
assert.equal(lines[3].instrumental, true);
assert.equal(lines[3].start, 14250);
assert.equal(lines[3].ordinal, lines[2].ordinal);
assert.equal(lines[3].end, 20000);

const sustained = makeTimeline(parseLrc("[00:01.00]Ku masih di sini\n[00:06.00]\n[00:13.00]Menunggumu"), 25000);
assert.equal(sustained.length, 2);
assert.equal(sustained[lyricPosition(sustained, 11000).index].text, "Ku masih di sini");
const musicalBreak = makeTimeline(parseLrc("[00:01.00]Di sisimu\n[00:08.00][Instrumental]\n[00:15.00]Hari ini"), 20000);
assert.equal(musicalBreak[lyricPosition(musicalBreak, 8250).index].text, "Di sisimu");
assert.equal(musicalBreak[lyricPosition(musicalBreak, 8500).index].instrumental, true);
assert.equal(makeTimeline(parseLrc("[00:01.00]Suara\n[00:02.00]♪\n[00:02.80]Hati"), 5000).length, 2);
assert.equal(makeTimeline(parseLrc("[00:01.00]Musik"), 5000)[0].text, "Musik");
assert.equal(makeTimeline(parseLrc("[00:01.00]Lirik\n[00:01.00]♪"), 5000)[0].text, "Lirik");
assert.equal(makeTimeline(parseLrc("[00:00.00]🎵"), 5000)[0].instrumental, true);
const extended = makeTimeline(parseLrc("[00:00.00]<00:00.00>Napas <00:10.00>panjang"), 15000);
assert.ok(extended[0].end > 10000);
assert.equal(makeTimeline(parseLrc("[00:09.00]\n[00:09.00]Jalan"), 12000)[0].text, "Jalan");
assert.equal(makeTimeline(parseLrc("[00:33.00]Jalan"), 12000).length, 0);
assert.equal(formatTime(61000), "1:01");
console.log("Passed: player button opens/closes a nonmodal stage, preserves player bounds and top-bar entry, restores button state, and retains LRC timing behavior.");

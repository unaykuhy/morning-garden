import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { initUI, updateUI, modalOpen } from '../game/js/ui.js';
import { bindInput } from '../game/js/input.js';
import { PLOTS } from '../game/js/render.js';
import { PLANTS } from '../game/js/plants.js';

// A deliberately small DOM shell exercises the shipped listener wiring and
// bubbling. It does not implement layout, CSS hit testing, shaders, or the GPU.
const noop = () => {};
const thumbnailContext = new Proxy({}, { get: () => noop });
const voidTags = new Set(['AREA', 'BASE', 'BR', 'COL', 'EMBED', 'HR', 'IMG', 'INPUT', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR']);
class Element {
  constructor(tagName = 'document', attributes = {}, parent = null) {
    this.tagName = tagName.toUpperCase();
    this.attributes = attributes;
    this.parentElement = parent;
    this.children = [];
    this.listeners = new Map();
    this.style = {};
    this.dataset = Object.fromEntries(Object.entries(attributes).filter(([key]) => key.startsWith('data-')).map(([key, value]) => [key.slice(5), value]));
    this.hidden = 'hidden' in attributes;
    this.classList = { toggle: (name, force) => {
      const names = new Set((this.attributes.class || '').split(/\s+/).filter(Boolean));
      const add = force ?? !names.has(name);
      if (add) names.add(name); else names.delete(name);
      this.attributes.class = [...names].join(' ');
      return add;
    } };
  }
  set innerHTML(html) {
    this.children = [];
    const stack = [this];
    for (const match of html.matchAll(/<\/?([\w-]+)\b([^>]*)>/g)) {
      if (match[0].startsWith('</')) { if (stack.length > 1) stack.pop(); continue; }
      const attributes = {};
      for (const attribute of match[2].matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        attributes[attribute[1]] = attribute[2] ?? attribute[3] ?? attribute[4] ?? '';
      }
      const parent = stack.at(-1), element = new Element(match[1], attributes, parent);
      parent.children.push(element);
      if (!voidTags.has(element.tagName) && !match[0].endsWith('/>')) stack.push(element);
    }
  }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text || ''; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(listener);
  }
  dispatch(type, options = {}) {
    const event = { target: this, repeat: false, shiftKey: false, preventDefault: noop, ...options };
    for (let current = this; current; current = current.parentElement) {
      event.currentTarget = current;
      for (const listener of current.listeners.get(type) || []) listener(event);
      current[`on${type}`]?.(event);
    }
  }
  click() { this.dispatch('click'); }
  getContext(type) { assert.equal(type, '2d'); return thumbnailContext; }
  querySelectorAll(selector) {
    const match = selector.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
    assert.ok(match, `Unsupported test selector: ${selector}`);
    const found = [];
    const visit = element => { for (const child of element.children) {
      if (match[1] in child.attributes && (match[2] === undefined || child.attributes[match[1]] === match[2])) found.push(child);
      visit(child);
    } };
    visit(this);
    return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  getElementById(id) { return this.querySelector(`[id="${id}"]`); }
}

const document = new Element();
const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
document.innerHTML = html.slice(html.indexOf('<body>'), html.indexOf('</body>') + 7);
const previousDocument = globalThis.document, previousWindow = globalThis.window;
globalThis.document = document;
globalThis.window = { addEventListener: noop };

try {
  const calls = [], checks = [];
  // Direct addEventListener callbacks receive a DOM event, which these actions
  // intentionally ignore. Preserve action arguments while omitting that event.
  const actions = Object.fromEntries(['tool', 'seed', 'buy', 'sell', 'order', 'endDay', 'mute', 'restart', 'wake', 'use', 'refill', 'compost', 'stall', 'move'].map(name => [name, (...args) => calls.push([name, ...args.filter(arg => !arg?.currentTarget)])]));
  initUI(actions);
  const canvas = document.getElementById('garden');
  canvas.getBoundingClientRect = () => ({ left: 18, top: 26, width: 640, height: 360 });
  const state = {
    day: 3, selected: 2, seed: 'lettuce', tool: 'water', weather: 'Sunny', coins: 126, earned: 164, water: 76, compost: 6, muted: false,
    order: { crop: 'tomato', quantity: 3, bonus: 30, customer: 'A neighbour', complete: false },
    seeds: Object.fromEntries(Object.keys(PLANTS).map(id => [id, 5])),
    harvest: Object.fromEntries(Object.keys(PLANTS).map(id => [id, 1])),
    beds: Array.from({ length: 12 }, () => ({ crop: 'tomato', age: 1, moisture: 65, fertility: 80 })),
    maya: { x: 600, y: 530, tx: 600, ty: 530, face: 1, moving: false }
  };
  bindInput(canvas, () => state, actions);
  updateUI(state);

  function expectAction(element, expected) {
    calls.length = 0;
    element.click();
    assert.deepEqual(calls, [expected]);
  }
  const seedButtons = document.querySelectorAll('[data-seed]');
  assert.equal(seedButtons.length, 6);
  for (const button of seedButtons) {
    expectAction(button.children.find(child => child.tagName === 'CANVAS'), ['seed', button.dataset.seed]);
  }
  const toolButtons = document.querySelectorAll('[data-tool]');
  assert.equal(toolButtons.length, 4);
  for (const button of toolButtons) {
    expectAction(button.children.find(child => child.tagName === 'SVG'), ['tool', button.dataset.tool]);
  }
  const buyButtons = document.querySelectorAll('[data-buy]');
  assert.equal(buyButtons.length, 6);
  for (const button of buyButtons) expectAction(button, ['buy', button.dataset.buy]);
  for (const [id, action] of [['end-day', 'endDay'], ['sell-button', 'sell'], ['order-button', 'order'], ['mute-button', 'mute']]) {
    expectAction(document.getElementById(id), [action]);
  }
  checks.push('All six seed and buy buttons, all four tool buttons, End Day, Sell all, Deliver, and mute dispatch their actual UI actions exactly once; icon clicks bubble to their button');

  // UI refreshes must retain the interactive nodes and their listeners.
  updateUI({ ...state, day: 4, seed: 'pumpkin', tool: 'shovel', coins: 140 });
  for (const button of [...seedButtons, ...toolButtons, ...buyButtons]) {
    const attribute = button.dataset.seed ? 'seed' : button.dataset.tool ? 'tool' : 'buy';
    assert.equal(document.querySelector(`[data-${attribute}="${button.dataset[attribute]}"]`), button);
    expectAction(button, [attribute, button.dataset[attribute]]);
  }
  expectAction(document.getElementById('end-day'), ['endDay']);
  checks.push('HUD updates preserve seed, buy, tool, and End Day listener wiring');

  function pointer(x, y, shiftKey = false) {
    calls.length = 0;
    canvas.dispatch('pointerdown', { clientX: 18 + x / 2, clientY: 26 + y / 2, shiftKey });
    return calls.filter(([name]) => name !== 'wake');
  }
  for (const [index, plot] of PLOTS.entries()) {
    assert.deepEqual(pointer(plot.x + 64, plot.y + 35, index === 8), [['use', index, index === 8]]);
  }
  assert.deepEqual(pointer(970, 503), [['refill']]);
  assert.deepEqual(pointer(240, 370), [['compost']]);
  assert.deepEqual(pointer(240, 220), [['stall']]);
  assert.deepEqual(pointer(310, 530), [['move', 310, 530]]);
  checks.push('Canvas pointers route all 12 beds, shift clearing, pond, compost, stall, and path correctly at a scaled viewport with an offset');

  const help = document.getElementById('help-button');
  calls.length = 0;
  help.click();
  assert.equal(modalOpen(), true);
  assert.deepEqual(calls, []);
  assert.deepEqual(pointer(PLOTS[0].x + 64, PLOTS[0].y + 35), []);
  document.getElementById('close-help').click();
  assert.equal(modalOpen(), false);
  assert.deepEqual(pointer(PLOTS[0].x + 64, PLOTS[0].y + 35), [['use', 0, false]]);
  help.click();
  document.getElementById('modal').click();
  assert.equal(modalOpen(), true, 'Clicks inside help must not close it');
  document.getElementById('modal-shade').click();
  assert.equal(modalOpen(), false);
  help.click();
  document.dispatch('keydown', { key: 'Escape' });
  assert.equal(modalOpen(), false);
  checks.push('Help opens and closes through its button, backdrop, and Escape; the open modal blocks garden actions');

  // Run the real main loop with captured scheduling and an artificial renderer
  // cost. This checks task yielding without claiming to measure a real GPU.
  const mainURL = new URL('../game/js/main.js', import.meta.url);
  const mainSource = readFileSync(mainURL, 'utf8');
  const imports = {};
  for (const match of mainSource.matchAll(/^import \{[^}]+\} from '([^']+)';$/gm)) {
    Object.assign(imports, await import(new URL(match[1], mainURL)));
  }
  const animationFrames = [], timers = [], trace = [], storage = new Map();
  let clockNow = 0, renderCost = 2;
  const sandbox = {
    ...imports,
    GardenAudio: class { start() {} play() {} tick() {} },
    initUI: noop, updateUI: () => trace.push('ui'), toast: noop, dayBanner: noop,
    modalOpen: () => false, bindInput: () => ({ update: noop }),
    render: () => { trace.push('render'); clockNow += renderCost; return { x: 600, y: 530 }; },
    document: { getElementById: () => ({ style: {} }) }, window: {},
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    performance: { now: () => clockNow }, innerWidth: 1280, innerHeight: 720,
    addEventListener: noop,
    requestAnimationFrame: callback => animationFrames.push(callback),
    setTimeout: (callback, delay) => { timers.push({ callback, delay }); return timers.length; }
  };
  vm.createContext(sandbox);
  vm.runInContext(mainSource.replace(/^import .*?;\n/gm, '') + '\nglobalThis.testActions = actions;', sandbox, { filename: 'main.js' });
  assert.equal(animationFrames.length, 1);
  trace.length = 0;
  animationFrames.shift()(clockNow);
  assert.deepEqual(trace, ['ui', 'render'], 'Dirty HUD state must update before rendering');
  assert.equal(animationFrames.length, 0, 'The next animation frame must wait for an intervening timer task');
  assert.equal(timers.length, 1);
  const cheapFrameTimer = timers.shift();
  assert.ok(cheapFrameTimer.delay >= 30, 'Cheap frames must leave time before the next redraw');
  sandbox.testActions.seed('carrot');
  assert.equal(sandbox.window.morningGarden.snapshot().seed, 'carrot', 'Actions must respond while the renderer is between frames');
  assert.equal(sandbox.window.morningGarden.snapshot().tool, 'seeds');
  assert.equal(animationFrames.length, 0);
  clockNow += cheapFrameTimer.delay;
  cheapFrameTimer.callback();
  assert.equal(animationFrames.length, 1);
  trace.length = 0;
  renderCost = 80;
  animationFrames.shift()(clockNow);
  assert.deepEqual(trace, ['ui', 'render'], 'A HUD action must be reflected before an expensive redraw');
  assert.equal(animationFrames.length, 0);
  assert.equal(timers.length, 1);
  assert.ok(timers[0].delay > 0 && timers[0].delay <= 50, 'A slow render must still yield through a bounded idle window');
  checks.push('The shipped main loop updates dirty HUD state before drawing, accepts actions between frames, and schedules its next animation frame only after a timer task for both cheap and simulated slow renders');

  console.log(JSON.stringify({ result: 'PASS', checks, browserHitTesting: false, gpuRendering: false, note: 'Minimal DOM listener and input-routing coverage only; real browser pointer delivery and responsiveness remain separate checks.' }, null, 2));
} finally {
  globalThis.document = previousDocument;
  globalThis.window = previousWindow;
}

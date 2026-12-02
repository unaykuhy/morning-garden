// Original canvas illustration: the camera stays fixed on Maya's little garden.
export const PLOTS = Array.from({ length: 12 }, (_, i) => ({ x: 341 + (i % 4) * 148, y: 239 + Math.floor(i / 4) * 91, w: 128, h: 70 }));
const DAYS = { lettuce: 1, carrot: 2, tomato: 2, strawberry: 3, pumpkin: 3, sunflower: 3 };
const TAU = Math.PI * 2;
let backdrop;

export function plotAt(x, y) {
  return PLOTS.findIndex(p => x >= p.x && x <= p.x + p.w && y >= p.y - 12 && y <= p.y + p.h);
}

function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function round(c, x, y, w, h, r, fill, stroke) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.stroke(); }
}
function ellipse(c, x, y, rx, ry, fill, rot = 0, stroke) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.stroke(); }
}
function line(c, x1, y1, x2, y2, color, width = 1) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function leaf(c, x, y, angle, length, width, light = false) {
  c.save(); c.translate(x, y); c.rotate(angle);
  const g = c.createLinearGradient(0, 0, 0, -length);
  g.addColorStop(0, '#326231'); g.addColorStop(.55, light ? '#92BD59' : '#5A963F'); g.addColorStop(1, light ? '#B2D174' : '#86B956');
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-width, -length * .3, -width * .7, -length * .8, 0, -length); c.bezierCurveTo(width * .8, -length * .8, width, -length * .2, 0, 0); c.fillStyle = g; c.fill();
  line(c, 0, -2, 0, -length + 3, '#C2DB82A0', .8);
  c.restore();
}
function flower(c, x, y, radius = 4, color = '#FFF2D1') {
  for (let i = 0; i < 5; i++) ellipse(c, x + Math.cos(i * TAU / 5) * radius * .65, y + Math.sin(i * TAU / 5) * radius * .65, radius * .55, radius * .38, color, i * TAU / 5);
  ellipse(c, x, y, radius * .35, radius * .35, '#E4AD39');
}
function stone(c, x, y, s, rot = 0) {
  ellipse(c, x + 1, y + 2, s, s * .54, '#6F78483B', rot);
  ellipse(c, x, y, s, s * .55, '#C8C8A6', rot, '#A3AB84');
  line(c, x - s * .45, y - 1, x + s * .4, y - s * .2, '#E9E3C2', 1);
}
function wood(c, x, y, w, h, dark = false) {
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, dark ? '#9C6A3E' : '#D0A064'); g.addColorStop(.5, dark ? '#805331' : '#BA8751'); g.addColorStop(1, dark ? '#6D462D' : '#A16E42');
  round(c, x, y, w, h, 2, g, '#795638');
  line(c, x + 3, y + 3, x + w - 3, y + 3, '#F0C48677');
  line(c, x + 5, y + h - 4, x + w - 6, y + h - 5, '#71472777');
  if (w > 25) ellipse(c, x + w * .7, y + h * .57, Math.min(8, w / 8), 1.5, null, 0, '#855B3666');
}
function label(c, text, x, y, width = 82) {
  c.save(); c.shadowColor = '#314B3430'; c.shadowBlur = 5; c.shadowOffsetY = 2;
  round(c, x - width / 2, y - 12, width, 22, 7, '#FFF6E0F2', '#DBCFA9'); c.shadowColor = 'transparent';
  c.font = '600 10px Trebuchet MS, sans-serif'; c.fillStyle = '#536840'; c.textAlign = 'center'; c.fillText(text, x, y + 2); c.restore();
}

function shrub(c, x, y, size, seed = 1) {
  const r = random(seed);
  ellipse(c, x + 3, y + 8, size * 1.05, size * .48, '#426B3B30');
  for (let i = 0; i < 17; i++) {
    const a = r() * TAU, d = r() * size * .6;
    ellipse(c, x + Math.cos(a) * d, y + Math.sin(a) * d * .4 - r() * size * .35, size * (.18 + r() * .2), size * (.15 + r() * .14), ['#4A7C3A', '#5B8C42', '#6C9A49', '#83AC55'][Math.floor(r() * 4)], a * .2);
  }
  for (let i = 0; i < 8; i++) leaf(c, x + (r() - .5) * size * 1.4, y - r() * size * .45, r() - .5, 7, 3, true);
}

function fence(c) {
  ellipse(c, 622, 182, 440, 18, '#47623324');
  for (const y of [155, 174]) wood(c, 180, y, 867, 9);
  for (let x = 190; x <= 1040; x += 48) {
    c.beginPath(); c.moveTo(x - 6, 184); c.lineTo(x - 6, 141); c.lineTo(x, 133); c.lineTo(x + 6, 141); c.lineTo(x + 6, 184); c.closePath(); c.fillStyle = '#C7985E'; c.fill(); c.strokeStyle = '#946B40'; c.stroke();
    line(c, x - 3, 144, x - 3, 180, '#E8BA7A', 1.4);
    ellipse(c, x + 2, 159, 1.3, 1.3, '#705335'); ellipse(c, x + 2, 178, 1.3, 1.3, '#705335');
  }
  wood(c, 515, 153, 167, 34);
  c.save(); c.font = '700 14px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#FFF0C4'; c.fillText("MAYA’S PATCH", 598, 175); c.restore();
}

function seedStall(c) {
  ellipse(c, 247, 248, 62, 13, '#35582D33');
  wood(c, 198, 171, 7, 77); wood(c, 291, 171, 7, 77);
  wood(c, 190, 218, 116, 34); wood(c, 195, 214, 106, 11);
  for (let i = 0; i < 5; i++) {
    const x = 204 + i * 18;
    round(c, x, 202 + i % 2 * 3, 14, 18, 1, i % 2 ? '#F1D68F' : '#FAE9BF', '#AD9D69');
    leaf(c, x + 7, 215, -.45, 9, 3); leaf(c, x + 7, 215, .45, 8, 3, true);
  }
  c.beginPath(); c.moveTo(183, 177); c.lineTo(205, 147); c.lineTo(287, 147); c.lineTo(313, 177); c.closePath(); c.fillStyle = '#E3C78D'; c.fill(); c.strokeStyle = '#92734C'; c.stroke();
  c.save(); c.beginPath(); c.moveTo(183, 177); c.lineTo(205, 147); c.lineTo(287, 147); c.lineTo(313, 177); c.closePath(); c.clip();
  for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#547E52' : '#F4E3B6'; c.fillRect(182 + i * 19, 144, 19, 37); }
  c.restore();
  for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(183 + i * 18.5, 177); c.lineTo(201.5 + i * 18.5, 177); c.quadraticCurveTo(193 + i * 18.5, 190, 183 + i * 18.5, 177); c.fillStyle = i % 2 ? '#4F774D' : '#EFD9A8'; c.fill(); }
  wood(c, 209, 230, 78, 18, true);
  c.font = 'bold 10px Trebuchet MS'; c.fillStyle = '#FFEEBF'; c.textAlign = 'center'; c.fillText('SEED & SPROUT', 248, 243);
}

function compostBin(c) {
  ellipse(c, 233, 397, 43, 11, '#35582D33');
  c.beginPath(); c.moveTo(198, 347); c.lineTo(258, 347); c.lineTo(271, 356); c.lineTo(271, 391); c.lineTo(258, 399); c.lineTo(198, 390); c.closePath(); c.fillStyle = '#775132'; c.fill();
  for (let i = 0; i < 4; i++) { wood(c, 198, 353 + i * 10, 60, 8, true); c.beginPath(); c.moveTo(260, 353 + i * 10); c.lineTo(271, 357 + i * 10); c.lineTo(271, 364 + i * 10); c.lineTo(260, 361 + i * 10); c.closePath(); c.fillStyle = '#65432B'; c.fill(); }
  ellipse(c, 229, 349, 28, 8, '#403C28');
  for (let i = 0; i < 11; i++) { const a = i * 2.4; leaf(c, 229 + Math.cos(a) * 19, 350 + Math.sin(a) * 5, a, 10, 4, i % 2 === 0); }
  wood(c, 202, 347, 57, 4); wood(c, 199, 351, 5, 43); wood(c, 253, 351, 5, 47);
  c.fillStyle = '#E9D4A2'; c.font = 'bold 12px Trebuchet MS'; c.textAlign = 'center'; c.fillText('♻', 229, 379);
  label(c, 'COMPOST · CLICK', 234, 418, 107);
  c.font = '10px Trebuchet MS'; c.fillStyle = '#526A3C'; c.fillText('Restore the soil', 234, 437);
}

function scarecrow(c) {
  ellipse(c, 975, 334, 25, 7, '#385A3235');
  wood(c, 971, 254, 7, 77, true);
  c.save(); c.translate(975, 272); c.rotate(-.08); wood(c, -37, -3, 74, 6); c.restore();
  c.beginPath(); c.moveTo(957, 265); c.lineTo(943, 278); c.lineTo(951, 284); c.lineTo(962, 277); c.lineTo(960, 303); c.quadraticCurveTo(976, 311, 990, 301); c.lineTo(988, 277); c.lineTo(1002, 282); c.lineTo(1008, 273); c.lineTo(990, 264); c.closePath(); c.fillStyle = '#C97D5C'; c.fill(); c.strokeStyle = '#925C43'; c.stroke();
  for (let x = 963; x < 991; x += 8) line(c, x, 268, x - 1, 300, '#E3A27A', 2);
  for (const y of [274, 286, 298]) line(c, 962, y, 989, y - 1, '#8B584444', 2);
  for (let i = 0; i < 4; i++) { line(c, 946, 280, 939 - i * 3, 284 + i * 2, '#E6C779', 1); line(c, 1005, 279, 1010 + i * 3, 281 + i * 2, '#E6C779', 1); }
  ellipse(c, 975, 253, 12, 13, '#E3BC85');
  c.beginPath(); c.moveTo(970, 269); c.lineTo(977, 274); c.lineTo(984, 267); c.fillStyle = '#587D62'; c.fill();
  ellipse(c, 975, 244, 24, 6, '#D5AE61', -.05, '#AA8542');
  round(c, 962, 228, 26, 18, 8, '#DDB967', '#A88848'); line(c, 963, 241, 987, 241, '#788756', 4);
  ellipse(c, 970, 252, 1.3, 1.8, '#5B4D35'); ellipse(c, 980, 252, 1.3, 1.8, '#5B4D35');
  c.beginPath(); c.arc(975, 255, 5, .3, Math.PI - .3); c.strokeStyle = '#936F45'; c.lineWidth = 1; c.stroke();
  flower(c, 988, 240, 4, '#EED994');
}

function pond(c) {
  ellipse(c, 970, 503, 78, 37, '#647D3E44', -.1);
  c.beginPath(); c.moveTo(900, 489); c.bezierCurveTo(906, 461, 941, 452, 970, 459); c.bezierCurveTo(1004, 442, 1043, 468, 1045, 492); c.bezierCurveTo(1054, 520, 1007, 539, 975, 533); c.bezierCurveTo(933, 541, 897, 518, 900, 489); c.closePath();
  const g = c.createLinearGradient(0, 458, 0, 535); g.addColorStop(0, '#4C9291'); g.addColorStop(.5, '#6BB4AE'); g.addColorStop(1, '#92C9BC'); c.fillStyle = g; c.fill(); c.strokeStyle = '#B8B78A'; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#688D67'; c.lineWidth = 1.5; c.stroke();
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; stone(c, 973 + Math.cos(a) * 70, 495 + Math.sin(a) * 35, 5 + i % 3, a); }
  for (const [x, y] of [[929, 487], [985, 515], [1009, 478]]) {
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, 10, .25, TAU - .25); c.closePath(); c.fillStyle = '#63964D'; c.fill(); c.strokeStyle = '#4F8348'; c.stroke(); line(c, x, y, x + 7, y - 4, '#A6BE70');
  }
  flower(c, 985, 511, 6, '#F2C7C4');
  for (const x of [904, 910, 1030, 1037]) { line(c, x, 487, x - 3, 456 - (x % 7), '#5C834A', 2); leaf(c, x, 481, -.7, 20, 4); leaf(c, x, 482, .7, 18, 3); ellipse(c, x - 3, 455 - x % 7, 2.5, 7, '#8A653D'); }
  label(c, 'CLICK TO REFILL', 971, 551, 119);
}

function makeBackdrop() {
  const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(642, 330, 30, 640, 340, 790); g.addColorStop(0, '#A2C576'); g.addColorStop(.65, '#8AB661'); g.addColorStop(1, '#6E9B52'); c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
  const r = random(34467437);
  for (let i = 0; i < 3300; i++) {
    const x = r() * 1280, y = r() * 720, s = 1 + r() * 3;
    c.globalAlpha = .13 + r() * .18; c.strokeStyle = i % 3 ? '#527F3C' : '#DAE4A1'; c.lineWidth = .8; c.beginPath(); c.moveTo(x, y); c.lineTo(x - s * .4, y - s); c.moveTo(x, y); c.lineTo(x + s * .5, y - s * 1.3); c.stroke();
  }
  c.globalAlpha = 1;
  for (let x = 170; x < 1100; x += 42) shrub(c, x, 126 + Math.sin(x) * 8, 27 + x % 12, x);
  fence(c);
  // The warm path joins every bed. Fine irregular pebbles keep it tactile.
  c.save(); c.shadowColor = '#5C6B3A25'; c.shadowBlur = 13;
  round(c, 315, 213, 609, 307, 30, '#CBB580'); c.restore();
  round(c, 319, 217, 601, 299, 27, '#DBC48F');
  for (let i = 0; i < 790; i++) { const x = 322 + r() * 594, y = 221 + r() * 292; ellipse(c, x, y, .5 + r() * 1.5, .4 + r() * .8, i % 3 ? '#BA9C6455' : '#F7E2AE88'); }
  for (let i = 0; i < 18; i++) stone(c, 332 + i * 33, 519 + Math.sin(i * 2) * 3, 3 + i % 3, i);
  for (let i = 0; i < 8; i++) { stone(c, 312 + Math.sin(i) * 3, 233 + i * 37, 4, i); stone(c, 926 + Math.sin(i) * 2, 232 + i * 36, 4, i); }
  // Rounded stepping stones toward Maya's cottage gate and pond.
  [[279, 282, 13], [295, 308, 12], [303, 338, 11], [297, 459, 13], [279, 487, 13], [301, 517, 14], [341, 540, 14], [383, 547, 14], [866, 539, 13], [906, 539, 12]].forEach(([x, y, s], i) => stone(c, x, y, s, i * .3));
  seedStall(c); compostBin(c); scarecrow(c); pond(c);
  for (const [x, y, s, seed] of [[193, 280, 24, 44], [1037, 206, 23, 4], [1028, 362, 30, 5], [193, 474, 31, 7], [202, 535, 27, 9], [801, 550, 14, 10], [991, 397, 17, 11]]) shrub(c, x, y, s, seed);
  for (let i = 0; i < 58; i++) {
    const edge = i % 4, x = edge === 0 ? 180 + r() * 115 : edge === 1 ? 945 + r() * 90 : 312 + r() * 595, y = edge === 0 || edge === 1 ? 275 + r() * 275 : edge === 2 ? 194 + r() * 18 : 536 + r() * 19;
    line(c, x, y + 4, x + 1, y - 5, '#699749', .9); flower(c, x + 1, y - 5, 2 + r() * 2, ['#F6EAC3', '#F0C578', '#E4AF9A', '#DADEB0'][i % 4]);
  }
  // Small original still-life details: garden twine, spare terracotta pots and a basket.
  for (let i = 0; i < 3; i++) {
    const x = 207 + i * 20, y = 282 + (i % 2) * 8;
    c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.lineTo(x + 5, y + 12); c.lineTo(x - 5, y + 12); c.closePath(); c.fillStyle = '#BB7951'; c.fill(); ellipse(c, x, y, 8, 3, '#D79B6D', 0, '#A96F49'); ellipse(c, x, y, 6, 1.9, '#624A30');
    leaf(c, x, y, -.45, 12, 4); leaf(c, x, y, .5, 10, 4, true);
  }
  return canvas;
}

function strawberry(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(-6, -4); c.bezierCurveTo(-10, 0, -3, 10, 0, 11); c.bezierCurveTo(4, 9, 11, 0, 6, -4); c.quadraticCurveTo(0, -8, -6, -4); c.fillStyle = '#D85443'; c.fill(); c.strokeStyle = '#B93C35'; c.lineWidth = .6; c.stroke();
  for (let i = 0; i < 7; i++) ellipse(c, (i % 3 - 1) * 3, Math.floor(i / 3) * 4 - 1, .6, .8, '#F8D37A');
  leaf(c, 0, -3, -1.1, 6, 2); leaf(c, 0, -3, 1.1, 6, 2); leaf(c, 0, -3, 0, 6, 2); c.restore();
}

// Stage is 0 (sprout), 1 (growing), or 2 (mature). Used by both the scene and UI icons.
export function drawCrop(c, type, x, y, stage = 2, scale = 1, time = 0) {
  c.save(); c.translate(x, y); c.scale(scale, scale); c.lineCap = 'round';
  const sway = Math.sin(time * 1.6 + x * .04) * .025;
  c.rotate(sway);
  if (stage === 0) {
    line(c, 0, 1, 0, -12, '#5D863C', 2);
    leaf(c, 0, -5, -.8, 13, 5, true); leaf(c, 0, -7, .8, 14, 5);
    ellipse(c, 0, 3, 6, 2, '#A07F4A66');
    if (type === 'carrot') { leaf(c, 0, -5, -.25, 18, 2, true); leaf(c, 0, -5, .3, 17, 2); }
    c.restore(); return;
  }
  const mature = stage === 2;
  if (type === 'lettuce') {
    const colors = ['#5F943E', '#73A747', '#8FBA5A', '#AACB72', '#BED885'];
    for (let ring = 0; ring < 3; ring++) {
      const count = 8 - ring * 2, rad = (mature ? 13 : 9) - ring * 4;
      for (let i = 0; i < count; i++) {
        const a = i * TAU / count + ring * .5;
        c.save(); c.translate(Math.cos(a) * rad, Math.sin(a) * rad * .45 - 5 - ring * 4); c.rotate(a * .4);
        c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-14, 6, -16, -7, -9, -10); c.bezierCurveTo(-4, -17, 3, -12, 6, -13); c.bezierCurveTo(15, -13, 15, 2, 0, 8); c.fillStyle = colors[Math.min(4, ring + i % 2)]; c.fill(); c.strokeStyle = '#D4E8A069'; c.lineWidth = .8; c.stroke(); line(c, 0, 6, 0, -8, '#D4E8A07A', .7); c.restore();
      }
    }
  } else if (type === 'carrot') {
    if (mature) {
      const g = c.createLinearGradient(-6, 0, 5, 7); g.addColorStop(0, '#E99336'); g.addColorStop(.5, '#F6B04D'); g.addColorStop(1, '#C76D29');
      c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(0, -7, 8, 0); c.lineTo(2, 14); c.quadraticCurveTo(-2, 17, -3, 10); c.closePath(); c.fillStyle = g; c.fill(); line(c, -4, 3, 1, 4, '#BF6B2C', .8); line(c, 0, 8, 3, 8, '#C6772F', .8);
    }
    for (let i = 0; i < 7; i++) { const a = (i - 3) * .25; line(c, 0, 0, Math.sin(a) * 28, -23 - i % 3 * 5, '#58873A', 1.3); for (let j = 1; j < 4; j++) { const px = Math.sin(a) * 28 * j / 4, py = -(23 + i % 3 * 5) * j / 4; leaf(c, px, py, a - .7, 9, 2.5, i % 2 === 0); leaf(c, px, py, a + .8, 8, 2.5); } }
  } else if (type === 'tomato') {
    wood(c, -1.5, -54, 3, 58, true); line(c, 0, 0, -4, -47, '#437D3A', 3);
    for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1, py = -8 - i * 7; line(c, -2, py, side * 18, py - 8, '#56893C', 1.5); leaf(c, side * 13, py - 5, side * .9, 17, 7, i % 2 === 0); }
    for (const [px, py, size] of [[-16, -25, 9], [14, -14, 10], [13, -39, 8], [-9, -45, 7]]) {
      if (mature) { const g = c.createRadialGradient(px - 3, py - 3, 1, px, py, size); g.addColorStop(0, '#F58C5B'); g.addColorStop(.4, '#E56545'); g.addColorStop(1, '#B94332'); ellipse(c, px, py, size, size * .92, g); leaf(c, px, py - size + 2, -1, 6, 2); leaf(c, px, py - size + 2, 1, 6, 2); ellipse(c, px - 3, py - 3, 2, 2.6, '#FFC29199'); }
      else flower(c, px, py, 3.5, '#F5CF65');
    }
    line(c, -4, -26, 3, -26, '#D4C28B', 1);
  } else if (type === 'strawberry') {
    for (let i = 0; i < 8; i++) { const a = (i - 3.5) * .55; line(c, 0, 0, Math.sin(a) * 20, -10 - Math.cos(a) * 13, '#56833B', 1.4); leaf(c, Math.sin(a) * 19, -9 - Math.cos(a) * 12, a, 15, 9, i % 2 === 0); }
    if (mature) { strawberry(c, -15, -5, .9); strawberry(c, 12, -9, 1); strawberry(c, 0, -17, .8); }
    else { flower(c, -14, -11, 5); flower(c, 12, -17, 4); }
  } else if (type === 'pumpkin') {
    c.beginPath(); c.moveTo(-25, 2); c.bezierCurveTo(-18, -12, 12, 3, 29, -9); c.strokeStyle = '#4F8138'; c.lineWidth = 2.5; c.stroke();
    leaf(c, -12, -3, -.8, mature ? 28 : 22, 15, true); leaf(c, 16, -5, .8, mature ? 28 : 24, 16); leaf(c, -23, -1, -1.5, 19, 10);
    if (mature) {
      const g = c.createLinearGradient(-20, -20, 16, 8); g.addColorStop(0, '#FFD06B'); g.addColorStop(.45, '#E9A144'); g.addColorStop(1, '#BD732E');
      ellipse(c, 2, -8, 24, 19, g, 0, '#BB792F');
      for (const px of [-10, -1, 9]) { c.beginPath(); c.ellipse(px + 2, -8, 9, 18, 0, -1.3, 1.3); c.strokeStyle = '#BC772B88'; c.lineWidth = 1.4; c.stroke(); }
      line(c, 2, -25, 5, -33, '#648042', 4); line(c, 5, -33, 9, -34, '#648042', 2); ellipse(c, -9, -17, 4, 2, '#FFE39B77', -.6);
    } else flower(c, 6, -12, 8, '#EEC564');
  } else if (type === 'sunflower') {
    const h = mature ? 67 : 39;
    line(c, 0, 2, -2, -h, '#5C863A', 3);
    leaf(c, 0, -12, -1, 26, 10, true); leaf(c, -1, -25, .9, 29, 10); leaf(c, -2, -38, -.65, 19, 8, true);
    if (mature) {
      for (let i = 0; i < 15; i++) { const a = i * TAU / 15; ellipse(c, -2 + Math.cos(a) * 13, -h + Math.sin(a) * 13, 10, 4.2, i % 2 ? '#F4C04F' : '#FFD773', a); }
      const g = c.createRadialGradient(-5, -h - 3, 1, -2, -h, 10); g.addColorStop(0, '#926032'); g.addColorStop(1, '#674A2F'); ellipse(c, -2, -h, 10, 10, g);
      for (let i = 0; i < 24; i++) { const a = i * 2.4, d = Math.sqrt(i) * 1.6; ellipse(c, -2 + Math.cos(a) * d, -h + Math.sin(a) * d, .6, .7, '#DBB66C'); }
    } else { ellipse(c, -2, -h, 7, 9, '#699341'); leaf(c, -2, -h + 5, -.5, 12, 5, true); }
  }
  c.restore();
}

function drawBed(c, bed, i, state, time) {
  const p = PLOTS[i], wet = bed.moisture > 35;
  c.save();
  ellipse(c, p.x + 66, p.y + 67, 65, 10, '#68603538');
  round(c, p.x - 2, p.y + 3, p.w + 4, p.h + 2, 12, '#986B42', '#8C6039');
  const g = c.createLinearGradient(0, p.y, 0, p.y + p.h); g.addColorStop(0, wet ? '#715033' : '#8B603B'); g.addColorStop(1, wet ? '#61452E' : '#795231');
  round(c, p.x, p.y, p.w, p.h, 11, g, '#A57B4A');
  const r = random(2700 + i);
  for (let row = 0; row < 4; row++) { c.beginPath(); c.moveTo(p.x + 8, p.y + 12 + row * 14); c.quadraticCurveTo(p.x + 64, p.y + 8 + row * 14, p.x + 119, p.y + 12 + row * 14); c.strokeStyle = '#422F2228'; c.lineWidth = 3; c.stroke(); c.strokeStyle = '#BB8A4E25'; c.lineWidth = .7; c.stroke(); }
  for (let j = 0; j < 92; j++) { const x = p.x + 5 + r() * 117, y = p.y + 5 + r() * 58; ellipse(c, x, y, .5 + r() * 1.4, .35 + r() * .65, j % 4 ? '#C7996240' : '#3C2E2340'); }
  if (state.selected === i) { c.lineWidth = 2; round(c, p.x - 4, p.y - 4, p.w + 8, p.h + 8, 14, null, '#FFE5A5'); c.lineWidth = 1; }
  const mature = bed.crop && bed.age >= DAYS[bed.crop];
  if (bed.crop) {
    const stage = mature ? 2 : bed.age >= DAYS[bed.crop] * .34 ? 1 : 0;
    const count = bed.crop === 'pumpkin' || bed.crop === 'sunflower' ? 2 : 3;
    for (let j = 0; j < count; j++) {
      const x = p.x + (j + .65) * p.w / (count + .3), y = p.y + 37 + (j % 2) * 9;
      ellipse(c, x + 2, y + 3, stage === 2 ? 19 : 11, 5, '#302F2138');
      drawCrop(c, bed.crop, x, y, stage, bed.crop === 'sunflower' ? .7 : .76, time + i);
    }
  }
  c.textAlign = 'left'; c.font = 'bold 8px Trebuchet MS'; c.fillStyle = '#DBC398A0'; c.fillText(String(i + 1).padStart(2, '0'), p.x + 8, p.y + p.h - 7);
  // Moisture is legible in the garden without obscuring the plants.
  round(c, p.x + 85, p.y + p.h - 10, 34, 3, 2, '#432F23'); round(c, p.x + 85, p.y + p.h - 10, 34 * bed.moisture / 100, 3, 2, '#83BDB3');
  if (mature) {
    ellipse(c, p.x + 114, p.y + 9, 7, 7, '#F9D97F', 0, '#886F3F');
    line(c, p.x + 111, p.y + 9, p.x + 113, p.y + 11, '#5E7439', 1.3); line(c, p.x + 113, p.y + 11, p.x + 117, p.y + 6, '#5E7439', 1.3);
  }
  if (bed.beeBoost) { c.font = '10px Trebuchet MS'; c.fillStyle = '#FFE3A0'; c.fillText('+', p.x + 7, p.y + 12); }
  c.restore();
}

function drawMaya(c, maya, state, time) {
  const x = maya.x, y = maya.y, step = maya.moving ? Math.sin(time * 15) : 0;
  c.save(); c.translate(x, y);
  ellipse(c, 2, 2, 17, 6, '#344E3438');
  // Boots, cuffed trousers, and a green apron with a stitched pocket.
  round(c, -9, -11 + step * 2, 7, 12, 3, '#6B634C'); round(c, 3, -11 - step * 2, 7, 12, 3, '#6B634C');
  ellipse(c, -6, step * 2, 6, 3, '#7C6241'); ellipse(c, 7, -step * 2, 6, 3, '#7C6241');
  c.beginPath(); c.moveTo(-10, -33); c.quadraticCurveTo(-18, -29, -15, -17); c.lineTo(-10, -17); c.lineTo(-9, -25); c.lineTo(10, -25); c.lineTo(14, -15); c.lineTo(19, -18); c.quadraticCurveTo(17, -32, 10, -33); c.closePath(); c.fillStyle = '#FFF0C8'; c.fill();
  c.beginPath(); c.moveTo(-8, -34); c.lineTo(8, -34); c.lineTo(12, -8); c.quadraticCurveTo(0, -3, -12, -8); c.closePath(); const g = c.createLinearGradient(-10, -30, 10, -8); g.addColorStop(0, '#70915B'); g.addColorStop(1, '#3F7350'); c.fillStyle = g; c.fill(); c.strokeStyle = '#386748'; c.lineWidth = .8; c.stroke();
  line(c, -6, -31, -4, -40, '#466F48', 3); line(c, 6, -31, 4, -40, '#466F48', 3);
  round(c, -6, -21, 12, 9, 2, '#7D9B62', '#A5BA7B'); line(c, -4, -18, 4, -18, '#B1C98D', .6);
  // Hair sits below the straw brim so her face remains visible from this angle.
  ellipse(c, 0, -43, 12, 13, '#704E35'); ellipse(c, 1, -41, 10, 11, '#E8BA85');
  ellipse(c, -10, -36, 3, 7, '#795337', -.3); ellipse(c, 10, -36, 3, 7, '#795337', .3);
  ellipse(c, -3, -42, 1.1, 1.4, '#5B4B34'); ellipse(c, 5, -42, 1.1, 1.4, '#5B4B34');
  ellipse(c, -6, -38, 2, 1.3, '#DE9B78AA'); ellipse(c, 7, -38, 2, 1.3, '#DE9B78AA');
  c.beginPath(); c.arc(1, -40, 4, .45, 2.5); c.strokeStyle = '#A77557'; c.lineWidth = .7; c.stroke();
  const hat = c.createLinearGradient(-20, -58, 20, -42); hat.addColorStop(0, '#F7DE9D'); hat.addColorStop(.5, '#E6C77D'); hat.addColorStop(1, '#C9A55D');
  ellipse(c, 0, -50, 24, 8, hat, -.08, '#B99655'); round(c, -13, -65, 26, 18, [12, 12, 4, 4], hat, '#C1A15E');
  for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(0, -50 - j * 3, 12 - j * .5, 3.5, 0, Math.PI, TAU); c.strokeStyle = '#BFA15B5C'; c.lineWidth = .7; c.stroke(); }
  c.beginPath(); c.ellipse(0, -49, 13, 4, 0, 0, Math.PI); c.strokeStyle = '#6C8B56'; c.lineWidth = 4; c.stroke(); flower(c, 12, -51, 3.5, '#F8E6B6');
  // The watering can is always in Maya's hand, with its handle and long spout.
  c.save(); c.translate(21, -16 + step * .5); c.rotate(-.1);
  c.beginPath(); c.arc(-1, -11, 8, Math.PI, TAU); c.strokeStyle = '#426F68'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.moveTo(8, -8); c.lineTo(21, -17); c.lineTo(24, -13); c.lineTo(10, -1); c.closePath(); c.fillStyle = '#77A9A0'; c.fill(); c.strokeStyle = '#4D8278'; c.lineWidth = 1; c.stroke();
  const can = c.createLinearGradient(-10, -9, 10, 6); can.addColorStop(0, '#A1C5B9'); can.addColorStop(.4, '#7EADA0'); can.addColorStop(1, '#51897F'); round(c, -10, -10, 21, 16, 4, can, '#426F68'); ellipse(c, 0, -10, 9, 3, '#AFCFC0', 0, '#548A7D'); line(c, -6, -6, -6, 2, '#C6DBCB88', 1); ellipse(c, 23, -16, 4, 2, '#96BEB0', -.6, '#4A7E72');
  c.restore(); ellipse(c, 15, -20, 3, 3, '#E7B788');
  c.restore();
}

function bee(c, x, y, t, scale = 1) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  ellipse(c, 1, 8, 6, 2, '#3A583226');
  ellipse(c, -2, -4, 5, 3, '#FFF8D1B8', Math.sin(t * 42) * .7); ellipse(c, 3, -4, 5, 3, '#FFF8D1B8', -Math.sin(t * 42) * .7);
  ellipse(c, 0, 0, 6, 3.8, '#E8BD50', -.1); line(c, -1, -3, -1, 3, '#6E5B37', 2); line(c, 3, -3, 3, 2, '#6E5B37', 2); ellipse(c, 6, -1, 2.3, 2.3, '#655B3B'); c.restore();
}

function butterfly(c, x, y, t, color) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * .8) * .3); const f = .4 + Math.abs(Math.sin(t * 8)) * .6;
  ellipse(c, -4 * f, -2, 5 * f, 6, color, -.5); ellipse(c, 4 * f, -2, 5 * f, 6, color, .5); ellipse(c, -3 * f, 4, 3 * f, 4, color, .5); ellipse(c, 3 * f, 4, 3 * f, 4, color, -.5); line(c, 0, -5, 0, 7, '#736A4B', 1); c.restore();
}

export function render(c, state, time, dt) {
  if (!backdrop) backdrop = makeBackdrop();
  c.clearRect(0, 0, 1280, 720); c.drawImage(backdrop, 0, 0);
  state.beds.forEach((bed, i) => drawBed(c, bed, i, state, time));
  // Subtle reflections move independently of the still pond banks.
  c.save(); c.strokeStyle = '#E3F1D58C'; c.lineWidth = 1;
  for (let i = 0; i < 4; i++) { const x = 929 + i * 24, y = 486 + Math.sin(time + i) * 6 + i % 2 * 15; c.beginPath(); c.ellipse(x, y, 8 + Math.sin(time + i) * 2, 1.5, -.1, 0, Math.PI); c.stroke(); }
  c.restore();
  drawMaya(c, state.maya, state, time);
  const beeData = state.bees;
  if (Array.isArray(beeData) && beeData.length) beeData.forEach((b, i) => bee(c, b.x, b.y, time + i));
  else for (let i = 0; i < 3; i++) { const p = PLOTS[(i * 4 + 2) % 12]; bee(c, p.x + 64 + Math.sin(time * .6 + i * 3) * 39, p.y - 11 + Math.cos(time * .7 + i) * 13, time + i, .9); }
  butterfly(c, 281 + Math.sin(time * .45) * 28, 455 + Math.cos(time * .58) * 28, time, '#F5D58E');
  butterfly(c, 1006 + Math.sin(time * .35 + 2) * 28, 326 + Math.cos(time * .5) * 24, time + 3, '#EEE5BD');
  if (Array.isArray(state.particles)) {
    for (const p of state.particles) { c.save(); c.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 1))); if (p.kind === 'text' && p.text) { c.font = 'bold 15px Trebuchet MS'; c.textAlign = 'center'; c.strokeStyle = '#FFF6E0'; c.lineWidth = 3; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.color || '#507F44'; c.fillText(p.text, p.x, p.y); } else ellipse(c, p.x, p.y, p.kind === 'water' ? 2 : 2.5, p.kind === 'water' ? 4 : 2.5, p.color || '#F9D77A', .4); c.restore(); }
  }
  if (state.weather === 'Rainy') {
    c.save(); c.fillStyle = '#517C8C15'; c.fillRect(165, 109, 890, 452); c.beginPath(); c.rect(165, 109, 890, 452); c.clip();
    for (let i = 0; i < 90; i++) { const x = 173 + ((i * 131.3 + time * 40) % 875), y = 110 + ((i * 67.7 + time * 245) % 445); line(c, x, y, x - 3, y + 10, '#D0E8E56B', 1); }
    c.restore();
  } else {
    c.save(); const g = c.createRadialGradient(825, 135, 0, 825, 135, 420); g.addColorStop(0, '#FFF3B51B'); g.addColorStop(1, '#FFF3B500'); c.fillStyle = g; c.fillRect(165, 110, 890, 450); c.restore();
  }
}

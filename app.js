const app = document.getElementById('app');
let answers = {};
let step = 0;

// Creates an element with optional text and adds it to a parent.
function add(parent, tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  parent.append(element);
  return element;
}

// Turns the answers into true/false flags, as described in FLAGS (rules.js).
function getFlags(a) {
  const problems = allProblems(a);
  return {
    oily: a.skinType === 'oily',
    dry: a.skinType === 'dry',
    tight: ['tight', 'partly-tight'].includes(a.afterWash),
    sensitive: ['often', 'very'].includes(a.sensitivity),
    pores: problems.includes('pores'),
    peeling: problems.includes('dry-peeling'),
    spots: problems.includes('pigment-spots') || problems.includes('acne-marks'),
    blackheads: Boolean(a.blackheads) && a.blackheads !== 'no',
    acneRed: a.acne === 'red',
    acneWhiteOrNone: ['white', 'none'].includes(a.acne),
    anyAcne: problems.includes('acne') || (Boolean(a.acne) && a.acne !== 'none'),
    under14: a.age === 'under-14',
    over20: Boolean(a.age) && !['under-14', '14-20'].includes(a.age),
    shortRoutine: a.routineTime === '2-3-min',
    longRoutine: a.routineTime === '10-min'
  };
}

// Returns the first matching routine set, otherwise the basic routine.
function getRoutine(a) {
  const flags = getFlags(a);
  const match = ROUTINE_SETS.find(set =>
    set.needs.every(name => flags[name]) && !set.mustNot.some(name => flags[name]));
  return match || BASIC_ROUTINE;
}

// Saves a click on an option (several values if the question allows it).
function choose(question, value) {
  if (question.multiple) {
    const list = answers[question.id] || [];
    answers[question.id] = list.includes(value) ? list.filter(v => v !== value) : [...list, value];
  } else {
    answers[question.id] = value;
  }
  showQuestion();
}

// Goes forward, or shows a message if nothing is picked.
function next(question, message) {
  const answer = question.id === 'problems' ? allProblems(answers) : answers[question.id];
  if (!answer || answer.length === 0) {
    message.textContent = 'Изберете одговор за да продолжите.';
    return;
  }
  step += 1;
  const stopEarly = question.id === 'skinType' && answer === 'normal';
  if (stopEarly || step === QUESTIONS.length) showResult();
  else showQuestion();
}

// Draws the progress line with a percentage and one pearl at its end.
function addProgress(done) {
  const percent = Math.round(done / QUESTIONS.length * 100);
  add(app, 'p', `${percent}%`, 'percent');
  const track = add(app, 'div', '', 'track');
  track.setAttribute('aria-hidden', 'true');
  add(track, 'div', '', 'fill').style.width = `${percent}%`;
}

// Face map: [zone id, name, x, y, width radius, height radius]
const ZONES = [['forehead', 'Чело', 100, 55, 48, 22], ['left', 'Лев образ', 55, 135, 22, 28],
  ['right', 'Десен образ', 145, 135, 22, 28], ['nose', 'Нос', 100, 120, 13, 34], ['chin', 'Брада', 100, 205, 28, 17]];
const SIGNS = { sebum: 'Сјај', redness: 'Црвенило', acne: 'Акни', 'dry-peeling': 'Лупење' };
let zone = '';

// Problems picked in the list plus problems marked on the face.
function allProblems(a) {
  return [...new Set([...(a.problems || []), ...Object.values(a.zones || {})])];
}

function addShape(svg, tag, attributes) {
  const shape = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attributes).forEach(([key, value]) => shape.setAttribute(key, value));
  svg.append(shape);
  return shape;
}

function addFaceMap(redraw) {
  answers.zones = answers.zones || {};
  add(app, 'p', 'Мапа на лицето: кликнете на дел што ви прави проблем.');
  const svg = addShape(app, 'svg', { viewBox: '0 0 200 250', class: 'face' });
  addShape(svg, 'ellipse', { cx: 100, cy: 125, rx: 90, ry: 118, class: 'head' });
  addShape(svg, 'path', { d: 'M45 95q18-10 36 0M119 95q18-10 36 0M75 175q25 14 50 0', class: 'lines' });
  ZONES.forEach(([id, name, cx, cy, rx, ry]) => {
    const state = (answers.zones[id] ? ' marked' : '') + (zone === id ? ' open' : '');
    const area = addShape(svg, 'ellipse', { cx, cy, rx, ry, class: 'zone' + state, tabindex: 0, role: 'button', 'aria-label': name });
    area.onclick = () => { zone = id; redraw(); };
    area.onkeydown = event => { if (event.key === 'Enter') area.onclick(); };
  });
  const picked = ZONES.find(z => z[0] === zone);
  if (picked) {
    add(app, 'p', `${picked[1]}: што се случува таму?`);
    const row = add(app, 'div', '', 'row');
    Object.entries(SIGNS).forEach(([value, label]) => {
      const button = add(row, 'button', label);
      button.setAttribute('aria-pressed', answers.zones[zone] === value);
      button.onclick = () => {
        if (answers.zones[zone] === value) delete answers.zones[zone];
        else answers.zones[zone] = value;
        redraw();
      };
    });
  }
  const marked = ZONES.filter(z => answers.zones[z[0]]).map(z => `${z[1]}: ${SIGNS[answers.zones[z[0]]]}`);
  add(app, 'p', marked.join(' · '));
}

// Draws the current question.
function showQuestion() {
  const question = QUESTIONS[step];
  app.replaceChildren();
  if (step === 0) {
    const banner = add(app, 'img', '', 'banner');
    banner.src = 'banner.jpg';
    banner.alt = 'Производи на Pura Perla';
  }
  add(app, 'p', `Прашање ${step + 1} од ${QUESTIONS.length}`);
  addProgress(step);
  add(app, 'h2', question.text);
  if (question.multiple) add(app, 'p', 'Можете да изберете повеќе одговори.');
  const options = add(app, 'div', '', 'options');
  question.options.forEach(option => {
    const button = add(options, 'button', option.label);
    const picked = question.multiple
      ? (answers[question.id] || []).includes(option.value)
      : answers[question.id] === option.value;
    button.setAttribute('aria-pressed', picked);
    button.onclick = () => choose(question, option.value);
  });
  const message = add(app, 'p', '', 'error');
  const nav = add(app, 'div', '', 'nav');
  add(nav, 'button', 'Следно').onclick = () => next(question, message);
  if (step > 0) add(nav, 'button', 'Назад').onclick = () => { step -= 1; showQuestion(); };
  addFaceMap(showQuestion);
}

// Product ids for each problem, best match first.
const PROBLEM_PRODUCTS = {
  'acne': [2, 14], 'pores': [15, 4], 'sebum': [27, 2], 'dehydrated': [24, 16],
  'dry-peeling': [24, 17], 'redness': [23, 16], 'pigment-spots': [4, 3],
  'fine-lines': [1, 24], 'dull': [3, 17], 'acne-marks': [4, 2]
};

// Keeps the client's sets; uses the problems when only the basic routine would fit.
function getProductIds(a) {
  const routine = getRoutine(a);
  const problems = allProblems(a);
  if (routine.id !== 'basic' || a.skinType === 'normal' || problems.length === 0) {
    return routine.products;
  }
  const flags = getFlags(a);
  const blocked = [];
  if (flags.under14) blocked.push(1, 3, 4);
  if (flags.sensitive) blocked.push(15, 17);
  const lists = problems.map(p => PROBLEM_PRODUCTS[p].filter(id => !blocked.includes(id)));
  // First choice for every problem, then second choices; no repeats, at most 4.
  const ids = [...lists.map(l => l[0]), ...lists.map(l => l[1])].filter(id => id !== undefined);
  return ids.length ? [...new Set(ids)].slice(0, 4) : [24];
}

// Draws the "My ritual" card on a canvas, then shares or downloads it.
function makeCard(ids) {
  const logo = new Image();
  logo.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    const write = (text, y, font, color) => {
      ctx.font = `${font}px Poppins, Arial, sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(text, 540, y, 940);
    };
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = '#f0a945';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, 1008, 1278);
    ctx.drawImage(logo, 315, 100, 450, 450 * logo.height / logo.width);
    ctx.textAlign = 'center';
    write('Мојот ритуал', 360, 64, '#0d6264');
    let y = 440;
    [['Утро', 'am'], ['Вечер', 'pm']].forEach(([title, when]) => {
      write(title, y, 40, '#f0a945');
      orderFor(ids, when).forEach((id, i) => {
        y += 46;
        write(`${i + 1}. ${PRODUCTS.find(p => p.id === id).name}`, y, 28, '#222');
      });
      y += 80;
    });
    write('Општи предлози за нега, не медицински совет.', 1210, 28, '#666');
    write('За проблеми со кожата, консултирајте дерматолог.', 1255, 28, '#666');
    canvas.toBlob(blob => shareCard(blob));
  };
  logo.src = LOGO_DATA;
}

// Opens the phone's share menu if possible, otherwise downloads the picture.
async function shareCard(blob) {
  const file = new File([blob], 'mojot-ritual.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
}

// Application order, lightest to thickest: remover, peel, mask, toner, serum, combo, cream.
const ORDER = [39, 15, 17, 14, 16, 27, 1, 2, 3, 4, 35, 36, 23, 24];
const EVENING_ONLY = [39, 15, 17, 14, 16, 1];
const OCCASIONAL = [15, 17, 14, 16];
let time = 'am';
let season = [4, 5, 6, 7, 8, 9].includes(new Date().getMonth() + 1) ? 'summer' : 'winter';

function orderFor(ids, when) {
  return ids.filter(id => when === 'pm' || !EVENING_ONLY.includes(id))
    .sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
}

// Winter adds one hydrating product: a cream, or a mask if a cream is already there.
function seasonIds(a) {
  const ids = getProductIds(a);
  if (season === 'summer') return ids;
  const hasCream = ids.some(id => [23, 24, 35, 36].includes(id));
  const extra = hasCream ? 16 : 24;
  return ids.includes(extra) ? ids : [...ids, extra];
}

// A row of two buttons where one is selected.
function addSwitch(choices, selected, onPick) {
  const row = add(app, 'div', '', 'row');
  choices.forEach(([value, label]) => {
    const button = add(row, 'button', label);
    button.setAttribute('aria-pressed', value === selected);
    button.onclick = () => onPick(value);
  });
}

// Draws the recommended products and the disclaimer.
function showResult() {
  app.replaceChildren();
  addProgress(QUESTIONS.length);
  add(app, 'h1', 'Вашиот ритуал е подготвен');
  addSwitch([['am', 'Утро · Заштита'], ['pm', 'Вечер · Обнова']], time,
    value => { time = value; showResult(); });
  const ids = orderFor(seasonIds(answers), time);
  if (ids.length === 0) add(app, 'p', 'Нема препорачан производ за овој дел од денот.');
  const cards = add(app, 'div', '', 'cards');
  ids.forEach((id, i) => {
    const product = PRODUCTS.find(p => p.id === id);
    const card = add(cards, 'article');
    add(card, 'p', `Чекор ${i + 1}` + (OCCASIONAL.includes(id) ? ' · повремено' : ''));
    const image = add(card, 'img');
    image.src = product.image;
    image.alt = product.name;
    add(card, 'h3', product.name);
    add(card, 'p', `Ориентациона цена: ${product.price} ден.`);
    if (!product.inStock) add(card, 'p', 'Моментално нема на залиха', 'error');
    const link = add(card, 'a', 'Види на puraperla.mk');
    link.href = product.url;
    link.target = '_blank';
  });
  if (time === 'am') add(app, 'p', 'Наутро нанесете и заштита од сонце (SPF). Таа не е дел од овие препораки.');
  if (ids.includes(35)) add(app, 'p', 'Серумот со Retinyl од комбото користете го само навечер.');
  addSwitch([['summer', 'Летна верзија'], ['winter', 'Зимска верзија']], season,
    value => { season = value; showResult(); });
  add(app, 'p', season === 'winter' ? 'Зиме додаваме уште еден производ за хидратација.' : 'Лете нанесувајте потенок слој крема.');
  const nav = add(app, 'div', '', 'nav');
  add(nav, 'button', 'Преземи ја рутината како слика').onclick = () => makeCard(seasonIds(answers));
  add(app, 'p', 'Овој советник дава општи предлози за нега, не медицински совет. За проблеми со кожата, консултирајте дерматолог.');
  add(app, 'button', 'Почни одново').onclick = () => { answers = {}; step = 0; zone = ''; time = 'am'; showQuestion(); };
  addFaceMap(showResult);
}


showQuestion();

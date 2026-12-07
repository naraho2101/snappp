'use strict';

(function () {
  const STORE_KEY = 'snappp-proto-v3';
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ─── Dates (local YYYY-MM-DD keys, so days follow the user's time zone) ───
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const realToday = () => keyOf(new Date());
  const today = () => addDays(realToday(), S.dayOffset);
  const dow = (k) => (parseKey(k).getDay() + 6) % 7; // 0 = Monday
  const fmtDay = (k, opts = { weekday: 'long', month: 'long', day: 'numeric' }) => parseKey(k).toLocaleDateString(undefined, opts);
  const fmtShort = (k) => fmtDay(k, { month: 'short', day: 'numeric' });
  const fmtTime = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); const d = new Date(); d.setHours(h, m); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
  const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const pick = (arr, seed) => arr[Math.floor(hash(seed) * arr.length)];
  const uid = (p) => `${p}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

  // ─── Content ───
  // The five hand-drawn flowers a habit can grow (assets/garden/flower-N.png, from the Figma file).
  const FLOWERS = [
    { id: 'poppy', name: 'Poppy', img: 'assets/garden/flower-1.png' },
    { id: 'lupine', name: 'Lupine', img: 'assets/garden/flower-2.png' },
    { id: 'marigold', name: 'Marigold', img: 'assets/garden/flower-3.png' },
    { id: 'lily', name: 'Lily', img: 'assets/garden/flower-4.png' },
    { id: 'calla', name: 'Calla lily', img: 'assets/garden/flower-5.png' },
  ];
  const flowerById = (id) => FLOWERS.find((f) => f.id === id) || FLOWERS[0];
  // Flower ids from before the hand-drawn set, mapped to the closest new one.
  const OLD_FLOWER = { daisy: 'marigold', cornflower: 'marigold', tulip: 'calla', lavender: 'lupine', sunflower: 'lily' };
  // Simple vector flowers, still used for small icons (notification banner, empty states).
  const SVG_FLOWERS = [
    { id: 'poppy', name: 'Poppy', shape: 'round', petals: 5, petal: '#e8553d', center: '#3a2a1f' },
    { id: 'daisy', name: 'Daisy', shape: 'thin', petals: 12, petal: '#ffffff', stroke: '#d6d6d6', center: '#f2b705' },
    { id: 'tulip', name: 'Tulip', shape: 'tulip', petal: '#d9417f' },
    { id: 'sunflower', name: 'Sunflower', shape: 'thin', petals: 14, petal: '#f5b301', center: '#6b3e12' },
    { id: 'cornflower', name: 'Cornflower', shape: 'round', petals: 8, petal: '#4f7be8', center: '#2b3d8f' },
    { id: 'lavender', name: 'Lavender', shape: 'spike', petal: '#9b7fd4' },
  ];
  const flowerName = (id) => flowerById(id).name;
  // stage: 'wilting' or 'withered' uses the drooping, faded versions of the drawing (made from the originals).
  const flowerImg = (id, cls = '', stage = '') => `<img class="${cls}" src="${stage ? flowerById(id).img.replace('.png', `-${stage}.png`) : flowerById(id).img}" alt="">`;
  // Suggestions under the habit name: small, specific versions of what the user is typing.
  const DEFAULT_SUGGEST = ['put on my running shoes', 'meditate for 5 mins', 'eat one bite of spinach', 'read for 5 minutes'];
  const SUGGEST = [
    [['read', 'book', 'novel'], ['read for 5 minutes', 'read one chapter', 'read one page', 'read 10 pages']],
    [['run', 'jog'], ['put on my running shoes', 'run for 10 minutes', 'run 1 km', 'jog around the block']],
    [['swim', 'lap', 'pool'], ['swim 4 laps', 'swim for 15 minutes', 'pack my swim bag']],
    [['walk', 'step', 'hike'], ['walk for 10 minutes', 'walk around the block', 'take the stairs']],
    [['medit', 'breath', 'mindful', 'calm'], ['meditate for 5 mins', 'take 10 deep breaths', 'sit quietly for 2 minutes']],
    [['journal', 'write', 'diary', 'blog'], ['write one sentence', 'journal one page', 'write 100 words']],
    [['stretch', 'yoga', 'flexib'], ['stretch for 5 minutes', 'do one yoga pose', 'touch my toes 10 times']],
    [['gym', 'workout', 'work out', 'lift', 'exercise', 'push', 'squat', 'fit'], ['do 5 push-ups', 'do 10 squats', 'put on my gym clothes']],
    [['water', 'drink', 'hydrat'], ['drink a glass of water', 'refill my water bottle']],
    [['eat', 'veg', 'fruit', 'spinach', 'salad', 'healthy', 'food', 'diet'], ['eat one bite of spinach', 'eat one piece of fruit', 'add a vegetable to dinner']],
    [['guitar', 'piano', 'music', 'sing', 'instrument', 'violin', 'drum'], ['play guitar for 10 minutes', 'practice one song', 'play one scale']],
    [['cook', 'meal', 'lunch', 'dinner', 'bake'], ['cook one meal at home', 'pack my lunch', 'prep one ingredient']],
    [['study', 'learn', 'language', 'spanish', 'french', 'vocab', 'class', 'homework'], ['study for 15 minutes', 'learn 5 new words', 'review my notes']],
    [['code', 'program', 'leetcode', 'develop'], ['code for 20 minutes', 'solve one coding problem']],
    [['draw', 'sketch', 'paint', 'art', 'doodle'], ['sketch for 10 minutes', 'draw one thing I see', 'doodle one page']],
    [['sleep', 'bed', 'nap', 'wake'], ['in bed by 11 pm', 'no phone in bed', 'wake up at 7 am']],
    [['clean', 'tidy', 'declutter', 'dish', 'laundry'], ['tidy one surface', 'wash the dishes', 'put away 5 things']],
    [['phone', 'screen', 'social', 'scroll'], ['no phone for the first hour', 'put my phone in another room']],
    [['plant', 'garden', 'flower'], ['water my plants', 'check on my plants']],
    [['call', 'friend', 'family', 'mom', 'dad', 'text'], ['call a friend', 'text someone I miss']],
    [['grat', 'thank'], ['write 3 things I am grateful for', 'thank one person']],
    [['floss', 'teeth', 'skin', 'vitamin'], ['floss one tooth', 'take my vitamins', 'do my skincare']],
  ];
  function suggestionsFor(text) {
    const q = text.trim().toLowerCase();
    if (!q) return DEFAULT_SUGGEST;
    const words = q.split(/\s+/).filter((w) => w.length >= 2);
    const out = [];
    SUGGEST.forEach(([keys, names]) => {
      const hit = keys.some((k) => q.includes(k) || words.some((w) => k.startsWith(w)));
      if (hit) names.forEach((n) => { if (n !== q && !out.includes(n)) out.push(n); });
    });
    // Nothing known: offer smaller, timed versions of what they typed.
    if (!out.length && q.length >= 2 && !/\d/.test(q)) out.push(`${q} for 5 minutes`, `${q} for 2 minutes`);
    return out.slice(0, 4);
  }
  const REFLECTIONS = [
    'Finished a chapter on the bus.',
    'Hard to start, glad I did.',
    'Felt calmer afterwards.',
    'Short one today but it counts.',
    'Did it before work. Good start to the day.',
    'Tried something new.',
    '',
  ];

  // Longer notes for the reading habit, so the full-screen entry has something to read.
  const BLINK_NOTE = 'Before reading Blink, I thought good decisions always came from slowing down and thinking things through. Malcolm Gladwell made me question that. His idea of "thin-slicing," where we judge a situation from just a small piece of it, showed me that quick judgments can sometimes beat careful analysis. The story that stuck with me most was about the art experts who knew right away that a Greek statue the Getty Museum had bought was fake, even though months of scientific testing said it was real. They couldn\'t explain why at first. They just felt something was off. At the same time, the book doesn\'t treat instinct as perfect. The chapter on orchestras that started holding auditions behind a screen, and then hired far more women, showed how our snap judgments can be shaped by bias we don\'t even notice. That part made me think about the times I\'ve judged someone within seconds of meeting them. I came away believing that gut feelings are worth listening to, but only when they come from real experience, and that it\'s worth asking where a first impression is coming from before trusting it.';
  const READ_NOTES = [
    BLINK_NOTE,
    'Read on the bus again. The chapter about habits forming in loops (cue, routine, reward) made me notice my own phone loop: bored, scroll, tiny hit. I tried swapping the scroll for ten pages and it actually worked twice today.',
    'Slow start. I reread the same page three times before it clicked. Ended up enjoying the last few pages more than anything this week.',
    'Finished the chapter in bed. Short one, but I wrote down a line I want to remember: you do not rise to the level of your goals, you fall to the level of your systems.',
    'Read in the park at lunch. Lost track of time and went past ten pages. The main character finally made a decision I agreed with.',
    'Tired, but I kept the promise. Five pages felt like a lot tonight. Counting it anyway.',
  ];
  // Mix two #rrggbb colours: t = 0 keeps a, t = 1 gives b.
  function mix(a, b, t) {
    const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [n(a), n(b)];
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  // How each habit stage draws a flower: head tilt (deg), stem bend and droop, and colour shift.
  const STAGE_LOOK = {
    healthy: { tilt: 0, bend: 0, drop: 0, toward: null, t: 0, stem: '#4f8a3a', leaf: '#5f9e45', fallen: 0 },
    wilting: { tilt: 80, bend: 10, drop: 5, toward: '#7a4a2e', t: 0.42, stem: '#8a7742', leaf: '#a2884e', fallen: 2 },
    withered: { tilt: 98, bend: 11, drop: 7, toward: '#3a2214', t: 0.86, stem: '#5c4628', leaf: '#6b5432', fallen: 4 },
    dead: { tilt: 125, bend: 11, drop: 8, toward: '#b4b4b4', t: 1, stem: '#a8a8a8', leaf: '#bdbdbd', fallen: 3 },
  };
  const SVG_FOR = { lupine: 'lavender', marigold: 'daisy', lily: 'sunflower', calla: 'tulip' };
  function flowerSVG(id, stage = 'healthy') {
    const f = SVG_FLOWERS.find((x) => x.id === (SVG_FOR[id] || id)) || SVG_FLOWERS[0];
    const look = STAGE_LOOK[stage] || STAGE_LOOK.healthy;
    const tone = (c) => (look.toward ? mix(c, look.toward, look.t) : c);
    const petal = tone(f.petal), center = f.center && tone(f.center);
    const cx = 32, cy = 24;
    let head = '';
    if (f.shape === 'tulip') {
      head = `<path d="M20 12 L26 21 L32 10 L38 21 L44 12 C47 28 41 36 32 36 C23 36 17 28 20 12Z" fill="${petal}"/>`;
    } else if (f.shape === 'spike') {
      for (let i = 0; i < 6; i++) {
        const y = 8 + i * 4.6, rx = 2.6 + i * 0.35;
        head += `<ellipse cx="${cx - 3.2}" cy="${y}" rx="${rx}" ry="3.2" fill="${petal}"/><ellipse cx="${cx + 3.2}" cy="${y + 2.2}" rx="${rx}" ry="3.2" fill="${petal}"/>`;
      }
    } else {
      const thin = f.shape === 'thin', r = thin ? 11 : 9;
      const stroke = f.stroke ? ` stroke="${tone(f.stroke)}" stroke-width="1"` : '';
      for (let i = 0; i < f.petals; i++) {
        head += `<ellipse cx="${cx}" cy="${cy - r}" rx="${thin ? 3.6 : 8}" ry="${thin ? 9 : 10}" fill="${petal}"${stroke} transform="rotate(${(360 / f.petals) * i} ${cx} ${cy})"/>`;
      }
      head += `<circle cx="${cx}" cy="${cy}" r="${thin ? 7 : 5.5}" fill="${center}"/>`;
    }
    const stemTop = f.shape === 'spike' ? 34 : 30;
    const { tilt, bend, drop } = look;
    const tipX = cx + bend, tipY = stemTop + drop;
    const stem = `<path d="M32 62 C32 50 ${32 + bend * 0.2} ${stemTop + 8} ${tipX} ${tipY}" fill="none" stroke="${look.stem}" stroke-width="3" stroke-linecap="round"/><path d="M32 52 C24 50 20 44 19 ${40 + drop} C26 ${41 + drop} 31 45 32 52Z" fill="${look.leaf}"/>`;
    const step = look.fallen > 3 ? 9 : 13;
    const fallen = Array.from({ length: look.fallen }, (_, i) => `<ellipse cx="${14 + i * step}" cy="${61 - (i % 2)}" rx="3.4" ry="1.6" fill="${petal}" transform="rotate(${i % 2 ? 18 : -14} ${14 + i * step} 61)"/>`).join('');
    const headG = tilt || bend ? `<g transform="translate(${bend} ${drop}) rotate(${tilt} 32 ${stemTop})">${head}</g>` : head;
    // Shift a drooping flower left so its bent head stays inside the frame.
    const shift = -Math.round(bend * 0.6 + tilt / 14);
    return `<svg class="flower" viewBox="0 0 64 64" overflow="visible" aria-hidden="true"><g transform="translate(${shift} 0)">${stem}${headG}</g>${fallen}</svg>`;
  }
  // A just-planted habit with no snaps yet.
  const sproutSVG = () => '<svg class="flower" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 62 V44" stroke="#4f8a3a" stroke-width="3" stroke-linecap="round"/><path d="M32 48 C26 47 22 42 21 37 C27 38 31 42 32 48Z" fill="#5f9e45"/><path d="M32 46 C38 45 42 40 43 35 C37 36 33 40 32 46Z" fill="#6fb04f"/></svg>';
  // Sample photos for snaps without a real photo: crops of the reading photo from the Figma file.
  const SAMPLE_PHOTOS = Array.from({ length: 6 }, (_, i) => `assets/books/book-${i}.jpg`);
  const samplePhoto = (seed) => SAMPLE_PHOTOS[Math.floor(hash(String(seed)) * SAMPLE_PHOTOS.length)];
  const photoSrc = (e) => e.photo || samplePhoto(e.seed || e.id);

  // ─── State ───
  function seedState() {
    const t = realToday();
    // Returning user: three healthy habits with running streaks, started at different times.
    const mk = (id, name, days, repeat, time, flower, ago) => ({ id, name, days, repeat, time, reminder: false, before: 0, flower, created: addDays(t, -ago), deletedOn: null });
    const habits = [
      mk('h-read', 'Read 10 pages', [0, 1, 2, 3, 4, 5, 6], 'daily', '21:30', 'poppy', 62),
      mk('h-swim', 'Swim 30 minutes', [0, 2, 4], 'weekly', '07:00', 'lupine', 45),
      // Stretch is the streak demo: 19 days in a row, due today, so today's snap makes it 20 (butterflies).
      mk('h-stretch', 'Stretch 10 minutes', [0, 1, 2, 3, 4, 5, 6], 'daily', '08:00', 'lily', 19),
    ];
    // Skipped scheduled days, counted back from the most recent one (0 = last scheduled day before today).
    // Read: three skips in a row a month ago reset its streak (that garden died), then a clean run grew a new one.
    // Swim: one skip that recovered. Stretch: no skips, not done yet today.
    const skips = { 'h-read': [21, 22, 23], 'h-swim': [5], 'h-stretch': [] };
    const entries = [];
    const add = (h, d) => entries.push({ id: `seed-${h.id}-${d}`, date: d, habitId: h.id, flower: h.flower, photo: null, seed: h.id + d,
      reflection: h.id === 'h-read' ? pick(READ_NOTES, d) : pick(REFLECTIONS, h.id + d), ts: 0 });
    habits.forEach((h) => {
      const sched = [];
      for (let d = h.created; d < t; d = addDays(d, 1)) if (h.days.includes(dow(d))) sched.push(d);
      sched.forEach((d, j) => { if (!skips[h.id].includes(sched.length - 1 - j)) add(h, d); });
    });
    add(habits[0], t); // Reading is already done today, with the long note from the Figma design.
    entries[entries.length - 1].reflection = BLINK_NOTE;
    return { v: 3, dayOffset: 0, onboarded: true, habits, entries, settings: { permission: 'default', fired: {} }, fakeCamera: false };
  }
  // New user: no habits, no photos, real date, and onboarding first.
  const emptyState = (fakeCamera = false) => ({ v: 3, dayOffset: 0, onboarded: false, habits: [], entries: [], settings: { permission: 'default', fired: {} }, fakeCamera });
  // Saved data from before the hand-drawn flowers: swap old flower ids for new ones.
  function migrateFlowers(s) {
    const fix = (o) => { if (OLD_FLOWER[o.flower]) o.flower = OLD_FLOWER[o.flower]; };
    s.habits.forEach(fix); s.entries.forEach(fix);
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) { const s = JSON.parse(raw); if (s && s.v === 3) { migrateFlowers(s); return s; } }
    } catch (_) { /* storage unavailable: run in memory */ }
    return seedState();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); return true; }
    catch (_) { toast('Storage is full. Reset demo data to free space.'); return false; }
  }

  let S = load();
  const UI = { tab: 'today', stack: [], sheet: null, gardenView: 'garden', calHabit: null, calPage: 0, planted: null };

  // ─── Habit rules (per habit, scheduled days only) ───
  // Record: +1 streak (once per day), all flowers back to Healthy.
  // Skip a scheduled day: Healthy → Wilting → Withered → streak resets and the garden dies (two grey flowers are left).
  const activeHabits = () => S.habits.filter((h) => !h.deletedOn);
  const habitById = (id) => S.habits.find((h) => h.id === id);
  const weekStart = (k) => addDays(k, -dow(k));
  const isScheduled = (h, d) => {
    if (h.repeat === 'monthly') {
      // Chosen dates of the month; a date past the month's end (e.g. 31 in April) falls on its last day.
      const dt = parseKey(d), last = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
      return (h.monthDays || []).some((n) => Math.min(n, last) === dt.getDate());
    }
    if (!h.days.includes(dow(d))) return false;
    if (h.repeat === 'biweekly') {
      const weeks = Math.round((parseKey(weekStart(d)) - parseKey(weekStart(h.created))) / 864e5 / 7);
      return ((weeks % 2) + 2) % 2 === 0;
    }
    return true;
  };
  const habitDates = (h) => new Set(S.entries.filter((e) => e.habitId === h.id).map((e) => e.date));

  function habitState(h) {
    const t = today();
    // A deleted habit stops changing on the day it was deleted.
    const end = h.deletedOn && h.deletedOn < t ? h.deletedOn : t;
    const rec = habitDates(h);
    const base = { stage: 'new', streak: 0, resetAt: null, first: null, recordedToday: rec.has(t), dueToday: isScheduled(h, t) };
    const first = [...rec].filter((d) => d <= end).sort()[0];
    if (!first) return base;
    let stage = 'healthy', streak = 0, resetAt = null, skippedOn = null;
    for (let d = first; d <= end; d = addDays(d, 1)) {
      if (rec.has(d)) { streak++; stage = 'healthy'; continue; }
      if (d === end || !isScheduled(h, d) || stage === 'reset') continue;
      skippedOn = d;
      if (stage === 'healthy') stage = 'wilting';
      else if (stage === 'wilting') stage = 'withered';
      else { stage = 'reset'; streak = 0; resetAt = d; }
    }
    return { ...base, stage, streak, resetAt, first, skippedOn };
  }
  // The look of one flower: 'dried' (dead) if planted before the habit's last reset, else the habit's stage.
  function flowerStage(e, st) {
    if (st.resetAt && e.date < st.resetAt) return 'dried';
    return st.stage === 'wilting' || st.stage === 'withered' ? st.stage : 'healthy';
  }
  // Draw an entry's flower in its stage; flowers from before a reset use the dead look.
  const stagedFlower = (e, fs) => flowerSVG(e.flower, fs === 'dried' ? 'dead' : fs);
  const entriesOn = (d, hid) => S.entries.filter((e) => e.date === d && (!hid || e.habitId === hid)).sort((a, b) => a.ts - b.ts);

  // ─── Small UI helpers ───
  let toastTimer = null, bannerTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }
  function banner({ title, body, go }) {
    const el = $('#banner');
    el.innerHTML = `<span class="app-icon">${flowerSVG('daisy')}</span><span class="body"><span class="row-between"><strong>${esc(title)}</strong><span class="meta">now</span></span><span>${esc(body)}</span></span>`;
    el.hidden = false;
    el.onclick = () => { el.hidden = true; if (go) go(); };
    el.setAttribute('role', 'button');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { el.hidden = true; }, 6000);
  }
  const habitIcon = (h) => `<span class="habit-icon" aria-hidden="true">${flowerImg(h.flower)}</span>`;
  const navHead = (title, right = '') =>
    `<div class="nav-head"><button class="btn-icon outline" data-action="back" aria-label="Back"><i class="ti ti-chevron-left"></i></button><div class="title">${esc(title)}</div><div class="right">${right}</div></div>`;
  function scheduleText(h) {
    const d = [...h.days].sort();
    const names = d.map((i) => DAY_SHORT[i]).join(', ');
    if (h.repeat === 'biweekly') return `Every 2 weeks on ${names}`;
    if (h.repeat === 'monthly') {
      const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
      return `Monthly on the ${[...(h.monthDays || [])].sort((a, b) => a - b).map(ord).join(', ')}`;
    }
    if (d.length === 7) return 'Every day';
    if (d.join() === '0,1,2,3,4') return 'Weekdays';
    if (d.join() === '5,6') return 'Weekends';
    return d.map((i) => DAY_SHORT[i]).join(', ');
  }

  const STAGE_CHIP = { new: 'Not started', healthy: 'Healthy', wilting: 'Wilting', withered: 'Withered', reset: 'Streak reset' };
  // Today card health bar: label and filled segments (of 3) per look.
  const HEALTH = { new: ['NOT STARTED', 0], healthy: ['HEALTHY', 3], wilting: ['WILTING', 2], withered: ['WITHERED', 1], dead: ['STREAK RESET', 0] };
  // Bouquet crop per flower, used by calendar day cells.
  const ART_FOR = { poppy: 'bloom', marigold: 'bloom', calla: 'bloom', lupine: 'spike', lily: 'star' };
  const stageChip = (st) => `<span class="chip ${st.stage}"><span class="dot"></span>${STAGE_CHIP[st.stage]}</span>`;
  function stageMsg(h, st) {
    const skipped = st.skippedOn ? fmtDay(st.skippedOn, { weekday: 'long' }) : '';
    if (st.recordedToday) return 'Done today. Its flowers are healthy.';
    switch (st.stage) {
      case 'new': return st.dueToday ? 'Snap it today to plant your first flower.' : `Starts on your next scheduled day (${scheduleText(h)}).`;
      case 'wilting': return `Skipped ${skipped}, so its flowers are wilting. Snap it once to bring them back.`;
      case 'withered': return 'Withered. Skip the next scheduled day and this streak resets.';
      case 'reset': return 'Streak reset and the garden died. Snap it to grow a new one. Your photos stay in the Gallery.';
      default: return st.dueToday ? 'Due today.' : 'Rest day. Nothing wilts today.';
    }
  }

  // ─── Screens ───
  function screenToday() {
    const t = today();
    const hs = activeHabits();
    const due = hs.filter((h) => isScheduled(h, t));
    const done = due.filter((h) => habitState(h).recordedToday).length;
    // Done cards sink to the bottom; the rest keep their order.
    const rows = hs.map((h) => ({ h, st: habitState(h) }))
      .sort((a, b) => Number(a.st.recordedToday) - Number(b.st.recordedToday));
    const cards = rows.map(({ h, st }) => {
      const look = { new: 'new', healthy: 'healthy', wilting: 'wilting', withered: 'withered', reset: 'dead' }[st.stage];
      const [label, filled] = HEALTH[look];
      const bars = [0, 1, 2].map((i) => `<span class="${i < filled ? 'on' : ''}"></span>`).join('');
      const done = st.recordedToday;
      return `<div class="hcard is-${look}${done ? ' is-done' : ''}">
        <div class="hcard-art" aria-hidden="true">
          <span class="hcard-streak"><img src="assets/lightning.svg" width="12" height="12" alt="">${st.streak}</span>
          ${look === 'new' ? `<span class="hcard-sprout">${sproutSVG()}</span>` : `<span class="hcard-bouquet">${flowerImg(h.flower)}</span>`}
        </div>
        <div class="hcard-body">
          <div class="hcard-top">
            <button class="hcard-text" data-action="edit-habit" data-id="${h.id}" aria-label="Edit ${esc(h.name)}, ${esc(STAGE_CHIP[st.stage])}${done ? ', done today' : ''}, streak ${st.streak}">
              <span class="hcard-title">${esc(h.name)}</span>
              <span class="hcard-sub">${esc(scheduleText(h))}</span>
            </button>
            ${done ? '<span class="hcard-action done" role="img" aria-label="Done today"><img src="assets/check.svg" width="16" height="16" alt=""></span>'
              : `<button class="hcard-action" data-action="snap-habit" data-id="${h.id}" aria-label="Snap ${esc(h.name)}"><img src="assets/camera.svg" width="16" height="16" alt=""></button>`}
          </div>
          <div class="hcard-health"><span class="hcard-label">${label}</span><span class="hcard-bars">${bars}</span></div>
        </div>
      </div>`;
    }).join('');
    return `<div class="scroll today">
      <header class="today-head">
        <div class="today-titles"><p>${esc(fmtDay(t))}</p><h1>Today</h1>
          <p class="today-sum">${due.length ? `${done} of ${due.length} scheduled habits done` : 'No habits scheduled today'}</p></div>
        <button class="add-habit" data-action="new-habit"><img src="assets/plus.svg" width="16" height="16" alt="">Habit</button>
      </header>
      ${hs.length ? `<div class="hcards">${cards}</div>`
        : `<div class="empty"><div class="flowers">${flowerSVG('tulip')}${flowerSVG('sunflower')}${flowerSVG('cornflower')}</div>
          <div class="stack-2"><h2 class="h2">Plant your first habit</h2><p class="small muted">Pick a habit, the days you'll do it and a flower. Each time you snap it, a flower grows.</p></div>
          <button class="btn btn-primary btn-block" data-action="new-habit">New habit</button></div>`}
    </div>`;
  }

  // ─── Garden (redesign): one habit at a time, a month card per month since it was created ───
  // Bouquet crops for a calendar day, one per art type (the "bloom" crop is from the Figma design;
  // the others are the Today-card crops scaled to the same zoom).
  const CELL_CROP = {
    bloom: 'width:337.35%;height:412.18%;left:-145.87%;top:-84.14%',
    spike: 'width:337.35%;height:412.18%;left:-60%;top:-82.2%',
    star: 'width:337.35%;height:412.18%;left:-214.1%;top:-71%',
  };
  const shortTime = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${h % 12 || 12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
  const maskIcon = (name, cls = '') => `<span class="mask-icon ${cls}" style="--icon:url(assets/${name}.svg)" aria-hidden="true"></span>`;

  function screenGarden() {
    const hs = activeHabits();
    // Selected chip uses the filled icon, the other the regular one.
    const chip = (id, icon, label) => { const on = UI.gardenView === id; return `<button class="view-chip" data-action="garden-view" data-v="${id}" aria-pressed="${on}">${maskIcon(on ? icon + '-fill' : icon)}${label}</button>`; };
    const chips = `<div class="view-chips" role="group" aria-label="Show garden or gallery">${chip('garden', 'flower-tulip', 'Garden')}${chip('photo', 'images-square', 'Gallery')}</div>`;
    if (!hs.length) {
      return `<div class="garden2">${chips}<div class="empty"><div class="flowers">${flowerSVG('daisy')}</div><p class="small muted">Your garden is empty. Create a habit and snap it to plant the first flower.</p>
        <button class="btn btn-primary btn-block" data-action="new-habit">New habit</button></div></div>`;
    }
    if (!habitById(UI.calHabit) || habitById(UI.calHabit).deletedOn) UI.calHabit = hs[0].id;
    const h = habitById(UI.calHabit);
    const st = habitState(h);
    const look = { new: 'new', healthy: 'healthy', wilting: 'wilting', withered: 'withered', reset: 'dead' }[st.stage];
    const [label, filled] = HEALTH[look];
    const bars = [0, 1, 2].map((i) => `<span class="${i < filled ? 'on' : ''}"></span>`).join('');
    const many = hs.length > 1;
    const caret = (dir, icon, text) => many ? `<button class="caret-btn" data-action="garden-habit" data-dir="${dir}" aria-label="${text}"><img src="assets/${icon}.svg" width="16" height="16" alt=""></button>` : '<span class="caret-btn" aria-hidden="true"></span>';
    return `<div class="garden2">
      ${chips}
      <div class="gh-body${UI.slide ? ` slide-${UI.slide}` : ''}">
        <div class="gh-head">
          <div class="gh-title">${caret(-1, 'caret-left', 'Previous habit')}<h1>${esc(h.name)}</h1>${caret(1, 'caret-right', 'Next habit')}</div>
          <p class="gh-when"><img src="assets/clock.svg" width="16" height="16" alt="">${esc(scheduleText(h))} at ${esc(shortTime(h.time))}</p>
          <div class="gh-health is-${look}"><span class="hcard-health"><span class="hcard-label">${label}</span><span class="hcard-bars">${bars}</span></span></div>
        </div>
        ${UI.gardenView === 'photo' ? `<div class="cal-wrap">
          <img class="cal-fade" src="assets/calendar-fade.png" alt="" aria-hidden="true">
          <div class="cal-scroll" id="cal-scroll">${monthCards(h, st)}</div>
        </div>` : landPlot(h, st)}
      </div>
    </div>`;
  }

  // Which drawing each flower stage uses on the land; the grey flowers left after a reset use the withered one.
  const LAND_ART = { healthy: '', wilting: 'wilting', withered: 'withered', dried: 'withered' };
  // Planting spots on the land's grassy top (% of the land image, stem base), most spread-out first.
  const LAND_SPOTS = [[56.2,43.8],[9.8,16.5],[21.8,80.2],[93.8,53.7],[45.0,5.0],[57.8,82.6],[80.2,19.0],[32.2,29.8],[37.5,60.3],[80.2,74.4],[59.2,21.5],[76.5,41.3],[64.5,62.8],[26.2,7.4],[39.8,81.0],[91.5,34.7],[78.8,57.9],[50.2,68.6],[47.2,30.6],[58.5,6.6],[19.5,26.4],[37.5,16.5],[70.5,28.1],[26.2,66.9],[48.8,54.5],[69.8,12.4],[68.2,76.0],[66.8,49.6],[48.8,16.5],[87.8,65.3],[60.8,33.1],[81.0,30.6],[86.2,45.5],[27.0,19.0],[35.2,71.1],[73.5,66.9],[59.2,71.9],[58.5,54.5],[18.8,14.0],[35.2,5.8],[48.8,78.5],[30.8,82.6],[67.5,39.7],[47.2,40.5],[39.8,25.6],[94.5,43.8],[56.2,62.8],[75.0,50.4],[86.2,55.4],[45.0,62.0],[42.8,72.7],[66.8,20.7],[71.2,58.7],[54.8,28.1],[62.3,14.0],[27.8,75.2],[51.7,9.1],[54.0,36.4],[83.2,38.0],[31.5,12.4],[80.2,65.3],[73.5,19.8],[40.5,33.1],[33.0,22.3],[12.8,23.1],[26.2,26.4],[75.0,33.9],[50.2,47.1],[41.2,10.7],[55.5,14.9],[84.8,24.8],[45.8,23.1],[31.5,62.8],[21.8,72.7],[74.2,78.5],[81.8,50.4],[66.0,69.4],[63.7,81.0],[51.7,22.3],[76.5,25.6],[63.7,26.4],[61.5,40.5],[65.2,56.2],[54.0,75.2],[65.2,8.3],[66.8,33.1],[71.2,44.6],[60.8,47.9],[90.8,59.5],[40.5,66.1],[34.5,77.7],[21.0,19.8],[87.0,30.6],[51.0,60.3],[24.8,13.2],[42.8,18.2],[88.5,39.7],[90.8,48.8],[81.0,44.6],[55.5,49.6],[84.0,61.2],[72.8,72.7],[45.0,82.6],[46.5,10.7],[52.5,82.6],[21.0,9.1],[15.0,18.2],[45.0,35.5],[42.8,57.0],[64.5,44.6],[70.5,52.9],[60.8,59.5],[75.8,62.0],[60.0,66.1],[55.5,68.6],[83.2,69.4],[30.0,70.2],[77.2,70.2],[63.0,75.2],[13.5,13.2]];
  // ─── Garden time of day: two looks only, morning (light) from 5am and night (dark) from 7pm ───
  // Follows the real clock unless the demo panel pins it to morning or night.
  const TIMES = {
    morning: { label: 'Morning', icon: 'sunrise' },
    day: { label: 'Daytime', icon: 'sun' },
    evening: { label: 'Evening', icon: 'sunset' },
    night: { label: 'Night', icon: 'moon-stars' },
  };
  function timePhase() {
    if (S.timeMode === 'morning' || S.timeMode === 'night') return S.timeMode;
    const hr = new Date().getHours();
    return hr >= 5 && hr < 19 ? 'morning' : 'night';
  }
  // Night extras, drawn once into the screen's sky layer: stars across the top, fireflies drifting over the garden.
  (() => {
    const r = (k) => hash(k);
    $('.sky-stars').style.boxShadow = Array.from({ length: 22 }, (_, i) => `${Math.round(r('sx' + i) * 393)}px ${Math.round(14 + r('sy' + i) * 200)}px 0 ${r('ss' + i) > 0.7 ? 1 : 0.5}px rgba(255,255,255,${(0.5 + r('so' + i) * 0.5).toFixed(2)})`).join(',');
    $('#fireflies').innerHTML = Array.from({ length: 14 }, (_, i) => `<span class="firefly" style="left:${(6 + r('fx' + i) * 88).toFixed(1)}%;top:${(36 + r('fy' + i) * 46).toFixed(1)}%;--d:${(4 + r('fd' + i) * 5).toFixed(1)}s;--delay:-${(r('ft' + i) * 8).toFixed(1)}s;--dx:${Math.round((r('fa' + i) - 0.5) * 60)}px;--dy:${Math.round((r('fb' + i) - 0.5) * 50)}px"></span>`).join('');
  })();
  const soundBtn = () => `<button class="sound-btn" data-action="garden-sound" aria-pressed="${!!UI.sound}" aria-label="Garden sounds"><i class="ti ti-${UI.sound ? 'volume' : 'volume-off'}" aria-hidden="true"></i></button>`;
  // Time of day on the whole screen. Set in place, so the sky cross-fades instead of jumping.
  function applyTime() {
    const ph = timePhase();
    $('#device').dataset.time = ph;
    if (ph === 'night') { const bee = $('.garden-bee'); if (bee) bee.remove(); } // bees go home at night
  }

  // Garden view: the habit is a piece of land with one flower for every time it was done.
  // When a streak resets the garden dies: its flowers disappear and only the last two stay, grey.
  // The next snap starts a new garden (the grey ones go). Photos are never removed (see Gallery).
  const GREY_LEFT = 2;
  function landPlot(h, st) {
    const list = S.entries.filter((e) => e.habitId === h.id && e.date <= today()).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts));
    const alive = st.resetAt ? list.filter((e) => e.date >= st.resetAt) : list;
    const dead = alive.length ? [] : list.slice(-GREY_LEFT);
    const shown = (alive.length ? alive : dead).slice(-LAND_SPOTS.length);
    // Flowers get smaller as the garden fills up: 54px with up to 6 flowers, down to 32px when it's full.
    const size = Math.round(Math.max(32, Math.min(54, 54 - (shown.length - 6) * 0.48)));
    const flowers = shown.map((e, i) => {
      const [x, y] = LAND_SPOTS[i];
      const fs = flowerStage(e, st);
      const tilt = Math.round((hash(e.id) - 0.5) * 14);
      const label = fmtDay(e.date, { weekday: 'long', month: 'long', day: 'numeric' }) + (fs === 'dried' ? ', died when the streak reset' : '');
      return `<button class="land-flower is-${fs}" style="left:${x}%;top:${y}%;z-index:${Math.round(y * 10)};--h:${size}px;--tilt:${tilt}deg" data-action="day" data-date="${e.date}" data-habit="${h.id}" aria-label="${esc(label)}">${flowerImg(e.flower, '', LAND_ART[fs])}</button>`;
    }).join('');
    // Entries count every snap ever made for this habit, including ones whose flowers died.
    const entries = list.length;
    const caption = alive.length ? `${alive.length} flower${alive.length === 1 ? '' : 's'} growing`
      : dead.length ? 'This garden died. Snap it to grow a new one'
      : st.dueToday ? 'Snap it today to plant your first flower' : 'Snap it to plant your first flower';
    return `<div class="land-wrap" data-streak="${st.streak}">
        ${soundBtn()}
        <div class="land" role="group" aria-label="${esc(h.name)} garden, ${esc(caption)}">
        <img class="land-ground" src="assets/garden/land.png" alt="">${flowers}</div>
        ${alive.length ? '' : `<p class="land-caption">${esc(caption)}</p>`}
        <div class="land-stats">
          <span><img src="assets/lightning-fill.svg" width="16" height="16" alt="">${st.streak} streak${st.streak === 1 ? '' : 's'}</span>
          <span class="land-stats-rule" aria-hidden="true"></span>
          <span><img src="assets/notepad.svg" width="16" height="16" alt="">${entries} entr${entries === 1 ? 'y' : 'ies'}</span>
        </div>
        <div class="land-actions">
          <button class="land-btn ${st.recordedToday ? 'snapped' : 'primary'}" data-action="snap-habit" data-id="${h.id}"><img src="assets/camera-fill.svg" width="24" height="24" alt="">${st.recordedToday ? 'Snap again' : 'Snap'}</button>
          <button class="land-btn icon" data-action="edit-habit" data-id="${h.id}" aria-label="Edit habit" title="Edit habit"><img src="assets/pencil-simple-line.svg" width="24" height="24" alt=""></button>
        </div></div>`;
  }

  function monthCards(h, st) {
    const t = today();
    const rec = habitDates(h);
    const art = CELL_CROP[ART_FOR[h.flower] || 'bloom'];
    const photo = UI.gardenView === 'photo';
    const first = parseKey(h.created < t ? h.created : t);
    const last = parseKey(t);
    const months = [];
    for (let y = first.getFullYear(), m = first.getMonth(); y < last.getFullYear() || (y === last.getFullYear() && m <= last.getMonth()); m === 11 ? (y++, m = 0) : m++) months.push([y, m]);
    const head = '<div class="cal-week cal-dow" aria-hidden="true">' + 'MTWTFSS'.split('').map((c) => `<span>${c}</span>`).join('') + '</div>';
    const cards = months.map(([y, m]) => {
      const firstKey = keyOf(new Date(y, m, 1));
      const start = addDays(firstKey, -dow(firstKey));
      const daysIn = new Date(y, m + 1, 0).getDate();
      const weeks = Math.ceil((dow(firstKey) + daysIn) / 7);
      let rows = '';
      for (let w = 0; w < weeks; w++) {
        let cells = '';
        for (let i = 0; i < 7; i++) {
          const d = addDays(start, w * 7 + i);
          const dt = parseKey(d);
          const n = dt.getDate();
          if (dt.getMonth() !== m) { cells += `<span class="cal-day other" aria-hidden="true">${n}</span>`; continue; }
          const e = rec.has(d) && d <= t ? entriesOn(d, h.id)[0] : null;
          const dateLabel = fmtDay(d, { weekday: 'long', month: 'long', day: 'numeric' });
          if (e) {
            // The Gallery keeps every photo as it was, even from before a streak reset.
            const img = photo ? `<img class="cal-photo" src="${photoSrc(e)}" alt="">` : `<img class="cal-art" src="assets/garden-art.png" alt="" style="${art}">`;
            cells += `<button class="cal-day has-entry${photo ? ' has-photo' : ''}" data-action="day" data-date="${d}" data-habit="${h.id}" aria-label="${esc(`${dateLabel}, done`)}">${img}</button>`;
          } else {
            cells += `<button class="cal-day${d === t ? ' today' : ''}" data-action="day" data-date="${d}" data-habit="${h.id}" aria-label="${esc(dateLabel)}"${d > t ? ' disabled' : ''}>${n}</button>`;
          }
        }
        rows += `<div class="cal-week">${cells}</div>`;
      }
      return `<section class="cal-month" aria-label="${esc(new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}">
        <h2>${esc(new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h2>
        <div class="cal-grid">${head}<div class="cal-weeks">${rows}</div></div></section>`;
    });
    // A bee flies along a dashed trail between each month and the next.
    const bee = `<div class="cal-link" aria-hidden="true"><div class="bee-group"><div class="bee-inner">
        <div class="bee-trail"><div class="bee-trail-box"><img src="assets/bee-trail.svg" alt=""></div></div>
        <div class="bee"><img src="assets/garden/bee.svg" alt=""></div></div></div></div>`;
    return cards.join(bee);
  }

  // ─── Profile: who you are, your stats, accountability partners and account ───
  // Longest streak a habit ever had (same rules as habitState: only a reset ends a run).
  function bestStreak(h) {
    const rec = habitDates(h), t = today();
    const end = h.deletedOn && h.deletedOn < t ? h.deletedOn : t;
    const first = [...rec].filter((d) => d <= end).sort()[0];
    if (!first) return 0;
    let stage = 'healthy', streak = 0, best = 0;
    for (let d = first; d <= end; d = addDays(d, 1)) {
      if (rec.has(d)) { streak++; stage = 'healthy'; best = Math.max(best, streak); continue; }
      if (d === end || !isScheduled(h, d) || stage === 'reset') continue;
      stage = stage === 'healthy' ? 'wilting' : stage === 'wilting' ? 'withered' : 'reset';
      if (stage === 'reset') streak = 0;
    }
    return best;
  }
  // Activity graph (like GitHub's): one square per day for the last six months, a block of week columns per month,
  // rows Sunday to Saturday. Darker orange = more snaps that day.
  function activityGraph(mine) {
    const t = today(), td = parseKey(t);
    const count = {};
    mine.forEach((e) => { count[e.date] = (count[e.date] || 0) + 1; });
    const level = (n) => (n >= 3 ? 3 : n);
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(new Date(td.getFullYear(), td.getMonth() - i, 1));
    const sunRow = (k) => (dow(k) + 1) % 7; // 0 = Sunday
    const blocks = months.map((m) => {
      const first = keyOf(m), last = keyOf(new Date(m.getFullYear(), m.getMonth() + 1, 0));
      const cols = [];
      let col = Array(7).fill(null);
      for (let d = first; d <= last; d = addDays(d, 1)) {
        const r = sunRow(d);
        if (r === 0 && col.some(Boolean)) { cols.push(col); col = Array(7).fill(null); }
        col[r] = d;
      }
      cols.push(col);
      const html = cols.map((c) => `<div class="ag-col">${c.map((d) => {
        if (!d) return '<span class="ag-cell ag-blank"></span>';
        if (d > t) return '<span class="ag-cell future"></span>';
        const n = count[d] || 0;
        const label = `${fmtDay(d, { month: 'short', day: 'numeric' })}: ${n ? `${n} snap${n === 1 ? '' : 's'}` : 'no snaps'}`;
        return `<span class="ag-cell l${level(n)}${d === t ? ' today' : ''}" title="${label}" aria-label="${label}"></span>`;
      }).join('')}</div>`).join('');
      return `<div class="ag-month"><span class="ag-mlabel">${m.toLocaleDateString('en-US', { month: 'short' })}</span><div class="ag-cols">${html}</div></div>`;
    }).join('');
    const since = keyOf(months[0]);
    const total = mine.filter((e) => e.date >= since).length;
    return `<section class="ag" aria-label="Activity">
        <div class="ag-head"><h2 class="pf-head">Activity</h2><span class="ag-total">${total} snaps in 6 months</span></div>
        <div class="ag-body"><div class="ag-days" aria-hidden="true"><span></span>${'SMTWTFS'.split('').map((c) => `<span>${c}</span>`).join('')}</div>
          <div class="ag-scroll" id="ag-scroll">${blocks}</div></div>
        <div class="ag-legend" aria-hidden="true">Less<span class="ag-cell l0"></span><span class="ag-cell l1"></span><span class="ag-cell l2"></span><span class="ag-cell l3"></span>More</div>
      </section>`;
  }
  const PROFILE_DEFAULT = { name: 'Jamie Rivera', email: '' };
  const profile = () => Object.assign({}, PROFILE_DEFAULT, S.profile || {});
  function screenSettings() {
    const p = profile();
    const hs = activeHabits();
    const t = today();
    const mine = S.entries.filter((e) => e.date <= t);
    const days = new Set(mine.map((e) => e.date)).size;
    const growing = hs.reduce((n, h) => { const st = habitState(h); return n + mine.filter((e) => e.habitId === h.id && (!st.resetAt || e.date >= st.resetAt)).length; }, 0);
    const best = S.habits.reduce((m, h) => Math.max(m, bestStreak(h)), 0);
    const initials = p.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    const stat = (icon, value, label) => `<div class="pf-stat"><span class="pf-stat-icon">${icon}</span><span class="pf-stat-value">${value}</span><span class="pf-stat-label">${label}</span></div>`;
    const permText = { default: 'Not set up', granted: 'On', denied: 'Blocked' }[S.settings.permission];
    const name = UI.editName
      ? `<input class="pf-name-input" data-input="pf-name" value="${esc(p.name)}" maxlength="30" aria-label="Your name" autocomplete="name">`
      : `<h1 class="pf-name">${esc(p.name)}</h1>`;
    return `<div class="scroll pf">
      <header class="pf-top">
        <span class="pf-avatar" aria-hidden="true">${esc(initials)}</span>
        <button class="pf-round" data-action="pf-edit" aria-label="${UI.editName ? 'Save name' : 'Edit name'}"><i class="ti ti-${UI.editName ? 'check' : 'pencil'}" aria-hidden="true"></i></button>
      </header>
      ${name}
      <p class="pf-sub">${hs.length} active habit${hs.length === 1 ? '' : 's'} <span aria-hidden="true">•</span> ${mine.length} entr${mine.length === 1 ? 'y' : 'ies'}</p>

      <div class="pf-stats">
        ${stat('<img src="assets/lightning-fill.svg" width="16" height="16" alt="">', best, 'Longest streak')}
        ${stat('<img src="assets/notepad.svg" width="16" height="16" alt="">', mine.length, 'Total entries')}
        ${stat('<i class="ti ti-flower" aria-hidden="true"></i>', growing, 'Flowers growing')}
        ${stat('<i class="ti ti-calendar-check" aria-hidden="true"></i>', days, 'Days snapped')}
      </div>

      ${activityGraph(mine)}
      <h2 class="pf-head">Accountability partners</h2>
      <section class="pf-partner">
        <span class="pf-partner-icon" aria-hidden="true"><i class="ti ti-plant-2"></i></span>
        <h2>Grow gardens together</h2>
        <p>Plant side by side with friends. Peek at each other's gardens, cheer on streaks, and send a bee to buzz anyone who's wilting.</p>
        <button class="pf-partner-btn" data-action="pf-invite">Invite friends</button>
      </section>
      <button class="pf-row" data-action="pf-code"><span class="grow">Accept invite code?</span><i class="ti ti-chevron-right" aria-hidden="true"></i></button>

      <h2 class="pf-head">Account information</h2>
      <button class="pf-row" data-action="pf-email"><span class="grow"><span class="pf-row-title">Email</span>${p.email ? `<span class="pf-row-sub">${esc(p.email)}</span>` : ''}</span><i class="ti ti-chevron-right" aria-hidden="true"></i></button>
      <button class="pf-row" data-action="pf-plan"><span class="grow"><span class="pf-row-title">Account plan</span><span class="pf-row-sub">Your trial ends in 28 days</span></span><span class="pf-badge">Trial</span><i class="ti ti-chevron-right" aria-hidden="true"></i></button>
      <div class="pf-row static"><span class="grow"><span class="pf-row-title">Notifications</span><span class="pf-row-sub">Reminders are set per habit</span></span><span class="pf-row-value">${permText}</span></div>
    </div>`;
  }

  // ─── Onboarding (new users): three screens, then create the first habit ───
  const ONBOARDING = [
    null, // Welcome screen, drawn separately.
    { img: 'assets/onboard-camera.png', w: 280, h: 280, title: 'Start a habit.<br>Record it.', body: 'Record each time you begin something: a workout, a study session, a walk.', cta: 'Continue' },
    { img: 'assets/onboard-garden.png', w: 234, h: 280, title: 'Watch your garden grow', body: 'Every snap plants a new flower. Keep showing up, and watch your garden bloom over time.', cta: 'Create your first habit' },
  ];
  function screenOnboarding() {
    const i = UI.onb || 0, o = ONBOARDING[i];
    const bars = ONBOARDING.map((_, j) => `<span class="${j <= i ? 'on' : ''}"></span>`).join('');
    const body = !o
      ? `<div class="onb-body onb-welcome"><div class="onb-brand"><p>Your own digital garden</p><h1>Snappp!</h1></div>
          <button class="onb-cta" data-action="onb-next">Continue</button></div>
         <div class="onb-bouquet" aria-hidden="true"><img src="assets/garden-art.png" alt=""></div>`
      : `<div class="onb-body"><img class="onb-img" src="${o.img}" width="${o.w}" height="${o.h}" alt="">
          <div class="onb-text"><h1>${o.title}</h1><p>${o.body}</p></div>
          <div class="onb-foot"><button class="onb-skip" data-action="onb-done">Skip</button><button class="onb-cta" data-action="${i === ONBOARDING.length - 1 ? 'onb-done' : 'onb-next'}">${o.cta}</button></div></div>`;
    return `<section class="onb${UI.slide ? ' slide-' + UI.slide : ''}" aria-label="Welcome, step ${i + 1} of ${ONBOARDING.length}"><div class="onb-bars" aria-hidden="true">${bars}</div>${body}</section>`;
  }

  // ─── Habit form (redesign): step 1 seeds + name, step 2 reminders ───
  const SEEDS = FLOWERS.map((f) => ({ flower: f.id, name: f.name }));
  const seedIndex = (flower) => Math.max(0, SEEDS.findIndex((x) => x.flower === flower));
  const REPEATS = [['daily', 'Daily'], ['weekly', 'Weekly'], ['biweekly', 'Every two weeks'], ['monthly', 'Monthly']];
  const BEFORE = [[0, 'At the habit time'], [10, '10 minutes before'], [30, '30 minutes before'], [60, '1 hour before']];
  const capFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  function screenHabitForm(v) {
    const err = v.err || {};
    // Title on the left, step number on the right (Figma 1932:2692).
    const head = (title) => `<header class="hf-head"><button class="hf-back" data-action="hf-back" aria-label="Back"><img src="assets/caret-left-24.svg" width="24" height="24" alt=""></button><h1>${title}</h1><span class="hf-step" aria-label="Step ${v.step === 2 ? 2 : 1} of 2">${v.step === 2 ? 2 : 1}/2</span></header>`;
    if (v.step !== 2) {
      const seed = SEEDS[seedIndex(v.flower)];
      return `<div class="hf">
        ${head(v.id ? 'Edit your habit' : 'Define your habit')}
        <section class="hf-sec hf-seeds"><h2>Choose the seeds</h2>
          <div class="seed-picker">
            <button class="seed-nav" data-action="hf-seed" data-dir="-1" aria-label="Previous seeds"><img src="assets/caret-left-24.svg" width="24" height="24" alt=""></button>
            <div class="seed-card" role="img" aria-label="${esc(seed.name)}, flower ${seedIndex(v.flower) + 1} of ${SEEDS.length}">${flowerImg(seed.flower)}</div>
            <button class="seed-nav" data-action="hf-seed" data-dir="1" aria-label="Next seeds"><img src="assets/caret-right-24.svg" width="24" height="24" alt=""></button>
          </div>
          </section>
        <section class="hf-sec hf-name"><div class="hf-label"><h2>Name your habit</h2><p>Start with something small and specific</p></div>
          <input class="hf-input${err.name ? ' error' : ''}" data-input="hf-name" maxlength="40" autocomplete="off" placeholder="Try “Read” or “Run”" value="${esc(v.title)}" aria-label="Habit name">
          ${err.name ? `<p class="hf-err">${esc(err.name)}</p>` : ''}
          <div class="hf-suggest" id="hf-suggestions" aria-label="Suggestions">${suggestionHTML(suggestionsFor(v.title))}</div></section>
        <button class="hf-cta" data-action="hf-next">Next</button>
      </div>`;
    }
    const monthBtns = Array.from({ length: 31 }, (_, i) => i + 1).map((n) => `<button class="hf-mday" data-action="hf-mday" data-n="${n}" aria-pressed="${v.monthDays.includes(n)}" aria-label="Day ${n}">${n}</button>`).join('');
    const dayBtns = 'MTWTFSS'.split('').map((c, i) => `<button class="hf-day" data-action="hf-day" data-d="${i}" aria-pressed="${v.days.includes(i)}" aria-label="${DAY_SHORT[i]}">${c}</button>`).join('');
    const blocked = S.settings.permission === 'denied';
    return `<div class="hf">
      ${head('Reminders')}
      <section class="hf-sec"><h2>Repeat</h2>
        <div class="hf-repeat" role="group" aria-label="Repeat">${REPEATS.map(([id, label]) => `<button class="hf-chip" data-action="hf-repeat" data-r="${id}" aria-pressed="${v.repeat === id}">${label}</button>`).join('')}</div></section>
      <section class="hf-sec"><h2>On</h2>
        ${v.repeat === 'monthly' ? `<div class="hf-month" role="group" aria-label="Days of the month">${monthBtns}</div>` : `<div class="hf-days" role="group" aria-label="Days">${dayBtns}</div>`}
        ${err.days ? `<p class="hf-err">${esc(err.days)}</p>` : ''}</section>
      <section class="hf-sec"><h2>Habit time</h2>
        <label class="hf-pill">${esc(fmtTime(v.time))}<input type="time" data-change="hf-time" value="${esc(v.time)}" aria-label="Habit time"></label></section>
      <section class="hf-sec hf-grow">
        <div class="hf-row"><h2>Send reminder</h2>
          <label class="hf-switch"><input type="checkbox" data-change="hf-reminder" ${v.reminder ? 'checked' : ''} aria-label="Send reminder"><span></span></label></div>
        <label class="hf-pill${v.reminder ? '' : ' off'}">${esc((BEFORE.find(([m]) => m === v.before) || BEFORE[0])[1])}<img src="assets/caret-down.svg" width="16" height="16" alt="" class="hf-caret">
          <select data-change="hf-before" aria-label="When to remind" ${v.reminder ? '' : 'disabled'}>${BEFORE.map(([m, label]) => `<option value="${m}" ${m === v.before ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        ${blocked ? '<p class="hf-help">Notifications are blocked for Snappp. Turn them on in your phone\'s Settings to get reminders.</p>' : ''}</section>
      <button class="hf-cta" data-action="hf-create">${v.id ? 'Save changes' : 'Create habit'}</button>
      ${v.id ? '<button class="hf-delete" data-action="hf-delete">Delete habit</button>' : ''}
    </div>`;
  }
  const suggestionHTML = (list) => list.map((n) => `<button type="button" class="hf-chip filled" data-action="hf-suggest" data-name="${esc(n)}">${esc(n)}</button>`).join('');

  function screenCapture(v) {
    const h = habitById(v.habitId);
    return `<div class="camera" id="cam-wrap">
      ${S.fakeCamera ? '<canvas class="viewfinder" id="fakecam" width="540" height="720"></canvas>' : '<video id="cam" playsinline muted autoplay></video>'}
      <div class="cam-top"><button class="btn-icon" data-action="back" aria-label="Close camera"><i class="ti ti-x"></i></button><span class="cam-label">${esc(h ? h.name : '')}</span><span style="width:36px"></span></div>
      <div class="cam-error" id="cam-error" hidden></div>
      <div class="cam-bottom" id="cam-bottom"><button class="shutter" data-action="shutter" aria-label="Take photo" disabled></button><p class="cam-hint">Live photos only. Uploads from your library aren't allowed.</p></div>
    </div>`;
  }
  function screenReview(v) {
    const h = habitById(v.habitId);
    return `${navHead('New entry', '')}
      <div class="scroll"><div class="stack-4">
        <img class="photo tall" src="${v.photo}" alt="Photo you just took">
        <div class="row">${habitIcon(h)}<div><div class="h3">${esc(h.name)}</div><div class="xs muted">${esc(fmtDay(today()))} · plants a ${esc(flowerName(h.flower).toLowerCase())}</div></div></div>
        <label class="field"><span>Reflection <span class="muted" style="font-weight:500">(optional)</span></span><textarea id="reflection" rows="3" maxlength="280" placeholder="How did it go?"></textarea></label>
        <button class="btn btn-primary btn-block" data-action="save-entry">Save to today</button>
        <button class="btn btn-ghost btn-block" data-action="retake">Retake photo</button>
      </div></div>`;
  }

  // ─── Streak milestone: reaching 20 invites butterflies into the garden ───
  function celebrate(h, streak) { openSheet({ type: 'celebrate', habitId: h.id, streak }); }
  function celebrateHTML(sh) {
    const h = habitById(sh.habitId);
    const flutter = [0, 1, 2, 3, 4].map((i) => `<span class="cele-bf b${i}">${butterflySVG(BUTTERFLY_COLOURS[i % 2])}</span>`).join('');
    const confetti = Array.from({ length: 18 }, (_, i) => `<i style="--x:${Math.round((hash('cx' + i) - 0.5) * 300)}px;--y:${Math.round(-60 - hash('cy' + i) * 160)}px;--r:${Math.round(hash('cr' + i) * 540)}deg;--c:${['#f4a259', '#b9a3e3', '#a0ba2c', '#fa6c3a', '#f2c14e'][i % 5]};--d:${(hash('cd' + i) * 0.25).toFixed(2)}s"></i>`).join('');
    return `<div class="scrim center cele-scrim" data-action="scrim"><div class="cele" role="alertdialog" aria-labelledby="cele-title" aria-describedby="cele-text">
        <div class="cele-art" aria-hidden="true"><div class="cele-confetti">${confetti}</div><span class="cele-flower">${flowerImg(h.flower)}</span>${flutter}</div>
        <p class="cele-kicker"><img src="assets/lightning-fill.svg" width="16" height="16" alt="">${sh.streak} days in a row</p>
        <h2 class="cele-title" id="cele-title">Butterflies moved in!</h2>
        <p class="cele-text" id="cele-text">You kept “${esc(h.name)}” going ${sh.streak} days straight and the butterflies noticed. Keep snapping and they'll stay.</p>
        <button class="cele-cta" data-action="celebrate-close">See my garden</button>
      </div></div>`;
  }

  // ─── Day / flower detail (Figma 1930:2538) ───
  // Opens as a half-height sheet; expand to read it full screen. Full screen has a settings menu
  // (edit or delete the entry). The reflection is edited by tapping straight into the text.
  function dayHTML(sh) {
    const d = sh.date, h = sh.habitId ? habitById(sh.habitId) : null, es = entriesOn(d, sh.habitId), isToday = d === today();
    const titleHabit = h || (es[0] && habitById(es[0].habitId));
    const many = es.length > 1;
    const menuBtn = (id) => `<button class="entry-icon-btn" data-action="entry-menu" data-id="${id}" aria-label="Entry settings" aria-expanded="${sh.menu === id}"><img src="assets/dots-three-outline.svg" width="24" height="24" alt=""></button>`;
    const menu = (e) => sh.menu !== e.id ? '' : sh.confirm
      ? `<div class="entry-menu" role="dialog" aria-label="Delete entry"><p class="entry-menu-q">Delete this entry?</p><p class="entry-menu-note">The photo, reflection and its flower will be removed. This can't be undone.</p>
          <div class="entry-menu-row"><button class="entry-menu-btn" data-action="entry-menu-close">Cancel</button><button class="entry-menu-btn danger" data-action="entry-delete" data-id="${e.id}">Delete</button></div></div>`
      : `<div class="entry-menu" role="menu"><button role="menuitem" data-action="entry-edit" data-id="${e.id}"><i class="ti ti-pencil" aria-hidden="true"></i>Edit reflection</button>
          <button role="menuitem" class="danger" data-action="entry-delete-ask" data-id="${e.id}"><i class="ti ti-trash" aria-hidden="true"></i>Delete entry</button></div>`;
    const items = es.map((e) => {
      const eh = habitById(e.habitId) || { name: 'Habit' };
      const fs = flowerStage(e, habitState(eh));
      const note = fs === 'dried' ? '<span class="badge-soft">Before reset</span>' : eh.deletedOn ? '<span class="badge-soft">Deleted habit</span>' : '';
      return `<article class="entry">
          <div class="entry-date-row"><p class="entry-date">${esc(fmtDay(e.date, { weekday: 'long', month: 'long', day: 'numeric' }))}${!h && many ? ` · ${esc(eh.name)}` : ''}</p>${note}${sh.full && many ? menuBtn(e.id) : ''}</div>
          ${sh.full && many ? menu(e) : ''}
          <img class="entry-photo" src="${photoSrc(e)}" alt="Your photo for ${esc(eh.name)}">
          <div class="entry-text" contenteditable="plaintext-only" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Reflection, tap to edit" data-entry="${e.id}" data-placeholder="Tap to add a reflection">${esc(e.reflection || '')}</div>
        </article>`;
    }).join('');
    let empty = '<p class="small muted">No entry on this day.</p>';
    if (h && !isScheduled(h, d)) empty = `<p class="small muted">${esc(h.name)} isn't scheduled on ${esc(fmtDay(d, { weekday: 'long' }))}s, so nothing wilted.</p>`;
    else if (h && !isToday) empty = `<p class="small muted">${esc(h.name)} was skipped on this day.</p>`;
    if (isToday && h && !h.deletedOn) empty += `<button class="btn btn-primary btn-block" style="margin-top:16px" data-action="snap-habit" data-id="${h.id}"><i class="ti ti-camera"></i>Snap ${esc(h.name)}</button>`;
    const title = titleHabit
      ? `<span class="entry-title"><span class="entry-title-flower">${flowerImg(titleHabit.flower)}</span><span>${esc(titleHabit.name)}</span></span>`
      : `<span class="entry-title">${esc(fmtDay(d, { month: 'long', day: 'numeric' }))}</span>`;
    const right = sh.full
      ? (es.length === 1 ? menuBtn(es[0].id) : '<span class="entry-icon-btn" aria-hidden="true"></span>')
      : `<button class="entry-icon-btn" data-action="day-full" aria-label="Open full screen"><i class="ti ti-arrows-diagonal" aria-hidden="true"></i></button>`;
    const left = sh.full
      ? '<button class="entry-icon-btn" data-action="close-sheet" aria-label="Close"><img src="assets/caret-left-24.svg" width="24" height="24" alt=""></button>'
      : '<span class="entry-icon-btn" aria-hidden="true"></span>';
    const head = `<header class="entry-head">${left}${title}${right}</header>${sh.full && es.length === 1 ? menu(es[0]) : ''}`;
    return `<div class="scrim" data-action="scrim"><div class="sheet day-sheet${sh.full ? ' full' : ''}" role="dialog" aria-modal="true" aria-label="${esc(titleHabit ? titleHabit.name : 'Day')}">
        ${sh.full ? '' : '<button class="sheet-handle grab" data-action="day-full" aria-label="Open full screen"></button>'}
        ${head}<div class="entry-body">${es.length ? items : empty}</div></div></div>`;
  }
  // Save an inline-edited reflection when the text loses focus.
  document.addEventListener('focusout', (ev) => {
    const el = ev.target.closest && ev.target.closest('.entry-text');
    if (!el) return;
    const e = S.entries.find((x) => x.id === el.dataset.entry);
    const text = el.innerText.replace(/\s+$/, '').trim();
    if (!e || text === (e.reflection || '')) return;
    e.reflection = text.slice(0, 2000);
    save();
    toast('Reflection saved');
  });

  // ─── Sheets ───
  function sheetHTML() {
    const sh = UI.sheet;
    if (!sh) return '';
    if (sh.type === 'permission') {
      return `<div class="scrim center"><div class="alert" role="alertdialog" aria-label="Notification permission"><div class="body"><div class="h3">“Snappp” would like to send you notifications</div><p class="xs">Notifications may include alerts, sounds and icon badges.</p></div>
        <div class="actions"><button data-action="perm" data-v="denied">Don't allow</button><button data-action="perm" data-v="granted">Allow</button></div></div></div>`;
    }
    let body = '';
    if (sh.type === 'pick-habit') {
      const t = today();
      const hs = [...activeHabits()].sort((a, b) => Number(isScheduled(b, t)) - Number(isScheduled(a, t)));
      body = `<div class="sheet-head"><h2 class="h2">Which habit?</h2></div>${hs.map((h) => {
        const st = habitState(h);
        const note = st.recordedToday ? 'Snapped today. Another snap plants another flower.' : isScheduled(h, t) ? 'Due today' : 'Not scheduled today. You can still snap it.';
        return `<button class="list-row tappable plain-row" data-action="choose-habit" data-id="${h.id}">${habitIcon(h)}<div class="grow"><div class="h3">${esc(h.name)}</div><div class="xs muted">${esc(note)}</div></div><i class="ti ti-camera"></i></button>`;
      }).join('')}`;
    } else if (sh.type === 'day') {
      return dayHTML(sh);
    } else if (sh.type === 'celebrate') {
      return celebrateHTML(sh);
    } else if (sh.type === 'delete') {
      const h = habitById(sh.id);
      body = `<div class="sheet-head"><h2 class="h2">Delete ${esc(h.name)}?</h2></div>
        <p class="small muted" style="margin-bottom:20px">You'll stop getting reminders for it and it won't wilt any more. Its flowers, photos and reflections stay in your garden.</p>
        <button class="btn btn-dark btn-block" data-action="confirm-delete" data-id="${h.id}">Delete habit</button>
        <button class="btn btn-ghost btn-block" data-action="close-sheet">Keep it</button>`;
    }
    return `<div class="scrim" data-action="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sheet-handle"></div>${body}</div></div>`;
  }
  function openSheet(sheet) { UI.sheet = sheet; renderSheet(); }
  function closeSheet() { UI.sheet = null; renderSheet(); }
  function renderSheet() {
    // Save a reflection that's mid-edit before its text box is replaced.
    const a = document.activeElement;
    if (a && a.classList && a.classList.contains('entry-text')) a.blur();
    const sc = $('.day-sheet .entry-body'), keep = sc && UI.sheet && UI.sheet.type === 'day' ? sc.scrollTop : 0;
    const wasOpen = !!$('#overlay .scrim');
    $('#overlay').innerHTML = sheetHTML();
    // Re-rendering an open sheet shouldn't replay its fade and slide-in.
    if (wasOpen) document.querySelectorAll('#overlay .scrim, #overlay .sheet').forEach((el) => el.classList.add('still'));
    const nsc = $('.day-sheet .entry-body'); if (nsc && keep) nsc.scrollTop = keep;
  }

  // ─── Render ───
  const view = () => UI.stack[UI.stack.length - 1];
  function render() {
    const v = view();
    const app = $('#app');
    if (v && v.name === 'capture' && $('#cam-wrap')) return;
    $('#device').classList.toggle('dark-status', !!(v && v.name === 'capture'));
    const onboarding = S.onboarded === false;
    $('#device').classList.toggle('onboarding', onboarding);
    // The Garden view sits under a full-screen sky that follows the time of day.
    $('#device').classList.toggle('sky-on', !onboarding && !v && UI.tab === 'garden' && UI.gardenView !== 'photo' && activeHabits().length > 0);
    applyTime();
    const sc = $('.scroll');
    const keep = sc && v && v.name === 'habitForm' ? sc.scrollTop : null;
    let html = '';
    if (onboarding) html = screenOnboarding();
    else if (!v) html = { today: screenToday, garden: screenGarden, settings: screenSettings }[UI.tab]();
    else html = { habitForm: screenHabitForm, capture: screenCapture, review: screenReview }[v.name](v);
    const tab = (id, icon, label) => `<button class="tab ${UI.tab === id ? 'active' : ''}" data-action="tab" data-tab="${id}" ${UI.tab === id ? 'aria-current="page"' : ''}><span class="tab-icon" style="--icon:url(assets/${icon}.svg)" aria-hidden="true"></span>${label}</button>`;
    app.innerHTML = html + (!v && !onboarding ? `<nav class="tabbar">${tab('today', 'list-checks', 'Today')}${tab('garden', 'plant', 'Garden')}${tab('settings', 'user', 'Profile')}</nav>` : '');
    const ag = $('#ag-scroll'); if (ag) ag.scrollLeft = ag.scrollWidth; // activity graph opens on the latest weeks
    if (keep !== null && $('.scroll')) $('.scroll').scrollTop = keep;
    // The garden calendar opens on the current month (the bottom); scroll up for older months.
    const cal = $('#cal-scroll');
    if (cal) cal.scrollTop = UI.calScroll != null ? cal.scrollHeight - UI.calScroll : cal.scrollHeight;
    UI.calScroll = null;
    UI.slide = null;
    // Slide the next screen in from the right (onboarding → Define your habit).
    if (UI.enter && app.firstElementChild) app.firstElementChild.classList.add('slide-in');
    UI.enter = false;
    if (v && v.name === 'capture') startCamera();
    UI.planted = null;
    renderDemo();
  }
  function rerenderAll() { render(); renderSheet(); }
  // Garden: move to the previous (-1) or next (+1) habit, wrapping around, with a slide.
  function switchHabit(dir) {
    const hs = activeHabits();
    if (hs.length < 2) return;
    const i = Math.max(0, hs.findIndex((x) => x.id === UI.calHabit));
    UI.calHabit = hs[(i + dir + hs.length) % hs.length].id;
    UI.slide = dir > 0 ? 'next' : 'prev';
    render();
  }
  // Onboarding: swipe left for the next screen (after the last one, Define your habit), right to go back.
  (() => {
    let x0 = null, y0 = null;
    document.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.onb')) { x0 = ev.clientX; y0 = ev.clientY; } }, true);
    document.addEventListener('pointerup', (ev) => {
      if (x0 === null) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      x0 = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) actions[(UI.onb || 0) >= ONBOARDING.length - 1 ? 'onb-done' : 'onb-next']();
      else if (UI.onb > 0) { UI.onb -= 1; UI.slide = 'prev'; render(); }
    }, true);
  })();
  // Garden: scrolling up (to older months) slides the Garden/Photo chips away; scrolling back down brings them back.
  (() => {
    let last = null;
    document.addEventListener('scroll', (ev) => {
      const sc = ev.target;
      if (!sc.id || sc.id !== 'cal-scroll') return;
      const chips = $('.garden2 > .view-chips');
      if (!chips) return;
      const top = sc.scrollTop, atBottom = sc.scrollHeight - top - sc.clientHeight < 4;
      if (last === null || sc !== UI.calEl) { UI.calEl = sc; last = top; return; }
      if (top < last - 6) chips.classList.add('tucked');
      else if (top > last + 6 || atBottom) chips.classList.remove('tucked');
      else return;
      last = top;
    }, true);
  })();
  // ─── Garden sounds (made live with Web Audio, no sound files) ───
  // A soft wind bed all the time, birdsong by day (fewer at evening), crickets at night.
  // Plays only while the garden land is on screen and the sound button is on.
  const Sound = (() => {
    let ctx = null, master, windGain, windFilter, nextBird = 0, nextCricket = 0, nextWind = 0, live = false;
    function setup() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      // Wind: looping noise through a moving band-pass filter.
      const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.5; } // brown-ish noise
      const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 500; windFilter.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0.25;
      noise.connect(windFilter).connect(windGain).connect(master); noise.start();
    }
    const pan = (x) => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) { p.pan.value = x; p.connect(master); } return p || master; };
    // One bird phrase: a few quick whistled notes that sweep in pitch.
    function bird(t0) {
      const out = pan(Math.random() * 1.6 - 0.8), base = 2200 + Math.random() * 2200, notes = 2 + Math.floor(Math.random() * 5);
      const vol = 0.05 + Math.random() * 0.05;
      for (let i = 0; i < notes; i++) {
        const t = t0 + i * (0.09 + Math.random() * 0.08), len = 0.06 + Math.random() * 0.08;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        const f = base * (0.85 + Math.random() * 0.4);
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.5 : 0.7), t + len);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
      }
    }
    // One cricket chirp: three fast pulses of a high tone.
    function cricket(t0) {
      const out = pan(Math.random() * 1.4 - 0.7), f = 4200 + Math.random() * 600;
      for (let i = 0; i < 3; i++) {
        const t = t0 + i * 0.045, o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.018, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
        o.connect(g).connect(out); o.start(t); o.stop(t + 0.04);
      }
    }
    function loop() {
      const want = UI.sound && !document.hidden && !!$('.land-wrap');
      if (want !== live) {
        live = want;
        if (live && ctx.state === 'suspended') ctx.resume();
        master.gain.setTargetAtTime(live ? 0.9 : 0, ctx.currentTime, 0.4);
      }
      if (!live) return;
      const now = ctx.currentTime, ph = timePhase(), night = ph === 'night';
      if (now > nextWind) { // drift the wind's loudness and tone
        windGain.gain.setTargetAtTime((night ? 0.12 : 0.18) + Math.random() * 0.2, now, 1.2);
        windFilter.frequency.setTargetAtTime(300 + Math.random() * 600, now, 1.5);
        nextWind = now + 2 + Math.random() * 3;
      }
      if (!night && now > nextBird) {
        bird(now + 0.05);
        const gap = ph === 'evening' ? [4, 9] : ph === 'morning' ? [0.8, 3] : [1.5, 5];
        nextBird = now + gap[0] + Math.random() * (gap[1] - gap[0]);
      }
      if (night && now > nextCricket) { cricket(now + 0.05); nextCricket = now + 0.35 + Math.random() * 0.9; }
    }
    return {
      toggle() { // called from a click, so the browser lets audio start
        if (!ctx) { try { setup(); setInterval(loop, 120); } catch (_) { toast('Sound is not available in this browser.'); return; } }
        UI.sound = !UI.sound;
        loop();
      },
      // Mouse breeze through the flowers: a short swell of wind.
      gust(strength) {
        if (!live) return;
        const now = ctx.currentTime;
        windGain.gain.setTargetAtTime(Math.min(0.75, 0.3 + strength * 0.04), now, 0.08);
        windFilter.frequency.setTargetAtTime(700 + Math.min(600, strength * 40), now, 0.1);
        nextWind = now + 0.6;
      },
    };
  })();

  // Garden wind: moving the pointer across the land pushes nearby flowers, which sway on a soft spring and settle.
  // Flowers closer to the pointer, and faster movement, give a bigger push; the push fades out over WIND_RADIUS.
  (() => {
    const WIND_RADIUS = 120, STIFF = 0.035, DAMP = 0.06, MAX = 28;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const sway = new Map(); // flower element → { a: angle (deg), v: angular speed }
    let lastX = null, lastT = 0, raf = 0;
    const step = () => {
      raf = 0;
      sway.forEach((s, el) => {
        s.v += -STIFF * s.a - DAMP * s.v;
        s.a = Math.max(-MAX, Math.min(MAX, s.a + s.v));
        if (!el.isConnected || (Math.abs(s.a) < 0.05 && Math.abs(s.v) < 0.05)) { el.style.removeProperty('--sway'); sway.delete(el); return; }
        el.style.setProperty('--sway', s.a.toFixed(2) + 'deg');
      });
      if (sway.size) raf = requestAnimationFrame(step);
    };
    document.addEventListener('pointermove', (ev) => {
      const land = ev.target.closest && ev.target.closest('.land-wrap');
      if (!land || still.matches || ev.pointerType === 'touch') { lastX = null; return; }
      const now = performance.now();
      const vx = lastX === null || now - lastT > 100 ? 0 : (ev.clientX - lastX) / Math.max(8, now - lastT) * 16; // px per frame
      lastX = ev.clientX; lastT = now;
      if (!vx) return;
      Sound.gust(Math.abs(vx));
      const box = land.querySelector('.land').getBoundingClientRect();
      const scale = box.width / land.querySelector('.land').offsetWidth || 1; // the device frame is zoomed
      land.querySelectorAll('.land-flower').forEach((el) => {
        const bx = box.left + parseFloat(el.style.left) / 100 * box.width;
        const by = box.top + parseFloat(el.style.top) / 100 * box.height - 20 * scale; // aim a little above the base, at the stem
        const d = Math.hypot(ev.clientX - bx, ev.clientY - by) / scale;
        if (d > WIND_RADIUS) return;
        // Healthy flowers sway freely, wilting ones move less, withered ones barely, and grey (dead) ones not at all.
        const give = { 'is-wilting': 0.4, 'is-withered': 0.2, 'is-dried': 0 }[[...el.classList].find((c) => c.startsWith('is-'))] ?? 1;
        if (!give) return;
        const f = (1 - d / WIND_RADIUS) ** 2 * give;
        const s = sway.get(el) || { a: 0, v: 0 };
        s.v += Math.max(-4, Math.min(4, vx * 0.12)) * f;
        sway.set(el, s);
      });
      if (!raf && sway.size) raf = requestAnimationFrame(step);
    }, true);
  })();
  // Garden bee: every so often a bee flies in, hovers over one of the flowers for a moment, then flies off.
  (() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const later = (min, max) => setTimeout(fly, min + Math.random() * (max - min));
    // Smooth path through points (Catmull-Rom), sampled n times per segment.
    const spline = (pts, n) => {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        for (let j = 0; j < n; j++) {
          const t = j / n, t2 = t * t, t3 = t2 * t;
          const c = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
          out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
        }
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    function fly() {
      const wrap = $('.land-wrap'), land = wrap && wrap.querySelector('.land');
      // Bees only visit living flowers: none come to a garden that's all withered or grey.
      const flowers = land ? [...land.querySelectorAll('.land-flower:not(.is-withered):not(.is-dried)')] : [];
      if (!flowers.length || still.matches || document.hidden || $('.garden-bee') || timePhase() === 'night') return later(4000, 8000);
      const W = wrap.offsetWidth, H = wrap.offsetHeight;
      const target = flowers[Math.floor(Math.random() * flowers.length)];
      // Hover just above the flower's head.
      const fx = land.offsetLeft + parseFloat(target.style.left) / 100 * land.offsetWidth;
      const fy = land.offsetTop + parseFloat(target.style.top) / 100 * land.offsetHeight - target.offsetHeight * 0.95;
      const fromLeft = Math.random() < 0.5, side = (left) => (left ? -60 : W + 60);
      const r = (a, b) => a + Math.random() * (b - a);
      const inPath = spline([[side(fromLeft), r(0, H * 0.5)], [r(W * 0.25, W * 0.75), r(H * 0.05, H * 0.4)], [fx + r(-40, 40), fy - r(20, 50)], [fx, fy]], 14);
      const outPath = spline([[fx, fy], [fx + r(-30, 30), fy - r(30, 60)], [r(W * 0.2, W * 0.8), r(-20, H * 0.25)], [side(!fromLeft), r(-40, H * 0.3)]], 14).slice(1);
      // Hover: a small figure-eight bob over the flower.
      const hover = Array.from({ length: 16 }, (_, i) => [fx + Math.sin(i / 16 * Math.PI * 2) * 5, fy + Math.sin(i / 8 * Math.PI * 2) * 3]);
      const pts = [...inPath, ...hover, ...outPath];
      const tIn = 2600, tHover = 1400, tOut = 2200, total = tIn + tHover + tOut;
      let heading = 0;
      const frames = pts.map((p, i) => {
        const offset = i < inPath.length ? (i / (inPath.length - 1)) * tIn / total
          : i < inPath.length + hover.length ? (tIn + ((i - inPath.length + 1) / hover.length) * tHover) / total
          : (tIn + tHover + ((i - inPath.length - hover.length + 1) / outPath.length) * tOut) / total;
        const q = pts[Math.min(pts.length - 1, i + 1)];
        const dx = q[0] - p[0], dy = q[1] - p[1];
        // Face the way it's flying (the drawing faces up); while hovering, settle upright.
        const hovering = i >= inPath.length && i < inPath.length + hover.length;
        if (hovering) heading += (0 - heading) * 0.3;
        else if (Math.hypot(dx, dy) > 0.5) { let want = Math.atan2(dy, dx) * 180 / Math.PI + 90; while (want - heading > 180) want -= 360; while (want - heading < -180) want += 360; heading += (want - heading) * 0.5; }
        return { offset: Math.min(1, offset), transform: `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -50%) rotate(${heading.toFixed(1)}deg)` };
      });
      frames[0].offset = 0; frames[frames.length - 1].offset = 1;
      const bee = document.createElement('div');
      bee.className = 'garden-bee';
      bee.setAttribute('aria-hidden', 'true');
      bee.innerHTML = '<img src="assets/garden/bee.svg" alt="">';
      wrap.appendChild(bee);
      const anim = bee.animate(frames, { duration: total, easing: 'linear', fill: 'both' });
      anim.onfinish = () => { clearInterval(watch); bee.remove(); later(6000, 14000); };
      // If the garden is re-rendered mid-flight, the bee goes with it; start the timer again.
      const watch = setInterval(() => { if (!bee.isConnected) { clearInterval(watch); anim.cancel(); later(3000, 6000); } }, 500);
    }
    later(1500, 3000);
  })();
  // Butterflies: a garden on a streak of 20 or more gets two butterflies that drift from flower to flower,
  // rest a moment with slow wingbeats, and fly on. Not at night, and only to living flowers.
  const BUTTERFLY_STREAK = 20;
  const BUTTERFLY_COLOURS = [['#f4a259', '#e07a3c', '#fbe3c4'], ['#b9a3e3', '#8f78c9', '#ece4fb']];
  const butterflySVG = ([wing, edge, spot]) => `<svg viewBox="0 0 40 32" width="30" height="24" aria-hidden="true">
      <g class="bf-wing bf-l"><path d="M19 15 C14 3 4 0 2 6 C0 12 8 16 19 16Z" fill="${wing}" stroke="${edge}" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M19 17 C11 17 5 21 7 26 C9 31 16 27 19 18Z" fill="${wing}" stroke="${edge}" stroke-width="1.4" stroke-linejoin="round"/>
        <circle cx="8" cy="8" r="2.2" fill="${spot}"/><circle cx="11" cy="23" r="1.6" fill="${spot}"/></g>
      <g class="bf-wing bf-r"><path d="M21 15 C26 3 36 0 38 6 C40 12 32 16 21 16Z" fill="${wing}" stroke="${edge}" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M21 17 C29 17 35 21 33 26 C31 31 24 27 21 18Z" fill="${wing}" stroke="${edge}" stroke-width="1.4" stroke-linejoin="round"/>
        <circle cx="32" cy="8" r="2.2" fill="${spot}"/><circle cx="29" cy="23" r="1.6" fill="${spot}"/></g>
      <ellipse cx="20" cy="16.5" rx="1.6" ry="7.5" fill="#3b2f2a"/>
      <path d="M19.4 9.5 C18.5 6 17 4.5 15.5 4 M20.6 9.5 C21.5 6 23 4.5 24.5 4" fill="none" stroke="#3b2f2a" stroke-width="1" stroke-linecap="round"/></svg>`;
  (() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const living = (land) => [...land.querySelectorAll('.land-flower:not(.is-withered):not(.is-dried)')];
    // Where a flower's head is, in the garden area's own coordinates.
    const headOf = (land, f) => [land.offsetLeft + parseFloat(f.style.left) / 100 * land.offsetWidth,
      land.offsetTop + parseFloat(f.style.top) / 100 * land.offsetHeight - f.offsetHeight * 0.9];
    async function life(bf, wrap) {
      let pos = [Math.random() < 0.5 ? -30 : wrap.offsetWidth + 30, wrap.offsetHeight * (0.1 + Math.random() * 0.3)];
      while (bf.isConnected) {
        const land = wrap.querySelector('.land'), fl = land ? living(land) : [];
        if (!fl.length) { bf.remove(); return; }
        const to = headOf(land, fl[Math.floor(Math.random() * fl.length)]);
        // A wavy, slightly loopy path: butterflies never fly straight.
        const steps = 40, dur = 2200 + Math.random() * 1600, wob = 10 + Math.random() * 14, waves = 2 + Math.random() * 2;
        const mx = (pos[0] + to[0]) / 2 + (Math.random() - 0.5) * 120, my = Math.min(pos[1], to[1]) - 30 - Math.random() * 50;
        const frames = Array.from({ length: steps + 1 }, (_, i) => {
          const t = i / steps, u = 1 - t;
          const x = u * u * pos[0] + 2 * u * t * mx + t * t * to[0] + Math.sin(t * Math.PI * 2 * waves) * wob * u;
          const y = u * u * pos[1] + 2 * u * t * my + t * t * to[1] + Math.cos(t * Math.PI * 2 * waves) * wob * 0.6 * u;
          const lean = Math.max(-25, Math.min(25, (to[0] - pos[0]) * 0.08)) + Math.sin(t * 9) * 6;
          return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${lean.toFixed(1)}deg)` };
        });
        bf.classList.remove('resting');
        const a = bf.animate(frames, { duration: dur, easing: 'ease-in-out', fill: 'forwards' });
        try { await a.finished; } catch (_) { return; }
        pos = to;
        bf.classList.add('resting');
        await wait(1400 + Math.random() * 2600);
      }
    }
    function tend() {
      const wrap = $('.land-wrap');
      const want = wrap && !still.matches && timePhase() !== 'night' && Number(wrap.dataset.streak) >= BUTTERFLY_STREAK && living(wrap.querySelector('.land')).length ? 2 : 0;
      const have = wrap ? [...wrap.querySelectorAll('.butterfly')] : [];
      if (have.length > want) have.forEach((b) => b.remove());
      for (let i = have.length; i < want; i++) {
        const bf = document.createElement('div');
        bf.className = 'butterfly';
        bf.setAttribute('aria-hidden', 'true');
        bf.innerHTML = butterflySVG(BUTTERFLY_COLOURS[i % BUTTERFLY_COLOURS.length]);
        wrap.appendChild(bf);
        setTimeout(() => life(bf, wrap), i * 1800); // the second one arrives a little later
      }
    }
    setInterval(tend, 1000);
  })();

  // Swipe left or right on the garden to change habit.
  (() => {
    let x0 = null, y0 = null;
    document.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.gh-body')) { x0 = ev.clientX; y0 = ev.clientY; } }, true);
    document.addEventListener('pointerup', (ev) => {
      if (x0 === null) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) switchHabit(dx < 0 ? 1 : -1);
    }, true);
  })();
  function goTab(tab) { stopCamera(); UI.tab = tab; UI.stack = []; closeSheet(); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; }

  function push(v) { UI.stack.push(v); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; }
  function back() {
    const v = UI.stack.pop();
    if (v && v.name === 'capture') stopCamera();
    render();
  }

  // ─── Camera ───
  let stream = null, fakeRaf = null;
  function camError(kind) {
    const copy = {
      denied: ['ti-camera-off', 'Camera access is off', 'Snappp needs your camera to record a habit. Allow camera access in your browser or phone settings, then try again.'],
      missing: ['ti-camera-off', 'No camera found', "We couldn't find a camera on this device. Connect one or switch devices, then try again."],
      capture: ['ti-alert-circle', "Couldn't take the photo", 'Something went wrong while capturing. Try again.'],
      other: ['ti-alert-circle', "Couldn't start the camera", 'The camera may be in use by another app. Close it and try again.'],
    }[kind];
    const el = $('#cam-error');
    if (!el) return;
    el.innerHTML = `<i class="ti ${copy[0]}"></i><h2 class="h2">${copy[1]}</h2><p>${copy[2]}</p>
      <button class="btn btn-primary btn-block" data-action="cam-retry">Try again</button>
      <button class="btn btn-secondary btn-block" data-action="cam-demo">Use demo camera instead</button>`;
    el.hidden = false;
    $('#cam-bottom').hidden = true;
  }
  async function startCamera() {
    const shutter = $('.shutter');
    if (S.fakeCamera) {
      // Demo camera: a random food photo with a slow handheld drift.
      const c = $('#fakecam'), ctx = c.getContext('2d');
      const pic = new Image();
      pic.src = SAMPLE_PHOTOS[Math.floor(Math.random() * SAMPLE_PHOTOS.length)];
      const t0 = performance.now();
      const draw = (now) => {
        const s = (now - t0) / 1000;
        ctx.fillStyle = '#222'; ctx.fillRect(0, 0, c.width, c.height);
        if (pic.complete && pic.naturalWidth) {
          const k = Math.max(c.width / pic.naturalWidth, c.height / pic.naturalHeight) * 1.08;
          const w = pic.naturalWidth * k, h = pic.naturalHeight * k;
          ctx.drawImage(pic, (c.width - w) / 2 + Math.sin(s * 0.7) * 12, (c.height - h) / 2 + Math.cos(s * 0.5) * 10, w, h);
        }
        fakeRaf = requestAnimationFrame(draw);
      };
      fakeRaf = requestAnimationFrame(draw);
      shutter.disabled = false;
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camError('missing'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      const video = $('#cam');
      if (!video) { stopCamera(); return; }
      video.srcObject = stream;
      await video.play().catch(() => {});
      shutter.disabled = false;
    } catch (err) {
      camError(err && err.name === 'NotAllowedError' ? 'denied' : err && (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') ? 'missing' : 'other');
    }
  }
  function stopCamera() {
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    if (fakeRaf) { cancelAnimationFrame(fakeRaf); fakeRaf = null; }
  }
  function capture() {
    const src = S.fakeCamera ? $('#fakecam') : $('#cam');
    const sw = S.fakeCamera ? src.width : src.videoWidth, sh = S.fakeCamera ? src.height : src.videoHeight;
    if (!sw || !sh) { camError('capture'); return; }
    const out = document.createElement('canvas');
    out.width = 540; out.height = 720;
    const target = 3 / 4, ratio = sw / sh;
    let cw = sw, ch = sh;
    if (ratio > target) cw = sh * target; else ch = sw / target;
    out.getContext('2d').drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, out.width, out.height);
    let photo;
    try { photo = out.toDataURL('image/jpeg', 0.72); } catch (_) { camError('capture'); return; }
    const flash = document.createElement('div');
    flash.className = 'flash';
    $('#device').appendChild(flash);
    setTimeout(() => flash.remove(), 320);
    const v = view();
    stopCamera();
    UI.stack.pop();
    $('#app').innerHTML = '';
    push({ name: 'review', habitId: v.habitId, photo });
  }

  // ─── Actions ───
  function startSnap() {
    const hs = activeHabits();
    if (!hs.length) { closeSheet(); openHabitForm(); toast('Create a habit first'); return; }
    if (hs.length === 1) { snapHabit(hs[0].id); return; }
    openSheet({ type: 'pick-habit' });
  }
  function snapHabit(id) { closeSheet(); UI.stack = UI.stack.filter((v) => v.name !== 'capture' && v.name !== 'review'); push({ name: 'capture', habitId: id }); }
  function openHabitForm(id) {
    const h = id && habitById(id);
    push(h ? { name: 'habitForm', step: 1, id: h.id, title: h.name, days: [...h.days], repeat: h.repeat || (h.days.length === 7 ? 'daily' : 'weekly'), monthDays: [...(h.monthDays || [parseKey(today()).getDate()])], time: h.time, reminder: h.reminder, before: h.before || 0, flower: h.flower }
      : { name: 'habitForm', step: 1, id: null, title: '', days: [0, 1, 2, 3, 4, 5, 6], monthDays: [parseKey(today()).getDate()], repeat: 'daily', time: '10:00', reminder: false, before: 0, flower: SEEDS[0].flower });
  }
  function requestPermission(then) {
    if (S.settings.permission === 'granted') { then(true); return; }
    if (S.settings.permission === 'denied') { then(false); return; }
    UI.afterPermission = then;
    openSheet({ type: 'permission' });
  }
  function fireReminders(list) {
    const h = list[0];
    const body = list.length === 1 ? `Time for ${h.name}. Snap it to keep its flowers healthy.` : `${list.length} habits are due: ${list.map((x) => x.name).join(', ')}.`;
    banner({ title: 'Snappp', body, go: () => (list.length === 1 ? (goTab('today'), snapHabit(h.id)) : (goTab('today'), openSheet({ type: 'pick-habit' }))) });
  }
  const remindAt = (h) => { const [hh, mm] = h.time.split(':').map(Number); const t = hh * 60 + mm - (h.before || 0); const m = ((t % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
  const dueWithReminder = () => activeHabits().filter((h) => h.reminder && isScheduled(h, today()) && !habitState(h).recordedToday);

  const actions = {
    tab: (el) => { UI.calPage = 0; goTab(el.dataset.tab); },
    back,
    snap: startSnap,
    'snap-habit': (el) => snapHabit(el.dataset.id),
    'choose-habit': (el) => snapHabit(el.dataset.id),
    shutter: capture,
    retake: () => { const v = view(); UI.stack.pop(); push({ name: 'capture', habitId: v.habitId }); },
    'cam-retry': () => { stopCamera(); const v = view(); UI.stack.pop(); $('#app').innerHTML = ''; push(v); },
    'cam-demo': () => { S.fakeCamera = true; save(); actions['cam-retry'](); },
    'save-entry': () => {
      const v = view(), t = today(), h = habitById(v.habitId);
      const before = habitState(h);
      const entry = { id: uid('e'), date: t, habitId: h.id, flower: h.flower, photo: v.photo, reflection: ($('#reflection').value || '').trim(), ts: Date.now() };
      S.entries.push(entry);
      if (!save()) { S.entries.pop(); return; }
      UI.stack = [];
      UI.tab = 'garden';
      UI.calHabit = h.id;
      UI.planted = entry.id;
      render();
      const sc = $('.scroll'); if (sc) sc.scrollTop = sc.scrollHeight;
      const after = habitState(h);
      if (before.streak < BUTTERFLY_STREAK && after.streak >= BUTTERFLY_STREAK) { celebrate(h, after.streak); return; }
      const revived = before.stage === 'wilting' || before.stage === 'withered';
      toast(before.recordedToday ? `Saved. Another ${flowerName(h.flower).toLowerCase()} planted. Your streak already counted today.`
        : revived ? `Saved. ${h.name} is healthy again.`
        : `Saved. A ${flowerName(h.flower).toLowerCase()} was planted for ${h.name}.`);
    },
    'close-sheet': closeSheet,
    scrim: (el, e) => { if (e.target === el) closeSheet(); },
    day: (el) => openSheet({ type: 'day', date: el.dataset.date, habitId: el.dataset.habit || null }),
    'celebrate-close': () => closeSheet(),
    'pf-edit': () => {
      if (UI.editName) {
        const i = $('.pf-name-input'), v = i ? i.value.trim() : '';
        if (v) { S.profile = Object.assign({}, S.profile, { name: v }); save(); }
        UI.editName = false; render();
      } else {
        UI.editName = true; render();
        const i = $('.pf-name-input'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
      }
    },
    'pf-invite': () => toast('Invite link copied. Share it with a friend.'),
    'pf-code': () => toast('Invite codes aren\'t part of this prototype yet.'),
    'pf-email': () => toast('Email sign-in isn\'t part of this prototype yet.'),
    'pf-plan': () => toast('Plans aren\'t part of this prototype yet.'),
    'day-full': () => { UI.sheet.full = true; renderSheet(); const sh = $('.day-sheet'); if (sh) sh.classList.add('expanding'); },
    'entry-menu': (el) => { const id = el.dataset.id; UI.sheet.menu = UI.sheet.menu === id ? null : id; UI.sheet.confirm = false; renderSheet(); },
    'entry-menu-close': () => { UI.sheet.menu = null; UI.sheet.confirm = false; renderSheet(); },
    'entry-edit': (el) => {
      UI.sheet.menu = null; renderSheet();
      const t = $(`.entry-text[data-entry="${el.dataset.id}"]`);
      if (!t) return;
      t.focus();
      const r = document.createRange(); r.selectNodeContents(t); r.collapse(false);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    },
    'entry-delete-ask': () => { UI.sheet.confirm = true; renderSheet(); },
    'entry-delete': (el) => {
      const i = S.entries.findIndex((x) => x.id === el.dataset.id);
      if (i < 0) return;
      const [gone] = S.entries.splice(i, 1);
      if (!save()) { S.entries.splice(i, 0, gone); return; }
      UI.sheet.menu = null; UI.sheet.confirm = false;
      if (!entriesOn(UI.sheet.date, UI.sheet.habitId).length) closeSheet(); else renderSheet();
      render();
      toast('Entry deleted');
    },
    'garden-view': (el) => { const sc = $('#cal-scroll'); UI.calScroll = sc ? sc.scrollHeight - sc.scrollTop : null; UI.gardenView = el.dataset.v; render(); },
    'garden-habit': (el) => switchHabit(Number(el.dataset.dir)),
    'new-habit': () => openHabitForm(),
    'edit-habit': (el) => openHabitForm(el.dataset.id),
    'hf-day': (el) => {
      const v = view(), d = Number(el.dataset.d);
      v.days = v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d].sort();
      if (v.repeat === 'daily' && v.days.length < 7) v.repeat = 'weekly';
      else if (v.repeat === 'weekly' && v.days.length === 7) v.repeat = 'daily';
      if (v.err) v.err.days = null;
      render();
    },
    'hf-mday': (el) => {
      const v = view(), n = Number(el.dataset.n);
      v.monthDays = v.monthDays.includes(n) ? v.monthDays.filter((x) => x !== n) : [...v.monthDays, n].sort((a, b) => a - b);
      if (v.err) v.err.days = null;
      render();
    },
    'hf-repeat': (el) => {
      const v = view(), r = el.dataset.r;
      if (r === 'daily') v.days = [0, 1, 2, 3, 4, 5, 6];
      else if (v.repeat === 'daily') v.days = [dow(today())];
      v.repeat = r;
      if (v.err) v.err.days = null;
      render();
    },
    'garden-sound': (el) => { Sound.toggle(); el.outerHTML = soundBtn(); },
    'demo-time': (el) => { S.timeMode = el.dataset.t; save(); applyTime(); renderDemo(); },
    'hf-seed-pick': (el) => { view().flower = SEEDS[Number(el.dataset.i)].flower; render(); },
    'hf-seed': (el) => { const v = view(); v.flower = SEEDS[(seedIndex(v.flower) + Number(el.dataset.dir) + SEEDS.length) % SEEDS.length].flower; render(); },
    'hf-suggest': (el) => { const v = view(); v.title = capFirst(el.dataset.name); if (v.err) v.err.name = null; render(); const i = $('.hf-input'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } },
    'hf-back': () => { const v = view(); if (v.step === 2) { v.step = 1; render(); } else back(); },
    'hf-next': () => {
      const v = view();
      v.title = v.title.trim();
      v.err = {};
      if (!v.title) v.err.name = 'Give your habit a name';
      else if (activeHabits().some((h) => h.id !== v.id && h.name.toLowerCase() === v.title.toLowerCase())) v.err.name = 'You already have a habit with this name';
      if (!v.err.name) v.step = 2;
      render();
    },
    'hf-create': () => {
      const v = view();
      v.err = {};
      if (v.repeat === 'monthly' ? !v.monthDays.length : !v.days.length) { v.err.days = 'Pick at least one day'; render(); return; }
      const fields = { name: capFirst(v.title), days: [...v.days].sort(), monthDays: [...v.monthDays], repeat: v.repeat, time: v.time, reminder: v.reminder, before: v.before, flower: v.flower };
      let id = v.id;
      if (v.id) {
        const h = habitById(v.id);
        if (h.time !== fields.time || h.before !== fields.before) delete S.settings.fired[h.id];
        Object.assign(h, fields);
      } else {
        id = uid('h');
        S.habits.push({ id, ...fields, created: today(), deletedOn: null });
      }
      if (!save()) return;
      // Show the habit's (new) garden.
      stopCamera();
      Object.assign(UI, { tab: 'garden', stack: [], gardenView: 'garden', calHabit: id });
      closeSheet();
      render();
      toast(v.id ? 'Habit updated' : `${fields.name} planted${v.reminder ? `. Reminder ${v.before ? `${(BEFORE.find(([m]) => m === v.before) || BEFORE[0])[1].toLowerCase()} ` : 'at '}${fmtTime(v.time)}` : ''}`);
    },
    'hf-delete': () => openSheet({ type: 'delete', id: view().id }),
    'confirm-delete': (el) => {
      const h = habitById(el.dataset.id);
      h.deletedOn = today();
      h.reminder = false;
      save();
      UI.calHabit = null;
      goTab('today');
      toast(`${h.name} deleted. Its flowers stay in your garden.`);
    },
    perm: (el) => {
      S.settings.permission = el.dataset.v;
      save();
      closeSheet();
      const cb = UI.afterPermission;
      UI.afterPermission = null;
      if (cb) cb(el.dataset.v === 'granted');
    },
    // Demo panel
    'demo-next': () => { S.dayOffset += 1; save(); rerenderAll(); toast(`It's now ${fmtDay(today(), { weekday: 'long', month: 'short', day: 'numeric' })}`); },
    'demo-skip3': () => { S.dayOffset += 3; save(); rerenderAll(); toast('Skipped ahead 3 days'); },
    'demo-reminder': () => {
      if (S.settings.permission !== 'granted' || !activeHabits().some((h) => h.reminder)) { toast('Turn on a reminder for a habit first'); return; }
      const list = dueWithReminder();
      if (!list.length) { toast('No reminders due today. They only fire on scheduled days that aren\'t done yet.'); return; }
      fireReminders(list);
    },
    'onb-next': () => { UI.onb = (UI.onb || 0) + 1; UI.slide = 'next'; render(); },
    'onb-done': () => {
      S.onboarded = true;
      save();
      Object.assign(UI, { tab: 'today', stack: [], onb: 0, enter: true });
      openHabitForm();
    },
    'demo-reset': () => {
      stopCamera();
      S = seedState();
      save();
      Object.assign(UI, { tab: 'today', stack: [], sheet: null, gardenView: 'garden', calHabit: null, calPage: 0, onb: 0 });
      $('#demo').classList.remove('open');
      rerenderAll();
      toast('Returning user: 3 habits with streaks');
    },
    'demo-clear': () => {
      stopCamera();
      S = emptyState(S.fakeCamera);
      save();
      Object.assign(UI, { tab: 'today', stack: [], sheet: null, gardenView: 'garden', calHabit: null, calPage: 0, onb: 0 });
      $('#demo').classList.remove('open');
      rerenderAll();
    },
    'demo-perm': () => { S.settings.permission = 'default'; S.habits.forEach((h) => { h.reminder = false; }); save(); rerenderAll(); toast('Notification permission reset'); },
    'demo-close': () => $('#demo').classList.remove('open'),
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (fn) fn(el, e);
  });
  // Typing in the habit name updates suggestions in place so the field keeps focus.
  document.addEventListener('input', (e) => {
    if (e.target.dataset.input !== 'hf-name') return;
    const v = view();
    v.title = e.target.value;
    if (v.err && v.err.name) { v.err.name = null; e.target.classList.remove('error'); const er = $('.hf-err'); if (er) er.remove(); }
    $('#hf-suggestions').innerHTML = suggestionHTML(suggestionsFor(v.title));
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    const k = el.dataset && el.dataset.change;
    if (!k) return;
    if (k === 'hf-reminder') {
      const v = view();
      if (!el.checked) { v.reminder = false; render(); return; }
      requestPermission((ok) => { v.reminder = ok; render(); if (!ok) toast('Notifications are blocked'); });
    } else if (k === 'hf-time') {
      view().time = el.value || '10:00';
      render();
    } else if (k === 'hf-before') {
      view().before = Number(el.value) || 0;
      render();
    } else if (k === 'habit-reminder') {
      const h = habitById(el.dataset.id);
      if (!el.checked) { h.reminder = false; save(); render(); return; }
      requestPermission((ok) => {
        h.reminder = ok;
        save();
        render();
        toast(ok ? `${h.name}: reminder at ${fmtTime(h.time)} on ${scheduleText(h).toLowerCase()}` : 'Notifications are blocked');
      });
    } else if (k === 'habit-time') {
      const h = habitById(el.dataset.id);
      h.time = el.value || '20:00';
      delete S.settings.fired[h.id];
      save();
      render();
      toast(`${h.name} reminder moved to ${fmtTime(h.time)}`);
    } else if (k === 'demo-camera') {
      S.fakeCamera = el.checked;
      save();
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && UI.sheet && UI.sheet.type !== 'permission') closeSheet(); });
  // Profile name: Enter saves, Escape cancels.
  document.addEventListener('keydown', (e) => {
    if (!e.target.classList || !e.target.classList.contains('pf-name-input')) return;
    if (e.key === 'Enter') { e.preventDefault(); actions['pf-edit'](); }
    else if (e.key === 'Escape') { UI.editName = false; render(); }
  });

  // ─── Demo panel ───
  function renderDemo() {
    const rows = activeHabits().map((h) => { const st = habitState(h); return `<li><strong>${esc(h.name)}</strong>: ${esc(STAGE_CHIP[st.stage].toLowerCase())}, streak ${st.streak}${isScheduled(h, today()) ? ', due today' : ''}</li>`; }).join('');
    $('#demo').innerHTML = `
      <div class="row-between"><h2>Demo controls</h2><button class="btn-icon demo-close-btn" data-action="demo-close" aria-label="Close demo controls" style="display:none"><i class="ti ti-x"></i></button></div>
      <p class="xs muted">Not part of the app. Use these to try the PRD rules quickly.</p>
      <div class="group"><div class="group-label">Simulated date</div><div class="date">${esc(fmtDay(today()))}</div>
        <p class="xs muted">${S.dayOffset ? `${S.dayOffset} day${S.dayOffset === 1 ? '' : 's'} ahead of today` : 'Real date'}</p>
        <ul class="xs demo-status">${rows}</ul>
        <button class="btn btn-secondary" data-action="demo-next"><i class="ti ti-player-track-next"></i>Next day</button>
        <button class="btn btn-secondary" data-action="demo-skip3"><i class="ti ti-calendar-off"></i>Skip 3 days</button></div>
      <div class="group"><div class="group-label">Garden time</div>
        <div class="demo-seg" role="group" aria-label="Garden time">${[['auto', 'Auto', 'clock'], ['morning', 'Morning', 'sunrise'], ['night', 'Night', 'moon-stars']].map(([id, label, icon]) => `<button data-action="demo-time" data-t="${id}" aria-pressed="${(S.timeMode || 'auto') === id}"><i class="ti ti-${icon}"></i>${label}</button>`).join('')}</div>
        <p class="xs muted">${(S.timeMode || 'auto') === 'auto' ? `Follows the real clock: morning from 5am, night from 7pm (now ${esc(TIMES[timePhase()].label.toLowerCase())}).` : S.timeMode === 'night' ? 'Night mode: dark sky, stars, fireflies and crickets.' : 'Morning: soft warm light and birdsong.'}</p></div>
      <div class="group"><div class="group-label">Notifications</div>
        <button class="btn btn-secondary" data-action="demo-reminder"><i class="ti ti-bell"></i>Send due reminders now</button>
        <button class="btn btn-secondary" data-action="demo-perm"><i class="ti ti-bell-off"></i>Reset notification permission</button></div>
      <div class="group"><div class="group-label">Device</div>
        <label class="check-row">Demo camera (no webcam needed)<span class="switch"><input type="checkbox" data-change="demo-camera" ${S.fakeCamera ? 'checked' : ''} aria-label="Demo camera"><span class="knob"></span></span></label></div>
      <div class="group"><div class="group-label">Rules in this prototype</div><div class="rules"><ul>
        <li>Each habit has its own days, flower, reminder and streak.</li>
        <li>Every snap plants one flower. Several snaps of a habit in one day add to its streak once.</li>
        <li>Skipping a scheduled day moves that habit Healthy → Wilting → Withered. Skipping while Withered resets its streak: the garden dies and only two grey flowers are left.</li>
        <li>The next snap starts a new garden with one flower. Every photo stays in the Gallery.</li>
        <li>One snap brings the habit back to Healthy. Days off never wilt.</li></ul></div></div>
      <div class="group"><div class="group-label">Start as</div>
        <button class="btn btn-secondary" data-action="demo-reset"><i class="ti ti-user-check"></i>Returning user</button>
        <p class="xs muted">3 habits with streaks, one already done today.</p>
        <button class="btn btn-secondary" data-action="demo-clear"><i class="ti ti-user-plus"></i>New user</button>
        <p class="xs muted">Clears everything, then shows onboarding and the first habit.</p></div>`;
  }
  $('#demo-fab').addEventListener('click', () => $('#demo').classList.toggle('open'));

  // Shrink the device frame on short desktop windows so the whole phone stays visible.
  function fitDevice() {
    const s = Math.min(1, (window.innerHeight - 72) / 856);
    document.documentElement.style.setProperty('--device-scale', String(Math.max(0.5, s)));
  }
  fitDevice();
  window.addEventListener('resize', fitDevice);

  // ─── Clock and scheduled reminders ───
  function tick() {
    const now = new Date();
    $('#clock').textContent = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '');
    applyTime(); // the garden's sky follows the clock
    if (S.settings.permission !== 'granted') return;
    const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const due = dueWithReminder().filter((h) => remindAt(h) === hhmm && S.settings.fired[h.id] !== today());
    if (!due.length) return;
    due.forEach((h) => { S.settings.fired[h.id] = today(); });
    save();
    fireReminders(due);
  }
  tick();
  setInterval(tick, 15000);

  render();
})();

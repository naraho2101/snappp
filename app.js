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
  const FLOWERS = [
    { id: 'poppy', name: 'Poppy', shape: 'round', petals: 5, petal: '#e8553d', center: '#3a2a1f' },
    { id: 'daisy', name: 'Daisy', shape: 'thin', petals: 12, petal: '#ffffff', stroke: '#d6d6d6', center: '#f2b705' },
    { id: 'tulip', name: 'Tulip', shape: 'tulip', petal: '#d9417f' },
    { id: 'sunflower', name: 'Sunflower', shape: 'thin', petals: 14, petal: '#f5b301', center: '#6b3e12' },
    { id: 'cornflower', name: 'Cornflower', shape: 'round', petals: 8, petal: '#4f7be8', center: '#2b3d8f' },
    { id: 'lavender', name: 'Lavender', shape: 'spike', petal: '#9b7fd4' },
  ];
  const flowerName = (id) => (FLOWERS.find((f) => f.id === id) || FLOWERS[0]).name;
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
  function flowerSVG(id, stage = 'healthy') {
    const f = FLOWERS.find((x) => x.id === id) || FLOWERS[0];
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
  // Sample photos (free food photos from Unsplash, plus the one from the Figma file) for snaps without a real photo.
  const FOOD_PHOTOS = Array.from({ length: 11 }, (_, i) => `assets/food/food-${i}.jpg`);
  const foodPhoto = (seed) => FOOD_PHOTOS[Math.floor(hash(String(seed)) * FOOD_PHOTOS.length)];
  const photoSrc = (e) => e.photo || foodPhoto(e.seed || e.id);

  // ─── State ───
  function seedState() {
    const t = realToday();
    // Returning user: three healthy habits with running streaks, started at different times.
    const mk = (id, name, days, repeat, time, flower, ago) => ({ id, name, days, repeat, time, reminder: false, before: 0, flower, created: addDays(t, -ago), deletedOn: null });
    const habits = [
      mk('h-read', 'Read 10 pages', [0, 1, 2, 3, 4, 5, 6], 'daily', '21:30', 'poppy', 62),
      mk('h-swim', 'Swim 30 minutes', [0, 2, 4], 'weekly', '07:00', 'lavender', 45),
      mk('h-stretch', 'Stretch 10 minutes', [0, 1, 2, 3, 4], 'weekly', '08:00', 'sunflower', 24),
    ];
    // Skipped scheduled days, counted back from the most recent one (0 = last scheduled day before today).
    // Read: three skips in a row a month ago reset its streak (those flowers are grey), then a clean run.
    // Swim: one skip that recovered. Stretch: no skips.
    const skips = { 'h-read': [21, 22, 23], 'h-swim': [5], 'h-stretch': [] };
    const entries = [];
    const add = (h, d) => entries.push({ id: `seed-${h.id}-${d}`, date: d, habitId: h.id, flower: h.flower, photo: null, seed: h.id + d, reflection: pick(REFLECTIONS, h.id + d), ts: 0 });
    habits.forEach((h) => {
      const sched = [];
      for (let d = h.created; d < t; d = addDays(d, 1)) if (h.days.includes(dow(d))) sched.push(d);
      sched.forEach((d, j) => { if (!skips[h.id].includes(sched.length - 1 - j)) add(h, d); });
    });
    add(habits[0], t); // Reading is already done today.
    return { v: 3, dayOffset: 0, onboarded: true, habits, entries, settings: { permission: 'default', fired: {} }, fakeCamera: false };
  }
  // New user: no habits, no photos, real date, and onboarding first.
  const emptyState = (fakeCamera = false) => ({ v: 3, dayOffset: 0, onboarded: false, habits: [], entries: [], settings: { permission: 'default', fired: {} }, fakeCamera });
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) { const s = JSON.parse(raw); if (s && s.v === 3) return s; }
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
  // Skip a scheduled day: Healthy → Wilting → Withered → streak resets and flowers turn grey.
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
  // The look of one flower: grey if planted before the habit's last reset, else the habit's stage.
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
  const habitIcon = (h) => `<span class="habit-icon" aria-hidden="true">${flowerSVG(h.flower)}</span>`;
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
  // Crops of the bouquet illustration (from the Figma design), matched to the habit's flower type:
  // round flowers → the orange bloom, spikes → the lavender, sunflower → the yellow star.
  const ART_CROP = {
    bloom: 'width:287.09%;height:425.17%;left:-116.1%;top:-97.67%',
    spike: 'width:287.09%;height:425.17%;left:-43.54%;top:-86.34%',
    star: 'width:347.7%;height:514.93%;left:-222.13%;top:-101.28%',
  };
  const ART_FOR = { poppy: 'bloom', daisy: 'bloom', cornflower: 'bloom', tulip: 'spike', lavender: 'spike', sunflower: 'star' };
  const stageChip = (st) => `<span class="chip ${st.stage}"><span class="dot"></span>${STAGE_CHIP[st.stage]}</span>`;
  function stageMsg(h, st) {
    const skipped = st.skippedOn ? fmtDay(st.skippedOn, { weekday: 'long' }) : '';
    if (st.recordedToday) return 'Done today. Its flowers are healthy.';
    switch (st.stage) {
      case 'new': return st.dueToday ? 'Snap it today to plant your first flower.' : `Starts on your next scheduled day (${scheduleText(h)}).`;
      case 'wilting': return `Skipped ${skipped}, so its flowers are wilting. Snap it once to bring them back.`;
      case 'withered': return 'Withered. Skip the next scheduled day and this streak resets.';
      case 'reset': return 'Streak reset. Older flowers stay grey. Snap it to start fresh.';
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
      const art = ART_CROP[ART_FOR[h.flower] || 'bloom'];
      const done = st.recordedToday;
      return `<div class="hcard is-${look}${done ? ' is-done' : ''}">
        <div class="hcard-art" aria-hidden="true">
          <span class="hcard-streak"><img src="assets/lightning.svg" width="12" height="12" alt="">${st.streak}</span>
          ${look === 'new' ? `<span class="hcard-sprout">${sproutSVG()}</span>` : `<span class="hcard-bouquet"><img src="assets/garden-art.png" alt="" style="${art}"></span>`}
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
    const chips = `<div class="view-chips" role="group" aria-label="Show calendar as">${chip('garden', 'flower-tulip', 'Garden')}${chip('photo', 'images-square', 'Photo')}</div>`;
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
          <div class="gh-health is-${look}"><span class="hcard-health"><span class="hcard-label">${label}</span><span class="hcard-bars">${bars}</span></span>
            <span class="gh-streak" aria-label="Streak ${st.streak}"><img src="assets/lightning.svg" width="12" height="12" alt="">${st.streak}</span></div>
        </div>
        <div class="cal-wrap">
          <img class="cal-fade" src="assets/calendar-fade.png" alt="" aria-hidden="true">
          <div class="cal-scroll" id="cal-scroll">${monthCards(h, st)}</div>
        </div>
      </div>
    </div>`;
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
            const dried = flowerStage(e, st) === 'dried';
            const img = photo ? `<img class="cal-photo" src="${photoSrc(e)}" alt="">` : `<img class="cal-art" src="assets/garden-art.png" alt="" style="${art}">`;
            cells += `<button class="cal-day has-entry${photo ? ' has-photo' : ''}${dried ? ' dried' : ''}" data-action="day" data-date="${d}" data-habit="${h.id}" aria-label="${esc(`${dateLabel}, done${dried ? ', grey after a streak reset' : ''}`)}">${img}</button>`;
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
        <div class="bee"><img src="assets/bee.png" alt=""></div></div></div></div>`;
    return cards.join(bee);
  }

  function screenSettings() {
    const s = S.settings;
    const hs = activeHabits();
    const deleted = S.habits.length - hs.length;
    const permText = { default: 'Not asked yet. You\'ll be asked when you turn on a reminder.', granted: 'Allowed', denied: 'Blocked. Turn notifications on in your phone\'s Settings to get reminders.' }[s.permission];
    const rows = hs.map((h) => `<div class="list-row">${habitIcon(h)}<div class="grow"><div class="h3">${esc(h.name)}</div><div class="xs muted">${esc(scheduleText(h))}</div></div>
        <input class="time-input" type="time" data-change="habit-time" data-id="${h.id}" value="${esc(h.time)}" ${h.reminder ? '' : 'disabled'} aria-label="Reminder time for ${esc(h.name)}">
        <label class="switch"><input type="checkbox" data-change="habit-reminder" data-id="${h.id}" ${h.reminder ? 'checked' : ''} aria-label="Reminder for ${esc(h.name)}"><span class="knob"></span></label></div>`).join('');
    return `<div class="scroll"><header class="top"><h1 class="h1">Settings</h1></header>
      <section><h2 class="h2 section-head">Reminders</h2>
        <p class="xs muted" style="margin:-4px 0 12px">Each habit reminds you at its own time, only on its scheduled days.</p>
        <div class="card">${rows || '<p class="small muted">No habits yet.</p>'}
          <p class="xs ${s.permission === 'denied' ? 'notice' : 'muted'}" style="margin-top:12px">Notifications: ${esc(permText)}</p></div></section>
      <section class="section"><h2 class="h2 section-head">Habits</h2><div class="card">
        ${hs.map((h) => `<button class="list-row tappable plain-row" data-action="edit-habit" data-id="${h.id}">${habitIcon(h)}<div class="grow"><div class="h3">${esc(h.name)}</div><div class="xs muted">${esc(flowerName(h.flower))} · ${esc(scheduleText(h))}</div></div><i class="ti ti-chevron-right muted"></i></button>`).join('')}
        <button class="btn btn-secondary btn-block" style="margin-top:12px" data-action="new-habit"><i class="ti ti-plus"></i>New habit</button>
        ${deleted ? `<p class="xs muted" style="margin-top:12px">${deleted} deleted habit${deleted === 1 ? '' : 's'}. Their flowers, photos and reflections are still in your garden.</p>` : ''}
      </div></section>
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
  const SEEDS = [
    { art: 'bloom', flower: 'poppy', name: 'Poppy', crop: 'width:308.54%;height:329%;left:-128.33%;top:-64.5%' },
    { art: 'spike', flower: 'lavender', name: 'Lavender', crop: 'width:308.54%;height:329%;left:-50.6%;top:-55.6%' },
    { art: 'star', flower: 'sunflower', name: 'Sunflower', crop: 'width:308.54%;height:329%;left:-191.5%;top:-46.7%' },
  ];
  const seedIndex = (flower) => Math.max(0, SEEDS.findIndex((x) => x.art === (ART_FOR[flower] || 'bloom')));
  const REPEATS = [['daily', 'Daily'], ['weekly', 'Weekly'], ['biweekly', 'Every two weeks'], ['monthly', 'Monthly']];
  const BEFORE = [[0, 'At the habit time'], [10, '10 minutes before'], [30, '30 minutes before'], [60, '1 hour before']];
  const capFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  function screenHabitForm(v) {
    const err = v.err || {};
    const head = (title) => `<header class="hf-head"><button class="hf-back" data-action="hf-back" aria-label="Back"><img src="assets/caret-left-24.svg" width="24" height="24" alt=""></button><h1>${title}</h1></header>`;
    if (v.step !== 2) {
      const seed = SEEDS[seedIndex(v.flower)];
      return `<div class="hf">
        ${head(v.id ? 'Edit your habit' : 'Define your habit')}
        <section class="hf-sec hf-seeds"><h2>Choose the seeds</h2>
          <div class="seed-picker">
            <button class="seed-nav" data-action="hf-seed" data-dir="-1" aria-label="Previous seeds"><img src="assets/caret-left-24.svg" width="24" height="24" alt=""></button>
            <div class="seed-card" role="img" aria-label="${esc(seed.name)} seeds"><img src="assets/garden-art.png" alt="" style="${seed.crop}"></div>
            <button class="seed-nav" data-action="hf-seed" data-dir="1" aria-label="Next seeds"><img src="assets/caret-right-24.svg" width="24" height="24" alt=""></button>
          </div></section>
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
      const d = sh.date, h = sh.habitId ? habitById(sh.habitId) : null, es = entriesOn(d, sh.habitId), isToday = d === today();
      const items = es.map((e) => {
        const eh = habitById(e.habitId) || { name: 'Habit' };
        const editing = sh.editing === e.id;
        const fs = flowerStage(e, habitState(eh));
        return `<div class="stack-3" style="margin-bottom:24px"><img class="photo" src="${photoSrc(e)}" alt="Your photo for ${esc(eh.name)}">
          <div class="row-between"><div class="row" style="gap:8px"><span class="mini st-${fs}">${stagedFlower(e, fs)}</span><div class="h3">${esc(eh.name)}</div></div>${fs === 'dried' ? '<span class="badge-soft">Before reset</span>' : eh.deletedOn ? '<span class="badge-soft">Deleted habit</span>' : ''}</div>
          ${editing
            ? `<label class="field"><textarea id="edit-ref" rows="3" maxlength="280" aria-label="Reflection">${esc(e.reflection)}</textarea></label><div class="row"><button class="btn btn-dark" data-action="save-ref" data-id="${e.id}">Save</button><button class="btn btn-ghost" data-action="cancel-ref">Cancel</button></div>`
            : `<p class="small ${e.reflection ? '' : 'muted'}">${e.reflection ? esc(e.reflection) : 'No reflection'}</p><button class="btn btn-secondary" data-action="edit-ref" data-id="${e.id}"><i class="ti ti-pencil"></i>${e.reflection ? 'Edit reflection' : 'Add reflection'}</button>`}
        </div>`;
      }).join('');
      let empty = '<p class="small muted">No entry on this day.</p>';
      if (h && !isScheduled(h, d)) empty = `<p class="small muted">${esc(h.name)} isn't scheduled on ${esc(fmtDay(d, { weekday: 'long' }))}s, so nothing wilted.</p>`;
      else if (h && !isToday) empty = `<p class="small muted">${esc(h.name)} was skipped on this day.</p>`;
      if (isToday && h && !h.deletedOn) empty += `<button class="btn btn-primary btn-block" style="margin-top:16px" data-action="snap-habit" data-id="${h.id}"><i class="ti ti-camera"></i>Snap ${esc(h.name)}</button>`;
      body = `<div class="sheet-head"><div><p class="eyebrow">${isToday ? 'Today' : esc(fmtDay(d, { weekday: 'long' }))}</p><h2 class="h2">${esc(fmtDay(d, { month: 'long', day: 'numeric' }))}</h2></div></div>${es.length ? items : empty}`;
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
  function renderSheet() { $('#overlay').innerHTML = sheetHTML(); }

  // ─── Render ───
  const view = () => UI.stack[UI.stack.length - 1];
  function render() {
    const v = view();
    const app = $('#app');
    if (v && v.name === 'capture' && $('#cam-wrap')) return;
    $('#device').classList.toggle('dark-status', !!(v && v.name === 'capture'));
    const onboarding = S.onboarded === false;
    $('#device').classList.toggle('onboarding', onboarding);
    const sc = $('.scroll');
    const keep = sc && v && v.name === 'habitForm' ? sc.scrollTop : null;
    let html = '';
    if (onboarding) html = screenOnboarding();
    else if (!v) html = { today: screenToday, garden: screenGarden, settings: screenSettings }[UI.tab]();
    else html = { habitForm: screenHabitForm, capture: screenCapture, review: screenReview }[v.name](v);
    const tab = (id, icon, label) => `<button class="tab ${UI.tab === id ? 'active' : ''}" data-action="tab" data-tab="${id}" ${UI.tab === id ? 'aria-current="page"' : ''}><span class="tab-icon" style="--icon:url(assets/${icon}.svg)" aria-hidden="true"></span>${label}</button>`;
    app.innerHTML = html + (!v && !onboarding ? `<nav class="tabbar">${tab('today', 'list-checks', 'Today')}${tab('garden', 'plant', 'Garden')}${tab('settings', 'user', 'Profile')}</nav>` : '');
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
      pic.src = FOOD_PHOTOS[Math.floor(Math.random() * FOOD_PHOTOS.length)];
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
      const revived = before.stage === 'wilting' || before.stage === 'withered';
      toast(before.recordedToday ? `Saved. Another ${flowerName(h.flower).toLowerCase()} planted. Your streak already counted today.`
        : revived ? `Saved. ${h.name} is healthy again.`
        : `Saved. A ${flowerName(h.flower).toLowerCase()} was planted for ${h.name}.`);
    },
    'close-sheet': closeSheet,
    scrim: (el, e) => { if (e.target === el) closeSheet(); },
    day: (el) => openSheet({ type: 'day', date: el.dataset.date, habitId: el.dataset.habit || null }),
    'edit-ref': (el) => { UI.sheet.editing = el.dataset.id; renderSheet(); const ta = $('#edit-ref'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } },
    'cancel-ref': () => { UI.sheet.editing = null; renderSheet(); },
    'save-ref': (el) => {
      const e = S.entries.find((x) => x.id === el.dataset.id);
      e.reflection = ($('#edit-ref').value || '').trim();
      save();
      UI.sheet.editing = null;
      renderSheet();
      toast('Reflection saved');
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
      <div class="group"><div class="group-label">Notifications</div>
        <button class="btn btn-secondary" data-action="demo-reminder"><i class="ti ti-bell"></i>Send due reminders now</button>
        <button class="btn btn-secondary" data-action="demo-perm"><i class="ti ti-bell-off"></i>Reset notification permission</button></div>
      <div class="group"><div class="group-label">Device</div>
        <label class="check-row">Demo camera (no webcam needed)<span class="switch"><input type="checkbox" data-change="demo-camera" ${S.fakeCamera ? 'checked' : ''} aria-label="Demo camera"><span class="knob"></span></span></label></div>
      <div class="group"><div class="group-label">Rules in this prototype</div><div class="rules"><ul>
        <li>Each habit has its own days, flower, reminder and streak.</li>
        <li>Every snap plants one flower. Several snaps of a habit in one day add to its streak once.</li>
        <li>Skipping a scheduled day moves that habit Healthy → Wilting → Withered. Skipping while Withered resets its streak and turns its flowers grey.</li>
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

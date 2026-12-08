'use strict';
/* مجالس الإقراء — نموذج تجريبي للواجهة.
   قناة بين المقرئين المعتمدين والطلاب، والدخول بأربعة مستويات، لكلٍّ رقم سري ولا يدخل أحد إلا بعد اعتماده:
   ١. صاحب المشروع: لا زر له في الشاشات؛ يدخل من رابطه الخاص (?owner أو #owner)، ويضبط رقمه السري أول مرة،
      ويضيف أعضاء اللجنة ويرى كل شيء. وخصائصه الخاصة تُتفق لاحقًا.
   ٢. اللجنة: يضيف صاحبُ المشروع العضوَ برقم ورقم سري، ولكل قسم لجنته؛ تعتمد المقرئين وتمنحهم «رقم إقراء».
   ٣. المقرئ: يتقدم برقم سري يختاره، فيُحجز له رقم إقراء، ولا يدخل إلا بعد اعتماد اللجنة.
   ٤. الطالب: يسجّل ويختار مقرئه ورقمًا سريًّا، فيُعطى رقم طالب، ولا يدخل إلا بعد قبول المقرئ.
   القسمان (رجال/نساء) منفصلان، ويأخذ كل حساب قسمه من تسجيله.
   كل شيء محفوظ على هذا الجهاز وحده (store بالمفتاح maj2، والتسجيلات في IndexedDB)، والأرقام السرية مخزنة بصمةً (SHA-256) لا نصًّا.
   لا سيرفر بعد: الحماية الحقيقية تأتي حين يُربط بالسيرفر. */
(() => {
const q = s => document.querySelector(s);
const RIWAYAT = ['حفص عن عاصم', 'شعبة عن عاصم', 'ورش عن نافع', 'قالون عن نافع', 'الدوري عن أبي عمرو', 'القراءات العشر'];
const LEVELS = ['تصحيح التلاوة', 'مراجعة الحفظ', 'الختم للإجازة'];
const GRADES = ['ممتاز', 'جيد جدًّا', 'جيد', 'يحتاج إلى مراجعة'];
const DEMO_PIN = '1234';   // الرقم السري للمقرئين التجريبيين وحدهم
// بدايات الترقيم لكل قسم: المقرئون، والطلاب، وأعضاء اللجنة
const BASE = { teacher: { m: 1000, f: 2000 }, student: { m: 3000, f: 4000 }, committee: { m: 100, f: 200 } };
const SAMPLE = [
  { id: 'm1', sec: 'm', no: 1001, name: 'الشيخ عبد الله بن سالم', riwaya: 'حفص عن عاصم',
    ijaza: 'إجازة في رواية حفص عن عاصم من طريق الشاطبية', sanad: 'يُعرض هنا سند الإجازة كما في صورتها، من المقرئ إلى النبي ﷺ.',
    times: 'بعد الفجر، وبعد العشاء', levels: ['تصحيح التلاوة', 'مراجعة الحفظ'], seats: 12 },
  { id: 'm2', sec: 'm', no: 1002, name: 'الشيخ محمد بن إبراهيم', riwaya: 'القراءات العشر',
    ijaza: 'إجازة في القراءات العشر من طريقي الشاطبية والدرة', sanad: 'يُعرض هنا سند الإجازة كما في صورتها.',
    times: 'بعد العصر', levels: ['الختم للإجازة'], seats: 4 },
  { id: 'm3', sec: 'm', no: 1003, name: 'الشيخ خالد بن عمر', riwaya: 'ورش عن نافع',
    ijaza: 'إجازة في رواية ورش عن نافع من طريق الأزرق', sanad: 'يُعرض هنا سند الإجازة كما في صورتها.',
    times: 'بعد المغرب', levels: ['تصحيح التلاوة'], seats: 8 },
  { id: 'f1', sec: 'f', no: 2001, name: 'الأستاذة فاطمة بنت أحمد', riwaya: 'حفص عن عاصم',
    ijaza: 'إجازة في رواية حفص عن عاصم من طريق الشاطبية', sanad: 'يُعرض هنا سند الإجازة كما في صورتها.',
    times: 'الضحى، وبعد العصر', levels: ['تصحيح التلاوة', 'مراجعة الحفظ'], seats: 10 },
  { id: 'f2', sec: 'f', no: 2002, name: 'الأستاذة مريم بنت عبد العزيز', riwaya: 'شعبة عن عاصم',
    ijaza: 'إجازة في روايتي حفص وشعبة عن عاصم', sanad: 'يُعرض هنا سند الإجازة كما في صورتها.',
    times: 'بعد المغرب', levels: ['مراجعة الحفظ', 'الختم للإجازة'], seats: 6 },
].map(t => ({ ...t, status: 'ok', demo: true }));
const SAMPLE_RATES = [
  { tid: 'm1', by: 'طالب', stars: 5, text: 'صبور ودقيق في التصحيح، ويشرح سبب الخطأ.' }, { tid: 'm1', by: 'طالب', stars: 4, text: 'ملاحظاته الصوتية واضحة.' },
  { tid: 'm2', by: 'طالب', stars: 5, text: 'متقن، والمتابعة منتظمة.' }, { tid: 'f1', by: 'طالبة', stars: 5, text: 'أسلوب لطيف وتصحيح دقيق.' },
];

// ---------- الحالة ----------
const blank = () => ({ owner: null, committee: [], teachers: [], students: [], joins: [], subs: [], rates: [] });
let st = store.get('maj2', null) || blank();
const save = () => store.set('maj2', st);
let sess = store.get('majSess', null);   // {lv, id}
// جلسة صاحب المشروع لا تُحفظ: يدخل كل مرة من رابطه الخاص برقمه السري
const setSess = v => { sess = v; store.set('majSess', v && v.lv === 'owner' ? null : v); };

const allT = () => [...SAMPLE, ...st.teachers];
const okT = sec => allT().filter(t => t.status === 'ok' && t.sec === sec);
const tById = id => allT().find(t => t.id === id);
const sById = id => st.students.find(s => s.id === id);
const fem = sec => sec === 'f';
const secName = s => fem(s) ? 'قسم النساء' : 'قسم الرجال';
const tWord = sec => fem(sec) ? 'المقرئة' : 'المقرئ';
const sWord = sec => fem(sec) ? 'الطالبة' : 'الطالب';
const stars = n => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
const rates = id => [...SAMPLE_RATES, ...st.rates].filter(r => r.tid === id);
const avg = id => { const r = rates(id); return r.length ? r.reduce((a, b) => a + b.stars, 0) / r.length : 0; };
const today = () => new Date().toISOString().slice(0, 10);
const arDate = d => AR(d.split('-').reverse().join('/'));
const nextNo = (kind, list, sec) => Math.max(BASE[kind][sec], ...list.filter(x => x.sec === sec).map(x => x.no)) + 1;
const latin = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim();
async function sha(pin) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rd-majalis:' + latin(pin)));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const pinOk = p => /^\d{4,8}$/.test(latin(p));
const joinOf = (sid, tid) => st.joins.find(j => j.sid === sid && j.tid === tid);
const me = () => !sess ? null : sess.lv === 'owner' ? { name: 'صاحب المشروع' }
  : sess.lv === 'committee' ? st.committee.find(c => c.id === sess.id)
  : sess.lv === 'teacher' ? tById(sess.id) : sById(sess.id);

// ---------- التسجيلات (IndexedDB) ----------
let dbp = null;
const db = () => dbp || (dbp = new Promise((ok, no) => {
  const r = indexedDB.open('rd-majalis', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('audio');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}));
async function putAudio(k, blob) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('audio', 'readwrite'); t.objectStore('audio').put(blob, k); t.oncomplete = ok; t.onerror = no; }); }
async function getAudio(k) { const d = await db(); return new Promise(ok => { const r = d.transaction('audio').objectStore('audio').get(k); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); }
async function clearAudio() { const d = await db(); return new Promise(ok => { const t = d.transaction('audio', 'readwrite'); t.objectStore('audio').clear(); t.oncomplete = ok; t.onerror = ok; }); }

// مسجّل صوت بسيط: زر تسجيل/إيقاف ومشغّل، وآخر تسجيل في rec.blob
function recorder(label) {
  const box = document.createElement('div'); box.className = 'mjrec';
  box.innerHTML = `<button class="mjbtn rec">⏺ ${label}</button><span class="mjtime"></span><audio controls hidden></audio>`;
  const btn = box.querySelector('button'), tm = box.querySelector('.mjtime'), au = box.querySelector('audio');
  const rec = { el: box, blob: null };
  let mr = null, chunks = [], t0 = 0, tick = 0;
  btn.onclick = async () => {
    if (mr) { mr.stop(); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { toast('لم يُسمح باستعمال الميكروفون'); return; }
    chunks = []; mr = new MediaRecorder(stream);
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); clearInterval(tick);
      rec.blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' }); mr = null;
      au.src = URL.createObjectURL(rec.blob); au.hidden = false;
      btn.textContent = '⏺ أعد التسجيل'; btn.classList.remove('on');
    };
    mr.start(); t0 = Date.now(); btn.textContent = '⏹ إيقاف'; btn.classList.add('on');
    tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); tm.textContent = AR(Math.floor(s / 60)) + ':' + AR(String(s % 60).padStart(2, '0')); }, 250);
  };
  return rec;
}
async function player(k) {
  const b = await getAudio(k); if (!b) return '<div class="mjmuted">لا يوجد تسجيل</div>';
  return `<audio controls src="${URL.createObjectURL(b)}"></audio>`;
}

// ---------- نص المصحف ----------
let TEXT = null;
async function ayahs(s, a1, a2) {
  if (!TEXT) {
    const pages = await getJSON('data/text.json'); TEXT = new Map();
    pages.forEach(p => p.forEach(([ss, aa, , t]) => TEXT.set(ss + ':' + aa, t)));
  }
  const out = [];
  for (let a = a1; a <= a2; a++) {
    const t = TEXT.get(s + ':' + a); if (!t) continue;
    out.push({ a, words: t.split(' ')[0].trim().split(/\s+/) });
  }
  return out;
}
function wordsHTML(s, list, errs, tap) {
  return `<div class="mjtx${tap ? ' tap' : ''}">` + list.map(({ a, words }) =>
    words.map((w, i) => { const k = `${s}:${a}:${i}`; return `<span class="mjw${errs.has(k) ? ' err' : ''}" data-k="${k}">${w}</span>`; }).join(' ')
    + ` <span class="mjno">${AR(a)}</span>`).join(' ') + '</div>';
}
const rangeName = sb => `سورة ${D.surahs[sb.s - 1]}، ${sb.a1 === sb.a2 ? 'الآية ' + AR(sb.a1) : 'الآيات ' + AR(sb.a1) + '–' + AR(sb.a2)}`;

// ---------- الإطار: نافذة بملء الشاشة فيها ✕ ورجوع ----------
const stack = [];
const ownerLink = () => /[?#&]owner\b/.test(location.search + location.hash);
function open() {
  if (!q('#maj')) {
    const el = document.createElement('section'); el.id = 'maj';
    el.innerHTML = `<div class="mjbar"><button class="mjback" aria-label="رجوع">→</button><div class="mjtitle"></div><button class="mjx" aria-label="إغلاق">✕</button></div><div class="mjbody"></div>`;
    document.body.appendChild(el);
    el.querySelector('.mjx').onclick = close;
    el.querySelector('.mjback').onclick = () => { stack.pop(); stack.length ? draw() : close(); };
  }
  st = store.get('maj2', null) || blank(); if (sess?.lv !== 'owner') sess = store.get('majSess', null);
  if (sess && !me()) setSess(null);
  stack.length = 0; q('#maj').hidden = false;
  go(sess ? home : gate);
}
function close() { q('#maj').hidden = true; q('#maj .mjbody').innerHTML = ''; stack.length = 0; }
function go(view, arg) { stack.push([view, arg]); draw(); }
function back() { stack.pop(); draw(); }
const restart = v => { stack.length = 0; go(v || (sess ? home : gate)); };
async function draw() {
  const [view, arg] = stack[stack.length - 1];
  const body = q('#maj .mjbody');
  q('#maj .mjback').style.visibility = stack.length > 1 ? 'visible' : 'hidden';
  const r = await view(arg);
  q('#maj .mjtitle').textContent = r.title;
  body.innerHTML = r.html; body.scrollTop = 0;
  if (r.bind) r.bind(body);
}
const card = (h, cls = '') => `<div class="mjcard ${cls}">${h}</div>`;
const val = (b, k) => b.querySelector(k).value.trim();
const secPick = (sel) => `<div class="mjseg">${['m', 'f'].map(s => `<button data-sec="${s}" class="${s === sel ? 'on' : ''}">${secName(s)}</button>`).join('')}</div>`;
const pinFields = (lbl = 'الرقم السري') => `<label>${lbl} (٤ إلى ٨ أرقام)<input id="pin1" class="mjin" type="password" inputmode="numeric" autocomplete="new-password"></label>
  <label>أعد كتابة الرقم السري<input id="pin2" class="mjin" type="password" inputmode="numeric" autocomplete="new-password"></label>`;
function readPin(b) {
  const a = val(b, '#pin1'), c = val(b, '#pin2');
  if (!pinOk(a)) { toast('الرقم السري من ٤ إلى ٨ أرقام'); return null; }
  if (latin(a) !== latin(c)) { toast('الرقمان السريان مختلفان'); return null; }
  return a;
}

// ---------- البوابة: لا يظهر فيها صاحب المشروع ----------
function gate() {
  const own = ownerLink();
  return {
    title: 'مجالس الإقراء',
    html: `<p class="mjlead">قناة بين المقرئين المعتمدين والطلاب: تختار مقرئك، وتسمّع عليه من المصحف، فيصحح لك على الكلمات نفسها ويتابع مستواك. والقناة قسمان منفصلان: رجال ونساء.</p>`
      + `<h3>الدخول</h3><div class="mjgate">
        <button class="mjbig" data-lv="student">دخول الطالب</button>
        <button class="mjbig" data-lv="teacher">دخول المقرئ</button>
        <button class="mjbig" data-lv="committee">دخول اللجنة</button>
        ${own ? '<button class="mjbig owner" data-lv="owner">دخول صاحب المشروع</button>' : ''}</div>`
      + `<h3>حساب جديد</h3>
        <button class="mjbtn wide" id="gReg">سجّل طالبًا أو طالبة، واختر مقرئك</button>
        <button class="mjbtn wide" id="gApp">تقدّم مقرئًا أو مقرئة: اطلب الاعتماد من اللجنة</button>
        <button class="mjlink" id="gBrowse">تصفّح المقرئين المعتمدين</button>
        <button class="mjdonate" id="mjDonate">ادعم استمرار المشروع</button>
        <p class="mjnote">نموذج تجريبي: البيانات على هذا الجهاز وحده. المقرئون الموجودون أسماء تجريبية، ورقمهم السري ${AR(DEMO_PIN)}، ويُدخل كلٌّ منهم برقم إقرائه.</p>`,
    bind: b => {
      b.querySelectorAll('[data-lv]').forEach(x => x.onclick = () => go(login, x.dataset.lv));
      b.querySelector('#gReg').onclick = () => go(regStudent);
      b.querySelector('#gApp').onclick = () => go(apply);
      b.querySelector('#gBrowse').onclick = () => go(browse, 'm');
      b.querySelector('#mjDonate').onclick = () => go(donate);
    },
  };
}

const LV_NAME = { owner: 'صاحب المشروع', committee: 'اللجنة', teacher: 'المقرئ', student: 'الطالب' };
const NO_LABEL = { committee: 'رقم العضو في اللجنة', teacher: 'رقم الإقراء', student: 'رقم الطالب' };
function login(lv) {
  if (lv === 'owner' && !st.owner) return ownerSetup();
  return {
    title: 'دخول ' + LV_NAME[lv],
    html: card(`${lv !== 'owner' ? `<label>${NO_LABEL[lv]}<input id="lgNo" class="mjin" inputmode="numeric"></label>` : ''}
        <label>الرقم السري<input id="lgPin" class="mjin" type="password" inputmode="numeric" autocomplete="current-password"></label>`)
      + `<button class="mjbtn wide main" id="lgGo">دخول</button>`
      + (lv === 'teacher' ? `<p class="mjnote">للتجربة: رقم الإقراء ${AR(1001)} والرقم السري ${AR(DEMO_PIN)}.</p>` : '')
      + (lv === 'committee' ? '<p class="mjnote">أعضاء اللجنة يضيفهم صاحب المشروع، ويعطي كل عضو رقمه ورقمه السري.</p>' : '')
      + (lv === 'student' ? '<p class="mjnote">رقم الطالب يُعطى عند التسجيل، ويُفعَّل الدخول به بعد قبول المقرئ.</p>' : ''),
    bind: b => {
      b.querySelector('#lgGo').onclick = async () => {
        const h = await sha(val(b, '#lgPin'));
        if (lv === 'owner') {
          if (h !== st.owner.pinH) { toast('الرقم السري غير صحيح'); return; }
          setSess({ lv }); restart(); return;
        }
        const no = +latin(val(b, '#lgNo'));
        const list = lv === 'committee' ? st.committee : lv === 'teacher' ? allT() : st.students;
        const acc = list.find(a => a.no === no);
        const ph = acc && (acc.demo ? await sha(DEMO_PIN) : acc.pinH);
        if (!acc || h !== ph) { toast('الرقم أو الرقم السري غير صحيح'); return; }
        if (acc.status === 'pending') { toast(lv === 'teacher' ? 'طلبك بانتظار اعتماد اللجنة' : 'تسجيلك بانتظار قبول ' + tWord(acc.sec)); return; }
        if (acc.status === 'no' || acc.status === 'off') { toast('هذا الحساب غير مفعّل'); return; }
        setSess({ lv, id: acc.id }); restart();
      };
    },
  };
}
function ownerSetup() {
  return {
    title: 'صاحب المشروع: الرقم السري',
    html: `<p class="mjlead">هذا أول دخول لصاحب المشروع على هذا الجهاز. اختر رقمك السري، وستدخل به من رابطك الخاص.</p>`
      + card(pinFields()) + `<button class="mjbtn wide main" id="owGo">احفظ وادخل</button>`,
    bind: b => b.querySelector('#owGo').onclick = async () => {
      const p = readPin(b); if (!p) return;
      st.owner = { pinH: await sha(p) }; save(); setSess({ lv: 'owner' }); toast('حُفظ رقمك السري'); restart();
    },
  };
}

// ---------- الرئيسية بحسب المستوى ----------
function home() {
  return ({ owner: ownerHome, committee: committeeHome, teacher: teacherHome, student: studentHome })[sess.lv]();
}
const acctBar = () => {
  const m = me(), sec = m.sec;
  return `<div class="mjacct"><span>${esc(m.name)}${m.no ? ' · ' + AR(m.no) : ''}${sec ? ' · ' + secName(sec) : ''}</span><button id="mjOut">خروج من الحساب</button></div>`;
};
function bindAcct(b) {
  b.querySelector('#mjOut').onclick = () => { setSess(null); restart(gate); };
  const dn = b.querySelector('#mjDonate'); if (dn) dn.onclick = () => go(donate);
}
const donateBtn = '<button class="mjdonate" id="mjDonate">ادعم استمرار المشروع</button>';

function tCard(t, sid) {
  const n = rates(t.id).length, j = sid && joinOf(sid, t.id);
  return card(`<div class="mjrow"><b>${esc(t.name)}</b><span class="mjno2">رقم إقراء ${AR(t.no)}</span></div>
    <div class="mjmuted">${esc(t.riwaya)} · ${t.levels.map(esc).join('، ')}</div>
    <div class="mjrow"><span class="mjstars">${n ? stars(avg(t.id)) + ' <small>(' + AR(n) + ')</small>' : '<small class="mjmuted">لا تقييم بعد</small>'}</span>
    ${j?.status === 'ok' ? `<span class="mjtag ok">${fem(t.sec) ? 'مقرئتي' : 'مقرئي'}</span>` : j?.status === 'pending' ? '<span class="mjtag">بانتظار القبول</span>' : ''}</div>`, 'tap" data-t="' + t.id);
}

// صاحب المشروع
function ownerHome() {
  const row = sec => {
    const ts = allT().filter(t => t.sec === sec), ss = st.students.filter(s => s.sec === sec);
    return `<tr><td>${secName(sec)}</td><td>${AR(ts.filter(t => t.status === 'ok').length)}</td><td>${AR(ts.filter(t => t.status === 'pending').length)}</td>
      <td>${AR(ss.filter(s => s.status === 'ok').length)}</td><td>${AR(st.subs.filter(x => tById(x.tid)?.sec === sec).length)}</td><td>${AR(st.committee.filter(c => c.sec === sec).length)}</td></tr>`;
  };
  return {
    title: 'صاحب المشروع',
    html: acctBar()
      + `<h3>نظرة عامة</h3><div class="mjtable"><table><tr><th></th><th>مقرئون معتمدون</th><th>طلبات اعتماد</th><th>طلاب</th><th>تسميعات</th><th>اللجنة</th></tr>${row('m')}${row('f')}</table></div>`
      + `<h3>أعضاء اللجنة</h3>` + (st.committee.map(c => card(`<div class="mjrow"><b>${esc(c.name)}</b><span class="mjno2">رقم ${AR(c.no)}</span></div>
          <div class="mjrow"><span class="mjmuted">${secName(c.sec)}${c.status === 'off' ? ' · موقوف' : ''}</span><button class="mjbtn ghost" data-off="${c.id}">${c.status === 'off' ? 'فعّل' : 'أوقف'}</button></div>`)).join('') || '<div class="mjmuted">لم يُضف أحد بعد.</div>')
      + `<h3>إضافة عضو في اللجنة</h3>` + card(`<label>الاسم<input id="cmName" class="mjin"></label><div>القسم:</div>${secPick('m')}${pinFields('رقمه السري')}`)
      + `<button class="mjbtn wide" id="cmAdd">أضف العضو</button>`
      + `<h3>المقرئون</h3>` + allT().filter(t => t.status !== 'no').map(t => card(`<div class="mjrow"><b>${esc(t.name)}</b><span class="mjno2">${AR(t.no)}</span></div>
          <div class="mjmuted">${secName(t.sec)} · ${t.status === 'ok' ? 'معتمد' : t.status === 'off' ? 'موقوف' : 'بانتظار اللجنة'}${t.demo ? ' · تجريبي' : ''}</div>`)).join('')
      + card('<b>خصائص صاحب المشروع</b><div class="mjmuted">تُتفق لاحقًا، ولا يطّلع عليها غير صاحب المشروع.</div>')
      + `<button class="mjbtn wide ghost" id="owReset">امسح بيانات التجربة كلها</button>` + donateBtn,
    bind: b => {
      bindAcct(b);
      let sec = 'm';
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { sec = x.dataset.sec; b.querySelectorAll('[data-sec]').forEach(y => y.classList.toggle('on', y === x)); });
      b.querySelector('#cmAdd').onclick = async () => {
        const name = val(b, '#cmName'); if (!name) { toast('اكتب اسم العضو'); return; }
        const p = readPin(b); if (!p) return;
        const no = nextNo('committee', st.committee, sec);
        st.committee.push({ id: 'c' + Date.now(), no, sec, name, pinH: await sha(p), status: 'ok' });
        save(); toast('أُضيف العضو، ورقمه ' + AR(no)); draw();
      };
      b.querySelectorAll('[data-off]').forEach(x => x.onclick = () => { const c = st.committee.find(v => v.id === x.dataset.off); c.status = c.status === 'off' ? 'ok' : 'off'; save(); draw(); });
      b.querySelector('#owReset').onclick = async () => {
        if (!confirm('تُمسح كل بيانات التجربة على هذا الجهاز (الحسابات والتسميعات والتقييمات)، ويبقى رقمك السري. أتابع؟')) return;
        const owner = st.owner; st = blank(); st.owner = owner; save(); await clearAudio(); toast('مُسحت بيانات التجربة'); draw();
      };
    },
  };
}

// اللجنة
async function committeeHome() {
  const c = me(), sec = c.sec;
  const apps = st.teachers.filter(t => t.sec === sec).slice().reverse();
  const items = await Promise.all(apps.map(async a => {
    const img = a.img ? await getAudio(a.id + 'i') : null;
    return card(`<div class="mjrow"><b>${esc(a.name)}</b>${a.status === 'ok' ? `<span class="mjtag ok">معتمد · ${AR(a.no)}</span>` : a.status === 'no' ? '<span class="mjtag">اعتُذر</span>' : '<span class="mjtag">جديد</span>'}</div>
      <dl class="mjdl"><dt>الرواية</dt><dd>${esc(a.riwaya)}</dd><dt>الإجازة</dt><dd>${esc(a.ijaza)}</dd><dt>السند</dt><dd>${esc(a.sanad)}</dd>
      <dt>الأوقات</dt><dd>${esc(a.times)}</dd><dt>المستويات</dt><dd>${a.levels.map(esc).join('، ') || '—'}</dd><dt>تاريخ الطلب</dt><dd>${arDate(a.date)}</dd></dl>
      ${img ? `<img class="mjimg" src="${URL.createObjectURL(img)}" alt="صورة الإجازة">` : '<div class="mjmuted">لم تُرفق صورة الإجازة.</div>'}
      ${a.voice ? '<div class="mjmuted">تلاوته:</div>' + await player(a.id) : '<div class="mjmuted">لم يُرفق تسجيل.</div>'}
      ${a.status === 'pending' ? `<div class="mjrow"><button class="mjbtn" data-ok="${a.id}">اعتمد برقم الإقراء ${AR(a.no)}</button><button class="mjbtn ghost" data-no="${a.id}">اعتذر</button></div>` : ''}`);
  }));
  return {
    title: 'لجنة الاعتماد · ' + secName(sec),
    html: acctBar() + `<p class="mjlead">تستمع اللجنة إلى تلاوة المتقدم، وتتحقق من الإجازة وسندها، ثم تعتمد أو تعتذر. ولا يدخل المقرئ ولا تظهر صفحته للطلاب إلا بعد الاعتماد.</p>`
      + `<h3>طلبات الاعتماد</h3>` + (items.join('') || '<div class="mjmuted">لا طلبات في هذا القسم.</div>') + donateBtn,
    bind: b => {
      bindAcct(b);
      b.querySelectorAll('[data-ok]').forEach(x => x.onclick = () => {
        const a = st.teachers.find(v => v.id === x.dataset.ok); a.status = 'ok'; a.by = c.id; a.okDate = today();
        save(); toast('اعتُمد برقم الإقراء ' + AR(a.no)); draw();
      });
      b.querySelectorAll('[data-no]').forEach(x => x.onclick = () => { st.teachers.find(v => v.id === x.dataset.no).status = 'no'; save(); draw(); });
    },
  };
}

// المقرئ
function teacherHome() {
  const t = me(), sec = t.sec;
  const reqs = st.joins.filter(j => j.tid === t.id && j.status === 'pending');
  const mine = st.joins.filter(j => j.tid === t.id && j.status === 'ok').map(j => sById(j.sid)).filter(Boolean);
  const subs = st.subs.filter(x => x.tid === t.id);
  return {
    title: 'لوحة ' + tWord(sec),
    html: acctBar()
      + `<h3>طلبات الانضمام</h3>` + (reqs.map(j => { const s = sById(j.sid); return card(`<div class="mjrow"><b>${esc(s.name)}</b><span class="mjno2">${AR(s.no)}</span></div>
          ${s.note ? `<div class="mjmuted">${esc(s.note)}</div>` : ''}<div class="mjrow"><button class="mjbtn" data-acc="${s.id}">اقبل</button><button class="mjbtn ghost" data-rej="${s.id}">اعتذر</button></div>`); }).join('') || '<div class="mjmuted">لا طلبات جديدة.</div>')
      + `<h3>تسميعات بانتظار التصحيح</h3>` + (subs.filter(x => x.status === 'new').map(x => card(`<div class="mjrow"><b>${rangeName(x)}</b><span class="mjmuted">${arDate(x.date)}</span></div>
          <div class="mjmuted">${esc(sById(x.sid)?.name || '')}</div>`, 'tap" data-rev="' + x.id)).join('') || '<div class="mjmuted">لا شيء الآن.</div>')
      + `<h3>${fem(sec) ? 'طالباتي ومستوياتهن' : 'طلابي ومستوياتهم'}</h3>` + (mine.map(s => {
          const ds = subs.filter(x => x.sid === s.id && x.status === 'done');
          return card(`<div class="mjrow"><b>${esc(s.name)}</b><span class="mjtag ok">${esc(ds.at(-1)?.grade || 'لم يُقيَّم بعد')}</span></div>
            <div class="mjmuted">${AR(subs.filter(x => x.sid === s.id).length)} تسميع، صُحِّح منها ${AR(ds.length)}</div>
            <div class="mjtrend">${ds.map(x => `<span class="g${GRADES.indexOf(x.grade)}" title="${esc(x.grade)}"></span>`).join('')}</div>`);
        }).join('') || '<div class="mjmuted">لا طلاب بعد.</div>')
      + `<h3>ما يراه الطلاب</h3>` + tCard(t) + donateBtn,
    bind: b => {
      bindAcct(b);
      b.querySelectorAll('[data-acc]').forEach(x => x.onclick = () => {
        const s = sById(x.dataset.acc); joinOf(s.id, t.id).status = 'ok'; if (s.status === 'pending') s.status = 'ok';
        save(); toast('قُبل، ويدخل الآن برقمه ' + AR(s.no)); draw();
      });
      b.querySelectorAll('[data-rej]').forEach(x => x.onclick = () => {
        const s = sById(x.dataset.rej); st.joins = st.joins.filter(j => !(j.sid === s.id && j.tid === t.id));
        if (s.status === 'pending' && !st.joins.some(j => j.sid === s.id)) s.status = 'no';
        save(); draw();
      });
      b.querySelectorAll('[data-rev]').forEach(x => x.onclick = () => go(review, x.dataset.rev));
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
    },
  };
}

// الطالب
function studentHome() {
  const s = me(), sec = s.sec;
  const subs = st.subs.filter(x => x.sid === s.id).slice().reverse();
  const ts = okT(sec), filt = st.filt || '';
  const mine = ts.filter(t => joinOf(s.id, t.id)?.status === 'ok');
  return {
    title: 'مجالس الإقراء · ' + secName(sec),
    html: acctBar()
      + (subs.length ? `<h3>تسميعاتي</h3>` + subs.map(x => card(`<div class="mjrow"><b>${rangeName(x)}</b>${x.status === 'done' ? `<span class="mjtag ok">${esc(x.grade)}</span>` : `<span class="mjtag">بانتظار ${tWord(sec)}</span>`}</div>
        <div class="mjmuted">${esc(tById(x.tid)?.name || '')} · ${arDate(x.date)}${x.status === 'done' ? ' · ' + AR(x.errs.length) + ' ملاحظة على الكلمات' : ''}</div>`, 'tap" data-sub="' + x.id)).join('') : '')
      + (mine.length ? `<h3>${fem(sec) ? 'مقرئاتي' : 'مقرئيّ'}</h3>` + mine.map(t => tCard(t, s.id)).join('') : '')
      + `<h3>${fem(sec) ? 'المقرئات المعتمدات' : 'المقرئون المعتمدون'}</h3>
        <select id="mjFilt" class="mjsel"><option value="">كل الروايات</option>${RIWAYAT.map(r => `<option ${r === filt ? 'selected' : ''}>${r}</option>`).join('')}</select>`
      + ts.filter(t => !filt || t.riwaya === filt).map(t => tCard(t, s.id)).join('') + donateBtn,
    bind: b => {
      bindAcct(b);
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
      b.querySelectorAll('[data-sub]').forEach(x => x.onclick = () => go(subView, x.dataset.sub));
      b.querySelector('#mjFilt').onchange = e => { st.filt = e.target.value; save(); draw(); };
    },
  };
}

// تصفّح بلا حساب
function browse(sec) {
  return {
    title: 'المقرئون المعتمدون',
    html: secPick(sec) + okT(sec).map(t => tCard(t)).join('')
      + `<p class="mjnote">لتطلب الانضمام إلى ${tWord(sec)} سجّل ${fem(sec) ? 'طالبةً' : 'طالبًا'} أولًا.</p><button class="mjbtn wide" id="gReg">سجّل الآن</button>`,
    bind: b => {
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { stack.pop(); go(browse, x.dataset.sec); });
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
      b.querySelector('#gReg').onclick = () => go(regStudent, sec);
    },
  };
}

// ---------- صفحة المقرئ ----------
function profile(id) {
  const t = tById(id), rs = rates(id);
  const s = sess?.lv === 'student' ? me() : null;
  const j = s && joinOf(s.id, id);
  const rated = s && st.rates.some(r => r.tid === id && r.sid === s.id);
  return {
    title: t.name,
    html: card(`<div class="mjrow"><b class="mjname">${esc(t.name)}</b><span class="mjno2">رقم إقراء ${AR(t.no)}</span></div>
        <div class="mjstars big">${rs.length ? stars(avg(id)) + ' <small>' + AR(avg(id).toFixed(1)) + ' من ' + AR(rs.length) + ' تقييم</small>' : '<small class="mjmuted">لا تقييم بعد</small>'}</div>
        <dl class="mjdl"><dt>الرواية</dt><dd>${esc(t.riwaya)}</dd><dt>الإجازة</dt><dd>${esc(t.ijaza)}</dd><dt>السند</dt><dd>${esc(t.sanad)}</dd>
        <dt>الأوقات</dt><dd>${esc(t.times)}</dd><dt>المستويات</dt><dd>${t.levels.map(esc).join('، ')}</dd><dt>المقاعد</dt><dd>${AR(t.seats)}</dd></dl>`)
      + (!s ? '' : j?.status === 'ok' ? `<button class="mjbtn wide main" id="mjNew">🎙 تسميع جديد على ${tWord(t.sec)}</button>`
        : j?.status === 'pending' ? `<div class="mjcard mjmuted">طلب انضمامك بانتظار قبول ${tWord(t.sec)}.</div>`
        : `<button class="mjbtn wide main" id="mjJoin">اطلب الانضمام</button>`)
      + `<h3>تقييمات الطلاب</h3>` + (rs.length ? rs.slice().reverse().map(r => card(`<div class="mjstars">${stars(r.stars)}</div><div>${esc(r.text)}</div>`)).join('') : '<div class="mjmuted">لا تعليقات بعد.</div>')
      + (j?.status === 'ok' && !rated ? `<h3>قيّم ${fem(t.sec) ? 'مقرئتك' : 'مقرئك'}</h3>
        <div class="mjstarpick">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}">☆</button>`).join('')}</div>
        <textarea id="mjRateTx" class="mjta" placeholder="تعليقك على تجربتك (يظهر للطلاب الجدد)"></textarea><button class="mjbtn" id="mjRate">أرسل التقييم</button>` : ''),
    bind: b => {
      if (b.querySelector('#mjJoin')) b.querySelector('#mjJoin').onclick = () => { st.joins.push({ sid: s.id, tid: id, status: 'pending', date: today() }); save(); toast('أُرسل طلب الانضمام'); draw(); };
      if (b.querySelector('#mjNew')) b.querySelector('#mjNew').onclick = () => go(newSub, id);
      let n = 0;
      b.querySelectorAll('.mjstarpick button').forEach(x => x.onclick = () => {
        n = +x.dataset.n; b.querySelectorAll('.mjstarpick button').forEach(y => y.textContent = +y.dataset.n <= n ? '★' : '☆');
      });
      if (b.querySelector('#mjRate')) b.querySelector('#mjRate').onclick = () => {
        if (!n) { toast('اختر عدد النجوم'); return; }
        st.rates.push({ tid: id, sid: s.id, stars: n, text: val(b, '#mjRateTx') || '—', date: today() });
        save(); toast('شكرًا، حُفظ تقييمك'); draw();
      };
    },
  };
}

// ---------- تسجيل طالب ----------
function regStudent(sec0) {
  let sec = sec0 || 'm';
  return {
    title: 'تسجيل طالب أو طالبة',
    html: `<p class="mjlead">سجّل واختر ${tWord(sec)}، فتُعطى رقم الطالب، ويُفعَّل دخولك به مع رقمك السري بعد قبول ${tWord(sec)}.</p>`
      + card(`<div>القسم:</div>${secPick(sec)}
        <label>الاسم<input id="rgName" class="mjin"></label>
        <label>${tWord(sec)}<select id="rgT" class="mjsel">${okT(sec).map(t => `<option value="${t.id}">${esc(t.name)} · ${esc(t.riwaya)}</option>`).join('')}</select></label>
        <label>تعريف قصير بك (اختياري)<input id="rgNote" class="mjin" placeholder="مثل: أحفظ عشرة أجزاء، وأريد تصحيح التلاوة"></label>
        ${pinFields()}`)
      + `<button class="mjbtn wide main" id="rgGo">سجّل وأرسل طلب الانضمام</button>`,
    bind: b => {
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { stack.pop(); go(regStudent, x.dataset.sec); });
      b.querySelector('#rgGo').onclick = async () => {
        const name = val(b, '#rgName'); if (!name) { toast('اكتب الاسم'); return; }
        const p = readPin(b); if (!p) return;
        const no = nextNo('student', st.students, sec), id = 'u' + Date.now();
        st.students.push({ id, no, sec, name, note: val(b, '#rgNote'), pinH: await sha(p), status: 'pending', date: today() });
        st.joins.push({ sid: id, tid: val(b, '#rgT'), status: 'pending', date: today() });
        save(); stack.length = 0;
        go(doneMsg, `سُجّلت، ورقم الطالب: <b class="mjbigno">${AR(no)}</b><br>احفظه. ستدخل به مع رقمك السري بعد أن ${fem(sec) ? 'تقبلك المقرئة' : 'يقبلك المقرئ'}.`);
      };
    },
  };
}
function doneMsg(html) {
  return { title: 'تم', html: card(`<div class="mjlead">${html}</div>`) + '<button class="mjbtn wide" id="dGo">عودة</button>', bind: b => b.querySelector('#dGo').onclick = () => restart(gate) };
}

// ---------- تسميع جديد ----------
function curAyah() { return (typeof selected !== 'undefined' && selected) || store.get('bookmark', null) || [1, 1]; }
async function newSub(tid) {
  const s = me();
  const [s0, a0] = curAyah();
  const pick = st.pick && st.pick.tid === tid ? st.pick : { tid, s: s0, a1: a0, a2: Math.min(a0 + 4, D.counts[s0 - 1]) };
  st.pick = pick;
  const list = await ayahs(pick.s, pick.a1, pick.a2);
  const n = D.counts[pick.s - 1];
  const opts = sel => Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? 'selected' : ''}>${AR(i + 1)}</option>`).join('');
  let rec;
  return {
    title: 'تسميع جديد',
    html: card(`<div class="mjgrid"><label>السورة<select id="mjS" class="mjsel">${D.surahs.map((x, i) => `<option value="${i + 1}" ${i + 1 === pick.s ? 'selected' : ''}>${AR(i + 1)}. ${x}</option>`).join('')}</select></label>
        <label>من الآية<select id="mjA1" class="mjsel">${opts(pick.a1)}</select></label><label>إلى الآية<select id="mjA2" class="mjsel">${opts(pick.a2)}</select></label></div>`)
      + `<div class="mjmuted">اقرأ هذا المقطع من حفظك أو من المصحف، ثم أرسله:</div>` + wordsHTML(pick.s, list, new Set(), false)
      + `<div id="mjRecHere"></div><button class="mjbtn wide main" id="mjSend">أرسل التسميع</button>`,
    bind: b => {
      const upd = () => {
        const ss = +b.querySelector('#mjS').value; let a1 = +b.querySelector('#mjA1').value, a2 = +b.querySelector('#mjA2').value;
        if (ss !== pick.s) { a1 = 1; a2 = Math.min(5, D.counts[ss - 1]); }
        if (a2 < a1) a2 = a1;
        st.pick = { tid, s: ss, a1, a2 }; stack.pop(); go(newSub, tid);
      };
      ['#mjS', '#mjA1', '#mjA2'].forEach(k => b.querySelector(k).onchange = upd);
      rec = recorder('ابدأ التسجيل'); b.querySelector('#mjRecHere').appendChild(rec.el);
      b.querySelector('#mjSend').onclick = async () => {
        if (!rec.blob) { toast('سجّل تلاوتك أولًا'); return; }
        const id = 's' + Date.now();
        await putAudio(id, rec.blob);
        st.subs.push({ id, tid, sid: s.id, s: pick.s, a1: pick.a1, a2: pick.a2, date: today(), status: 'new', errs: [] });
        st.pick = null; save(); toast('أُرسل التسميع إلى ' + tById(tid).name); restart();
      };
    },
  };
}
async function subView(id) {
  const x = st.subs.find(v => v.id === id), t = tById(x.tid);
  const list = await ayahs(x.s, x.a1, x.a2);
  return {
    title: rangeName(x),
    html: card(`<div class="mjrow"><b>${esc(t.name)}</b><span class="mjmuted">${arDate(x.date)}</span></div><div class="mjmuted">تسجيلك:</div>${await player(x.id)}`)
      + (x.status === 'done'
        ? card(`<div class="mjrow"><b>التقييم: ${esc(x.grade)}</b><span>${AR(x.errs.length)} ملاحظة</span></div>
          ${x.note ? `<div>${esc(x.note)}</div>` : ''}${x.voice ? '<div class="mjmuted">ملاحظة صوتية:</div>' + await player(x.id + 'v') : ''}`)
          + `<div class="mjmuted">الكلمات المظللة نبّه عليها ${tWord(t.sec)}:</div>`
        : `<div class="mjcard mjmuted">بانتظار تصحيح ${tWord(t.sec)}.</div>`)
      + wordsHTML(x.s, list, new Set(x.errs), false),
  };
}
async function review(id) {
  const x = st.subs.find(v => v.id === id);
  const list = await ayahs(x.s, x.a1, x.a2);
  const errs = new Set(x.errs);
  let rec;
  return {
    title: 'تصحيح: ' + rangeName(x),
    html: card(`<div class="mjmuted">تسجيل ${esc(sById(x.sid)?.name || '')}:</div>${await player(x.id)}`)
      + `<div class="mjmuted">استمع، وانقر على كل كلمة فيها خطأ فتُظلَّل (ونقرة ثانية تلغيها):</div>` + wordsHTML(x.s, list, errs, true)
      + card(`<label>تقدير المستوى<select id="mjGrade" class="mjsel">${GRADES.map(g => `<option>${g}</option>`).join('')}</select></label>
        <textarea id="mjNote" class="mjta" placeholder="ملاحظة مكتوبة (اختيارية)"></textarea>
        <div class="mjmuted">ملاحظة صوتية (اختيارية):</div><div id="mjRecHere"></div>`)
      + `<button class="mjbtn wide main" id="mjDone">أرسل التصحيح</button>`,
    bind: b => {
      b.querySelectorAll('.mjw').forEach(w => w.onclick = () => { const k = w.dataset.k; if (errs.has(k)) errs.delete(k); else errs.add(k); w.classList.toggle('err'); });
      rec = recorder('سجّل ملاحظة'); b.querySelector('#mjRecHere').appendChild(rec.el);
      b.querySelector('#mjDone').onclick = async () => {
        if (rec.blob) { await putAudio(x.id + 'v', rec.blob); x.voice = true; }
        x.errs = [...errs]; x.grade = b.querySelector('#mjGrade').value; x.note = val(b, '#mjNote');
        x.status = 'done'; save(); toast('أُرسل التصحيح'); back();
      };
    },
  };
}

// ---------- التقدّم للاعتماد مقرئًا ----------
function apply(sec0) {
  let rec; const sec = sec0 || 'm';
  return {
    title: 'طلب اعتماد ' + (fem(sec) ? 'مقرئة' : 'مقرئ'),
    html: `<p class="mjlead">يُراجع طلبك ${fem(sec) ? 'لجنةٌ من المقرئات' : 'لجنةٌ من المقرئين'}. يُحجز لك الآن رقم إقراء، وتدخل به مع رقمك السري بعد الاعتماد، فتظهر صفحتك للطلاب.</p>`
      + card(`<div>القسم:</div>${secPick(sec)}
        <label>الاسم<input id="apName" class="mjin" placeholder="${fem(sec) ? 'الأستاذة …' : 'الشيخ …'}"></label>
        <label>الرواية<select id="apRw" class="mjsel">${RIWAYAT.map(r => `<option>${r}</option>`).join('')}</select></label>
        <label>الإجازة<input id="apIj" class="mjin" placeholder="مثل: إجازة في رواية حفص عن عاصم من طريق الشاطبية"></label>
        <label>السند<textarea id="apSn" class="mjta" placeholder="سند الإجازة"></textarea></label>
        <label>صورة الإجازة<input id="apImg" type="file" accept="image/*" class="mjin"></label>
        <label>الأوقات المتاحة<input id="apTm" class="mjin" placeholder="مثل: بعد الفجر، وبعد العشاء"></label>
        <div>المستويات التي تستقبلها:</div><div class="mjchecks">${LEVELS.map(l => `<label><input type="checkbox" value="${l}" checked> ${l}</label>`).join('')}</div>
        <label>عدد المقاعد<input id="apSeats" type="number" min="1" value="10" class="mjin"></label>
        <div class="mjmuted">تسجيل قصير لتلاوتك تسمعه اللجنة:</div><div id="mjRecHere"></div>
        ${pinFields()}`)
      + `<button class="mjbtn wide main" id="apSend">أرسل الطلب إلى اللجنة</button>`,
    bind: b => {
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { stack.pop(); go(apply, x.dataset.sec); });
      rec = recorder('سجّل تلاوة قصيرة'); b.querySelector('#mjRecHere').appendChild(rec.el);
      b.querySelector('#apSend').onclick = async () => {
        if (!val(b, '#apName') || !val(b, '#apIj')) { toast('اكتب الاسم والإجازة'); return; }
        const p = readPin(b); if (!p) return;
        const id = 't' + Date.now(), no = nextNo('teacher', allT(), sec);
        const img = b.querySelector('#apImg').files[0];
        if (img) await putAudio(id + 'i', img);
        if (rec.blob) await putAudio(id, rec.blob);
        st.teachers.push({ id, no, sec, name: val(b, '#apName'), riwaya: val(b, '#apRw'), ijaza: val(b, '#apIj'), sanad: val(b, '#apSn') || '—', times: val(b, '#apTm') || '—',
          levels: [...b.querySelectorAll('.mjchecks input:checked')].map(i => i.value), seats: +latin(val(b, '#apSeats')) || 10,
          img: !!img, voice: !!rec.blob, date: today(), status: 'pending', pinH: await sha(p) });
        save(); stack.length = 0;
        go(doneMsg, `أُرسل طلبك إلى اللجنة. رقم الإقراء المحجوز لك: <b class="mjbigno">${AR(no)}</b><br>احفظه، وتدخل به مع رقمك السري بعد اعتماد اللجنة.`);
      };
    },
  };
}

// ---------- الدعم ----------
function donate() {
  return {
    title: 'ادعم استمرار المشروع',
    html: `<p class="mjlead">«مجالس الإقراء» مجانية للمقرئين والطلاب، ولا يُطلب من أحد مال مقابل الإقراء أو الاعتماد أو أي ميزة.</p>
      <p class="mjlead">ومن أحبّ أن يُسهم في تكاليف السيرفرات واستمرار التطوير فله ذلك اختيارًا، ولا يرتبط الدعم بأي ميزة ولا يقدَّم الداعم على غيره.</p>
      <div class="mjcard mjmuted">طريقة الدعم (حساب أو رابط) يحددها صاحب المشروع، وتظهر هنا.</div>`,
  };
}

window.openMajalis = open;
q('#hMaj').onclick = open;
// رابط صاحب المشروع الخاص يفتح المجالس مباشرة
if (ownerLink()) setTimeout(open, 1500);
})();

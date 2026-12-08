'use strict';
/* مجالس الإقراء — نموذج تجريبي للواجهة.
   قناة بين المقرئين المعتمدين والطلاب: صفحة لكل مقرئ برقم إقراء، وتسميع مسجّل يصححه المقرئ على كلمات المصحف،
   وتقييم في الاتجاهين، وقسمان منفصلان للرجال والنساء، ولجنة تعتمد المقرئين، وزر اختياري لدعم المشروع.
   كل شيء هنا محفوظ على هذا الجهاز وحده (التخزين ببادئة rd:، والتسجيلات في IndexedDB)، ولا سيرفر بعد:
   يُجرَّب الدور بزر «طالب / مقرئ / لجنة»، ثم يُربط لاحقًا بالسيرفر ليعمل بين أجهزة حقيقية. */
(() => {
const q = s => document.querySelector(s);
const RIWAYAT = ['حفص عن عاصم', 'شعبة عن عاصم', 'ورش عن نافع', 'قالون عن نافع', 'الدوري عن أبي عمرو', 'القراءات العشر'];
const LEVELS = ['تصحيح التلاوة', 'مراجعة الحفظ', 'الختم للإجازة'];
const GRADES = ['ممتاز', 'جيد جدًّا', 'جيد', 'يحتاج إلى مراجعة'];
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
];
const SAMPLE_RATES = {
  m1: [{ by: 'طالب', stars: 5, text: 'صبور ودقيق في التصحيح، ويشرح سبب الخطأ.' }, { by: 'طالب', stars: 4, text: 'ملاحظاته الصوتية واضحة.' }],
  m2: [{ by: 'طالب', stars: 5, text: 'متقن، والمتابعة منتظمة.' }],
  f1: [{ by: 'طالبة', stars: 5, text: 'أسلوب لطيف وتصحيح دقيق.' }],
};

// ---------- الحالة ----------
const S = () => store.get('maj', null) || { role: 'student', sec: null, me: '', act: null, teachers: [], apps: [], joins: {}, subs: [], rates: {}, levels: {} };
let st = S();
const save = () => store.set('maj', st);
const allT = () => [...SAMPLE, ...st.teachers];
const tById = id => allT().find(t => t.id === id);
const secName = s => s === 'f' ? 'قسم النساء' : 'قسم الرجال';
const stars = n => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
const rates = id => [...(SAMPLE_RATES[id] || []), ...(st.rates[id] || [])];
const avg = id => { const r = rates(id); return r.length ? r.reduce((a, b) => a + b.stars, 0) / r.length : 0; };
const today = () => new Date().toISOString().slice(0, 10);
const arDate = d => AR(d.split('-').reverse().join('/'));

// ---------- التسجيلات (IndexedDB) ----------
let dbp = null;
const db = () => dbp || (dbp = new Promise((ok, no) => {
  const r = indexedDB.open('rd-majalis', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('audio');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}));
async function putAudio(k, blob) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('audio', 'readwrite'); t.objectStore('audio').put(blob, k); t.oncomplete = ok; t.onerror = no; }); }
async function getAudio(k) { const d = await db(); return new Promise(ok => { const r = d.transaction('audio').objectStore('audio').get(k); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); }

// مسجّل صوت بسيط: يعيد عنصرًا فيه زر تسجيل/إيقاف ومشغّلًا، ويحفظ آخر تسجيل في rec.blob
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
    const words = t.split(' ')[0].trim().split(/\s+/);
    out.push({ a, words });
  }
  return out;
}
// الآيات كلمات قابلة للنقر؛ errs مجموعة مفاتيح «سورة:آية:كلمة»
function wordsHTML(s, list, errs, tap) {
  return `<div class="mjtx${tap ? ' tap' : ''}">` + list.map(({ a, words }) =>
    words.map((w, i) => { const k = `${s}:${a}:${i}`; return `<span class="mjw${errs.has(k) ? ' err' : ''}" data-k="${k}">${w}</span>`; }).join(' ')
    + ` <span class="mjno">${AR(a)}</span>`).join(' ') + '</div>';
}
const rangeName = sb => `سورة ${D.surahs[sb.s - 1]}، ${sb.a1 === sb.a2 ? 'الآية ' + AR(sb.a1) : 'الآيات ' + AR(sb.a1) + '–' + AR(sb.a2)}`;

// ---------- الإطار: نافذة بملء الشاشة فيها ✕ ورجوع ----------
const stack = [];
function open() {
  if (!q('#maj')) {
    const el = document.createElement('section'); el.id = 'maj';
    el.innerHTML = `<div class="mjbar"><button class="mjback" aria-label="رجوع">→</button><div class="mjtitle"></div><button class="mjx" aria-label="إغلاق">✕</button></div><div class="mjbody"></div>`;
    document.body.appendChild(el);
    el.querySelector('.mjx').onclick = close;
    el.querySelector('.mjback').onclick = () => { stack.pop(); stack.length ? draw() : close(); };
  }
  st = S(); stack.length = 0;
  q('#maj').hidden = false;
  go(st.sec ? home : pickSec);
}
function close() { q('#maj').hidden = true; q('#maj .mjbody').innerHTML = ''; stack.length = 0; }
function go(view, arg) { stack.push([view, arg]); draw(); }
function back() { stack.pop(); draw(); }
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

// ---------- اختيار القسم ----------
function pickSec() {
  return {
    title: 'مجالس الإقراء',
    html: `<p class="mjlead">قناة بين المقرئين المعتمدين والطلاب: تختار مقرئك، وتسمّع عليه من المصحف، فيصحح لك على الكلمات نفسها ويتابع مستواك.</p>
      <p class="mjlead">القناة قسمان منفصلان تمامًا. اختر قسمك:</p>
      <button class="mjbig" data-s="m">قسم الرجال</button><button class="mjbig" data-s="f">قسم النساء</button>
      <p class="mjnote">نموذج تجريبي: البيانات محفوظة على جهازك فقط، والمقرئون فيه أسماء تجريبية.</p>`,
    bind: b => b.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { st.sec = x.dataset.s; save(); stack.length = 0; go(home); }),
  };
}

// ---------- الرئيسية بحسب الدور ----------
function roleBar() {
  return `<div class="mjroles"><span>تجربة بصفة:</span>${[['student', st.sec === 'f' ? 'طالبة' : 'طالب'], ['teacher', st.sec === 'f' ? 'مقرئة' : 'مقرئ'], ['committee', 'اللجنة']]
    .map(([k, n]) => `<button data-role="${k}" class="${st.role === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
}
function bindRoles(b) {
  b.querySelectorAll('[data-role]').forEach(x => x.onclick = () => { st.role = x.dataset.role; save(); stack.length = 0; go(home); });
  const sw = b.querySelector('#mjSec'); if (sw) sw.onclick = () => { st.sec = null; save(); stack.length = 0; go(pickSec); };
  const dn = b.querySelector('#mjDonate'); if (dn) dn.onclick = () => go(donate);
}
const footer = () => `<button class="mjlink" id="mjSec">تغيير القسم (${secName(st.sec)})</button>
  <button class="mjdonate" id="mjDonate">ادعم استمرار المشروع</button>`;

function tCard(t) {
  const n = rates(t.id).length, j = st.joins[t.id];
  return card(`<div class="mjrow"><b>${esc(t.name)}</b><span class="mjno2">رقم إقراء ${AR(t.no)}</span></div>
    <div class="mjmuted">${esc(t.riwaya)} · ${t.levels.map(esc).join('، ')}</div>
    <div class="mjrow"><span class="mjstars">${n ? stars(avg(t.id)) + ' <small>(' + AR(n) + ')</small>' : '<small class="mjmuted">لا تقييم بعد</small>'}</span>
    ${j === 'ok' ? '<span class="mjtag ok">مقرئي</span>' : j === 'pending' ? '<span class="mjtag">بانتظار القبول</span>' : ''}</div>`, 'tap" data-t="' + t.id);
}

async function home() {
  if (st.role === 'teacher') return teacherHome();
  if (st.role === 'committee') return committeeHome();
  const ts = allT().filter(t => t.sec === st.sec);
  const mine = ts.filter(t => st.joins[t.id] === 'ok');
  const subs = st.subs.filter(x => tById(x.tid)?.sec === st.sec).slice().reverse();
  const filt = st.filt || '';
  return {
    title: 'مجالس الإقراء · ' + secName(st.sec),
    html: roleBar()
      + (subs.length ? `<h3>تسميعاتي</h3>` + subs.map(x => card(`<div class="mjrow"><b>${rangeName(x)}</b>${x.status === 'done' ? `<span class="mjtag ok">${esc(x.grade || 'صُحِّح')}</span>` : '<span class="mjtag">بانتظار المقرئ</span>'}</div>
        <div class="mjmuted">${esc(tById(x.tid)?.name || '')} · ${arDate(x.date)}${x.status === 'done' ? ' · ' + AR(x.errs.length) + ' ملاحظة على الكلمات' : ''}</div>`, 'tap" data-sub="' + x.id)).join('') : '')
      + (mine.length ? `<h3>${st.sec === 'f' ? 'مقرئاتي' : 'مقرئيّ'}</h3>` + mine.map(tCard).join('') : '')
      + `<h3>${st.sec === 'f' ? 'المقرئات المعتمدات' : 'المقرئون المعتمدون'}</h3>
        <select id="mjFilt" class="mjsel"><option value="">كل الروايات</option>${RIWAYAT.map(r => `<option ${r === filt ? 'selected' : ''}>${r}</option>`).join('')}</select>`
      + ts.filter(t => !filt || t.riwaya === filt).map(tCard).join('')
      + `<button class="mjbtn wide" id="mjApply">${st.sec === 'f' ? 'تقدّمي مقرئةً' : 'تقدّم مقرئًا'}: اطلب الاعتماد من اللجنة</button>` + footer(),
    bind: b => {
      bindRoles(b);
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
      b.querySelectorAll('[data-sub]').forEach(x => x.onclick = () => go(subView, x.dataset.sub));
      b.querySelector('#mjFilt').onchange = e => { st.filt = e.target.value; save(); draw(); };
      b.querySelector('#mjApply').onclick = () => go(apply);
    },
  };
}

// ---------- صفحة المقرئ ----------
async function profile(id) {
  const t = tById(id), j = st.joins[id], rs = rates(id);
  const mine = (st.rates[id] || []).some(r => r.me);
  return {
    title: t.name,
    html: card(`<div class="mjrow"><b class="mjname">${esc(t.name)}</b><span class="mjno2">رقم إقراء ${AR(t.no)}</span></div>
        <div class="mjstars big">${rs.length ? stars(avg(id)) + ' <small>' + AR(avg(id).toFixed(1)) + ' من ' + AR(rs.length) + ' تقييم</small>' : '<small class="mjmuted">لا تقييم بعد</small>'}</div>
        <dl class="mjdl"><dt>الرواية</dt><dd>${esc(t.riwaya)}</dd><dt>الإجازة</dt><dd>${esc(t.ijaza)}</dd><dt>السند</dt><dd>${esc(t.sanad)}</dd>
        <dt>الأوقات</dt><dd>${esc(t.times)}</dd><dt>المستويات</dt><dd>${t.levels.map(esc).join('، ')}</dd><dt>المقاعد</dt><dd>${AR(t.seats)}</dd></dl>`)
      + (j === 'ok' ? `<button class="mjbtn wide main" id="mjNew">🎙 تسميع جديد على ${t.sec === 'f' ? 'المقرئة' : 'المقرئ'}</button>`
        : j === 'pending' ? `<div class="mjcard mjmuted">أُرسل طلب انضمامك، وهو بانتظار قبول ${t.sec === 'f' ? 'المقرئة' : 'المقرئ'}. (للتجربة: اختر «${t.sec === 'f' ? 'مقرئة' : 'مقرئ'}» في الأعلى من الصفحة الرئيسية واقبله.)</div>`
        : `<button class="mjbtn wide main" id="mjJoin">اطلب الانضمام</button>`)
      + `<h3>تقييمات الطلاب</h3>` + (rs.length ? rs.slice().reverse().map(r => card(`<div class="mjstars">${stars(r.stars)}</div><div>${esc(r.text)}</div>`)).join('') : '<div class="mjmuted">لا تعليقات بعد.</div>')
      + (j === 'ok' && !mine ? `<h3>قيّم ${t.sec === 'f' ? 'مقرئتك' : 'مقرئك'}</h3>
        <div class="mjstarpick">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}">☆</button>`).join('')}</div>
        <textarea id="mjRateTx" class="mjta" placeholder="تعليقك على تجربتك (يظهر للطلاب الجدد)"></textarea><button class="mjbtn" id="mjRate">أرسل التقييم</button>` : ''),
    bind: b => {
      if (b.querySelector('#mjJoin')) b.querySelector('#mjJoin').onclick = () => { st.joins[id] = 'pending'; save(); toast('أُرسل طلب الانضمام'); draw(); };
      if (b.querySelector('#mjNew')) b.querySelector('#mjNew').onclick = () => go(newSub, id);
      let n = 0;
      b.querySelectorAll('.mjstarpick button').forEach(x => x.onclick = () => {
        n = +x.dataset.n; b.querySelectorAll('.mjstarpick button').forEach(y => y.textContent = +y.dataset.n <= n ? '★' : '☆');
      });
      if (b.querySelector('#mjRate')) b.querySelector('#mjRate').onclick = () => {
        if (!n) { toast('اختر عدد النجوم'); return; }
        (st.rates[id] = st.rates[id] || []).push({ me: true, by: 'أنا', stars: n, text: b.querySelector('#mjRateTx').value.trim() || '—', date: today() });
        save(); toast('شكرًا، حُفظ تقييمك'); draw();
      };
    },
  };
}

// ---------- تسميع جديد ----------
function curAyah() {
  const sa = (typeof selected !== 'undefined' && selected) || store.get('bookmark', null);
  return sa || [1, 1];
}
async function newSub(tid) {
  const [s0, a0] = curAyah();
  const pick = st.pick && st.pick.tid === tid ? st.pick : { tid, s: s0, a1: a0, a2: Math.min(a0 + 4, D.counts[s0 - 1]) };
  st.pick = pick;
  const list = await ayahs(pick.s, pick.a1, pick.a2);
  const n = D.counts[pick.s - 1];
  let rec;
  return {
    title: 'تسميع جديد',
    html: card(`<div class="mjgrid"><label>السورة<select id="mjS" class="mjsel">${D.surahs.map((x, i) => `<option value="${i + 1}" ${i + 1 === pick.s ? 'selected' : ''}>${AR(i + 1)}. ${x}</option>`).join('')}</select></label>
        <label>من الآية<select id="mjA1" class="mjsel">${Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === pick.a1 ? 'selected' : ''}>${AR(i + 1)}</option>`).join('')}</select></label>
        <label>إلى الآية<select id="mjA2" class="mjsel">${Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === pick.a2 ? 'selected' : ''}>${AR(i + 1)}</option>`).join('')}</select></label></div>`)
      + `<div class="mjmuted">اقرأ هذا المقطع من حفظك أو من المصحف، ثم أرسله:</div>` + wordsHTML(pick.s, list, new Set(), false)
      + `<div id="mjRecHere"></div><button class="mjbtn wide main" id="mjSend">أرسل التسميع</button>`,
    bind: b => {
      const upd = () => {
        const s = +b.querySelector('#mjS').value; let a1 = +b.querySelector('#mjA1').value, a2 = +b.querySelector('#mjA2').value;
        if (s !== pick.s) { a1 = 1; a2 = Math.min(5, D.counts[s - 1]); }
        if (a2 < a1) a2 = a1;
        st.pick = { tid, s, a1, a2 }; stack.pop(); go(newSub, tid);
      };
      ['#mjS', '#mjA1', '#mjA2'].forEach(k => b.querySelector(k).onchange = upd);
      rec = recorder('ابدأ التسجيل'); b.querySelector('#mjRecHere').appendChild(rec.el);
      b.querySelector('#mjSend').onclick = async () => {
        if (!rec.blob) { toast('سجّل تلاوتك أولًا'); return; }
        const id = 's' + Date.now();
        await putAudio(id, rec.blob);
        st.subs.push({ id, tid, s: pick.s, a1: pick.a1, a2: pick.a2, date: today(), status: 'new', errs: [] });
        st.pick = null; save(); toast('أُرسل التسميع إلى ' + tById(tid).name);
        stack.length = 0; go(home);
      };
    },
  };
}

// ---------- نتيجة التسميع (للطالب) ----------
async function subView(id) {
  const x = st.subs.find(v => v.id === id), t = tById(x.tid);
  const list = await ayahs(x.s, x.a1, x.a2);
  return {
    title: rangeName(x),
    html: card(`<div class="mjrow"><b>${esc(t.name)}</b><span class="mjmuted">${arDate(x.date)}</span></div>
        <div class="mjmuted">تسجيلك:</div>${await player(x.id)}`)
      + (x.status === 'done'
        ? card(`<div class="mjrow"><b>التقييم: ${esc(x.grade)}</b><span>${AR(x.errs.length)} ملاحظة</span></div>
          ${x.note ? `<div>${esc(x.note)}</div>` : ''}${x.voice ? '<div class="mjmuted">ملاحظة صوتية:</div>' + await player(x.id + 'v') : ''}`)
          + `<div class="mjmuted">الكلمات المظللة نبّه عليها ${t.sec === 'f' ? 'المقرئة' : 'المقرئ'}:</div>`
        : `<div class="mjcard mjmuted">بانتظار تصحيح ${t.sec === 'f' ? 'المقرئة' : 'المقرئ'}. (للتجربة: اختر «${t.sec === 'f' ? 'مقرئة' : 'مقرئ'}» في الأعلى من الصفحة الرئيسية.)</div>`)
      + wordsHTML(x.s, list, new Set(x.errs), false),
  };
}

// ---------- المقرئ ----------
async function teacherHome() {
  const ts = allT().filter(t => t.sec === st.sec);
  if (!st.act || !ts.some(t => t.id === st.act)) st.act = ts[0]?.id;
  const t = tById(st.act);
  const reqs = Object.keys(st.joins).filter(k => k === t.id && st.joins[k] === 'pending');
  const subs = st.subs.filter(x => x.tid === t.id);
  const lv = st.levels[t.id];
  return {
    title: 'لوحة ' + (st.sec === 'f' ? 'المقرئة' : 'المقرئ'),
    html: roleBar() + `<label class="mjmuted">تجرّب الآن بصفة: <select id="mjAct" class="mjsel">${ts.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`
      + `<h3>طلبات الانضمام</h3>` + (reqs.length ? reqs.map(() => card(`<div class="mjrow"><b>${esc(st.me || (st.sec === 'f' ? 'طالبة' : 'طالب'))} (تجريبي)</b><span><button class="mjbtn" id="mjAcc">اقبل</button> <button class="mjbtn ghost" id="mjRej">اعتذر</button></span></div>`)).join('') : '<div class="mjmuted">لا طلبات جديدة.</div>')
      + `<h3>تسميعات بانتظار التصحيح</h3>` + (subs.filter(x => x.status === 'new').map(x => card(`<div class="mjrow"><b>${rangeName(x)}</b><span class="mjmuted">${arDate(x.date)}</span></div>`, 'tap" data-rev="' + x.id)).join('') || '<div class="mjmuted">لا شيء الآن.</div>')
      + `<h3>الطلاب ومستوياتهم</h3>` + (st.joins[t.id] === 'ok'
        ? card(`<div class="mjrow"><b>${esc(st.me || (st.sec === 'f' ? 'طالبة' : 'طالب'))} (تجريبي)</b><span class="mjtag ok">${esc(lv || 'لم يُقيَّم بعد')}</span></div>
          <div class="mjmuted">${AR(subs.length)} تسميع، صُحِّح منها ${AR(subs.filter(x => x.status === 'done').length)}</div>
          <div class="mjtrend">${subs.filter(x => x.status === 'done').map(x => `<span class="g${GRADES.indexOf(x.grade)}" title="${esc(x.grade)}"></span>`).join('')}</div>`)
        : '<div class="mjmuted">لا طلاب بعد.</div>')
      + `<h3>ما يراه الطلاب</h3>` + tCard(t) + footer(),
    bind: b => {
      bindRoles(b);
      b.querySelector('#mjAct').onchange = e => { st.act = e.target.value; save(); draw(); };
      if (b.querySelector('#mjAcc')) b.querySelector('#mjAcc').onclick = () => { st.joins[t.id] = 'ok'; save(); toast('قُبل الطالب'); draw(); };
      if (b.querySelector('#mjRej')) b.querySelector('#mjRej').onclick = () => { delete st.joins[t.id]; save(); draw(); };
      b.querySelectorAll('[data-rev]').forEach(x => x.onclick = () => go(review, x.dataset.rev));
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
    },
  };
}
async function review(id) {
  const x = st.subs.find(v => v.id === id);
  const list = await ayahs(x.s, x.a1, x.a2);
  const errs = new Set(x.errs);
  let rec;
  return {
    title: 'تصحيح: ' + rangeName(x),
    html: card(`<div class="mjmuted">تسجيل الطالب:</div>${await player(x.id)}`)
      + `<div class="mjmuted">استمع، وانقر على كل كلمة فيها خطأ فتُظلَّل (ونقرة ثانية تلغيها):</div>` + wordsHTML(x.s, list, errs, true)
      + card(`<label>تقدير المستوى<select id="mjGrade" class="mjsel">${GRADES.map(g => `<option>${g}</option>`).join('')}</select></label>
        <textarea id="mjNote" class="mjta" placeholder="ملاحظة مكتوبة للطالب (اختيارية)"></textarea>
        <div class="mjmuted">ملاحظة صوتية (اختيارية):</div><div id="mjRecHere"></div>`)
      + `<button class="mjbtn wide main" id="mjDone">أرسل التصحيح</button>`,
    bind: b => {
      b.querySelectorAll('.mjw').forEach(w => w.onclick = () => {
        const k = w.dataset.k; if (errs.has(k)) errs.delete(k); else errs.add(k); w.classList.toggle('err');
      });
      rec = recorder('سجّل ملاحظة'); b.querySelector('#mjRecHere').appendChild(rec.el);
      b.querySelector('#mjDone').onclick = async () => {
        if (rec.blob) { await putAudio(x.id + 'v', rec.blob); x.voice = true; }
        x.errs = [...errs]; x.grade = b.querySelector('#mjGrade').value; x.note = b.querySelector('#mjNote').value.trim();
        x.status = 'done'; st.levels[x.tid] = x.grade; save(); toast('أُرسل التصحيح إلى الطالب'); back();
      };
    },
  };
}

// ---------- التقدّم للاعتماد واللجنة ----------
async function apply() {
  let rec;
  const f = st.sec === 'f';
  return {
    title: f ? 'طلب اعتماد مقرئة' : 'طلب اعتماد مقرئ',
    html: `<p class="mjlead">يُراجع طلبك ${f ? 'لجنةٌ من المقرئات' : 'لجنةٌ من المقرئين'}، فإذا اعتُمد مُنحت «رقم إقراء» وظهرت صفحتك للطلاب.</p>`
      + card(`<label>الاسم<input id="apName" class="mjin" placeholder="${f ? 'الأستاذة …' : 'الشيخ …'}"></label>
        <label>الرواية<select id="apRw" class="mjsel">${RIWAYAT.map(r => `<option>${r}</option>`).join('')}</select></label>
        <label>الإجازة<input id="apIj" class="mjin" placeholder="مثل: إجازة في رواية حفص عن عاصم من طريق الشاطبية"></label>
        <label>السند<textarea id="apSn" class="mjta" placeholder="سند الإجازة"></textarea></label>
        <label>صورة الإجازة<input id="apImg" type="file" accept="image/*" class="mjin"></label>
        <label>الأوقات المتاحة<input id="apTm" class="mjin" placeholder="مثل: بعد الفجر، وبعد العشاء"></label>
        <div>المستويات التي تستقبلها:</div><div class="mjchecks">${LEVELS.map(l => `<label><input type="checkbox" value="${l}" checked> ${l}</label>`).join('')}</div>
        <label>عدد المقاعد<input id="apSeats" type="number" min="1" value="10" class="mjin"></label>
        <div class="mjmuted">تسجيل قصير لتلاوتك تسمعه اللجنة:</div><div id="mjRecHere"></div>`)
      + `<button class="mjbtn wide main" id="apSend">أرسل الطلب إلى اللجنة</button>`,
    bind: b => {
      rec = recorder('سجّل تلاوة قصيرة'); b.querySelector('#mjRecHere').appendChild(rec.el);
      b.querySelector('#apSend').onclick = async () => {
        const v = k => b.querySelector(k).value.trim();
        if (!v('#apName') || !v('#apIj')) { toast('اكتب الاسم والإجازة'); return; }
        const id = 'a' + Date.now();
        const img = b.querySelector('#apImg').files[0];
        if (img) await putAudio(id + 'i', img);
        if (rec.blob) await putAudio(id, rec.blob);
        st.apps.push({ id, sec: st.sec, name: v('#apName'), riwaya: v('#apRw'), ijaza: v('#apIj'), sanad: v('#apSn') || '—', times: v('#apTm') || '—',
          levels: [...b.querySelectorAll('.mjchecks input:checked')].map(i => i.value), seats: +v('#apSeats') || 10,
          img: !!img, voice: !!rec.blob, date: today(), status: 'new' });
        save(); toast('أُرسل الطلب إلى اللجنة'); stack.length = 0; go(home);
      };
    },
  };
}
async function committeeHome() {
  const apps = st.apps.filter(a => a.sec === st.sec);
  const items = await Promise.all(apps.slice().reverse().map(async a => {
    const img = a.img ? await getAudio(a.id + 'i') : null;
    return card(`<div class="mjrow"><b>${esc(a.name)}</b>${a.status === 'ok' ? `<span class="mjtag ok">معتمد · ${AR(a.no)}</span>` : a.status === 'no' ? '<span class="mjtag">اعتُذر</span>' : '<span class="mjtag">جديد</span>'}</div>
      <dl class="mjdl"><dt>الرواية</dt><dd>${esc(a.riwaya)}</dd><dt>الإجازة</dt><dd>${esc(a.ijaza)}</dd><dt>السند</dt><dd>${esc(a.sanad)}</dd>
      <dt>الأوقات</dt><dd>${esc(a.times)}</dd><dt>المستويات</dt><dd>${a.levels.map(esc).join('، ') || '—'}</dd></dl>
      ${img ? `<img class="mjimg" src="${URL.createObjectURL(img)}" alt="صورة الإجازة">` : '<div class="mjmuted">لم تُرفق صورة الإجازة.</div>'}
      ${a.voice ? '<div class="mjmuted">تلاوته:</div>' + await player(a.id) : '<div class="mjmuted">لم يُرفق تسجيل.</div>'}
      ${a.status === 'new' ? `<div class="mjrow"><button class="mjbtn" data-ok="${a.id}">اعتمد وامنح رقم إقراء</button><button class="mjbtn ghost" data-no="${a.id}">اعتذر</button></div>` : ''}`);
  }));
  return {
    title: 'لجنة الاعتماد · ' + secName(st.sec),
    html: roleBar() + `<p class="mjlead">${st.sec === 'f' ? 'لجنة من المقرئات تراجع طلبات المقرئات.' : 'لجنة من المقرئين تراجع طلبات المقرئين.'} تستمع إلى التلاوة، وتتحقق من الإجازة، ثم تعتمد أو تعتذر.</p>`
      + `<h3>الطلبات</h3>` + (items.join('') || `<div class="mjmuted">لا طلبات. للتجربة: اختر «${st.sec === 'f' ? 'طالبة' : 'طالب'}» في الأعلى، ثم «${st.sec === 'f' ? 'تقدّمي مقرئةً' : 'تقدّم مقرئًا'}».</div>`) + footer(),
    bind: b => {
      bindRoles(b);
      b.querySelectorAll('[data-ok]').forEach(x => x.onclick = () => {
        const a = st.apps.find(v => v.id === x.dataset.ok);
        const base = st.sec === 'f' ? 2000 : 1000;
        a.no = Math.max(base, ...allT().filter(t => t.sec === st.sec).map(t => t.no)) + 1; a.status = 'ok';
        st.teachers.push({ id: 't' + a.id, sec: a.sec, no: a.no, name: a.name, riwaya: a.riwaya, ijaza: a.ijaza, sanad: a.sanad, times: a.times, levels: a.levels, seats: a.seats });
        save(); toast('اعتُمد، ورقم إقرائه ' + AR(a.no)); draw();
      });
      b.querySelectorAll('[data-no]').forEach(x => x.onclick = () => { st.apps.find(v => v.id === x.dataset.no).status = 'no'; save(); draw(); });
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
})();

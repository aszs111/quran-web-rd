'use strict';
/* مجالس الإقراء — مربوطة بسيرفر «مثاني» (aszs111/mathani-server).
   ملف واحد مشترك بين quran-web-rd (العربية) وquran-web-rd-idn (إندونيسيا)؛ أي تعديل يُنسخ إلى المستودعين كما هو.
   النسخة تُعرف من بادئة التخزين SP: idn: = إندونيسيا، وإلا العربية. ولكل نسخة بياناتها على السيرفر (/api/rd و/api/idn).
   الدخول بأربعة مستويات، لكلٍّ رقم سري، ولا يدخل أحد إلا بعد اعتماده:
   ١. صاحب المشروع: لا زر له؛ يدخل من رابطه الخاص (?owner أو #owner). رقمه السري يُضبط في السيرفر (السر OWNER_PIN).
      إشرافه نظري (قرار صاحب التطبيق): يرى كل شيء ويسمع التسجيلات، ولا صلاحية له إلا تعيين المشرف العام وإيقافه.
   ٢. المشرف العام: يعيّنه صاحب المشروع (رقمه من ١١)، وله الصلاحيات كاملة: يضيف أعضاء اللجنة ويوقفهم، ويعتمد المقرئين أو يوقفهم.
      واحد للقسمين في البداية (sec = all)، ويمكن لاحقًا مشرف لكل قسم.
   ٢ب. اللجنة: يضيف المشرفُ العضوَ برقم ورقم سري، ولكل قسم لجنته؛ تعتمد المقرئين.
   ٣. المقرئ: يتقدم برقم سري يختاره، فيُحجز له رقم إقراء، ولا يدخل إلا بعد اعتماد اللجنة.
   ٤. الطالب: يسجّل ويختار مقرئه ورقمًا سريًّا، فيُعطى رقم طالب، ولا يدخل إلا بعد قبول المقرئ.
   المشروع مجاني، بلا خيار دعم مادي (قرار صاحب التطبيق).
   الترجمة: كل نص ظاهر يمر بـ tr()، وهي T() من i18n.js إن وُجدت (نسخة إندونيسيا)، وترجمته في majalis-i18n.js. */
(() => {
const q = s => document.querySelector(s);
const tr = typeof T === 'function' ? T : (s, ...a) => String(s).replace(/\{(\d)\}/g, (m, i) => a[i]);
const LANG = typeof UL !== 'undefined' ? UL : 'ar';
const DIR = typeof UDIR !== 'undefined' ? UDIR : 'rtl';
const ARC_ = typeof ARC !== 'undefined' ? ARC : ' translate="no"';
const ED = typeof SP !== 'undefined' && SP === 'idn:' ? 'idn' : 'rd';
const API = (store.get('majApi', null) || 'https://77-216-242-9.sslip.io/api/') + ED + '/';
const RIWAYAT = ['حفص عن عاصم', 'شعبة عن عاصم', 'ورش عن نافع', 'قالون عن نافع', 'الدوري عن أبي عمرو', 'القراءات العشر'];
const LEVELS = ['تصحيح التلاوة', 'مراجعة الحفظ', 'الختم للإجازة'];
const GRADES = ['ممتاز', 'جيد جدًّا', 'جيد', 'يحتاج إلى مراجعة'];
const tx = s => esc(tr(s ?? ''));
const LSEP = () => tr('، ');

// ---------- الجلسة والاتصال بالسيرفر ----------
let sess = store.get('majSess', null);   // {lv, token, me}
// جلسة صاحب المشروع، وصفحة يعرضها لأحد المشاركين (ro)، لا تُحفظان في المتصفح
const setSess = v => { sess = v; store.set('majSess', v && (v.lv === 'owner' || v.ro) ? null : v); };
const ERR = {
  bad_pin: 'الرقم أو الرقم السري غير صحيح', off: 'هذا الحساب غير مفعّل', rate: 'محاولات كثيرة، حاول بعد ربع ساعة',
  bad_old: 'الرقم السري الحالي غير صحيح', view_only: 'هذه صفحة تعرضها بصفتك صاحب المشروع، للعرض فقط', no_owner: 'لم يُضبط الرقم السري لصاحب المشروع على السيرفر بعد', bad_input: 'تحقق من البيانات المكتوبة',
  bad_media: 'التسجيل أو الصورة غير مقبولة', too_big: 'الملف كبير جدًّا', done: 'سبق أن قيّمت', forbidden: 'لا تملك هذه الصلاحية',
  not_found: 'غير موجود', auth: 'انتهت الجلسة، ادخل من جديد', server: 'خطأ في السيرفر', net: 'تعذّر الاتصال بالسيرفر',
};
class ApiErr extends Error {}
async function api(path, body) {
  let r;
  try {
    r = await fetch(API + path, { method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(sess?.token ? { Authorization: 'Bearer ' + sess.token } : {}) },
      body: body ? JSON.stringify(body) : undefined });
  } catch { throw new ApiErr('net'); }
  const j = await r.json().catch(() => ({ err: 'server' }));
  if (!r.ok) {
    if (j.err === 'auth' && sess) { setSess(null); }
    throw new ApiErr(j.err || 'server');
  }
  return j;
}
const errMsg = (e, pendingWho) => e instanceof ApiErr
  ? (e.message === 'pending' ? (pendingWho || tr('بانتظار الاعتماد')) : tr(ERR[e.message] || ERR.server))
  : tr(ERR.server);
const mediaURL = id => API + 'media/' + encodeURIComponent(id) + '?t=' + encodeURIComponent(sess?.token || '');
const player = id => id ? `<audio controls preload="none" src="${mediaURL(id)}"></audio>` : `<div class="mjmuted">${tr('لا يوجد تسجيل')}</div>`;
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok({ mime: blob.type || 'audio/webm', b64: String(r.result).split(',')[1] }); r.onerror = no; r.readAsDataURL(blob); });

const fem = sec => sec === 'f';
const secName = s => fem(s) ? tr('قسم النساء') : tr('قسم الرجال');
const tWord = sec => fem(sec) ? tr('المقرئة') : tr('المقرئ');
const stars = n => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
const arDate = d => AR(String(d || '').split('-').reverse().join('/'));
const latin = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim();
const pinOk = p => /^\d{4,8}$/.test(latin(p));

// مسجّل صوت بسيط: زر تسجيل/إيقاف ومشغّل، وآخر تسجيل في rec.blob.
// rec.finish() يوقف التسجيل إن كان جاريًا وينتظر اكتماله: يُستدعى قبل كل إرسال، وإلا ضاع تسجيلٌ لم يُضغط له «إيقاف»
// (كان المقرئ يضغط «أرسل التصحيح» والتسجيل جارٍ فتضيع ملاحظته الصوتية، ديسمبر ٢٠٢٦).
function recorder(label) {
  const box = document.createElement('div'); box.className = 'mjrec';
  box.innerHTML = `<button class="mjbtn rec">⏺ ${label}</button><span class="mjtime"></span><audio controls hidden></audio>`;
  const btn = box.querySelector('button'), tm = box.querySelector('.mjtime'), au = box.querySelector('audio');
  let mr = null, chunks = [], t0 = 0, tick = 0, done = null;
  const rec = { el: box, blob: null,
    finish: () => mr ? new Promise(ok => { done = ok; try { mr.requestData(); } catch {} mr.stop(); }) : Promise.resolve(rec.blob) };
  btn.onclick = async () => {
    if (mr) { mr.stop(); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { toast(tr('لم يُسمح باستعمال الميكروفون')); return; }
    chunks = []; mr = new MediaRecorder(stream);
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); clearInterval(tick);
      rec.blob = new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] }); mr = null;
      au.src = URL.createObjectURL(rec.blob); au.hidden = false;
      btn.textContent = '⏺ ' + tr('أعد التسجيل'); btn.classList.remove('on');
      if (done) { const d = done; done = null; d(rec.blob); }
    };
    mr.start(); t0 = Date.now(); btn.textContent = '⏹ ' + tr('إيقاف'); btn.classList.add('on');
    tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); tm.textContent = AR(Math.floor(s / 60)) + ':' + AR(String(s % 60).padStart(2, '0')); }, 250);
  };
  return rec;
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
    out.push({ a, words: t.split('\u00a0')[0].trim().split(/\s+/) });
  }
  return out;
}
function wordsHTML(s, list, errs, tap) {
  return `<div class="mjtx${tap ? ' tap' : ''}"${ARC_}>` + list.map(({ a, words }) =>
    words.map((w, i) => { const k = `${s}:${a}:${i}`; return `<span class="mjw${errs.has(k) ? ' err' : ''}" data-k="${k}">${w}</span>`; }).join(' ')
    + ` <span class="mjno">${AR(a)}</span>`).join(' ') + '</div>';
}
const surahName = n => LANG === 'ar' || typeof SURAH_LAT === 'undefined' ? D.surahs[n - 1] : SURAH_LAT[n - 1];
const rangeName = sb => sb.a1 === sb.a2 ? tr('سورة {0}، الآية {1}', surahName(sb.s), AR(sb.a1))
  : tr('سورة {0}، الآيات {1}–{2}', surahName(sb.s), AR(sb.a1), AR(sb.a2));

// ---------- الإطار: نافذة بملء الشاشة فيها ✕ ورجوع ----------
const stack = [];
const ownerLink = () => /[?#&]owner\b/.test(location.search + location.hash);
function open() {
  if (!q('#maj')) {
    const el = document.createElement('section'); el.id = 'maj';
    el.innerHTML = `<div class="mjbar"><button class="mjback" aria-label="${tr('رجوع')}">${DIR === 'ltr' ? '←' : '→'}</button><div class="mjtitle"></div><button class="mjx" aria-label="${tr('إغلاق')}">✕</button></div><div class="mjbody"></div>`;
    document.body.appendChild(el);
    el.querySelector('.mjx').onclick = close;
    el.querySelector('.mjback').onclick = () => { stack.pop(); stack.length ? draw() : close(); };
  }
  if (sess?.lv !== 'owner' && !sess?.ro) sess = store.get('majSess', null);
  stack.length = 0; q('#maj').hidden = false;
  go(sess ? home : gate);
}
function close() { q('#maj').hidden = true; q('#maj .mjbody').innerHTML = ''; stack.length = 0; }
function go(view, arg) { stack.push([view, arg]); draw(); }
function back() { stack.pop(); draw(); }
const restart = v => { stack.length = 0; go(v || (sess ? home : gate)); };
let drawN = 0;
// silent: تحديث في مكانه بلا «جارٍ التحميل» ولا رجوع إلى أعلى الصفحة
async function draw(silent) {
  const n = ++drawN, [view, arg] = stack[stack.length - 1];
  const body = q('#maj .mjbody');
  q('#maj .mjback').style.visibility = stack.length > 1 ? 'visible' : 'hidden';
  if (!silent) body.innerHTML = `<div class="mjmuted mjload">${tr('جارٍ التحميل…')}</div>`;
  let r;
  try { r = await view(arg); }
  catch (e) {
    if (n !== drawN) return;
    if (e instanceof ApiErr && e.message === 'auth') { toast(errMsg(e)); restart(gate); return; }
    if (silent) { live(); return; }
    q('#maj .mjtitle').textContent = tr('مجالس الإقراء');
    body.innerHTML = card(`<div class="mjlead">${errMsg(e)}</div>`) + `<button class="mjbtn wide" id="mjRetry">${tr('أعد المحاولة')}</button>`;
    body.querySelector('#mjRetry').onclick = () => draw(); return;
  }
  if (n !== drawN) return;
  const top = body.scrollTop;
  q('#maj .mjtitle').textContent = r.title;
  body.innerHTML = r.html; body.scrollTop = silent ? top : 0;
  if (r.bind) r.bind(body);
  live();
}
// الصفحات الرئيسية تتحدث وحدها كل نصف دقيقة، وعند الرجوع إلى التطبيق (طلب صاحب التطبيق، ١٣ ديسمبر ٢٠٢٦)،
// إلا إذا كان المستعمل يكتب أو يستمع أو فتح قسمًا مطويًّا، كي لا يضيع ما بيده
const LIVE_MS = 30000; let liveT = 0;
const isLive = () => { const v = stack.length && stack[stack.length - 1][0]; return [home, ownerHome, supHome, committeeHome, teacherHome, studentHome].includes(v); };
function busy() {
  const b = q('#maj .mjbody'), a = document.activeElement;
  return !!(b.querySelector('details[open]') || [...b.querySelectorAll('audio')].some(x => !x.paused)
    || (a && b.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)));
}
function live() {
  clearTimeout(liveT); if (!isLive()) return;
  liveT = setTimeout(() => { if (q('#maj').hidden || !isLive()) return; if (document.hidden || busy()) live(); else draw(true); }, LIVE_MS);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && q('#maj') && !q('#maj').hidden && isLive() && !busy()) draw(true); });
// زر يرسل إلى السيرفر: يُعطَّل أثناء الإرسال، ويعرض الخطأ إن وقع
function act(btn, fn, pendingWho) {
  btn.onclick = async () => {
    if (btn.disabled) return; btn.disabled = true; const old = btn.textContent;
    btn.textContent = tr('جارٍ الإرسال…');
    try { await fn(); } catch (e) { toast(errMsg(e, pendingWho && pendingWho())); }
    finally { if (btn.isConnected) { btn.disabled = false; btn.textContent = old; } }
  };
}
const card = (h, cls = '') => `<div class="mjcard ${cls}">${h}</div>`;
const val = (b, k) => b.querySelector(k).value.trim();
const secPick = (sel) => `<div class="mjseg">${['m', 'f'].map(s => `<button data-sec="${s}" class="${s === sel ? 'on' : ''}">${secName(s)}</button>`).join('')}</div>`;
const pinFields = (lbl = tr('الرقم السري')) => `<label>${lbl} ${tr('(٤ إلى ٨ أرقام)')}<input id="pin1" class="mjin" type="password" inputmode="numeric" autocomplete="new-password"></label>
  <label>${tr('أعد كتابة الرقم السري')}<input id="pin2" class="mjin" type="password" inputmode="numeric" autocomplete="new-password"></label>`;
function readPin(b) {
  const a = val(b, '#pin1'), c = val(b, '#pin2');
  if (!pinOk(a)) { toast(tr('الرقم السري من ٤ إلى ٨ أرقام')); return null; }
  if (latin(a) !== latin(c)) { toast(tr('الرقمان السريان مختلفان')); return null; }
  return latin(a);
}

// ---------- البوابة: لا يظهر فيها صاحب المشروع ----------
function gate() {
  const own = ownerLink();
  return {
    title: tr('مجالس الإقراء'),
    html: `<p class="mjlead">${tr('قناة بين المقرئين المعتمدين والطلاب: تختار مقرئك، وتسمّع عليه من المصحف، فيصحح لك على الكلمات نفسها ويتابع مستواك. والقناة قسمان منفصلان: رجال ونساء.')}</p>`
      + `<h3>${tr('الدخول')}</h3><div class="mjgate">
        <button class="mjbig" data-lv="student">${tr('دخول الطالب')}</button>
        <button class="mjbig" data-lv="teacher">${tr('دخول المقرئ')}</button>
        <button class="mjbig" data-lv="committee">${tr('دخول اللجنة')}</button>
        <button class="mjbig" data-lv="supervisor">${tr('دخول المشرف')}</button>
        ${own ? `<button class="mjbig owner" data-lv="owner">${tr('دخول صاحب المشروع')}</button>` : ''}</div>`
      + `<h3>${tr('حساب جديد')}</h3>
        <button class="mjbtn wide" id="gReg">${tr('سجّل طالبًا أو طالبة، واختر مقرئك')}</button>
        <button class="mjbtn wide" id="gApp">${tr('تقدّم مقرئًا أو مقرئة: اطلب الاعتماد من اللجنة')}</button>
        <button class="mjlink" id="gBrowse">${tr('تصفّح المقرئين المعتمدين')}</button>
        <p class="mjnote">${tr('نموذج تجريبي: البيانات محفوظة على سيرفر «مثاني». المقرئون الموجودون الآن أسماء تجريبية، ورقمهم السري {0}، ويدخل كلٌّ منهم برقم إقرائه.', AR('1234'))}</p>`,
    bind: b => {
      b.querySelectorAll('[data-lv]').forEach(x => x.onclick = () => go(login, x.dataset.lv));
      b.querySelector('#gReg').onclick = () => go(regStudent);
      b.querySelector('#gApp').onclick = () => go(apply);
      b.querySelector('#gBrowse').onclick = () => go(browse, 'm');
    },
  };
}

const LV_TITLE = { owner: 'دخول صاحب المشروع', supervisor: 'دخول المشرف', committee: 'دخول اللجنة', teacher: 'دخول المقرئ', student: 'دخول الطالب' };
const NO_LABEL = { supervisor: 'رقم المشرف', committee: 'رقم العضو في اللجنة', teacher: 'رقم الإقراء', student: 'رقم الطالب' };
function login(lv) {
  return {
    title: tr(LV_TITLE[lv]),
    html: card(`${lv !== 'owner' ? `<label>${tr(NO_LABEL[lv])}<input id="lgNo" class="mjin" inputmode="numeric"></label>` : ''}
        <label>${tr('الرقم السري')}<input id="lgPin" class="mjin" type="password" inputmode="numeric" autocomplete="current-password"></label>`)
      + `<button class="mjbtn wide main" id="lgGo">${tr('دخول')}</button>`
      + (lv === 'teacher' ? `<p class="mjnote">${tr('للتجربة: رقم الإقراء {0} والرقم السري {1}.', AR(1001), AR('1234'))}</p>` : '')
      + (lv === 'committee' ? `<p class="mjnote">${tr('أعضاء اللجنة يضيفهم المشرف العام، ويعطي كل عضو رقمه ورقمه السري.')}</p>` : '')
      + (lv === 'student' ? `<p class="mjnote">${tr('رقم الطالب يُعطى عند التسجيل، ويُفعَّل الدخول به بعد قبول المقرئ.')}</p>` : ''),
    bind: b => act(b.querySelector('#lgGo'), async () => {
      const r = await api('login', { lv, no: lv === 'owner' ? undefined : latin(val(b, '#lgNo')), pin: latin(val(b, '#lgPin')) });
      setSess({ lv, token: r.token, me: r.me }); restart();
    }, () => lv === 'teacher' ? tr('طلبك بانتظار اعتماد اللجنة') : tr('تسجيلك بانتظار قبول المقرئ')),
  };
}

// ---------- الرئيسية بحسب المستوى ----------
function home() {
  return ({ owner: ownerHome, supervisor: supHome, committee: committeeHome, teacher: teacherHome, student: studentHome })[sess.lv]();
}
const acctBar = () => {
  const m = sess.me, sec = m.sec;
  if (sess.ro) return `<div class="mjacct mjro"><span>👁 ${tr('تعرض صفحة {0} بصفتك صاحب المشروع (للعرض فقط)', `<b>${tx(m.name)}</b>${m.no ? ' · ' + AR(m.no) : ''}`)}</span><span class="mjacctBtns"><button id="mjRef">🔄 ${tr('تحديث')}</button><button id="mjOwn">${tr('رجوع إلى صفحتي')}</button></span></div>`;
  return `<div class="mjacct"><span>${tx(m.name)}${m.no ? ' · ' + AR(m.no) : ''}${sec ? ' · ' + secOf(sec) : ''}</span><span class="mjacctBtns"><button id="mjRef">🔄 ${tr('تحديث')}</button>${sess.lv !== 'owner' ? `<button id="mjPin">${tr('تغيير الرقم السري')}</button>` : ''}<button id="mjOut">${tr('خروج من الحساب')}</button></span></div>`;
};
function bindAcct(b) {
  const own = b.querySelector('#mjOwn');
  if (own) { b.querySelector('#mjRef').onclick = () => draw(true); own.onclick = () => { const o = sess.back; api('logout', {}).catch(() => {}); setSess(o); restart(); }; return; }
  b.querySelector('#mjOut').onclick = () => { api('logout', {}).catch(() => {}); setSess(null); restart(gate); };
  const pn = b.querySelector('#mjPin'); if (pn) pn.onclick = () => go(changePin);
  b.querySelector('#mjRef').onclick = () => draw(true);
}

function tCard(t, join) {
  return card(`<div class="mjrow"><b>${tx(t.name)}</b><span class="mjno2">${tr('رقم إقراء {0}', AR(t.no))}</span></div>
    <div class="mjmuted">${tx(t.riwaya)} · ${(t.levels || []).map(tx).join(LSEP())}</div>
    <div class="mjrow"><span class="mjstars">${t.rates ? stars(t.avg) + ' <small>(' + AR(t.rates) + ')</small>' : `<small class="mjmuted">${tr('لا تقييم بعد')}</small>`}</span>
    ${join === 'ok' ? `<span class="mjtag ok">${fem(t.sec) ? tr('مقرئتي') : tr('مقرئي')}</span>` : join === 'pending' ? `<span class="mjtag">${tr('بانتظار القبول')}</span>` : ''}</div>`, 'tap" data-t="' + t.id);
}

// جدول الإحصاءات، وبطاقة طلب الاعتماد: مشتركان بين صاحب المشروع والمشرف واللجنة
const statTable = st => `<div class="mjtable"><table><tr><th></th><th>${tr('مقرئون معتمدون')}</th><th>${tr('طلبات اعتماد')}</th><th>${tr('طلاب')}</th><th>${tr('تسميعات')}</th><th>${tr('اللجنة')}</th></tr>`
  + Object.entries(st).map(([sec, x]) => `<tr><td>${secName(sec)}</td><td>${AR(x.ok)}</td><td>${AR(x.pending)}</td><td>${AR(x.students)}</td><td>${AR(x.subs)}</td><td>${AR(x.committee)}</td></tr>`).join('') + '</table></div>';
const appCard = (a, canDecide) => card(`<div class="mjrow"><b>${esc(a.name)}</b>${a.status === 'ok' ? `<span class="mjtag ok">${tr('معتمد')} · ${AR(a.no)}</span>` : a.status === 'no' ? `<span class="mjtag">${tr('اعتُذر')}</span>` : a.status === 'off' ? `<span class="mjtag">${tr('موقوف')}</span>` : `<span class="mjtag">${tr('جديد')}</span>`}</div>
    <dl class="mjdl"><dt>${tr('القسم:')}</dt><dd>${secName(a.sec)}</dd><dt>${tr('الرواية')}</dt><dd>${tx(a.riwaya)}</dd><dt>${tr('الإجازة')}</dt><dd>${tx(a.ijaza)}</dd><dt>${tr('السند')}</dt><dd>${tx(a.sanad)}</dd>
    <dt>${tr('الأوقات')}</dt><dd>${tx(a.times)}</dd><dt>${tr('المستويات')}</dt><dd>${(a.levels || []).map(tx).join(LSEP()) || '—'}</dd><dt>${tr('تاريخ الطلب')}</dt><dd>${arDate(a.date)}</dd></dl>
    ${a.img ? `<img class="mjimg" src="${mediaURL(a.img)}" alt="${tr('صورة الإجازة')}">` : `<div class="mjmuted">${tr('لم تُرفق صورة الإجازة.')}</div>`}
    ${a.voice ? `<div class="mjmuted">${tr('تلاوته:')}</div>` + player(a.voice) : `<div class="mjmuted">${tr('لم يُرفق تسجيل.')}</div>`}
    ${canDecide && a.status === 'pending' ? `<div class="mjrow"><button class="mjbtn" data-ok="${a.id}">${tr('اعتمد برقم الإقراء {0}', AR(a.no))}</button><button class="mjbtn ghost" data-no="${a.id}">${tr('اعتذر')}</button></div>` : ''}`);
const stName = a => a.status === 'off' ? tr('موقوف') : a.status === 'pending' ? tr('بانتظار القبول') : '';
const secOf = sec => sec === 'all' ? tr('القسمان') : secName(sec);

// سجل المستجدات لصاحب المشروع والمشرف العام (طلب صاحب التطبيق، ١٣ ديسمبر ٢٠٢٦)
const pad = n => String(n).padStart(2, '0');
function ago(at) {
  const m = Math.floor((Date.now() - at) / 60000), d = new Date(at);
  if (m < 1) return tr('الآن');
  if (m < 60) return tr('قبل {0} دقيقة', AR(m));
  if (m < 24 * 60) return tr('قبل {0} ساعة', AR(Math.floor(m / 60)));
  return arDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`) + ' ' + AR(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
}
const LVW = { student: 'الطالب', teacher: 'المقرئ', committee: 'عضو اللجنة', supervisor: 'المشرف العام' };
function evText(e) {
  const a = tx(e.a || tr('صاحب المشروع')), b = tx(e.b), x = e.x || {};
  switch (e.kind) {
    case 'reg': return tr('سجّل {0} طالبًا، واختار {1}', a, b);
    case 'apply': return tr('تقدّم {0} بطلب اعتماد مقرئًا', a);
    case 'dec': return x.ok ? tr('اعتمد {0} المقرئ {1}', a, b) : tr('اعتذر {0} عن طلب اعتماد {1}', a, b);
    case 'join': return (x.ok ? tr('قبل {0} انضمام {1}', a, b) : tr('اعتذر {0} عن انضمام {1}', a, b)) + (x.t && x.t !== e.a ? ' ' + tr('(إلى {0})', tx(x.t)) : '');
    case 'sub': return tr('أرسل {0} تسميعًا إلى {1}: {2}', a, b, rangeName(x));
    case 'rev': return tr('صحّح {0} تسميع {1}: {2}', a, b, rangeName(x)) + (x.grade ? ' · ' + tx(x.grade) : '');
    case 'rate': return tr('قيّم {0} {1}: {2} من ٥', a, b, AR(x.stars || 0));
    case 'cm': return tr('أضاف {0} {1} إلى اللجنة', a, b);
    case 'sv': return tr('عُيّن {0} مشرفًا عامًّا', b);
    case 'tog': return (x.off ? tr('أوقف {0} حساب {1}', a, b) : tr('فعّل {0} حساب {1}', a, b)) + (x.lv ? ` (${tr(LVW[x.lv] || '')})` : '');
    case 'del': return tr('حذف {0} حساب {1}', a, b) + (x.lv ? ` (${tr(LVW[x.lv] || '')})` : '');
    default: return '';
  }
}
const evRow = e => `<div class="mjev"><span>${evText(e)}</span><small>${e.sec && e.sec !== 'all' ? secName(e.sec) + ' · ' : ''}${ago(e.at)}</small></div>`;
const feed = evs => `<h3>${tr('آخر المستجدات')}</h3>` + (evs.length
  ? card(evs.slice(0, 12).map(evRow).join('') + (evs.length > 12 ? `<details><summary>${tr('المزيد')}</summary>${evs.slice(12).map(evRow).join('')}</details>` : ''), 'mjfeed')
  : `<div class="mjmuted">${tr('لا مستجدات بعد. يظهر هنا كل ما يجري في المجالس: التسجيل، والتسميع، والتصحيح، والاعتماد.')}</div>`)
  + `<p class="mjnote">${tr('تتحدث هذه الصفحة وحدها كل نصف دقيقة.')}</p>`;
// الطلاب وتسميعاتهم: لصاحب المشروع والمشرف العام
const studentCards = (list, canDel) => list.map(s => card(`<div class="mjrow"><b>${esc(s.name)}</b><span class="mjno2">${AR(s.no)}</span></div>
    <div class="mjmuted">${secName(s.sec)}${s.tname ? ' · ' + tx(s.tname) : ''}${stName(s) ? ' · ' + stName(s) : ''}</div>
    <div class="mjrow"><span class="mjmuted">${tr('{0} تسميع، صُحِّح منها {1}', AR(s.nsubs), AR(s.ndone))}</span>${canDel ? `<span class="mjacts">${asBtn(s.id, s.name)}<button class="mjbtn ghost mjdel" data-del="${s.id}" data-name="${esc(s.name)}">${tr('حذف')}</button></span>` : ''}</div>`, 'tap" data-st="' + s.id)).join('') || `<div class="mjmuted">${tr('لا طلاب بعد.')}</div>`;
const pendCard = x => card(`<div class="mjrow"><b>${rangeName(x)}</b><span class="mjmuted">${arDate(x.date)}</span></div>
    <div class="mjmuted">${esc(x.sname || '')} ← ${tx(x.tname || '')}</div>`, 'tap" data-rev="' + x.id);
const P = () => sess.lv === 'owner' ? 'owner/' : 'sup/';

// تغيير الرقم السري بنفسه (طلب صاحب التطبيق، ١١ ديسمبر ٢٠٢٦): الرقم الحالي ثم الجديد مرتين، ويُخرَج من أجهزته الأخرى
function changePin() {
  return {
    title: tr('تغيير الرقم السري'),
    html: card(`<label>${tr('الرقم السري الحالي')}<input id="pin0" class="mjin" type="password" inputmode="numeric" autocomplete="current-password"></label>
        ${pinFields(tr('الرقم السري الجديد'))}`)
      + `<button class="mjbtn wide main" id="pinGo">${tr('احفظ الرقم الجديد')}</button>`
      + `<p class="mjnote">${tr('بعد التغيير يُخرَج حسابك من أجهزتك الأخرى احتياطًا، فتدخل فيها بالرقم الجديد.')}</p>`,
    bind: b => act(b.querySelector('#pinGo'), async () => {
      const old = latin(val(b, '#pin0')); if (!old) { toast(tr('اكتب رقمك السري الحالي')); return; }
      const p = readPin(b); if (!p) return;
      if (p === old) { toast(tr('الرقم الجديد هو نفسه الحالي')); return; }
      await api('mypin', { old, pin: p });
      toast(tr('غُيّر رقمك السري')); back();
    }),
  };
}

// زر «ادخل صفحته» لصاحب المشروع (طلب صاحب التطبيق، ١٣ ديسمبر ٢٠٢٦): بلا رقم سري، للعرض فقط
const asBtn = (id, name) => `<button class="mjbtn ghost" data-as="${id}" data-name="${esc(name)}">${tr('ادخل صفحته')}</button>`;
// صاحب المشروع: إشراف نظري، يرى كل شيء، وصلاحياته: تعيين المشرف العام وإيقافه، وحذف أي حساب (قرارا صاحب التطبيق، ١٠ و١١ ديسمبر ٢٠٢٦)
async function ownerHome() {
  const o = await api('owner');
  return {
    title: tr('صاحب المشروع'),
    html: acctBar() + `<p class="mjlead">${tr('إشرافك هنا نظري: ترى كل شيء، والصلاحيات كلها للمشرف العام الذي تعيّنه.')} ${tr('ولك حذف أي حساب نهائيًّا.')}</p>`
      + `<h3>${tr('نظرة عامة')}</h3>` + statTable(o.stat) + feed(o.events)
      + `<h3>${tr('المشرف العام')}</h3>` + (o.supervisors.map(v => card(`<div class="mjrow"><b>${esc(v.name)}</b><span class="mjno2">${tr('رقم {0}', AR(v.no))}</span></div>
          <div class="mjrow"><span class="mjmuted">${secOf(v.sec)}${v.status === 'off' ? ' · ' + tr('موقوف') : ''}</span><span class="mjacts">${asBtn(v.id, v.name)}<button class="mjbtn ghost" data-off="${v.id}">${v.status === 'off' ? tr('فعّل') : tr('أوقف')}</button><button class="mjbtn ghost mjdel" data-del="${v.id}" data-name="${esc(v.name)}">${tr('حذف')}</button></span></div>`)).join('') || `<div class="mjmuted">${tr('لم تعيّن مشرفًا بعد.')}</div>`)
      + `<details class="mjcard"><summary>${tr('تعيين مشرف عام')}</summary><label>${tr('الاسم')}<input id="svName" class="mjin"></label>${pinFields(tr('رقمه السري'))}
        <button class="mjbtn wide" id="svAdd">${tr('عيّن المشرف')}</button></details>`
      + `<h3>${tr('أعضاء اللجنة')}</h3>` + (o.committee.map(c => card(`<div class="mjrow"><b>${esc(c.name)}</b><span class="mjno2">${tr('رقم {0}', AR(c.no))}</span></div>
          <div class="mjrow"><span class="mjmuted">${secName(c.sec)}${c.status === 'off' ? ' · ' + tr('موقوف') : ''}</span><span class="mjacts">${asBtn(c.id, c.name)}<button class="mjbtn ghost mjdel" data-del="${c.id}" data-name="${esc(c.name)}">${tr('حذف')}</button></span></div>`)).join('') || `<div class="mjmuted">${tr('لم يُضف أحد بعد.')}</div>`)
      + `<h3>${tr('المقرئون')}</h3>` + o.teachers.map(t => card(`<div class="mjrow"><b>${tx(t.name)}</b><span class="mjno2">${AR(t.no)}</span></div>
          <div class="mjrow"><span class="mjmuted">${secName(t.sec)} · ${t.status === 'off' ? tr('موقوف') : tr('معتمد')}${t.demo ? ' · ' + tr('تجريبي') : ''}</span><span class="mjacts">${asBtn(t.id, t.name)}<button class="mjbtn ghost mjdel" data-del="${t.id}" data-name="${esc(t.name)}">${tr('حذف')}</button></span></div>`, 'tap" data-t="' + t.id)).join('')
      + `<h3>${tr('طلبات اعتماد بانتظار المشرف أو اللجنة')}</h3>` + (o.apps.map(a => appCard(a, false)).join('') || `<div class="mjmuted">${tr('لا طلبات جديدة.')}</div>`)
      + `<h3>${tr('الطلاب وتسميعاتهم')}</h3>` + studentCards(o.students, true),
    bind: b => {
      bindAcct(b);
      act(b.querySelector('#svAdd'), async () => {
        const name = val(b, '#svName'); if (!name) { toast(tr('اكتب الاسم')); return; }
        const p = readPin(b); if (!p) return;
        const r = await api('owner/supervisor', { name, pin: p });
        toast(tr('عُيّن المشرف، ورقمه {0}', AR(r.no))); draw();
      });
      b.querySelectorAll('[data-off]').forEach(x => act(x, async () => { await api('owner/toggle', { id: x.dataset.off }); draw(); }));
      // الحذف نهائي، فيُسأل قبله (طلب صاحب التطبيق، ١١ ديسمبر ٢٠٢٦)
      b.querySelectorAll('[data-del]').forEach(x => x.onclick = async e => {
        e.stopPropagation();
        if (!confirm(tr('حذف «{0}» نهائيًّا مع كل ما يخصه من تسميعات وتسجيلات وتقييمات؟ لا يمكن التراجع عن هذا.', x.dataset.name))) return;
        x.disabled = true;
        try { await api('owner/delete', { id: x.dataset.del }); toast(tr('حُذف «{0}»', x.dataset.name)); draw(); }
        catch (err) { x.disabled = false; toast(errMsg(err)); }
      });
      b.querySelectorAll('[data-as]').forEach(x => x.onclick = async e => {
        e.stopPropagation(); x.disabled = true;
        try { const r = await api('owner/as', { id: x.dataset.as }); setSess({ lv: r.me.lv, token: r.token, me: r.me, ro: true, back: sess }); restart(); }
        catch (err) { x.disabled = false; toast(errMsg(err)); }
      });
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
      b.querySelectorAll('[data-st]').forEach(x => x.onclick = () => go(ownerStudent, x.dataset.st));
    },
  };
}
async function ownerStudent(sid) {
  const d = await api(P() + 'subs?sid=' + encodeURIComponent(sid)), s = d.student;
  return {
    title: s.name,
    html: card(`<div class="mjrow"><b>${esc(s.name)}</b><span class="mjno2">${tr('رقم الطالب')} ${AR(s.no)}</span></div><div class="mjmuted">${secName(s.sec)}</div>`)
      + (d.subs.map(x => card(`<div class="mjrow"><b>${rangeName(x)}</b>${x.status === 'done' ? `<span class="mjtag ok">${tx(x.grade)}</span>` : `<span class="mjtag">${tr('بانتظار {0}', tWord(s.sec))}</span>`}</div>
        <div class="mjmuted">${tx(x.tname || '')} · ${arDate(x.date)}</div>`, 'tap" data-sub="' + x.id)).join('') || `<div class="mjmuted">${tr('لا تسميعات بعد.')}</div>`),
    bind: b => b.querySelectorAll('[data-sub]').forEach(x => x.onclick = () => go(ownerSub, x.dataset.sub)),
  };
}
async function ownerSub(id) {
  const x = await api(P() + 'sub?id=' + encodeURIComponent(id));
  const list = await ayahs(x.s, x.a1, x.a2), canRev = sess.lv === 'supervisor';
  return {
    title: rangeName(x),
    bind: b => { const r = b.querySelector('#mjRev'); if (r) r.onclick = () => go(review, x.id); },
    html: card(`<div class="mjrow"><b>${esc(x.sname || '')}</b><span class="mjmuted">${arDate(x.date)}</span></div><div class="mjmuted">${tx(x.tname || '')}</div><div class="mjmuted">${tr('تسجيل الطالب:')}</div>${player(x.audio)}`)
      + (x.status === 'done'
        ? card(`<div class="mjrow"><b>${tr('التقييم: {0}', tx(x.grade))}</b><span>${tr('{0} ملاحظة', AR(x.errs.length))}</span></div>
          ${x.note ? `<div>${esc(x.note)}</div>` : ''}${x.voice ? `<div class="mjmuted">${tr('ملاحظة صوتية:')}</div>` + player(x.voice) : ''}`)
        : `<div class="mjcard mjmuted">${tr('لم يُصحَّح بعد.')}</div>`)
      + (x.rby ? `<div class="mjmuted">${tr('صحّحه المشرف العام {0}', esc(x.rby))}</div>` : '')
      + wordsHTML(x.s, list, new Set(x.errs), false)
      + (canRev ? `<button class="mjbtn wide main" id="mjRev">${x.status === 'done' ? tr('عدّل التصحيح') : tr('صحّح هذا التسميع')}</button>` : ''),
  };
}

// المشرف العام: الصلاحيات كاملة في قسمه
async function supHome() {
  const d = await api('sup'), secs = Object.keys(d.stat);
  return {
    title: tr('المشرف العام'),
    html: acctBar() + `<p class="mjlead">${tr('لك الصلاحيات كاملة: ما للمقرئ (قبول الطلاب وتصحيح التسميعات) وما للجنة (اعتماد المقرئين)، مع إدارة اللجنة والمقرئين.')}</p>`
      + `<h3>${tr('نظرة عامة')}</h3>` + statTable(d.stat) + feed(d.events)
      + `<h3>${tr('طلبات الانضمام')}</h3>` + (d.reqs.map(s => card(`<div class="mjrow"><b>${esc(s.name)}</b><span class="mjno2">${AR(s.no)}</span></div>
          <div class="mjmuted">${tr('يطلب الانضمام إلى {0}', tx(s.tname))} · ${secName(s.sec)}</div>${s.note ? `<div class="mjmuted">${esc(s.note)}</div>` : ''}
          <div class="mjrow"><button class="mjbtn" data-acc="${s.id}" data-tid="${s.tid}">${tr('اقبل')}</button><button class="mjbtn ghost" data-rej="${s.id}" data-tid="${s.tid}">${tr('اعتذر')}</button></div>`)).join('') || `<div class="mjmuted">${tr('لا طلبات جديدة.')}</div>`)
      + `<h3>${tr('تسميعات بانتظار التصحيح')}</h3>` + (d.pend.map(pendCard).join('') || `<div class="mjmuted">${tr('لا شيء الآن.')}</div>`)
      + `<h3>${tr('طلبات الاعتماد')}</h3>` + (d.apps.map(a => appCard(a, true)).join('') || `<div class="mjmuted">${tr('لا طلبات جديدة.')}</div>`)
      + `<h3>${tr('الطلاب وتسميعاتهم')}</h3>` + studentCards(d.students, false)
      + `<h3>${tr('أعضاء اللجنة')}</h3>` + (d.committee.map(c => card(`<div class="mjrow"><b>${esc(c.name)}</b><span class="mjno2">${tr('رقم {0}', AR(c.no))}</span></div>
          <div class="mjrow"><span class="mjmuted">${secName(c.sec)}${c.status === 'off' ? ' · ' + tr('موقوف') : ''}</span><button class="mjbtn ghost" data-off="${c.id}">${c.status === 'off' ? tr('فعّل') : tr('أوقف')}</button></div>`)).join('') || `<div class="mjmuted">${tr('لم يُضف أحد بعد.')}</div>`)
      + `<details class="mjcard"><summary>${tr('إضافة عضو في اللجنة')}</summary><label>${tr('الاسم')}<input id="cmName" class="mjin"></label>
        ${secs.length > 1 ? `<div>${tr('القسم:')}</div>${secPick('m')}` : ''}${pinFields(tr('رقمه السري'))}<button class="mjbtn wide" id="cmAdd">${tr('أضف العضو')}</button></details>`
      + `<h3>${tr('المقرئون')}</h3>` + d.teachers.map(t => card(`<div class="mjrow"><b>${tx(t.name)}</b><span class="mjno2">${AR(t.no)}</span></div>
          <div class="mjrow"><span class="mjmuted">${secName(t.sec)} · ${t.status === 'off' ? tr('موقوف') : tr('معتمد')}${t.demo ? ' · ' + tr('تجريبي') : ''}</span>
          <button class="mjbtn ghost" data-off="${t.id}">${t.status === 'off' ? tr('فعّل') : tr('أوقف')}</button></div>`)).join(''),
    bind: b => {
      bindAcct(b);
      let sec = secs.length > 1 ? 'm' : secs[0];
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { sec = x.dataset.sec; b.querySelectorAll('[data-sec]').forEach(y => y.classList.toggle('on', y === x)); });
      act(b.querySelector('#cmAdd'), async () => {
        const name = val(b, '#cmName'); if (!name) { toast(tr('اكتب اسم العضو')); return; }
        const p = readPin(b); if (!p) return;
        const r = await api('sup/committee', { sec, name, pin: p });
        toast(tr('أُضيف العضو، ورقمه {0}', AR(r.no))); draw();
      });
      b.querySelectorAll('[data-off]').forEach(x => act(x, async () => { await api('sup/toggle', { id: x.dataset.off }); draw(); }));
      b.querySelectorAll('[data-ok]').forEach(x => act(x, async () => { const r = await api('sup/decide', { id: x.dataset.ok, ok: true }); toast(tr('اعتُمد برقم الإقراء {0}', AR(r.no))); draw(); }));
      b.querySelectorAll('[data-no]').forEach(x => act(x, async () => { await api('sup/decide', { id: x.dataset.no, ok: false }); draw(); }));
      b.querySelectorAll('[data-acc]').forEach(x => act(x, async () => { const r = await api('sup/tjoin', { sid: x.dataset.acc, tid: x.dataset.tid, ok: true }); toast(tr('قُبل، ويدخل الآن برقمه {0}', AR(r.no))); draw(true); }));
      b.querySelectorAll('[data-rej]').forEach(x => act(x, async () => { await api('sup/tjoin', { sid: x.dataset.rej, tid: x.dataset.tid, ok: false }); draw(true); }));
      b.querySelectorAll('[data-rev]').forEach(x => x.onclick = () => go(review, x.dataset.rev));
      b.querySelectorAll('[data-st]').forEach(x => x.onclick = () => go(ownerStudent, x.dataset.st));
    },
  };
}

// اللجنة
async function committeeHome() {
  const sec = sess.me.sec, apps = await api('committee');
  const items = apps.map(a => appCard(a, true));
  return {
    title: tr('لجنة الاعتماد · {0}', secName(sec)),
    html: acctBar() + `<p class="mjlead">${tr('تستمع اللجنة إلى تلاوة المتقدم، وتتحقق من الإجازة وسندها، ثم تعتمد أو تعتذر. ولا يدخل المقرئ ولا تظهر صفحته للطلاب إلا بعد الاعتماد.')}</p>`
      + `<h3>${tr('طلبات الاعتماد')}</h3>` + (items.join('') || `<div class="mjmuted">${tr('لا طلبات في هذا القسم.')}</div>`),
    bind: b => {
      bindAcct(b);
      b.querySelectorAll('[data-ok]').forEach(x => act(x, async () => { const r = await api('committee/decide', { id: x.dataset.ok, ok: true }); toast(tr('اعتُمد برقم الإقراء {0}', AR(r.no))); draw(); }));
      b.querySelectorAll('[data-no]').forEach(x => act(x, async () => { await api('committee/decide', { id: x.dataset.no, ok: false }); draw(); }));
    },
  };
}

// المقرئ
async function teacherHome() {
  const sec = sess.me.sec, d = await api('tdash');
  return {
    title: fem(sec) ? tr('لوحة المقرئة') : tr('لوحة المقرئ'),
    html: acctBar()
      + `<h3>${tr('طلبات الانضمام')}</h3>` + (d.reqs.map(s => card(`<div class="mjrow"><b>${esc(s.name)}</b><span class="mjno2">${AR(s.no)}</span></div>
          ${s.note ? `<div class="mjmuted">${esc(s.note)}</div>` : ''}<div class="mjrow"><button class="mjbtn" data-acc="${s.id}">${tr('اقبل')}</button><button class="mjbtn ghost" data-rej="${s.id}">${tr('اعتذر')}</button></div>`)).join('') || `<div class="mjmuted">${tr('لا طلبات جديدة.')}</div>`)
      + `<h3>${tr('تسميعات بانتظار التصحيح')}</h3>` + (d.subs.filter(x => x.status === 'new').map(x => card(`<div class="mjrow"><b>${rangeName(x)}</b><span class="mjmuted">${arDate(x.date)}</span></div>
          <div class="mjmuted">${esc(x.sname || '')}</div>`, 'tap" data-rev="' + x.id)).join('') || `<div class="mjmuted">${tr('لا شيء الآن.')}</div>`)
      + `<h3>${fem(sec) ? tr('طالباتي ومستوياتهن') : tr('طلابي ومستوياتهم')}</h3>` + (d.students.map(s => {
          const all = d.subs.filter(x => x.sid === s.id), ds = all.filter(x => x.status === 'done').reverse();
          return card(`<div class="mjrow"><b>${esc(s.name)}</b><span class="mjtag ok">${tx(ds.at(-1)?.grade || 'لم يُقيَّم بعد')}</span></div>
            <div class="mjmuted">${tr('{0} تسميع، صُحِّح منها {1}', AR(all.length), AR(ds.length))}</div>
            <div class="mjtrend">${ds.map(x => `<span class="g${GRADES.indexOf(x.grade)}" title="${tx(x.grade)}"></span>`).join('')}</div>`);
        }).join('') || `<div class="mjmuted">${tr('لا طلاب بعد.')}</div>`)
      + `<h3>${tr('ما يراه الطلاب')}</h3>` + tCard(d.me),
    bind: b => {
      bindAcct(b);
      b.querySelectorAll('[data-acc]').forEach(x => act(x, async () => { const r = await api('tjoin', { sid: x.dataset.acc, ok: true }); toast(tr('قُبل، ويدخل الآن برقمه {0}', AR(r.no))); draw(); }));
      b.querySelectorAll('[data-rej]').forEach(x => act(x, async () => { await api('tjoin', { sid: x.dataset.rej, ok: false }); draw(); }));
      b.querySelectorAll('[data-rev]').forEach(x => x.onclick = () => go(review, x.dataset.rev));
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
    },
  };
}

// الطالب
let filt = '';
async function studentHome() {
  const sec = sess.me.sec, d = await api('sdash');
  const jm = Object.fromEntries(d.joins.map(j => [j.tid, j.status]));
  const mine = d.teachers.filter(t => jm[t.id] === 'ok');
  return {
    title: tr('مجالس الإقراء · {0}', secName(sec)),
    html: acctBar()
      + (d.subs.length ? `<h3>${tr('تسميعاتي')}</h3>` + d.subs.map(x => card(`<div class="mjrow"><b>${rangeName(x)}</b>${x.status === 'done' ? `<span class="mjtag ok">${tx(x.grade)}</span>` : `<span class="mjtag">${tr('بانتظار {0}', tWord(sec))}</span>`}</div>
        <div class="mjmuted">${tx(x.tname || '')} · ${arDate(x.date)}${x.status === 'done' ? ' · ' + tr('{0} ملاحظة على الكلمات', AR(x.errs.length)) : ''}</div>`, 'tap" data-sub="' + x.id)).join('') : '')
      + (mine.length ? `<h3>${fem(sec) ? tr('مقرئاتي') : tr('مقرئيّ')}</h3>` + mine.map(t => tCard(t, 'ok')).join('') : '')
      + `<h3>${fem(sec) ? tr('المقرئات المعتمدات') : tr('المقرئون المعتمدون')}</h3>
        <select id="mjFilt" class="mjsel"><option value="">${tr('كل الروايات')}</option>${RIWAYAT.map(r => `<option value="${r}" ${r === filt ? 'selected' : ''}>${tr(r)}</option>`).join('')}</select>`
      + d.teachers.filter(t => !filt || t.riwaya === filt).map(t => tCard(t, jm[t.id])).join(''),
    bind: b => {
      bindAcct(b);
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
      b.querySelectorAll('[data-sub]').forEach(x => x.onclick = () => go(subView, x.dataset.sub));
      b.querySelector('#mjFilt').onchange = e => { filt = e.target.value; draw(); };
    },
  };
}

// تصفّح بلا حساب
async function browse(sec) {
  const ts = await api('teachers?sec=' + sec);
  return {
    title: tr('المقرئون المعتمدون'),
    html: secPick(sec) + ts.map(t => tCard(t)).join('')
      + `<p class="mjnote">${fem(sec) ? tr('لتطلب الانضمام إلى المقرئة سجّل طالبةً أولًا.') : tr('لتطلب الانضمام إلى المقرئ سجّل طالبًا أولًا.')}</p><button class="mjbtn wide" id="gReg">${tr('سجّل الآن')}</button>`,
    bind: b => {
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { stack.pop(); go(browse, x.dataset.sec); });
      b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => go(profile, x.dataset.t));
      b.querySelector('#gReg').onclick = () => go(regStudent, sec);
    },
  };
}

// ---------- صفحة المقرئ ----------
async function profile(id) {
  const d = await api('teacher?id=' + encodeURIComponent(id)), t = d.teacher, rs = d.rates;
  const isS = sess?.lv === 'student', j = d.join;
  return {
    title: tr(t.name),
    html: card(`<div class="mjrow"><b class="mjname">${tx(t.name)}</b><span class="mjno2">${tr('رقم إقراء {0}', AR(t.no))}</span></div>
        <div class="mjstars big">${t.rates ? stars(t.avg) + ' <small>' + tr('{0} من {1} تقييم', AR(t.avg.toFixed(1)), AR(t.rates)) + '</small>' : `<small class="mjmuted">${tr('لا تقييم بعد')}</small>`}</div>
        <dl class="mjdl"><dt>${tr('الرواية')}</dt><dd>${tx(t.riwaya)}</dd><dt>${tr('الإجازة')}</dt><dd>${tx(t.ijaza)}</dd><dt>${tr('السند')}</dt><dd>${tx(t.sanad)}</dd>
        <dt>${tr('الأوقات')}</dt><dd>${tx(t.times)}</dd><dt>${tr('المستويات')}</dt><dd>${(t.levels || []).map(tx).join(LSEP())}</dd><dt>${tr('المقاعد')}</dt><dd>${AR(t.seats)}</dd></dl>`)
      + (!isS ? '' : j === 'ok' ? `<button class="mjbtn wide main" id="mjNew">🎙 ${tr('تسميع جديد على {0}', tWord(t.sec))}</button>`
        : j === 'pending' ? `<div class="mjcard mjmuted">${tr('طلب انضمامك بانتظار قبول {0}.', tWord(t.sec))}</div>`
        : `<button class="mjbtn wide main" id="mjJoin">${tr('اطلب الانضمام')}</button>`)
      + `<h3>${tr('تقييمات الطلاب')}</h3>` + (rs.length ? rs.map(r => card(`<div class="mjstars">${stars(r.stars)}</div><div>${tx(r.text)}</div>`)).join('') : `<div class="mjmuted">${tr('لا تعليقات بعد.')}</div>`)
      + (isS && j === 'ok' && !d.rated ? `<h3>${fem(t.sec) ? tr('قيّم مقرئتك') : tr('قيّم مقرئك')}</h3>
        <div class="mjstarpick">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}">☆</button>`).join('')}</div>
        <textarea id="mjRateTx" class="mjta" placeholder="${tr('تعليقك على تجربتك (يظهر للطلاب الجدد)')}"></textarea><button class="mjbtn" id="mjRate">${tr('أرسل التقييم')}</button>` : ''),
    bind: b => {
      if (b.querySelector('#mjJoin')) act(b.querySelector('#mjJoin'), async () => { await api('sjoin', { tid: id }); toast(tr('أُرسل طلب الانضمام')); draw(); });
      if (b.querySelector('#mjNew')) b.querySelector('#mjNew').onclick = () => go(newSub, t);
      let n = 0;
      b.querySelectorAll('.mjstarpick button').forEach(x => x.onclick = () => {
        n = +x.dataset.n; b.querySelectorAll('.mjstarpick button').forEach(y => y.textContent = +y.dataset.n <= n ? '★' : '☆');
      });
      if (b.querySelector('#mjRate')) act(b.querySelector('#mjRate'), async () => {
        if (!n) { toast(tr('اختر عدد النجوم')); return; }
        await api('srate', { tid: id, stars: n, text: val(b, '#mjRateTx') });
        toast(tr('شكرًا، حُفظ تقييمك')); draw();
      });
    },
  };
}

// ---------- تسجيل طالب ----------
async function regStudent(sec0) {
  const sec = sec0 || 'm', ts = await api('teachers?sec=' + sec);
  return {
    title: tr('تسجيل طالب أو طالبة'),
    html: `<p class="mjlead">${tr('سجّل واختر {0}، فتُعطى رقم الطالب، ويُفعَّل دخولك به مع رقمك السري بعد قبول {0}.', tWord(sec))}</p>`
      + card(`<div>${tr('القسم:')}</div>${secPick(sec)}
        <label>${tr('الاسم')}<input id="rgName" class="mjin"></label>
        <label>${tWord(sec)}<select id="rgT" class="mjsel">${ts.map(t => `<option value="${t.id}">${tx(t.name)} · ${tx(t.riwaya)}</option>`).join('')}</select></label>
        <label>${tr('تعريف قصير بك (اختياري)')}<input id="rgNote" class="mjin" placeholder="${tr('مثل: أحفظ عشرة أجزاء، وأريد تصحيح التلاوة')}"></label>
        ${pinFields()}`)
      + `<button class="mjbtn wide main" id="rgGo">${tr('سجّل وأرسل طلب الانضمام')}</button>`,
    bind: b => {
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { stack.pop(); go(regStudent, x.dataset.sec); });
      act(b.querySelector('#rgGo'), async () => {
        const name = val(b, '#rgName'); if (!name) { toast(tr('اكتب الاسم')); return; }
        const p = readPin(b); if (!p) return;
        const r = await api('register', { sec, name, note: val(b, '#rgNote'), pin: p, tid: val(b, '#rgT') });
        stack.length = 0;
        go(doneMsg, tr('سُجّلت، ورقم الطالب: {0}', `<b class="mjbigno">${AR(r.no)}</b>`) + '<br>'
          + (fem(sec) ? tr('احفظه. ستدخل به مع رقمك السري بعد أن تقبلك المقرئة.') : tr('احفظه. ستدخل به مع رقمك السري بعد أن يقبلك المقرئ.')));
      });
    },
  };
}
function doneMsg(html) {
  return { title: tr('تم'), html: card(`<div class="mjlead">${html}</div>`) + `<button class="mjbtn wide" id="dGo">${tr('عودة')}</button>`, bind: b => b.querySelector('#dGo').onclick = () => restart(gate) };
}

// ---------- تسميع جديد ----------
let pick = null;
function curAyah() { return (typeof selected !== 'undefined' && selected) || store.get('bookmark', null) || [1, 1]; }
async function newSub(t) {
  const [s0, a0] = curAyah();
  if (!pick || pick.tid !== t.id) pick = { tid: t.id, s: s0, a1: a0, a2: Math.min(a0 + 4, D.counts[s0 - 1]) };
  const list = await ayahs(pick.s, pick.a1, pick.a2);
  const n = D.counts[pick.s - 1];
  const opts = sel => Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? 'selected' : ''}>${AR(i + 1)}</option>`).join('');
  let rec;
  return {
    title: tr('تسميع جديد'),
    html: card(`<div class="mjgrid"><label>${tr('السورة')}<select id="mjS" class="mjsel">${D.surahs.map((x, i) => `<option value="${i + 1}" ${i + 1 === pick.s ? 'selected' : ''}>${AR(i + 1)}. ${surahName(i + 1)}</option>`).join('')}</select></label>
        <label>${tr('من الآية')}<select id="mjA1" class="mjsel">${opts(pick.a1)}</select></label><label>${tr('إلى الآية')}<select id="mjA2" class="mjsel">${opts(pick.a2)}</select></label></div>`)
      + `<div class="mjmuted">${tr('اقرأ هذا المقطع من حفظك أو من المصحف، ثم أرسله:')}</div>` + wordsHTML(pick.s, list, new Set(), false)
      + `<div id="mjRecHere"></div><button class="mjbtn wide main" id="mjSend">${tr('أرسل التسميع')}</button>`,
    bind: b => {
      const upd = () => {
        const ss = +b.querySelector('#mjS').value; let a1 = +b.querySelector('#mjA1').value, a2 = +b.querySelector('#mjA2').value;
        if (ss !== pick.s) { a1 = 1; a2 = Math.min(5, D.counts[ss - 1]); }
        if (a2 < a1) a2 = a1;
        pick = { tid: t.id, s: ss, a1, a2 }; stack.pop(); go(newSub, t);
      };
      ['#mjS', '#mjA1', '#mjA2'].forEach(k => b.querySelector(k).onchange = upd);
      rec = recorder(tr('ابدأ التسجيل')); b.querySelector('#mjRecHere').appendChild(rec.el);
      act(b.querySelector('#mjSend'), async () => {
        await rec.finish();
        if (!rec.blob) { toast(tr('سجّل تلاوتك أولًا')); return; }
        await api('ssub', { tid: t.id, s: pick.s, a1: pick.a1, a2: pick.a2, audio: await b64(rec.blob) });
        pick = null; toast(tr('أُرسل التسميع إلى {0}', tr(t.name))); restart();
      });
    },
  };
}
async function subView(id) {
  const x = await api('ssub?id=' + encodeURIComponent(id)), sec = sess.me.sec;
  const list = await ayahs(x.s, x.a1, x.a2);
  return {
    title: rangeName(x),
    html: card(`<div class="mjrow"><b>${tx(x.tname || '')}</b><span class="mjmuted">${arDate(x.date)}</span></div><div class="mjmuted">${tr('تسجيلك:')}</div>${player(x.audio)}`)
      + (x.status === 'done'
        ? card(`<div class="mjrow"><b>${tr('التقييم: {0}', tx(x.grade))}</b><span>${tr('{0} ملاحظة', AR(x.errs.length))}</span></div>
          ${x.note ? `<div>${esc(x.note)}</div>` : ''}${x.voice ? `<div class="mjmuted">${tr('ملاحظة صوتية:')}</div>` + player(x.voice) : ''}
          ${x.rby ? `<div class="mjmuted">${tr('صحّحه المشرف العام {0}', esc(x.rby))}</div>` : ''}`)
          + `<div class="mjmuted">${x.rby ? tr('الكلمات المظللة نبّه عليها المشرف العام:') : tr('الكلمات المظللة نبّه عليها {0}:', tWord(sec))}</div>`
        : `<div class="mjcard mjmuted">${tr('بانتظار تصحيح {0}.', tWord(sec))}</div>`)
      + wordsHTML(x.s, list, new Set(x.errs), false),
  };
}
async function review(id) {
  const sv = sess.lv === 'supervisor';   // المشرف العام يصحح عن المقرئ
  const x = await api((sv ? 'sup/sub' : 'tsub') + '?id=' + encodeURIComponent(id));
  const list = await ayahs(x.s, x.a1, x.a2);
  const errs = new Set(x.errs);
  let rec;
  return {
    title: tr('تصحيح: {0}', rangeName(x)),
    html: card(`<div class="mjmuted">${tr('تسجيل {0}:', esc(x.sname || ''))}${sv ? ' · ' + tx(x.tname || '') : ''}</div>${player(x.audio)}`, 'mjstick')
      + `<div class="mjmuted">${tr('استمع، وانقر على كل كلمة فيها خطأ فتُظلَّل (ونقرة ثانية تلغيها):')}</div>` + wordsHTML(x.s, list, errs, true)
      + card(`<label>${tr('تقدير المستوى')}<select id="mjGrade" class="mjsel">${GRADES.map(g => `<option value="${g}" ${g === x.grade ? 'selected' : ''}>${tr(g)}</option>`).join('')}</select></label>
        <textarea id="mjNote" class="mjta" placeholder="${tr('ملاحظة مكتوبة (اختيارية)')}">${esc(x.note || '')}</textarea>
        <div class="mjmuted">${tr('ملاحظة صوتية (اختيارية):')}</div><div id="mjRecHere"></div>`)
      + `<button class="mjbtn wide main" id="mjDone">${tr('أرسل التصحيح')}</button>`,
    bind: b => {
      b.querySelectorAll('.mjw').forEach(w => w.onclick = () => { const k = w.dataset.k; if (errs.has(k)) errs.delete(k); else errs.add(k); w.classList.toggle('err'); });
      rec = recorder(tr('سجّل ملاحظة')); b.querySelector('#mjRecHere').appendChild(rec.el);
      act(b.querySelector('#mjDone'), async () => {
        await rec.finish();
        await api(sv ? 'sup/review' : 'treview', { id: x.id, errs: [...errs], grade: b.querySelector('#mjGrade').value, note: val(b, '#mjNote'), voice: rec.blob ? await b64(rec.blob) : null });
        toast(tr('أُرسل التصحيح')); back();
      });
    },
  };
}

// ---------- التقدّم للاعتماد مقرئًا ----------
function apply(sec0) {
  let rec; const sec = sec0 || 'm';
  return {
    title: fem(sec) ? tr('طلب اعتماد مقرئة') : tr('طلب اعتماد مقرئ'),
    html: `<p class="mjlead">${fem(sec) ? tr('يُراجع طلبك لجنةٌ من المقرئات. يُحجز لك الآن رقم إقراء، وتدخل به مع رقمك السري بعد الاعتماد، فتظهر صفحتك للطلاب.')
        : tr('يُراجع طلبك لجنةٌ من المقرئين. يُحجز لك الآن رقم إقراء، وتدخل به مع رقمك السري بعد الاعتماد، فتظهر صفحتك للطلاب.')}</p>`
      + card(`<div>${tr('القسم:')}</div>${secPick(sec)}
        <label>${tr('الاسم')}<input id="apName" class="mjin" placeholder="${fem(sec) ? tr('الأستاذة …') : tr('الشيخ …')}"></label>
        <label>${tr('الرواية')}<select id="apRw" class="mjsel">${RIWAYAT.map(r => `<option value="${r}">${tr(r)}</option>`).join('')}</select></label>
        <label>${tr('الإجازة')}<input id="apIj" class="mjin" placeholder="${tr('مثل: إجازة في رواية حفص عن عاصم من طريق الشاطبية')}"></label>
        <label>${tr('السند')}<textarea id="apSn" class="mjta" placeholder="${tr('سند الإجازة')}"></textarea></label>
        <label>${tr('صورة الإجازة')}<input id="apImg" type="file" accept="image/*" class="mjin"></label>
        <label>${tr('الأوقات المتاحة')}<input id="apTm" class="mjin" placeholder="${tr('مثل: بعد الفجر، وبعد العشاء')}"></label>
        <div>${tr('المستويات التي تستقبلها:')}</div><div class="mjchecks">${LEVELS.map(l => `<label><input type="checkbox" value="${l}" checked> ${tr(l)}</label>`).join('')}</div>
        <label>${tr('عدد المقاعد')}<input id="apSeats" type="number" min="1" value="10" class="mjin"></label>
        <div class="mjmuted">${tr('تسجيل قصير لتلاوتك تسمعه اللجنة:')}</div><div id="mjRecHere"></div>
        ${pinFields()}`)
      + `<button class="mjbtn wide main" id="apSend">${tr('أرسل الطلب إلى اللجنة')}</button>`,
    bind: b => {
      b.querySelectorAll('[data-sec]').forEach(x => x.onclick = () => { stack.pop(); go(apply, x.dataset.sec); });
      rec = recorder(tr('سجّل تلاوة قصيرة')); b.querySelector('#mjRecHere').appendChild(rec.el);
      act(b.querySelector('#apSend'), async () => {
        if (!val(b, '#apName') || !val(b, '#apIj')) { toast(tr('اكتب الاسم والإجازة')); return; }
        const p = readPin(b); if (!p) return;
        await rec.finish();
        const img = b.querySelector('#apImg').files[0];
        if (img && img.size > 10 * 1024 * 1024) { toast(tr('الملف كبير جدًّا')); return; }
        const r = await api('apply', { sec, name: val(b, '#apName'), riwaya: val(b, '#apRw'), ijaza: val(b, '#apIj'), sanad: val(b, '#apSn'), times: val(b, '#apTm'),
          levels: [...b.querySelectorAll('.mjchecks input:checked')].map(i => i.value), seats: latin(val(b, '#apSeats')), pin: p,
          img: img ? await b64(img) : null, voice: rec.blob ? await b64(rec.blob) : null });
        stack.length = 0;
        go(doneMsg, tr('أُرسل طلبك إلى اللجنة. رقم الإقراء المحجوز لك: {0}', `<b class="mjbigno">${AR(r.no)}</b>`) + '<br>' + tr('احفظه، وتدخل به مع رقمك السري بعد اعتماد اللجنة.'));
      });
    },
  };
}

// ---------- شاشة البداية (طلب صاحب التطبيق، ديسمبر ٢٠٢٦) ----------
// بعد شعار «مثاني» مباشرة: تبويبان كبيران، «التلاوة» يدخل المصحف بكامل وظائفه، و«مجالس الإقراء» يفتح المجالس.
// تحت الشعار (z-index 49 والشعار 50) فتظهر حين يختفي، وفوق تنبيه التثبيت وبطاقات البداية فتأتي تلك بعدها.
// وشاشة اللغات في نسخة إندونيسيا (أول فتح) فوقها، فتُختار اللغة أولًا. ولا تظهر مع رابط صاحب المشروع الخاص.
function startChooser() {
  if (ownerLink() || q('#mjStart')) return;
  const el = document.createElement('div'); el.id = 'mjStart';
  const ico = q('#hMaj') ? q('#hMaj').innerHTML : '';
  el.innerHTML = `<button class="xclose" aria-label="${tr('إغلاق')}">✕</button>
    <div class="mjsBox"><button class="mjsBig" data-go="read"><span class="mjsIco">📖</span><span>${LANG === 'ar' ? 'التلاوة' : tr('تبويب التلاوة')}</span></button>
    <button class="mjsBig maj" data-go="maj"><span class="mjsIco">${ico}</span><span>${tr('مجالس الإقراء')}</span></button></div>`;
  document.body.appendChild(el);
  const done = () => el.remove();
  el.querySelector('.xclose').onclick = done;
  el.querySelector('[data-go=read]').onclick = done;
  el.querySelector('[data-go=maj]').onclick = () => { done(); open(); };
}
startChooser();

window.openMajalis = open;
q('#hMaj').onclick = open;
// رابط صاحب المشروع الخاص يفتح المجالس مباشرة
if (ownerLink()) setTimeout(open, 1500);
})();

/* =====================================================================
 * ระบบบัญชี: สมัคร · เข้าสู่ระบบ · ลืมรหัส
 * ---------------------------------------------------------------------
 * รหัสผ่านไม่ถูกส่งหรือเก็บเป็นข้อความที่ใด: เครื่องคำนวณ PBKDF2 แล้วส่งเฉพาะค่าที่ย้อนกลับไม่ได้
 *   auth  = HMAC(PBKDF2(รหัสผ่าน), 'auth')   เซิร์ฟเวอร์เก็บเฉพาะ SHA-256(salt:auth)
 *   recover = รหัสผ่านที่เข้ารหัสด้วยคำตอบกู้รหัส เปิดได้เฉพาะเครื่องที่รู้คำตอบ จึงแสดงรหัสเดิมได้เมื่อตอบถูก
 *   vault = กุญแจของ recover เข้ารหัสด้วยรหัสผ่าน ใช้ตอนเปลี่ยนรหัสโดยไม่ต้องถามคำตอบซ้ำ
 * ===================================================================== */
const SECRET_QS = ['สัตว์เลี้ยงตัวแรกของคุณชื่ออะไร', 'โรงเรียนประถมของคุณชื่ออะไร', 'คุณเกิดที่จังหวัดอะไร', 'ชื่อเล่นของเพื่อนสนิทสมัยเด็กคืออะไร', 'ครูคนโปรดของคุณชื่ออะไร', 'อาหารที่คุณชอบที่สุดคืออะไร',
  'หนังสือเล่มโปรดของคุณคือเรื่องอะไร', 'ภาพยนตร์เรื่องโปรดของคุณคือเรื่องอะไร', 'ทีมกีฬาที่คุณเชียร์คือทีมอะไร', 'รถคันแรกของคุณรุ่นอะไร', 'งานแรกที่คุณทำคืออะไร', 'ชื่อกลางหรือชื่อเดิมของแม่คุณคืออะไร',
  'ถนนหรือซอยที่คุณโตมาชื่ออะไร', 'ประเทศที่อยากไปที่สุดคือประเทศอะไร', 'เลขท้าย 4 ตัวของเบอร์โทรเบอร์แรกคืออะไร', 'เพลงที่คุณร้องได้ทั้งเพลงชื่ออะไร', 'อาจารย์กฎหมายที่คุณชอบที่สุดคือใคร', 'วิชากฎหมายที่คุณถนัดที่สุดคือวิชาอะไร'];
const OWNER_HASH = __OWNER__; // รหัสตั้งต้นของผู้ดูแล (ค่าแฮช) ใช้เปิดหน้าตั้งค่าระบบในเครื่องก่อนมีศูนย์กลางเท่านั้น
const Kit = {
  enc: t => new TextEncoder().encode(t),
  hex: b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''),
  unhex: h => Uint8Array.from(String(h).match(/../g) || [], x => parseInt(x, 16)),
  rand: n => Kit.hex(crypto.getRandomValues(new Uint8Array(n))),
  async sha(t) { return Kit.hex(await crypto.subtle.digest('SHA-256', typeof t === 'string' ? Kit.enc(t) : t)); },
  async derive(secret, salt) {
    if (!window.crypto || !crypto.subtle) throw new Error('เบราว์เซอร์นี้เก่าเกินไป กรุณาอัปเดตหรือใช้ Chrome / Safari รุ่นใหม่');
    const k = await crypto.subtle.importKey('raw', Kit.enc(secret), 'PBKDF2', false, ['deriveBits']);
    const m = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Kit.enc(salt), iterations: 600000 }, k, 256);
    const h = await crypto.subtle.importKey('raw', m, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return label => crypto.subtle.sign('HMAC', h, Kit.enc(label)).then(b => new Uint8Array(b));
  },
  pw: (login, pw) => Kit.derive(String(pw).normalize('NFC'), 'nati-acct-v1|' + login),
  ans: (salt, v) => Kit.derive(thaiDigits(String(v).normalize('NFC')).toLowerCase().replace(/\s+/g, ''), 'nati-ans-v1|' + salt),
  async seal(raw, text) {
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, Kit.enc(text)));
    return btoa(String.fromCharCode(...iv, ...c));
  },
  async open(raw, b64) {
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), b = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12)));
  },
  /** ค่าที่ส่งให้เซิร์ฟเวอร์เมื่อตั้งรหัสผ่าน (rk = กุญแจจากคำตอบกู้รหัส ถ้ามี) */
  async secret(login, pw, rk) {
    const k = await Kit.pw(login, pw), auth = Kit.hex(await k('auth')), salt = Kit.rand(16), out = { salt, hash: await Kit.sha(salt + ':' + auth) };
    if (rk) { out.recover = await Kit.seal(rk, pw); out.vault = await Kit.seal(await k('vault'), JSON.stringify({ rk: Kit.hex(rk) })); }
    return out;
  },
  async question(question, answer) {
    const ansSalt = Kit.rand(16), a = await Kit.ans(ansSalt, answer), ans = Kit.hex(await a('auth'));
    return { q: { question, ansSalt, ansHash: await Kit.sha(ansSalt + ':' + ans) }, rk: await a('rec') };
  }
};
const LOGIN_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const deviceName = () => { const u = navigator.userAgent, os = /iPad|Macintosh.*Mobile/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'เครื่องอื่น'; return os + ' · ' + (/Edg\//.test(u) ? 'Edge' : /Firefox/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'เบราว์เซอร์'); };
const AV_COLORS = [['#3b4fd8', '#7c5cf0'], ['#0f8f7a', '#34c79a'], ['#c2410c', '#f59e0b'], ['#be185d', '#f472b6'], ['#1d4ed8', '#38bdf8'], ['#6d28d9', '#c084fc'], ['#0e7490', '#22d3ee'], ['#a16207', '#eab308']];
function avatar(name, cls) {
  const t = String(name || '?').trim(), c = AV_COLORS[parseInt(hashStr(t), 36) % AV_COLORS.length], ch = (t.match(/[ก-ฮA-Za-z0-9]/) || ['?'])[0].toUpperCase();
  return `<span class="av ${cls || ''}" style="--a:${c[0]};--b:${c[1]}" aria-hidden="true">${esc(ch)}</span>`;
}
/** ลบข้อมูลของบัญชีหนึ่งออกจากเครื่องนี้ (ข้อมูลจริงอยู่ใน Google Sheet) ไม่แตะบัญชีอื่น */
async function wipeAccount(uid) {
  const own = LS.get('nati.claim', '') === uid, p = 'nati.u.' + uid + '.';
  Object.keys(localStorage).filter(k => own ? k.startsWith('nati.') && !k.startsWith('nati.u.') && !DEVICE_KEYS.test(k) : k.startsWith(p)).forEach(k => localStorage.removeItem(k));
  if (own) LS.del('nati.claim');
  const suf = own ? '' : '-' + uid;
  await Promise.all(['nati-files' + suf, 'nati-data' + suf].map(n => new Promise(r => { try { const q = indexedDB.deleteDatabase(n); q.onsuccess = q.onerror = q.onblocked = () => r(); } catch (e) { r(); } })));
}

const Auth = {
  v: 'login', f: {}, err: '', busy: '', info: null, infoErr: false,
  start() {
    let why = null; try { why = JSON.parse(sessionStorage.getItem('nati.why')); sessionStorage.removeItem('nati.why'); } catch (e) { /* ignore */ }
    const last = (LS.get('nati.accts', []) || [])[0];
    this.f = { login: why ? why.login : last ? last.login : '', remember: true };
    if (why) this.err = why.code === 'NO_SESSION' ? 'กรุณาเข้าสู่ระบบอีกครั้ง (รหัสผ่านถูกเปลี่ยน หรือมีการสั่งออกจากระบบ)' : why.msg;
    this.paint(); document.title = 'เข้าสู่ระบบ · สรุปเนติบัณฑิต';
    if (CENTER_URL) this.check();
    // เครื่องสาธารณะ: บัญชีที่ไม่ได้ให้จดจำและปิดแท็บไปแล้ว ล้างสำเนาข้อมูลออกจากเครื่อง
    (LS.get('nati.temp', []) || []).forEach(uid => {
      const go = l => l && wipeAccount(uid).then(() => LS.set('nati.temp', (LS.get('nati.temp', []) || []).filter(x => x !== uid)));
      if (navigator.locks) this.wiping = navigator.locks.request('nati-temp-' + uid, { ifAvailable: true }, go); else this.wiping = go(true);
    });
  },
  check() {
    return (this.infoP = Backend.post(CENTER_URL, { action: 'acctInfo', args: {} }).then(i => { this.info = i; this.infoErr = false; }, () => { this.infoErr = true; }).then(() => { const n = $('#auNote'); if (n) n.innerHTML = this.note(); }));
  },
  note() {
    const i = this.info;
    if (!CENTER_URL || (i && !i.on)) return `<div class="au-note">${ic('info')}<span>ระบบกำลังเตรียมเปิดให้สมัคร ขณะนี้เข้าได้เฉพาะผู้ดูแล</span></div>`;
    if (this.infoErr) return `<div class="au-note warn">${ic('alert')}<span>เชื่อมต่อระบบไม่ได้ในขณะนี้ ตรวจอินเทอร์เน็ตแล้วลองใหม่ <button type="button" class="au-link" data-au="recheck">ลองใหม่</button></span></div>`;
    if (i && i.maint) return `<div class="au-note warn">${ic('alert')}<span>ปิดปรับปรุงระบบชั่วคราว${i.notice ? ' · ' + esc(i.notice) : ''}</span></div>`;
    if (i && !i.open && this.v === 'reg') return `<div class="au-note warn">${ic('alert')}<span>ขณะนี้ปิดรับสมัครบัญชีใหม่</span></div>`;
    return i && i.notice ? `<div class="au-note">${ic('megaphone')}<span>${esc(i.notice)}</span></div>` : '';
  },
  field(id, label, icon, attrs, hint) {
    const pw = /type="password"/.test(attrs);
    return `<label class="au-f" for="${id}"><span>${label}</span><span class="au-in">${ic(icon)}<input id="${id}" name="${id}" value="${esc(this.f[id] || '')}" ${attrs}>${pw ? `<button type="button" class="au-eye" data-au="eye" data-a="${id}" aria-label="แสดงหรือซ่อนรหัสผ่าน" title="แสดงหรือซ่อน">${ic('eye')}</button>` : ''}</span>${hint ? `<small id="${id}Hint">${hint}</small>` : ''}</label>`;
  },
  card() {
    const v = this.v, f = this.f, err = `<div class="au-err ${this.err ? '' : 'hidden'}" role="alert" id="auErr">${ic('alert')}<span>${esc(this.err)}</span></div>`;
    const sub = (t, dis) => `<button class="btn primary au-go" type="submit" ${this.busy || dis ? 'disabled' : ''}>${this.busy ? `<i class="au-spin"></i>${esc(this.busy)}` : t}</button>`;
    const head = (t, s) => `<h2>${t}</h2><p class="au-sub">${s}</p><div id="auNote">${this.note()}</div>${err}`;
    const line = `<button type="button" class="btn au-line" data-au="line">${ic('chat')} ติดต่อผู้ดูแลทาง LINE</button>`;
    if (v === 'reg') return head('สร้างบัญชีใหม่', 'ใช้เวลาไม่ถึงนาที ไม่ต้องใช้อีเมล') + `<form data-au-form="reg" autocomplete="on" novalidate>
      ${this.field('login', 'ไอดี (ใช้เข้าสู่ระบบ)', 'user', 'type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" placeholder="เช่น somchai99"', 'a-z 0-9 จุด ขีด ยาว 3–24 ตัว ห้ามซ้ำกับคนอื่น')}
      ${this.field('name', 'ชื่อที่แสดง', 'smile', 'type="text" autocomplete="nickname" maxlength="40" placeholder="ชื่อที่ผู้ใช้คนอื่นจะเห็น"')}
      <div class="au-2">${this.field('pw', 'รหัสผ่าน', 'lock', 'type="password" autocomplete="new-password" placeholder="อย่างน้อย 6 ตัว"')}${this.field('pw2', 'ยืนยันรหัสผ่าน', 'lock', 'type="password" autocomplete="new-password" placeholder="พิมพ์อีกครั้ง"')}</div>
      <div class="au-str" id="auStr">${this.strength(f.pw)}</div>
      <label class="au-f" for="q"><span>คำถามกู้รหัสผ่าน</span><span class="au-in sel">${ic('help')}<select id="q" name="q">${SECRET_QS.map(q => `<option ${f.q === q ? 'selected' : ''}>${q}</option>`).join('')}<option value="*" ${f.q === '*' ? 'selected' : ''}>ตั้งคำถามเอง…</option></select></span></label>
      <div id="auQx" class="${f.q === '*' ? '' : 'hidden'}">${this.field('qx', 'คำถามของคุณ', 'edit', 'type="text" maxlength="150" placeholder="คำถามที่มีแต่คุณที่ตอบได้"')}</div>
      ${this.field('ans', 'คำตอบ', 'key', 'type="text" autocomplete="off" maxlength="100" placeholder="จำให้ได้ ใช้ตอนลืมรหัสผ่าน"', 'ไม่สนตัวพิมพ์เล็กใหญ่และช่องว่าง')}
      ${this.remember()}${sub('สร้างบัญชีและเข้าใช้งาน', this.info && !this.info.open)}</form>
      <p class="au-alt">มีบัญชีแล้ว? <button type="button" class="au-link" data-au="go" data-a="login">เข้าสู่ระบบ</button></p>`;
    if (v === 'forgot') return head('ลืมรหัสผ่าน', 'ใส่ไอดี แล้วตอบคำถามที่ตั้งไว้ตอนสมัคร') + `<form data-au-form="forgot" novalidate>
      ${this.field('login', 'ไอดี', 'user', 'type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ไอดีของคุณ"')}${sub('ถัดไป')}</form>
      ${/ผู้ดูแล/.test(this.err) ? line : ''}<p class="au-alt"><button type="button" class="au-link" data-au="go" data-a="login">กลับไปเข้าสู่ระบบ</button></p>`;
    if (v === 'answer') return head('ตอบคำถามกู้รหัส', `บัญชี <b>${esc(f.login)}</b>`) + `<form data-au-form="answer" novalidate><div class="au-q">${ic('help')}<b>${esc(f.question)}</b></div>
      ${this.field('ans', 'คำตอบ', 'key', 'type="text" autocomplete="off" placeholder="พิมพ์คำตอบ"')}${sub('ตรวจคำตอบ')}</form>
      ${this.err ? `<div class="au-help"><p>จำคำตอบไม่ได้? ให้ผู้ดูแลตั้งรหัสใหม่ให้</p>${line}</div>` : ''}<p class="au-alt"><button type="button" class="au-link" data-au="go" data-a="forgot">เปลี่ยนไอดี</button></p>`;
    if (v === 'found') return head('คำตอบถูกต้อง', f.found ? 'นี่คือรหัสผ่านเดิมของคุณ เข้าใช้ต่อหรือตั้งใหม่ได้เลย' : 'ตั้งรหัสผ่านใหม่เพื่อเข้าใช้งาน') + `
      ${f.found ? `<div class="au-pw"><small>รหัสผ่านของคุณ</small><code>${esc(f.found)}</code><button type="button" class="btn sm" data-au="copy">${ic('copy')} คัดลอก</button></div>
      <button type="button" class="btn primary au-go" data-au="use" ${this.busy ? 'disabled' : ''}>${this.busy ? `<i class="au-spin"></i>${esc(this.busy)}` : 'เข้าสู่ระบบด้วยรหัสนี้'}</button><div class="au-or"><span>หรือตั้งรหัสใหม่</span></div>` : ''}
      <form data-au-form="reset" novalidate>${this.field('pw', 'รหัสผ่านใหม่', 'lock', 'type="password" autocomplete="new-password" placeholder="อย่างน้อย 6 ตัว"')}${this.field('pw2', 'ยืนยันรหัสผ่านใหม่', 'lock', 'type="password" autocomplete="new-password"')}
      <button class="btn ${f.found ? '' : 'primary'} au-go" type="submit" ${this.busy ? 'disabled' : ''}>บันทึกรหัสใหม่และเข้าใช้งาน</button></form>`;
    const accts = (LS.get('nati.accts', []) || []).slice(0, 4);
    return head('เข้าสู่ระบบ', 'ข้อมูลของคุณแยกจากคนอื่น และตามไปทุกเครื่อง') + `
      ${accts.length ? `<div class="au-accts">${accts.map(a => `<button type="button" data-au="pick" data-a="${esc(a.login)}" class="${a.login === f.login ? 'on' : ''}">${avatar(a.name || a.login, 'sm')}<span>${esc(a.name || a.login)}</span></button>`).join('')}</div>` : ''}
      <form data-au-form="login" autocomplete="on" novalidate>
      ${this.field('login', 'ไอดี', 'user', 'type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ไอดีของคุณ"')}
      ${this.field('pw', 'รหัสผ่าน', 'lock', 'type="password" autocomplete="current-password" placeholder="รหัสผ่าน"')}
      <div class="au-row">${this.remember()}<button type="button" class="au-link" data-au="go" data-a="forgot">ลืมรหัสผ่าน?</button></div>${sub('เข้าสู่ระบบ')}</form>
      <div class="au-or"><span>ยังไม่มีบัญชี</span></div><button type="button" class="btn au-go" data-au="go" data-a="reg">สร้างบัญชีใหม่ ฟรี</button>`;
  },
  remember() { return `<label class="au-rem"><input type="checkbox" id="remember" ${this.f.remember ? 'checked' : ''}><span>จดจำฉันในเครื่องนี้<small>${this.f.remember ? 'เปิดครั้งหน้าไม่ต้องใส่รหัส' : 'เครื่องสาธารณะ: ล้างข้อมูลเมื่อปิดเบราว์เซอร์'}</small></span></label>`; },
  strength(p) { p = p || ''; if (!p) return ''; const n = (p.length >= 6) + (p.length >= 10) + (/[a-zก-๛]/i.test(p) && /\d/.test(p)) + (/[^a-z0-9ก-๛]/i.test(p) || p.length >= 14); return `<i class="s${n}"></i><span>${['สั้นเกินไป', 'พอใช้ได้', 'พอใช้ได้', 'ดี', 'แข็งแรงมาก'][p.length < 6 ? 0 : n]}</span>`; },
  paint(focus) {
    const feat = [['library', 'คลังคำบรรยายครบ 4 ขา', 'แยกวิชาให้เอง เช็กได้ว่าขาดครั้งไหน'], ['sparkles', 'สรุปและการ์ดทบทวน', 'ฟัง อ่าน จด และฝึกเขียนตอบในที่เดียว'], ['chat', 'ถาม-ตอบกับเพื่อนร่วมสมัย', 'กระดานคำถาม ประกาศล่าสุด และข้อความส่วนตัว']];
    $('#auth').innerHTML = `<div class="au-bg" aria-hidden="true"><i class="o1"></i><i class="o2"></i><i class="o3"></i><i class="gd"></i></div>
      <div class="au-wrap"><section class="au-side"><div class="au-brand"><img src="icons/logo-256.webp" alt="" width="52" height="52"><div><b>สรุปเนติบัณฑิต</b><small>คลังคำบรรยาย · 4 ขา</small></div></div>
        <h1>เตรียมสอบเนติฯ<br>อย่างเป็น<em>ระบบ</em></h1><p class="au-lead">พื้นที่อ่านหนังสือส่วนตัวของคุณ ทุกไฟล์ ทุกโน้ต ทุกความคืบหน้า อยู่ครบไม่ว่าจะเปิดจากเครื่องไหน</p>
        <ul class="au-feat">${feat.map(x => `<li><span>${ic(x[0])}</span><div><b>${x[1]}</b><small>${x[2]}</small></div></li>`).join('')}</ul></section>
      <section class="au-card v-${this.v}">${this.card()}</section></div>
      <footer class="au-foot"><button type="button" class="au-link" data-au="line">ติดต่อผู้ดูแล LINE: ${ADMIN_LINE}</button><span>v${esc(CLIENT_VERSION)}</span></footer>`;
    if (focus !== false) { const i = [...document.querySelectorAll('.au-card input:not([type=checkbox])')].find(x => !x.value && x.offsetParent); if (i && matchMedia('(pointer:fine)').matches) i.focus(); }
  },
  read() { document.querySelectorAll('.au-card input,.au-card select').forEach(i => { this.f[i.id] = i.type === 'checkbox' ? i.checked : i.value; }); this.f.login = String(this.f.login || '').trim().toLowerCase(); },
  go(v) { this.read(); this.v = v; this.err = ''; ['pw', 'pw2', 'ans'].forEach(k => { this.f[k] = ''; }); this.paint(); },
  fail(m, id) { this.busy = ''; this.err = m; this.paint(false); const i = id && $('#' + id); if (i) { i.closest('.au-in').classList.add('bad'); i.focus(); } else { const e = $('#auErr'); if (e) e.scrollIntoView({ block: 'nearest' }); } },
  async submit(kind) {
    if (this.busy) return; this.read(); const f = this.f; this.err = '';
    const bad = kind === 'reg' || kind === 'login' || kind === 'forgot' ? (!f.login ? ['กรุณาใส่ไอดี', 'login'] : kind === 'reg' && !LOGIN_RE.test(f.login) ? ['ไอดีใช้ได้เฉพาะ a-z 0-9 จุด ขีด ยาว 3–24 ตัว', 'login'] : null) : null;
    if (bad) return this.fail(...bad);
    if (kind === 'login' && !f.pw) return this.fail('กรุณาใส่รหัสผ่าน', 'pw');
    if (kind === 'reg' || kind === 'reset') { if (String(f.pw).length < 6) return this.fail('รหัสผ่านต้องยาวอย่างน้อย 6 ตัว', 'pw'); if (f.pw !== f.pw2) return this.fail('รหัสผ่านสองช่องไม่ตรงกัน', 'pw2'); }
    if (kind === 'reg' && f.q === '*' && String(f.qx).trim().length < 5) return this.fail('กรุณาพิมพ์คำถามของคุณ', 'qx');
    if ((kind === 'reg' || kind === 'answer') && String(f.ans).trim().length < 2) return this.fail('กรุณาใส่คำตอบ อย่างน้อย 2 ตัวอักษร', 'ans');
    this.busy = { reg: 'กำลังสร้างบัญชี…', login: 'กำลังเข้าสู่ระบบ…', forgot: 'กำลังค้นหา…', answer: 'กำลังตรวจ…', reset: 'กำลังบันทึก…' }[kind]; this.paint(false);
    try { await this[kind](); } catch (e) {
      const net = !e.rpc && !e.known, m = net ? 'เชื่อมต่อไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่' : e.message; if (net) console.warn(e);
      this.fail(m, { TAKEN: 'login', BAD_LOGIN: 'login', NOT_FOUND: 'login', NAME_TAKEN: 'name', BAD_NAME: 'name', BAD_PASSWORD: 'pw', BAD_ANSWER: 'ans' }[e.code]);
    }
  },
  call: (action, args) => Backend.post(CENTER_URL, { action, args: Object.assign({ device: deviceName() }, args) }),
  async ready() { if (CENTER_URL && !this.info) await (this.infoP || this.check()); return !!(this.info && this.info.on); },
  closed() { return Object.assign(new Error('ระบบยังไม่เปิดให้สมัคร กรุณาติดต่อผู้ดูแลทาง LINE: ' + ADMIN_LINE), { known: 1 }); },
  async login() {
    const f = this.f, [kdf, on] = await Promise.all([Kit.pw(f.login, f.pw), this.ready()]), auth = Kit.hex(await kdf('auth')); // คำนวณรหัสระหว่างรอเซิร์ฟเวอร์
    if (on) return this.enter(await this.call('acctLogin', { login: f.login, auth }), 'center');
    if (CENTER_URL && this.infoErr) throw new Error('offline');
    if (f.login !== ADMIN_LOGIN) throw this.closed();
    if (await Kit.sha(OWNER_HASH.salt + ':' + auth) !== OWNER_HASH.hash) throw Object.assign(new Error('รหัสผ่านไม่ถูกต้อง'), { known: 1, code: 'BAD_PASSWORD' });
    return this.enter({ account: { uid: 'admin', login: ADMIN_LOGIN, name: ADMIN_LOGIN, role: 'admin' } }, 'owner');
  },
  async reg() {
    if (!await this.ready()) { if (CENTER_URL && this.infoErr) throw new Error('offline'); throw this.closed(); }
    const f = this.f, { q, rk } = await Kit.question(f.q === '*' ? f.qx.trim() : f.q, f.ans), sec = await Kit.secret(f.login, f.pw, rk);
    return this.enter(await this.call('acctRegister', Object.assign({ login: f.login, name: String(f.name || '').trim(), uid: 'u' + Date.now().toString(36) + Kit.rand(4) }, sec, q)), 'center', true);
  },
  async forgot() {
    if (!await this.ready()) throw this.closed();
    const r = await this.call('acctQuestion', { login: this.f.login }); Object.assign(this.f, { question: r.question, ansSalt: r.ansSalt, ans: '' }); this.busy = ''; this.v = 'answer'; this.paint();
  },
  async answer() {
    const f = this.f, a = await Kit.ans(f.ansSalt, f.ans), r = await this.call('acctRecover', { login: f.login, ans: Kit.hex(await a('auth')) });
    f.reset = r.reset; f.rk = await a('rec'); f.found = ''; f.pw = f.pw2 = '';
    if (r.recover) { try { f.found = await Kit.open(f.rk, r.recover); } catch (e) { console.warn('เปิดรหัสเดิมไม่ได้ ให้ตั้งใหม่แทน'); } }
    this.busy = ''; this.v = 'found'; this.paint();
  },
  async reset() { const f = this.f; return this.enter(await this.call('acctReset', Object.assign({ login: f.login, reset: f.reset }, await Kit.secret(f.login, f.pw, f.rk))), 'center'); },
  /** เข้าใช้: จำบัญชี ผูกข้อมูลเดิมในเครื่อง (ถ้ามี) แล้วเปิดแอปใหม่ในพื้นที่ของบัญชีนี้ */
  async enter(r, mode, fresh) {
    if (this.wiping) await Promise.resolve(this.wiping).catch(() => {});
    const a = r.account, keep = this.f.remember !== false, ses = JSON.stringify({ mode, token: r.token || '', account: a, at: Date.now() });
    await this.claim(a, keep);
    if (keep) { LS.set('nati.accts', [{ uid: a.uid, login: a.login, name: a.name }].concat((LS.get('nati.accts', []) || []).filter(x => x.uid !== a.uid)).slice(0, 6)); LS.set('nati.temp', (LS.get('nati.temp', []) || []).filter(x => x !== a.uid)); localStorage.setItem('nati.auth', ses); }
    else { LS.set('nati.temp', [...new Set((LS.get('nati.temp', []) || []).concat(a.uid))]); sessionStorage.setItem('nati.auth', ses); }
    if (fresh) sessionStorage.setItem('nati.hello', '1');
    try { history.replaceState(null, '', location.pathname + location.search + (mode === 'owner' ? '#admin' : '#home')); } catch (e) { /* ignore */ }
    document.querySelector('.au-card').classList.add('ok'); location.reload(); return new Promise(() => {});
  },
  /** ข้อมูลที่ใช้ในเครื่องนี้ก่อนมีระบบบัญชี ให้เจ้าของรับไปเป็นของบัญชีตัวเองครั้งเดียว ไม่คัดลอก ไม่ลบ */
  async claim(a, keep) {
    if (!keep || LS.get('nati.claim', '')) return;
    const raw = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, own = Object.keys(localStorage).some(k => k.startsWith('nati.u.' + a.uid + '.'));
    const st = raw('nati.settings') || {}, db = raw('nati.localdb') || {}, n = { files: (db.Files || []).filter(x => !Number(x.deleted)).length, cards: Object.keys(raw('nati.cards') || {}).length, notes: Object.keys(raw('nati.notes') || {}).length, hl: Object.keys(raw('nati.hl') || {}).length };
    if (own) return;
    if (st.apiUrl) { if (a.role === 'admin') LS.set('nati.claim', a.uid); return; } // เคยเชื่อม Sheet ไว้ = เครื่องของผู้ดูแล
    const has = [[n.files, 'ไฟล์'], [n.cards, 'การ์ด'], [n.notes, 'โน้ต'], [n.hl, 'สรุปที่ไฮไลต์']].filter(x => x[0]);
    if (!has.length) return;
    if (await ask('นำข้อมูลเดิมในเครื่องนี้เข้าบัญชีไหม?', `เครื่องนี้มีข้อมูลที่ใช้ก่อนมีระบบบัญชี: ${has.map(x => x[0].toLocaleString() + ' ' + x[1]).join(' · ')}\nถ้าเป็นของคุณ ระบบจะย้ายขึ้นบัญชี ${a.login} ให้เอง ถ้าไม่ใช่ ข้อมูลจะอยู่ที่เดิมและไม่มีใครเห็น`, { ok: 'เป็นของฉัน นำเข้า', no: 'ไม่ใช่ของฉัน', icon: 'database' })) LS.set('nati.claim', a.uid);
  },
  line() {
    openModal(`<div class="dlg-icon">${ic('chat')}</div><h3>ติดต่อผู้ดูแลระบบ</h3><p class="muted" style="margin:0 0 14px">แจ้งไอดีของคุณ แล้วผู้ดูแลจะตั้งรหัสผ่านใหม่ให้</p>
      <div class="au-pw"><small>LINE ID</small><code>${ADMIN_LINE}</code><button type="button" class="btn sm" data-au="copyline">${ic('copy')} คัดลอก</button></div>
      <div class="modal-actions"><button class="btn" data-act="modal-close">ปิด</button><a class="btn line-btn" href="https://line.me/ti/p/~${ADMIN_LINE}" target="_blank" rel="noopener">${ic('external')} เปิด LINE</a></div>`);
  },
  async logout(all) {
    const pend = () => Sync.pendingCount() + (StudySync.due ? 1 : 0);
    openModal(`<div class="dlg-icon">${ic('logout')}</div><h3>${all ? 'ออกจากระบบทุกเครื่อง?' : 'ออกจากระบบ?'}</h3><p class="muted" style="margin:0 0 12px">ข้อมูลอยู่ใน Google Sheet ครบ เข้าใช้อีกครั้งได้ทุกเมื่อ</p>
      <label class="check"><input type="checkbox" id="loWipe"> ลบสำเนาข้อมูลของบัญชีนี้ออกจากเครื่องนี้ด้วย (เครื่องที่ใช้ร่วมกับคนอื่น)</label>
      <div class="modal-actions"><button class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" data-act="ask-ok">ออกจากระบบ</button></div>`);
    if (!await new Promise(r => { modalResolve = r; })) return;
    const wipe = $('#loWipe').checked, uid = SESSION.account.uid; setActivity('กำลังซิงค์ก่อนออก…'); Notes.flush();
    await Promise.race([Promise.allSettled([Sync.run(), StudySync.run()]), sleep(8000)]); setActivity('');
    if (Backend.mode === 'local' && wipe) { toast('ยังไม่ได้เชื่อม Google Sheet จึงลบข้อมูลในเครื่องไม่ได้ เพราะเป็นข้อมูลชุดเดียวที่มี', 'err'); return; }
    if (pend() && !await ask('ยังมีข้อมูลที่ซิงค์ไม่สำเร็จ', wipe ? 'ถ้าลบสำเนาตอนนี้ ส่วนที่ยังไม่ซิงค์จะหายถาวร' : 'ข้อมูลจะค้างอยู่ในเครื่องนี้ และซิงค์ให้เมื่อเข้าสู่ระบบครั้งหน้า', { danger: wipe, ok: 'ออกเลย' })) return;
    if (Backend.center) await Promise.race([Backend.acct('acctLogout', { all: !!all }).catch(() => {}), sleep(4000)]);
    sessionLost.done = true; LS.ro = true; LS.del('nati.auth'); try { sessionStorage.removeItem('nati.auth'); } catch (e) { /* ignore */ }
    if (wipe) { for (const d of [DataDB, FileDB]) if (d._db) { try { (await d._db).close(); } catch (e) { /* ignore */ } } await wipeAccount(uid); LS.set('nati.accts', (LS.get('nati.accts', []) || []).filter(x => x.uid !== uid)); }
    location.reload();
  }
};
document.addEventListener('submit', e => { const f = e.target.closest('[data-au-form]'); if (f) { e.preventDefault(); Auth.submit(f.dataset.auForm); } });
document.addEventListener('input', e => { if (e.target.id === 'pw' && $('#auStr')) $('#auStr').innerHTML = Auth.strength(e.target.value); const b = e.target.closest('.au-in.bad'); if (b) b.classList.remove('bad'); });
document.addEventListener('change', e => {
  if (e.target.id === 'q' && $('#auQx')) $('#auQx').classList.toggle('hidden', e.target.value !== '*');
  if (e.target.id === 'remember') { Auth.f.remember = e.target.checked; e.target.closest('.au-rem').outerHTML = Auth.remember(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-au]'); if (!b) return; const a = b.dataset.a;
  ({ go: () => Auth.go(a), line: () => Auth.line(), recheck: () => Auth.check(), copyline: () => copyText(ADMIN_LINE), copy: () => copyText(Auth.f.found),
    eye: () => { const i = $('#' + a); i.type = i.type === 'password' ? 'text' : 'password'; b.classList.toggle('on', i.type === 'text'); i.focus(); },
    pick: () => { Auth.read(); Auth.f.login = a; Auth.f.pw = ''; Auth.err = ''; Auth.paint(); },
    use: () => { Auth.f.pw = Auth.f.found; Auth.busy = 'กำลังเข้าสู่ระบบ…'; Auth.paint(false); Auth.login().catch(x => Auth.fail(x.message)); } })[b.dataset.au]();
});

/* ---------- ย้ายข้อมูลที่เคยเก็บในเครื่องขึ้น Google Sheet ของบัญชี (ครั้งเดียว ทำต่อได้ถ้าหลุดกลางทาง) ---------- */
const Migrate = {
  st: null,
  async run() {
    const db = Backend.center || Backend.mode === 'http' ? LS.get('nati.localdb', null) : null; if (!db || this.st) return;
    const files = (db.Files || []).filter(f => !Number(f.deleted) && !S.files.some(x => x.id === f.id)), sums = (db.Summaries || []).filter(x => !Number(x.deleted) && !S.summaries.some(y => y.id === x.id));
    const st = this.st = { n: 0, all: files.length + sums.length, fail: 0 }, now = Date.now();
    (db.Subjects || []).forEach(s => { const c = subj(s.id), ch = !c || EDITABLE.Subjects.some(k => s[k] !== undefined && String(s[k]) !== String(c[k] === undefined ? '' : c[k])); if (ch && !(Number(s.deleted) && !c)) Sync.queue('Subjects', Object.assign({}, s, { updatedAt: now })); });
    const step = () => setActivity(`กำลังย้ายข้อมูลเดิมเข้าบัญชี ${st.n}/${st.all}`), map = {};
    for (const f of files) {
      step();
      try {
        const rec = await FileDB.get('blobs', f.id).catch(() => null), text = await FileDB.get('blobs', 'txt:' + f.id).catch(() => null) || LS.get('nati.localtext.' + f.id, '') || f.excerpt || '';
        const blob = rec && rec.blob, txt = !blob; const meta = Object.assign({}, f, txt ? { fileName: String(f.fileName || f.title || 'ไฟล์').replace(/\.[^.]+$/, '') + '.txt', mimeType: 'text/plain' } : { mimeType: rec.type || f.mimeType });
        const r = await Backend.call('uploadFile', { newId: f.id, meta, base64: await fileToBase64(blob || new Blob([text || ' '], { type: 'text/plain' })), text });
        if (!S.files.some(x => x.id === r.file.id)) S.files.push(r.file);
      } catch (e) { if (e.code === 'DUPLICATE' && e.data) map[f.id] = e.data.id; else { st.fail++; console.warn('ย้ายไฟล์ไม่สำเร็จ', f.id, e); if (/^(?:QUOTA|STORE_FULL)$/.test(e.code)) { toast(e.message, 'err'); break; } } }
      st.n++;
    }
    for (const s of sums) {
      step();
      try { const r = await Backend.call('saveSummary', Object.assign({}, s, { newId: s.id, fileIds: String(s.fileIds || '').split(',').filter(Boolean).map(i => map[i] || i) })); if (!S.summaries.some(x => x.id === r.summary.id)) S.summaries.push(r.summary); } catch (e) { st.fail++; console.warn('ย้ายสรุปไม่สำเร็จ', s.id, e); }
      st.n++;
    }
    setActivity(''); this.st = null; invalidate(); saveCache(); render({ soft: true });
    if (st.fail) { toast(`ย้ายข้อมูลเดิมได้ ${st.all - st.fail}/${st.all} รายการ ที่เหลือจะลองใหม่ครั้งหน้า ข้อมูลยังอยู่ในเครื่องนี้`, 'err'); return; }
    await DataDB.put('kv', 'old-localdb', db); LS.del('nati.localdb'); // เก็บสำเนาไว้ใน IndexedDB
    if (st.all) toast(`ย้ายข้อมูลเดิม ${st.all} รายการเข้าบัญชีแล้ว`, 'ok');
  }
};

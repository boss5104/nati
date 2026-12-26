/* =====================================================================
 * ชุมชน: อัปเดตประกาศ · กระดานถาม-ตอบ · ข้อความส่วนตัว · เสนอแนะ · กระดิ่งแจ้งเตือน
 * ข้อมูลส่วนกลางอยู่ใน Google Sheet ของผู้ดูแล เครื่องนี้เก็บสำเนาไว้แสดงทันทีแล้วค่อยดึงของใหม่
 * ===================================================================== */
const NT_CATS = { exam: 'กำหนดการสอบ', result: 'ผลสอบ', schedule: 'ตารางบรรยาย', doc: 'เอกสาร / สมัคร', study: 'การศึกษา', other: 'อื่น ๆ' };
const NT_ICON = { exam: 'exam', result: 'checkCircle', schedule: 'calendar', doc: 'doc', study: 'book', other: 'megaphone' };
const BD_CATS = { civil: 'แพ่ง', criminal: 'อาญา', civpro: 'วิแพ่ง', crimpro: 'วิอาญา', exam: 'เตรียมสอบ', general: 'ทั่วไป', help: 'การใช้งานเว็บ' };
const bdColor = c => (LEG[c] || {}).color || (c === 'exam' ? 'var(--gold)' : c === 'help' ? 'var(--ok)' : 'var(--primary)');
const REACT = { like: ['👍', 'ถูกใจ'], love: ['❤️', 'รักเลย'], thanks: ['🙏', 'ขอบคุณ'], haha: ['😄', 'ขำ'], wow: ['😮', 'ว้าว'], sad: ['😢', 'เศร้า'] };
const STICKERS = { fight: ['💪', 'สู้ ๆ', '#e2593b'], pass: ['🎓', 'ผ่านแน่!', '#3b4fd8'], thanks: ['🙏', 'ขอบคุณมาก', '#0f8f7a'], got: ['💡', 'เข้าใจแล้ว', '#c98a10'], confuse: ['😵‍💫', 'งงมาก', '#7a5cf0'], correct: ['✅', 'ถูกต้อง!', '#17845a'], law: ['⚖️', 'ตามหลักกฎหมาย', '#1d2a6b'], read: ['📚', 'อ่านต่อ!', '#2f66d0'],
  sleep: ['😴', 'นอนก่อนนะ', '#5f6680'], coffee: ['☕', 'เติมกาแฟ', '#8a5a2b'], fire: ['🔥', 'ไฟแรง', '#d9480f'], party: ['🎉', 'ยินดีด้วย', '#be185d'], cry: ['😭', 'ร้องไห้แป๊บ', '#2b7fb8'], love: ['🫶', 'รักนะ', '#db2777'], think: ['🤔', 'ขอคิดก่อน', '#a16207'], wait: ['⏳', 'รอคำตอบอยู่', '#6d28d9'], hello: ['👋', 'สวัสดี', '#0e7490'], ok: ['👌', 'โอเค', '#15803d'] };
const IDEA_K = { feature: 'อยากได้เพิ่ม', improve: 'ปรับของเดิม', bug: 'แจ้งปัญหา', other: 'อื่น ๆ' };
const IDEA_ST = { new: ['รออ่าน', 'outline'], plan: ['อยู่ในแผน', 'info'], doing: ['กำลังทำ', 'warn'], done: ['ทำแล้ว', 'ok'], no: ['ยังไม่ทำ', ''] };
const stk = (id, cls) => { const s = STICKERS[id]; return s ? `<span class="stk ${cls || ''}" style="--c:${s[2]}" role="img" aria-label="สติกเกอร์ ${s[1]}"><i>${s[0]}</i><b>${s[1]}</b></span>` : ''; };
const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const thDate = (iso, short) => { const m = String(iso || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${Number(m[3])} ${(short ? TH_MON : TH_MONTHS)[m[2] - 1]} ${Number(m[1]) + 543}` : '-'; };
const isoOf = (y, m, d) => { y = Number(y); if (y < 100) y += 2500; if (y > 2400) y -= 543; const t = new Date(Date.UTC(y, m, d)); return y > 1990 && y < 2100 && t.getUTCMonth() === m && t.getUTCDate() === Number(d) ? t.toISOString().slice(0, 10) : ''; };

/** หาวันที่ประกาศจากข้อความในไฟล์: ให้ "ประกาศ/สั่ง ณ วันที่" มาก่อนวันที่อื่นซึ่งมักเป็นวันสอบ */
function findNoticeDate(text) {
  const t = thaiDigits(text).replace(/[ \u00a0]+/g, ' '), mon = TH_MONTHS.map((x, i) => x + '|' + TH_MON[i].replace(/\./g, '\\.?\\s?')).join('|'), re = new RegExp(`(ณ\\s*วันที่\\s*|วันที่\\s*)?(\\d{1,2})\\s*(?:เดือน\\s*)?(${mon})\\s*(?:พ\\.?\\s?ศ\\.?\\s?|พุทธศักราช\\s*)?(\\d{4}|\\d{2})(?!\\d)`, 'g'), all = [];
  for (let m; (m = re.exec(t));) { const k = m[3].replace(/\s/g, ''), i = TH_MONTHS.findIndex((x, n) => x === k || TH_MON[n].replace(/\./g, '') === k.replace(/\./g, '')), iso = i < 0 ? '' : isoOf(m[4], i, m[2]); if (iso) all.push({ iso, at: /^ณ/.test(m[1] || '') }); }
  const sign = all.filter(x => x.at).pop(); if (sign) return sign.iso;
  const past = all.map(x => x.iso).filter(x => x <= new Date().toISOString().slice(0, 10)).sort(); return past.pop() || '';
}
function findNoticeTitle(text) {
  const m = String(text || '').slice(0, 4000).match(/เรื่อง\s*[:：]?\s*([^\n]+(?:\n(?!\s*(?:[-–_—=*.]{3,}|ด้วย|ตาม|เพื่อ|อาศัย|เนื่อง|ประกาศ|ณ|\n))[^\n]+){0,2})/); if (!m) return '';
  return m[1].replace(/[-–_—=*.]{3,}.*$/s, '').replace(/\s+/g, ' ').trim().slice(0, 220);
}
/** เทียบว่าประกาศสองอันเป็นเรื่องเดียวกันไหม: ตัวเลข (ภาค สมัย ปี) ต้องตรงกัน แล้วดูความเหมือนของข้อความ */
function topicSim(a, b) {
  const cut = s => thaiDigits(String(s || '')).toLowerCase().replace(/ฉบับ(?:ที่)?\s*\d+|\(?\s*(?:แก้ไข|เพิ่มเติม|ฉบับแก้ไข|เลื่อน|เปลี่ยนแปลง|ปรับปรุง|ครั้งที่\s*\d+)[^)\s]*\s*\)?|สำนักอบรมศึกษากฎหมาย(?:แห่งเนติบัณฑิตยสภา)?|เนติบัณฑิตยสภา|ประกาศ|เรื่อง/g, ' ');
  const x = cut(a), y = cut(b), nums = s => { const o = {}; for (const m of s.matchAll(/(ภาค(?:เรียน)?(?:ที่)?|สมัย(?:ที่)?|พ\.?ศ\.?|ปีการศึกษา|กลุ่ม)\s*(\d+)/g)) o[m[1].replace(/ที่|เรียน|\./g, '')] = m[2]; return o; };
  const p = nums(x), q = nums(y); if (Object.keys(p).some(k => q[k] && q[k] !== p[k])) return 0;
  const gram = s => { s = s.replace(/[\s().,/:"'“”\-–]/g, ''); const g = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.substr(i, 2); g.set(k, (g.get(k) || 0) + 1); } return g; };
  const g = gram(x), h = gram(y); let hit = 0, n = 0; g.forEach((v, k) => { hit += Math.min(v, h.get(k) || 0); n += v; }); h.forEach(v => { n += v; }); return n ? 2 * hit / n : 0;
}
/** จัดประกาศเป็นเรื่อง: ฉบับที่วันที่ประกาศใหม่ที่สุดคือฉบับล่าสุดของเรื่องนั้น */
function noticeTopics(items) {
  const m = new Map(); items.forEach(n => { if (!m.has(n.topic)) m.set(n.topic, []); m.get(n.topic).push(n); });
  return [...m.values()].map(l => { l.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt); return { id: l[0].topic, last: l[0], items: l }; }).sort((a, b) => b.last.date.localeCompare(a.last.date) || b.last.createdAt - a.last.createdAt);
}

/** ข้อความผู้ใช้ → HTML: ตัดอักขระพิเศษทั้งหมดก่อน แล้วทำลิงก์และขึ้นบรรทัดใหม่ */
const rich = t => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]”"']/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u.length > 60 ? u.slice(0, 57) + '…' : u}</a>`).replace(/\n/g, '<br>');
const who = (by, cls) => { by = by || {}; const n = `${avatar(by.anon ? '?' : by.name, cls)}<span class="wh-n">${esc(by.name)}${by.role === 'admin' ? `<em class="wh-ad">ผู้ดูแล</em>` : ''}</span>`; return by.uid ? `<button type="button" class="who" data-cm="user" data-a="${esc(by.uid)}" title="ดูข้อมูลของ ${esc(by.name)}">${n}</button>` : `<span class="who">${n}${by.real ? `<button type="button" class="wh-real" data-cm="user" data-a="${esc(by.real.uid || '')}" title="เห็นเฉพาะผู้ดูแล">${esc(by.real.name)}</button>` : ''}</span>`; };

const CM = {
  pulse: LS.get('nati.pulse', null) || { rev: {}, notices: 0, unread: 0, dm: 0, items: [] }, cfg: {}, users: null, storage: LS.get('nati.stor', null),
  d: {}, busy: {}, err: {}, last: 0, drafts: {}, react: '', bd: { q: '', cat: '', sort: 'new' }, nt: { q: '', cat: '' }, ch: { q: '', found: null },
  on: () => Backend.center,
  views: new Set(['notices', 'notice', 'board', 'post', 'boardsum', 'chat', 'ideas', 'account', 'admin']),
  unread() { return this.on() ? (this.pulse.notices || 0) + (this.pulse.unread || 0) + (this.pulse.dm || 0) + this.fresh().length + (this.storageLevel() ? 1 : 0) : 0; },
  fresh() { return isAdmin() && this.users ? this.users.fresh || [] : []; },
  storageLevel() { const s = isAdmin() && this.storage; return s ? Math.max(s.level || 0, s.down ? 1 : 0) : 0; },
  /** ถามเซิร์ฟเวอร์สั้น ๆ ว่ามีอะไรใหม่ ถ้าเลขรุ่นเปลี่ยนจึงค่อยดึงเนื้อหา */
  touch(args) {
    if (!this.on() || forcing) return Promise.resolve(); if (this.t && !args) return this.t; this.last = Date.now();
    const p = Backend.acct('acctTouch', Object.assign({ since: LS.get('nati.usersSeen', 0) || SESSION.at || 0 }, args)).then(r => {
      SESSION.account = r.account; saveSession(); this.cfg = { open: r.open, maint: r.maint, notice: r.notice, ai: r.ai };
      const old = this.fresh().map(u => u.uid); if (r.users) this.users = r.users;
      this.fresh().filter(u => !old.includes(u.uid) && this.told !== undefined).forEach(u => toast(`มีผู้สมัครใหม่: ${u.name} (${u.login})`, 'ok')); this.told = 1;
      if (r.storage) { this.storage = r.storage; LS.set('nati.stor', r.storage); }
      if (r.forceToken) checkVersion({ forceToken: r.forceToken, apiVersion: REQUIRED_API });
      this.setPulse(r.comm); return r;
    }).finally(() => { if (this.t === p) this.t = null; });
    this.t = p; return p;
  },
  setPulse(c) {
    if (!c) return; const n = this.unread(), was = this.pulse; this.pulse = c; LS.set('nati.pulse', c);
    if (this.booted && c.dm > (was.dm || 0) && S.route.name !== 'chat') { const x = c.items.find(i => i.kind === 'dm' && !i.read); if (x) toast(`ข้อความใหม่จาก ${x.who}: ${clip(x.text, 50)}`); }
    this.booted = 1; this.badges(n !== this.unread()); this.refresh();
  },
  badges(bump) { const n = this.unread(), b = $('#bellN'); if (b) { b.textContent = n > 99 ? '99+' : n; b.classList.toggle('hidden', !n); if (bump && n) { const w = $('#btnBell'); w.classList.remove('ring'); void w.offsetWidth; w.classList.add('ring'); } } renderSidebar(); renderBottomNav(); if (!$('#bellMenu').classList.contains('hidden')) this.bell(); },
  /** ดึงเนื้อหาของหน้าที่เปิดอยู่เมื่อรุ่นบนเซิร์ฟเวอร์ใหม่กว่า */
  refresh() {
    const r = S.route, rev = this.pulse.rev || {}, old = (k, v) => !this.d[k] || String(this.d[k].rev) !== String(v);
    if (/^notices?$/.test(r.name) && old('notices', rev.n)) this.load('notices'); if (/^(?:board|post|boardsum)$/.test(r.name) && old('posts', rev.b)) this.load('posts');
    if (r.name === 'home') { if (old('notices', rev.n)) this.load('notices'); if (old('posts', rev.b)) this.load('posts'); }
    if (r.name === 'chat') { if (old('rooms', rev.d)) this.load('rooms'); if (r.a && old('dm:' + r.a, rev.d)) this.loadDm(r.a); }
    if (r.name === 'ideas' && old('ideas', rev.d)) this.load('ideas');
  },
  ACT: { notices: 'commNotices', posts: 'commPosts', rooms: 'commRooms', ideas: 'commIdeas' },
  async load(k) {
    if (!this.on() || this.busy[k]) return this.busy[k]; const rev = this.pulse.rev || {};
    this.busy[k] = Backend.acct(this.ACT[k]).then(r => { if (k === 'ideas') r.rev = rev.d; this.put(k, r); }, e => { this.err[k] = e.message || String(e); }).finally(() => { this.busy[k] = null; this.paint(); });
    if (!this.d[k]) this.paint(); return this.busy[k];
  },
  put(k, r) { this.err[k] = ''; this.d[k] = r; if (k === 'notices' || k === 'posts') DataDB.put('kv', 'cm:' + k, r).catch(() => {}); },
  async warm() { for (const k of ['notices', 'posts']) { const c = await DataDB.get('kv', 'cm:' + k).catch(() => null); if (c && !this.d[k]) this.d[k] = c; } if (this.views.has(S.route.name) || S.route.name === 'home') this.paint(); },
  loadDm(uid) { const k = 'dm:' + uid; if (this.busy[k]) return this.busy[k]; return (this.busy[k] = Backend.acct('commDms', { with: uid }).then(r => { this.d[k] = r; this.err[k] = ''; if (this.pulse.dm) this.touch({}); }, e => { this.err[k] = e.message; }).finally(() => { this.busy[k] = null; this.paint(); })); },
  /** เรียกหลังวาดหน้าใหม่ */
  enter() {
    const r = S.route; if (!this.on()) return; this.react = '';
    if (r.name === 'notices' || r.name === 'notice') { this.load('notices').then(() => { if (this.pulse.notices) this.act('commRead', { notices: Date.now() }).then(x => x && this.setPulse(x.comm)); }); }
    if (/^(?:board|post|boardsum)$/.test(r.name)) this.load('posts'); if (r.name === 'post' && (this.pulse.items || []).some(i => !i.read && i.ref === r.a)) this.act('commRead', { ref: r.a }).then(x => x && this.setPulse(x.comm));
    if (r.name === 'chat') { this.load('rooms'); if (r.a) this.loadDm(r.a); } if (r.name === 'ideas') { this.load('ideas'); const ids = (this.pulse.items || []).filter(i => /^idea/.test(i.kind) && !i.read).map(i => i.id); if (ids.length) this.act('commRead', { ids }).then(x => x && this.setPulse(x.comm)); }
    if (r.name === 'boardsum') this.digest(); if (r.name === 'admin') Admin.enter(r.a);
    this.paint();
  },
  /** ส่งคำสั่งพร้อมแจ้งข้อผิดพลาด คืน null ถ้าไม่สำเร็จ */
  async act(action, args, ok) { try { const r = await Backend.acct(action, args); if (ok) toast(ok, 'ok'); return r; } catch (e) { if (!sessionLost.done) toast(e.message || 'เชื่อมต่อไม่ได้', 'err'); return null; } },
  need(t, s) { return `${this.head(t, s)}<div class="card">${emptyBox('users', 'ส่วนนี้ใช้ร่วมกันทุกบัญชี จะเปิดเมื่อผู้ดูแลเปิดระบบบัญชีแล้ว', isAdmin() ? `<a class="btn primary" href="#admin" data-act="go" data-r="admin">${ic('shield')} ไปที่หน้าจัดการระบบ</a>` : '')}</div>`; },
  head: (t, s, act, eb) => `<div class="page-head"><div class="ph-main"><div class="eyebrow">${eb || 'ชุมชนผู้เรียนเนติฯ'}</div><h1>${t}</h1><p class="sub-title">${s}</p></div>${act ? `<div class="row">${act}</div>` : ''}</div>`,
  wait(k) { return this.err[k] ? `<div class="notice err">${ic('alert')}<div class="n-body">โหลดไม่สำเร็จ: ${esc(this.err[k])} <button class="link-btn" data-cm="reload" data-a="${k}" style="text-decoration:underline">ลองใหม่</button></div></div>` : `<div class="card"><div class="skeleton"><i style="width:60%"></i><i></i><i style="width:80%"></i><i style="width:45%"></i></div></div>`; },
  paint() {
    const f = { notices: 'pNotices', notice: 'pNotice', board: 'pBoard', post: 'pPost', boardsum: 'pSum', chat: 'pChat', ideas: 'pIdeas', home: 'pHome' }[S.route.name]; if (f && $('#cmBody')) { this[f]($('#cmBody')); this.hydrate(); }
  },

  /* ---- รูปและไฟล์แนบ: ดึงผ่านเซิร์ฟเวอร์ด้วยสิทธิ์ของบัญชี แล้วเก็บสำเนาในเครื่อง ---- */
  urls: new Map(),
  file(id) {
    if (this.urls.has(id)) return this.urls.get(id);
    const p = (async () => {
      let b = await DataDB.get('kv', 'cf:' + id).catch(() => null);
      if (!b) { const r = await Backend.acct('commFile', { id }); b = { name: r.name, mime: r.mime, at: Date.now(), blob: new Blob([Uint8Array.from(atob(r.base64), c => c.charCodeAt(0))], { type: r.mime }) }; DataDB.put('kv', 'cf:' + id, b).then(() => this.prune()).catch(() => {}); }
      return Object.assign({ url: URL.createObjectURL(b.blob) }, b);
    })(); p.catch(() => this.urls.delete(id)); this.urls.set(id, p); return p;
  },
  async prune() { const l = (await DataDB.entries('kv', 'cf:')).sort((a, b) => b[1].at - a[1].at); for (const [k] of l.slice(120)) await DataDB.del('kv', k); },
  hydrate() {
    if (!this.io) this.io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; this.io.unobserve(e.target); const el = e.target; this.file(el.dataset.cf).then(f => { el.src = f.url; el.classList.add('ok'); }, () => { el.classList.add('bad'); el.alt = 'เปิดรูปไม่ได้'; }); }), { rootMargin: '300px' });
    document.querySelectorAll('img[data-cf]:not([src])').forEach(i => this.io.observe(i));
  },
  imgs: l => l && l.length ? `<div class="cm-imgs n${Math.min(l.length, 3)}">${l.map(f => `<button type="button" data-cm="zoom" data-a="${f.id}" aria-label="ดูรูปขนาดเต็ม"><img data-cf="${f.id}" alt="รูปแนบ"></button>`).join('')}</div>` : '',
  /** ย่อรูปในเครื่องก่อนส่ง ประหยัดเน็ตและพื้นที่ Drive */
  async shrink(file, max, q) {
    if (!/^image\/(?:png|jpe?g|webp|heic|heif|bmp|avif)$/i.test(file.type)) return file;
    try {
      const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(bm.width, bm.height)); if (k === 1 && file.size < 400000 && /png|jpe?g|webp/i.test(file.type)) return file;
      const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); return b && (b.size < file.size || !/png|jpe?g|webp|gif/i.test(file.type)) ? new File([b], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch (e) { return file; }
  },
  async upload(file, kind) {
    const f = await this.shrink(file, kind === 'notice' ? 2600 : 1800, kind === 'notice' ? .9 : .84); if (f.size > 20 * 1048576) throw new Error('ไฟล์ใหญ่เกิน 20 MB: ' + file.name);
    return Backend.acct('commUpload', { kind, name: f.name, mimeType: f.type || (isPdf(f) ? 'application/pdf' : ''), hash: kind === 'notice' ? await Kit.sha(await f.arrayBuffer()) : '', base64: await fileToBase64(f) });
  },

  /* ---- กระดิ่ง ---- */
  bell() {
    const icn = { notice: 'megaphone', reply: 'chat', also: 'chat', best: 'star', react: 'heart', dm: 'mail', report: 'flag', idea: 'bulb', ideaReply: 'bulb' }, say = x => ({ notice: 'ประกาศใหม่', reply: `<b>${esc(x.who)}</b> ตอบคำถามของคุณ`, also: `<b>${esc(x.who)}</b> ตอบในกระทู้ที่คุณร่วมตอบ`, best: 'คำตอบของคุณถูกเลือกเป็นคำตอบที่ดีที่สุด', react: `<b>${esc(x.who)}</b> แสดงความรู้สึกต่อข้อความของคุณ`, dm: `ข้อความจาก <b>${esc(x.who)}</b>`, report: `<b>${esc(x.who)}</b> รายงานเนื้อหา`, idea: `<b>${esc(x.who)}</b> ส่งข้อเสนอแนะ`, ideaReply: 'ผู้ดูแลตอบข้อเสนอแนะของคุณ' }[x.kind] || '');
    const to = x => x.kind === 'notice' || (x.kind === 'report' && /^a/.test(x.ref)) ? ['notice', x.ref] : x.kind === 'dm' ? ['chat', x.ref] : /^idea/.test(x.kind) ? ['ideas', ''] : ['post', x.ref];
    const row = (i, t, s, at, r, a, isNew) => `<a class="bl-i ${isNew ? 'new' : ''}" href="${href(r, a)}" data-act="go" data-r="${r}" data-a="${esc(a || '')}"><span class="bl-ic">${ic(i)}</span><span class="bl-t"><span>${t}</span><small class="ellipsis">${esc(s)}</small></span><time>${at ? ago(at) : ''}</time></a>`;
    const p = this.pulse, st = this.storage, lv = this.storageLevel(); let h = '';
    if (lv) h += row('database', st.down && !st.level ? 'พื้นที่เสริมไม่ตอบ' : ['', 'พื้นที่ใกล้เต็ม', 'ควรเพิ่มพื้นที่เก็บข้อมูล', 'พื้นที่กำลังจะเต็ม'][st.level], `ใช้ไป ${fmtGB(st.used)} จาก ${fmtGB(st.limit)} (${st.pct}%)`, 0, 'admin', 'store', 1);
    this.fresh().slice().reverse().forEach(u => { h += row('user', `<b>${esc(u.name)}</b> สมัครใช้งานใหม่`, '@' + u.login, u.createdAt, 'admin', 'users', 1); });
    (p.items || []).slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 25).forEach(x => { const t = to(x); h += row(icn[x.kind] || 'bell', say(x) + (x.n > 1 && x.kind !== 'notice' ? ` <em>${x.n}</em>` : ''), x.text, x.createdAt, t[0], t[1], !x.read); });
    $('#bellMenu').innerHTML = `<div class="bl-h"><b>การแจ้งเตือน</b>${this.unread() ? `<button type="button" data-cm="readall">อ่านทั้งหมดแล้ว</button>` : ''}</div><div class="bl-l">${!this.on() ? emptyBox('bell', 'จะแสดงเมื่อเปิดระบบบัญชีแล้ว') : h || emptyBox('bell', 'ยังไม่มีการแจ้งเตือน')}</div>`;
  },
  me() {
    const a = SESSION.account, th = [['light', 'สว่าง', '#141846'], ['dark', 'มืด', '#0a0d1a'], ['sepia', 'ถนอมสายตา', '#f0e7d5'], ['slate', 'ฟ้าเทา', '#c3cedb'], ['auto', 'ตามระบบ', 'linear-gradient(90deg,#f4f5fb 50%,#121826 50%)']], cur = themeMode;
    $('#meMenu').innerHTML = `<div class="me-h">${avatar(a.name, 'lg')}<div><b class="ellipsis">${esc(a.name)}</b><small>@${esc(a.login)}${isAdmin() ? ' · ผู้ดูแลระบบ' : ''}</small></div></div>
      <button class="m-item" data-act="go" data-r="account"><span class="ic-box">${ic('user')}</span><span>บัญชีของฉัน<small>ชื่อ รหัสผ่าน คำถามกู้รหัส</small></span></button>
      ${isAdmin() ? `<button class="m-item" data-act="go" data-r="admin"><span class="ic-box">${ic('shield')}</span><span>จัดการระบบ<small>ผู้ใช้ พื้นที่ และการตั้งค่า</small></span></button>` : ''}
      <button class="m-item" data-act="go" data-r="ideas"><span class="ic-box">${ic('bulb')}</span><span>เสนอแนะ<small>อยากให้ทำอะไรเพิ่มเติม</small></span></button>
      <button class="m-item only-mobile-i" data-act="sync-now"><span class="ic-box">${ic('refresh')}</span><span>ซิงค์ข้อมูลตอนนี้<small>ดึงและส่งข้อมูลล่าสุด</small></span></button>
      <div class="me-th" role="group" aria-label="โหมดการแสดงผล">${th.map(t => `<button data-theme-opt="${t[0]}" class="${cur === t[0] ? 'active' : ''}" title="${t[1]}"><i style="background:${t[2]}"></i><span>${t[1]}</span></button>`).join('')}</div>
      <button class="m-item" data-cm="logout"><span class="ic-box">${ic('logout')}</span><span>ออกจากระบบ</span></button>`;
  },

  /* ---- ประกาศ ---- */
  pNotices(el) {
    const D = this.d.notices, F = this.nt; if (!D) { el.innerHTML = this.wait('notices'); return; }
    const all = noticeTopics(D.items), q = thaiDigits(F.q).toLowerCase().trim(), hit = all.filter(t => (!F.cat || t.last.cat === F.cat) && (!q || t.items.some(n => thaiDigits(n.title + ' ' + n.note + ' ' + thDate(n.date)).toLowerCase().includes(q))));
    const seen = this.seenN || (this.seenN = Number(LS.get('nati.ntSeen', 0)) || Date.now() - 3 * DAY); LS.set('nati.ntSeen', Date.now());
    const n = {}; all.forEach(t => { n[t.last.cat] = (n[t.last.cat] || 0) + 1; });
    el.innerHTML = `<div class="cm-bar"><div class="pills nt-c"><button class="pill ${F.cat ? '' : 'active'}" data-cm="nt-cat" data-a="">ทั้งหมด ${all.length}</button>${Object.keys(NT_CATS).filter(k => n[k]).map(k => `<button class="pill ${F.cat === k ? 'active' : ''}" data-cm="nt-cat" data-a="${k}">${NT_CATS[k]} ${n[k]}</button>`).join('')}</div></div>
      ${hit.length ? `<div class="card flush nt-t"><div class="nt-r nt-h"><span>วันที่ประกาศ</span><span>เรื่อง</span><span>หมวด</span><span>ฉบับ</span></div>${hit.map(t => { const l = t.last, d = thDate(l.date, 1).split(' '); return `<a class="nt-r" href="${href('notice', l.id)}" data-act="go" data-r="notice" data-a="${l.id}">
        <span class="nt-d"><b>${d[0]}</b><small>${d[1]} ${String(d[2]).slice(-2)}</small></span>
        <span class="nt-m"><b>${Math.max(l.createdAt, l.updatedAt) > seen && !l.mine ? '<i class="new-dot">ใหม่</i>' : ''}${esc(l.title)}</b><small>${t.items.length > 1 ? `<em class="nt-last">${ic('check')}ฉบับล่าสุดของเรื่องนี้</em> แทนฉบับวันที่ ${thDate(t.items[1].date, 1)}` : `อัปโหลดโดย ${esc(l.by.name)}`}</small></span>
        <span class="nt-k"><span class="badge outline">${NT_CATS[l.cat]}</span></span><span class="nt-v">${t.items.length > 1 ? `${t.items.length} ฉบับ` : '1'}${ic('chevron')}</span></a>`; }).join('')}</div>`
      : `<div class="card">${emptyBox('megaphone', all.length ? 'ไม่พบประกาศที่ตรงกับที่ค้นหา' : 'ยังไม่มีประกาศ เป็นคนแรกที่แบ่งปันได้เลย', all.length ? '' : `<button class="btn primary" data-cm="nt-new">${ic('upload')} เพิ่มประกาศ</button>`)}</div>`}`;
  },
  pNotice(el) {
    const D = this.d.notices, id = S.route.a; if (!D) { el.innerHTML = this.wait('notices'); return; }
    const t = noticeTopics(D.items).find(x => x.items.some(n => n.id === id)), n = t && t.items.find(x => x.id === id);
    if (!n) { el.innerHTML = `<div class="card">${emptyBox('megaphone', 'ไม่พบประกาศนี้ อาจถูกลบไปแล้ว')}</div>`; return; }
    const sig = id + ':' + n.updatedAt + ':' + t.items.map(x => x.id + x.date).join(); if (el.dataset.sig === sig) return; el.dataset.sig = sig;
    const last = t.last.id === n.id, many = t.items.length > 1;
    el.innerHTML = `<div class="nt-doc"><div class="card nt-info"><div class="row"><span class="badge info">${ic(NT_ICON[n.cat])}${NT_CATS[n.cat]}</span>${many ? last ? `<span class="badge ok">${ic('check')}ฉบับล่าสุด</span>` : '<span class="badge warn">ฉบับก่อนหน้า</span>' : ''}</div>
      <h1>${esc(n.title)}</h1><p class="nt-date">${ic('calendar')} ประกาศเมื่อ <b>${thDate(n.date)}</b></p>
      ${many ? last ? `<div class="notice nt-ok">${ic('checkCircle')}<div class="n-body">นี่คือ<b>ประกาศล่าสุด</b>ของเรื่องนี้ ใช้แทนฉบับก่อนหน้า ${t.items.length - 1} ฉบับ</div></div>` : `<div class="notice">${ic('alert')}<div class="n-body">มีประกาศใหม่กว่าในเรื่องเดียวกัน เมื่อ ${thDate(t.last.date)} <a href="${href('notice', t.last.id)}" data-act="go" data-r="notice" data-a="${t.last.id}">เปิดฉบับล่าสุด</a></div></div>` : ''}
      ${n.note ? `<p class="nt-note">${rich(n.note)}</p>` : ''}
      ${many ? `<div class="nt-tl">${t.items.map((x, i) => `<a href="${href('notice', x.id)}" data-act="go" data-r="notice" data-a="${x.id}" class="${x.id === n.id ? 'on' : ''}"><b>${thDate(x.date, 1)}</b><span class="ellipsis">${esc(x.title)}</span>${i ? '' : '<em>ล่าสุด</em>'}</a>`).join('')}</div>` : ''}
      <div class="nt-by">${who(n.by, 'sm')}<span class="small muted">อัปโหลด ${ago(n.createdAt)}</span></div>
      <div class="row nt-act">${n.mine || isAdmin() ? `<button class="btn sm" data-cm="nt-edit" data-a="${n.id}">${ic('edit')} แก้ไข</button><button class="btn sm danger" data-cm="nt-del" data-a="${n.id}">${ic('trash')} ลบ</button>` : `<button class="btn sm ghost" data-cm="report" data-a="${n.id}">${ic('flag')} แจ้งไม่ถูกต้อง</button>`}</div></div>
      <div class="nt-files">${n.files.map(f => `<figure data-nf="${f.id}" data-mime="${esc(f.mime)}"><figcaption><span class="ellipsis">${ic('doc')} ${esc(f.name)}</span><button class="btn sm" data-cm="nt-dl" data-a="${f.id}">${ic('download')} ดาวน์โหลด</button></figcaption><div class="nt-pg"><div class="skeleton"><i></i><i style="width:80%"></i><i style="width:65%"></i></div></div></figure>`).join('')}</div></div>`;
    n.files.forEach(f => this.showFile(f, el.querySelector(`[data-nf="${f.id}"] .nt-pg`)));
  },
  async showFile(f, box) {
    try {
      const x = await this.file(f.id); if (!box.isConnected) return;
      if (/^image\//.test(x.mime)) { box.innerHTML = `<img src="${x.url}" alt="${esc(f.name)}">`; return; }
      await loadLib('pdf'); const pdf = await openPdf(await x.blob.arrayBuffer()); if (!box.isConnected) return; box.innerHTML = ''; const w = box.clientWidth, dpr = Math.min(2, devicePixelRatio || 1);
      const io = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; io.unobserve(e.target); const pg = await pdf.getPage(Number(e.target.dataset.p)), v = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: w / v.width * dpr }), c = e.target; c.width = vp.width; c.height = vp.height; c.style.aspectRatio = ''; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; }), { rootMargin: '600px' });
      const v1 = (await pdf.getPage(1)).getViewport({ scale: 1 });
      for (let p = 1; p <= Math.min(pdf.numPages, 80); p++) { const c = document.createElement('canvas'); c.dataset.p = p; c.style.aspectRatio = v1.width + '/' + v1.height; box.appendChild(c); io.observe(c); }
    } catch (e) { box.innerHTML = `<p class="muted small">เปิดไฟล์ไม่สำเร็จ: ${esc(e.message || e)}</p>`; }
  },
  form: null,
  noticeForm(n) {
    const today = new Date().toISOString().slice(0, 10); this.form = { id: n ? n.id : '', files: n ? n.files.map(f => ({ id: f.id, name: f.name, ok: 1 })) : [], topicOf: n ? (noticeTopics(this.d.notices.items).find(t => t.id === n.topic).items.find(x => x.id !== n.id) || {}).id || '' : '', auto: !n };
    openModal(`<h3>${n ? 'แก้ไขประกาศ' : 'เพิ่มประกาศ'}</h3><p class="muted small" style="margin:0 0 14px">ทุกบัญชีจะเห็นประกาศนี้และได้รับแจ้งเตือน</p>
      <label class="dropzone slim nt-drop"><input type="file" id="ntFiles" class="hidden" multiple accept="image/*,application/pdf,.pdf"><span class="dz-ic">${ic('upload')}</span><b>เลือกภาพหรือ PDF ของประกาศ</b><span class="muted small">ระบบอ่านชื่อเรื่องและวันที่จาก PDF ให้ · ไม่เกิน 20 MB ต่อไฟล์</span></label><div id="ntList"></div>
      <div class="fm"><label for="ntTitle">ชื่อเรื่อง</label><input type="text" id="ntTitle" maxlength="250" value="${esc(n ? n.title : '')}" placeholder="เช่น กำหนดวันสอบข้อเขียน ภาค 1 สมัยที่ 79">
      <div class="fm-2"><div><label for="ntDate">วันที่ประกาศ <span class="muted" id="ntBE">${n ? thDate(n.date) : ''}</span></label><input type="date" id="ntDate" value="${n ? n.date : ''}" max="${today}"></div><div><label for="ntCat">หมวด</label><select id="ntCat">${Object.keys(NT_CATS).map(k => `<option value="${k}" ${n && n.cat === k ? 'selected' : ''}>${NT_CATS[k]}</option>`).join('')}</select></div></div>
      <label for="ntTopic">เป็นเรื่องเดียวกับประกาศเดิมไหม</label><select id="ntTopic"></select><p class="small" id="ntSay"></p>
      <label for="ntNote">คำอธิบายเพิ่มเติม (ไม่ใส่ก็ได้)</label><textarea id="ntNote" rows="2" maxlength="1000">${esc(n ? n.note : '')}</textarea></div>
      <div class="modal-actions"><button class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" id="ntSave" data-cm="nt-save">${ic('save')} ${n ? 'บันทึก' : 'เผยแพร่ประกาศ'}</button></div>`, { keep: true, wide: true });
    this.formList(); this.formTopic();
  },
  formList() { const F = this.form, el = $('#ntList'); if (!el) return; el.innerHTML = F.files.map((f, i) => `<div class="nt-f ${f.err ? 'bad' : ''}">${ic(f.err ? 'alert' : f.ok ? 'check' : 'refresh')}<span class="ellipsis">${esc(f.name)}</span><small>${f.err ? esc(f.err) : f.ok ? 'พร้อม' : 'กำลังอัปโหลด…'}</small><button type="button" class="btn sm icon ghost" data-cm="nt-rm" data-a="${i}" aria-label="เอาออก">${ic('x')}</button></div>`).join(''); const b = $('#ntSave'); if (b) b.disabled = F.files.some(f => !f.ok && !f.err); },
  formTopic() {
    const F = this.form, sel = $('#ntTopic'); if (!sel) return; const title = $('#ntTitle').value, date = $('#ntDate').value, T = noticeTopics(((this.d.notices || {}).items || []).filter(n => n.id !== F.id)), l = T.map(t => ({ t, s: title.trim().length > 5 ? topicSim(title, t.last.title) : 0 })).sort((a, b) => b.s - a.s);
    if (F.auto) F.topicOf = l[0] && l[0].s >= .62 ? l[0].t.last.id : '';
    sel.innerHTML = `<option value="">เรื่องใหม่</option>` + l.slice(0, 40).map(x => `<option value="${x.t.last.id}" ${F.topicOf && x.t.items.some(n => n.id === F.topicOf) ? 'selected' : ''}>${x.s >= .62 ? 'น่าจะตรงกัน: ' : ''}${esc(clip(x.t.last.title, 80))} (${thDate(x.t.last.date, 1)})</option>`).join('');
    const c = T.find(t => t.items.some(n => n.id === F.topicOf)), s = $('#ntSay'); $('#ntBE').textContent = date ? '= ' + thDate(date) : '';
    s.className = 'small ' + (c && date && date < c.last.date ? 'warn-t' : 'ok-t'); s.textContent = !c ? '' : !date ? 'ใส่วันที่ประกาศเพื่อดูว่าฉบับไหนใหม่กว่า' : date >= c.last.date ? `จะแสดงเป็น “ฉบับล่าสุดของเรื่องนี้” แทนฉบับวันที่ ${thDate(c.last.date)}` : `ฉบับนี้เก่ากว่าฉบับที่มีอยู่ (${thDate(c.last.date)}) จะเก็บเป็นฉบับก่อนหน้า`;
  },
  async formFiles(files) {
    const F = this.form;
    for (const file of files.slice(0, 20)) {
      const it = { name: file.name }; F.files.push(it); this.formList();
      if (isPdf(file)) readDocument(file).then(d => { if (this.form !== F || !$('#ntTitle')) return; const t = findNoticeTitle(d.text), dt = findNoticeDate(d.text); if (t && !$('#ntTitle').value) $('#ntTitle').value = t; if (dt && !$('#ntDate').value) $('#ntDate').value = dt; if (/ผลการสอบ|ผลสอบ|รายชื่อผู้สอบ/.test(d.text.slice(0, 1500))) $('#ntCat').value = 'result'; else if (/ตารางบรรยาย|ตารางการบรรยาย/.test(d.text.slice(0, 1500))) $('#ntCat').value = 'schedule'; this.formTopic(); if (t || dt) toast('อ่านชื่อเรื่องและวันที่จากไฟล์แล้ว กรุณาตรวจอีกครั้ง'); }).catch(e => console.warn('อ่านประกาศไม่ได้', e));
      try { const r = await this.upload(file, 'notice'); it.id = r.id; it.ok = 1; } catch (e) { it.err = e.message || 'อัปโหลดไม่สำเร็จ'; if (e.code === 'DUPLICATE') it.dup = (e.data || {}).id; }
      if (this.form === F) this.formList();
    }
  },

  /* ---- กระดาน ---- */
  ans: p => p.replies.length,
  pBoard(el) {
    const D = this.d.posts, F = this.bd; if (!D) { el.innerHTML = this.wait('posts'); return; }
    const q = thaiDigits(F.q).toLowerCase().trim(), all = D.items, cnt = {}; all.forEach(p => { cnt[p.cat] = (cnt[p.cat] || 0) + 1; });
    let l = all.filter(p => (!F.cat || p.cat === F.cat) && (!q || q.split(/\s+/).every(w => thaiDigits([p.title, p.body].concat(p.replies.map(r => r.body)).join(' ')).toLowerCase().includes(w))));
    if (F.sort === 'open') l = l.filter(p => !p.replies.length); if (F.sort === 'mine') l = l.filter(p => p.mine || p.replies.some(r => r.mine));
    if (F.sort === 'top') l = l.slice().sort((a, b) => b.pin - a.pin || (b.replies.length * 2 + this.sum(b)) - (a.replies.length * 2 + this.sum(a)));
    const n0 = all.filter(p => !p.replies.length).length, more = this.bdMax || 30;
    el.innerHTML = `<div class="cm-bar"><div class="seg">${[['new', 'ล่าสุด'], ['open', 'รอคำตอบ' + (n0 ? ' ' + n0 : '')], ['top', 'ยอดนิยม'], ['mine', 'ของฉัน']].map(x => `<button class="${F.sort === x[0] ? 'active' : ''}" data-cm="bd-sort" data-a="${x[0]}">${x[1]}</button>`).join('')}</div>
      <select id="bdCat" aria-label="หมวด"><option value="">ทุกหมวด</option>${Object.keys(BD_CATS).map(k => `<option value="${k}" ${F.cat === k ? 'selected' : ''}>${BD_CATS[k]}${cnt[k] ? ` (${cnt[k]})` : ''}</option>`).join('')}</select></div>
      ${l.length ? `<div class="card flush bd">${l.slice(0, more).map(p => { const best = p.replies.some(r => r.best), n = p.replies.length, rs = this.sum(p); return `<a class="bd-i" href="${href('post', p.id)}" data-act="go" data-r="post" data-a="${p.id}"><span class="bd-n ${best ? 'best' : n ? '' : 'zero'}"><b>${best ? ic('check') : n}</b><small>${best ? n + ' ตอบ' : 'ตอบ'}</small></span>
        <span class="bd-m"><b class="bd-t">${p.pin ? `<i class="bd-pin" title="ปักหมุด">${ic('bookmark')}</i>` : ''}${esc(p.title)}</b>${p.body ? `<span class="bd-x">${esc(p.body.slice(0, 220))}</span>` : ''}
        <span class="bd-f"><i class="bd-c" style="--c:${bdColor(p.cat)}">${BD_CATS[p.cat] || 'ทั่วไป'}</i><span>${esc(p.by.name)}</span><span>${n ? 'ตอบล่าสุด ' : ''}${ago(p.lastAt)}</span>${p.images.length ? ic('image') : ''}${rs ? `<span>${Object.keys(p.reacts).map(k => REACT[k][0]).join('')} ${rs}</span>` : ''}</span></span></a>`; }).join('')}</div>${l.length > more ? `<div class="cm-more"><button class="btn" data-cm="bd-more">ดูเพิ่มอีก ${Math.min(30, l.length - more)} กระทู้</button></div>` : ''}`
      : `<div class="card">${emptyBox('chat', all.length ? 'ไม่พบกระทู้ที่ตรงกับเงื่อนไข' : 'ยังไม่มีคำถาม เริ่มถามเป็นคนแรกได้เลย', `<button class="btn primary" data-cm="bd-new">${ic('edit')} ตั้งคำถาม</button>`)}</div>`}`;
  },
  sum: p => Object.values(p.reacts || {}).reduce((a, b) => a + b, 0),
  reacts(p, dm) {
    const tot = Object.keys(p.reacts); return `<div class="rx">${tot.map(k => `<button type="button" class="${p.my.includes(k) ? 'on' : ''}" data-cm="react" data-a="${p.id}" data-b="${k}" ${dm ? 'data-dm="1"' : ''} title="${REACT[k][1]}">${REACT[k][0]} ${p.reacts[k]}</button>`).join('')}<span class="rx-add"><button type="button" data-cm="rx-open" data-a="${p.id}" aria-label="แสดงความรู้สึก" title="แสดงความรู้สึก">${ic('smile')}${dm || tot.length ? '' : '<span>แสดงความรู้สึก</span>'}</button>${this.react === p.id ? `<span class="rx-p">${Object.keys(REACT).map(k => `<button type="button" data-cm="react" data-a="${p.id}" data-b="${k}" ${dm ? 'data-dm="1"' : ''} title="${REACT[k][1]}">${REACT[k][0]}</button>`).join('')}</span>` : ''}</span></div>`;
  },
  pPost(el) {
    const D = this.d.posts; if (!D) { el.innerHTML = this.wait('posts'); return; }
    const p = D.items.find(x => x.id === S.route.a), comp = $('#cmComp'); if (!p) { el.innerHTML = `<div class="card">${emptyBox('chat', 'ไม่พบกระทู้นี้ อาจถูกลบไปแล้ว', '<a class="btn" href="#board" data-act="go" data-r="board">กลับไปกระดาน</a>')}</div>`; comp.innerHTML = ''; return; }
    const own = p.mine || isAdmin(), rs = p.replies.slice().sort((a, b) => b.best - a.best || a.createdAt - b.createdAt);
    const tools = r => `<button type="button" class="btn sm icon ghost" data-cm="more" data-a="${r.id}" aria-label="ตัวเลือก">${ic('more')}</button>`, when = r => `<time title="${fmtTime(r.createdAt)}">${ago(r.createdAt)}${r.edited ? ' · แก้ไขแล้ว' : ''}</time>`;
    el.innerHTML = `<article class="card pt-q" style="--c:${bdColor(p.cat)}"><div class="pt-h">${who(p.by)}${when(p)}${tools(p)}</div><div class="row pt-b"><i class="bd-c">${BD_CATS[p.cat] || 'ทั่วไป'}</i>${p.pin ? `<span class="badge gold">${ic('bookmark')}ปักหมุด</span>` : ''}${p.closed ? `<span class="badge">${ic('lock')}ปิดรับคำตอบ</span>` : ''}</div>
      <h1>${esc(p.title)}</h1>${p.body ? `<div class="pt-t">${rich(p.body)}</div>` : ''}${this.imgs(p.images)}${p.sticker ? stk(p.sticker) : ''}${this.reacts(p)}</article>
      <div class="section-head"><h2>${rs.length ? rs.length + ' คำตอบ' : 'ยังไม่มีคำตอบ'}</h2>${own && rs.length && !rs.some(r => r.best) ? '<span class="muted">กดเลือกคำตอบที่ช่วยคุณได้มากที่สุด</span>' : ''}</div>
      <div class="pt-l">${rs.map(r => `<article class="card pt-a ${r.best ? 'best' : ''}" id="p-${r.id}">${r.best ? `<div class="pt-best">${ic('checkCircle')} คำตอบที่เจ้าของกระทู้เลือก</div>` : ''}<div class="pt-h">${who(r.by)}${r.op ? '<em class="wh-op">เจ้าของกระทู้</em>' : ''}${when(r)}${tools(r)}</div>${r.body ? `<div class="pt-t">${rich(r.body)}</div>` : ''}${this.imgs(r.images)}${r.sticker ? stk(r.sticker) : ''}<div class="pt-f">${this.reacts(r)}${own && !r.op ? `<button type="button" class="btn sm ${r.best ? 'on' : 'ghost'}" data-cm="best" data-a="${r.id}">${ic('check')} ${r.best ? 'เลือกแล้ว' : 'เลือกคำตอบนี้'}</button>` : ''}</div></article>`).join('')}</div>`;
    if (p.closed && !isAdmin()) comp.innerHTML = `<div class="card pt-c muted">${ic('lock')} กระทู้นี้ปิดรับคำตอบแล้ว</div>`; else if (!comp.firstChild) { comp.innerHTML = `<div class="card pt-c"><b class="pt-ct">ตอบคำถามนี้</b>${this.composer('post:' + p.id, 'พิมพ์คำตอบ อ้างอิงมาตราหรือฎีกาได้…', 'ส่งคำตอบ', 1)}</div>`; }
  },
  /** กล่องพิมพ์ใช้ร่วมกันทั้งกระดานและข้อความ ร่างที่พิมพ์ค้างไม่หายเมื่อเปลี่ยนหน้า */
  dr(k) { return this.drafts[k] || (this.drafts[k] = { body: '', images: [], sticker: '', mode: LS.get('nati.pmode', 'me'), alias: LS.get('nati.palias', '') }); },
  composer(k, ph, label, ident) {
    const d = this.dr(k); return `<div class="cp" data-cp="${esc(k)}"><textarea rows="${ident ? 3 : 1}" maxlength="${ident ? 8000 : 4000}" placeholder="${ph}" aria-label="${ph}">${esc(d.body)}</textarea><div class="cp-at">${this.cpAt(d)}</div><div class="cp-st hidden">${Object.keys(STICKERS).map(s => `<button type="button" data-cm="cp-pick" data-a="${s}">${stk(s, 'sm')}</button>`).join('')}</div>
      <div class="cp-b"><label class="btn sm icon ghost" title="แนบรูป">${ic('image')}<input type="file" accept="image/*" multiple class="hidden cp-file"></label><button type="button" class="btn sm icon ghost" data-cm="cp-st" title="สติกเกอร์" aria-label="สติกเกอร์">${ic('smile')}</button>${ident ? `<span class="cp-id">${this.ident(d)}</span>` : ''}<span class="spacer"></span><button type="button" class="btn sm primary" data-cm="cp-send">${ic('send')} ${label}</button></div></div>`;
  },
  ident: d => `<select class="cp-mode" aria-label="แสดงชื่อเป็น"><option value="me" ${d.mode === 'me' ? 'selected' : ''}>ชื่อ: ${esc(SESSION.account.name)}</option><option value="alias" ${d.mode === 'alias' ? 'selected' : ''}>ตั้งชื่ออื่น</option><option value="anon" ${d.mode === 'anon' ? 'selected' : ''}>ไม่แสดงชื่อ</option></select>${d.mode === 'alias' ? `<input type="text" class="cp-alias" maxlength="30" placeholder="ชื่อที่จะแสดง" value="${esc(d.alias)}">` : ''}`,
  cpAt: d => d.images.map((x, i) => `<span class="cp-i ${x.err ? 'bad' : x.id ? '' : 'wait'}"><img src="${x.url}" alt=""><button type="button" data-cm="cp-rm" data-a="${i}" aria-label="เอารูปออก">${ic('x')}</button></span>`).join('') + (d.sticker ? `<span class="cp-i s">${stk(d.sticker, 'sm')}<button type="button" data-cm="cp-rm" data-a="s" aria-label="เอาสติกเกอร์ออก">${ic('x')}</button></span>` : ''),
  cp(el) { const c = el.closest('.cp'), k = c.dataset.cp; return { c, k, d: this.dr(k) }; },
  cpFiles(c, k, files) {
    const d = this.dr(k); files.filter(f => /^image\//.test(f.type)).slice(0, 6 - d.images.length).forEach(f => { const x = { url: URL.createObjectURL(f) }; d.images.push(x); x.p = this.upload(f, /^dm:/.test(k) ? 'dm' : 'post').then(r => { x.id = r.id; }, e => { x.err = e.message; toast('แนบรูปไม่สำเร็จ: ' + e.message, 'err'); }).finally(() => { if (c.isConnected) c.querySelector('.cp-at').innerHTML = this.cpAt(d); }); }); c.querySelector('.cp-at').innerHTML = this.cpAt(d);
  },
  async cpSend(c, k, sticker) {
    const d = this.dr(k), btn = c.querySelector('[data-cm="cp-send"]'); if (btn.disabled) return; d.body = c.querySelector('textarea').value;
    if (!d.body.trim() && !d.images.length && !d.sticker && !sticker) { c.querySelector('textarea').focus(); return; }
    if (d.mode === 'alias' && !/^dm:/.test(k) && !String(d.alias).trim()) { toast('กรุณาใส่ชื่อที่จะแสดง', 'err'); return; }
    btn.disabled = true; await Promise.all(d.images.map(x => x.p)); const images = d.images.map(x => x.id).filter(Boolean), to = k.slice(k.indexOf(':') + 1), dm = /^dm:/.test(k);
    const r = dm ? await this.act('commDmSend', { to, body: sticker ? '' : d.body, images: sticker ? [] : images, sticker: sticker || d.sticker }) : await this.act('commPostSave', { parent: to, body: d.body, images, sticker: d.sticker, mode: d.mode, alias: d.alias }, 'ส่งคำตอบแล้ว');
    btn.disabled = false; if (!r) return;
    if (!sticker) { Object.assign(d, { body: '', images: [], sticker: '' }); const t = c.querySelector('textarea'); t.value = ''; t.style.height = ''; c.querySelector('.cp-at').innerHTML = ''; }
    if (dm) { this.d[k] = r; this.paint(); this.load('rooms'); c.querySelector('textarea').focus(); } else { this.put('posts', r); this.paint(); const l = $('.pt-l'); if (l && l.lastElementChild) l.lastElementChild.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  },
  ask(p) {
    const d = this.dr('new'), e = p || { title: d.title || '', body: d.body, cat: d.cat || this.bd.cat || 'general' }; this.edit = p ? p.id : '';
    openModal(`<h3>${p ? (p.parent ? 'แก้ไขคำตอบ' : 'แก้ไขคำถาม') : 'ตั้งคำถามใหม่'}</h3><div class="fm">
      ${p && p.parent ? '' : `<label for="aqT">หัวข้อคำถาม</label><input type="text" id="aqT" maxlength="160" value="${esc(e.title)}" placeholder="สรุปคำถามในหนึ่งบรรทัด"><div id="aqSame"></div><label>หมวด</label><div class="pills aq-c">${Object.keys(BD_CATS).map(k => `<button type="button" class="pill ${e.cat === k ? 'active' : ''}" data-cm="aq-cat" data-a="${k}">${BD_CATS[k]}</button>`).join('')}</div>`}
      ${p ? `<label for="aqB">รายละเอียด</label><textarea id="aqB" rows="6" maxlength="8000">${esc(e.body)}</textarea>` : `<label>รายละเอียด (ไม่ใส่ก็ได้)</label>${this.composer('new', 'เล่าข้อเท็จจริง หรือส่วนที่ยังไม่เข้าใจ…', 'โพสต์คำถาม', 1)}`}</div>
      ${p ? `<div class="modal-actions"><button class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" data-cm="aq-save">${ic('save')} บันทึก</button></div>` : `<p class="small muted aq-n">${ic('info')} เมื่อตั้งชื่ออื่นหรือไม่แสดงชื่อ ผู้ใช้คนอื่นจะไม่รู้ว่าเป็นคุณ แต่ผู้ดูแลระบบยังเห็นเพื่อดูแลความเรียบร้อย</p>`}`, { keep: true, wide: true }); this.aqCat = e.cat;
  },
  async askSend(c) {
    const d = this.dr('new'), title = $('#aqT').value.trim(), btn = c.querySelector('[data-cm="cp-send"]'); if (!title) { toast('กรุณาใส่หัวข้อคำถาม', 'err'); $('#aqT').focus(); return; } if (d.mode === 'alias' && !String(d.alias).trim()) { toast('กรุณาใส่ชื่อที่จะแสดง', 'err'); return; }
    btn.disabled = true; await Promise.all(d.images.map(x => x.p)); const r = await this.act('commPostSave', { title, body: c.querySelector('textarea').value, cat: this.aqCat, images: d.images.map(x => x.id).filter(Boolean), sticker: d.sticker, mode: d.mode, alias: d.alias }, 'โพสต์คำถามแล้ว'); btn.disabled = false;
    if (r) { delete this.drafts.new; this.put('posts', r); closeModal(); go('post', r.ref); }
  },
  find(id) { for (const p of (this.d.posts || { items: [] }).items) { if (p.id === id) return p; const r = p.replies.find(x => x.id === id); if (r) return r; } return null; },
  menu(id) {
    const p = this.find(id); if (!p) return; const b = (a, i, t, cls) => `<button type="button" class="m-item ${cls || ''}" data-cm="${a}" data-a="${id}"><span class="ic-box">${ic(i)}</span><span>${t}</span></button>`, ad = isAdmin();
    openModal(`<h3>ตัวเลือก</h3><div class="sheet">${p.mine || ad ? b('p-edit', 'edit', 'แก้ไขข้อความ') : ''}${!p.parent && ad ? b('p-pin', 'bookmark', p.pin ? 'เลิกปักหมุด' : 'ปักหมุดไว้บนสุด') : ''}${!p.parent && (p.mine || ad) ? b('p-close', 'lock', p.closed ? 'เปิดรับคำตอบอีกครั้ง' : 'ปิดรับคำตอบ') : ''}${b('p-copy', 'copy', 'คัดลอกข้อความ')}${p.mine ? '' : b('report', 'flag', 'รายงานผู้ดูแล')}${p.mine || ad ? b('p-del', 'trash', p.parent ? 'ลบคำตอบ' : 'ลบกระทู้และคำตอบทั้งหมด', 'del') : ''}</div>`);
  },
  /* ---- สรุปถาม-ตอบทั้งกระดาน ---- */
  async digest(run) { if (!this.on()) return; if (run) { this.dgBusy = 1; this.paint(); } const r = await this.act('commDigest', run ? { run: 1 } : {}); this.dgBusy = 0; if (r) this.dg = r; if (r && r.text) await ensureMd().catch(() => {}); this.paint(); },
  pSum(el) {
    const D = this.d.posts; if (!D) { el.innerHTML = this.wait('posts'); return; } const g = this.dg, by = {}; D.items.forEach(p => { (by[p.cat] = by[p.cat] || []).push(p); });
    const pick = p => p.replies.filter(r => r.body).sort((a, b) => b.best - a.best || this.sum(b) - this.sum(a) || b.body.length - a.body.length)[0], done = D.items.filter(pick), wait = D.items.filter(p => !pick(p));
    const ai = g && (g.text || g.can) ? `<div class="card sm-ai"><div class="card-head"><span class="card-ic">${ic('sparkles')}</span><h3>สรุปโดย AI</h3>${g.at ? `<span class="hint">${ago(g.at)}${g.stale ? ' · มีข้อความใหม่กว่านี้' : ''}</span>` : ''}</div>${g.text ? `<div class="md">${renderMarkdown(g.text)}</div>` : '<p class="muted">ให้ AI รวบรวมคำถามและคำตอบทั้งกระดานเป็นบทสรุปเดียว</p>'}${g.can && (g.stale || !g.text) ? `<button class="btn primary mt" data-cm="dg-run" ${this.dgBusy ? 'disabled' : ''}>${ic('sparkles')} ${this.dgBusy ? 'กำลังสรุป…' : g.text ? 'สรุปใหม่' : 'สรุปด้วย AI'}</button>` : ''}</div>` : '';
    el.innerHTML = `<div class="stats sm-s"><div class="stat"><div class="stat-ic">${ic('help')}</div><div><div class="stat-label">คำถาม</div><div class="stat-value">${D.items.length}</div></div></div><div class="stat"><div class="stat-ic">${ic('check')}</div><div><div class="stat-label">มีคำตอบแล้ว</div><div class="stat-value">${done.length}</div></div></div><div class="stat"><div class="stat-ic">${ic('clock')}</div><div><div class="stat-label">รอคำตอบ</div><div class="stat-value">${wait.length}</div></div></div></div>${ai}
      ${Object.keys(BD_CATS).filter(k => by[k] && by[k].some(pick)).map(k => `<div class="section-head"><h2><span class="leg-dot" style="background:${bdColor(k)}"></span>${BD_CATS[k]}</h2></div><div class="card flush">${by[k].filter(pick).map(p => { const a = pick(p); return `<div class="sm-q"><a href="${href('post', p.id)}" data-act="go" data-r="post" data-a="${p.id}">${esc(p.title)}</a><p>${a.best ? `<span class="badge ok">${ic('check')}คำตอบที่เลือก</span> ` : ''}${esc(clip(a.body.replace(/\s+/g, ' '), 320))}</p>${p.replies.length > 1 ? `<small class="muted">จากทั้งหมด ${p.replies.length} คำตอบ</small>` : ''}</div>`; }).join('')}</div>`).join('')}
      ${wait.length ? `<div class="section-head"><h2>ยังรอคำตอบ</h2><span class="muted">ช่วยเพื่อนตอบได้</span></div><div class="card flush">${wait.map(p => `<div class="sm-q"><a href="${href('post', p.id)}" data-act="go" data-r="post" data-a="${p.id}">${esc(p.title)}</a></div>`).join('')}</div>` : ''}${D.items.length ? '' : `<div class="card">${emptyBox('chat', 'ยังไม่มีคำถามบนกระดาน')}</div>`}`;
  },

  /* ---- ข้อความส่วนตัว ---- */
  pChat(el) {
    const uid = S.route.a, R = this.d.rooms, box = $('#chRooms'), F = this.ch; el.classList.toggle('open', !!uid);
    const row = (w, s, at, n) => `<a class="ch-r ${w.uid === uid ? 'on' : ''}" href="${href('chat', w.uid)}" data-act="go" data-r="chat" data-a="${w.uid}">${avatar(w.name)}<span class="ch-t"><b class="ellipsis">${esc(w.name)}</b><small class="ellipsis">${s}</small></span><span class="ch-m">${at ? `<time>${ago(at)}</time>` : ''}${n ? `<i>${n}</i>` : ''}</span></a>`;
    box.innerHTML = F.q.trim() ? F.found ? F.found.length ? F.found.map(u => row(u, '@' + esc(u.login), 0, 0)).join('') : `<p class="ch-e">ไม่พบผู้ใช้ชื่อ “${esc(F.q)}”</p>` : '<p class="ch-e">กำลังค้นหา…</p>' : !R ? '<div class="skeleton" style="padding:14px"><i></i><i style="width:70%"></i><i></i></div>' : R.rooms.length ? R.rooms.map(r => row(r.with, (r.mine ? 'คุณ: ' : '') + esc(r.last || ''), r.at, r.with.uid === uid ? 0 : r.unread)).join('') : '<p class="ch-e">ยังไม่มีบทสนทนา ค้นหาชื่อผู้ใช้ด้านบนเพื่อเริ่มคุย</p>';
    const rm = $('#chRoom'); if (!uid) { rm.innerHTML = `<div class="ch-0">${emptyBox('mail', 'เลือกบทสนทนา หรือค้นหาผู้ใช้เพื่อเริ่มคุย')}</div>`; rm.dataset.u = ''; return; }
    const D = this.d['dm:' + uid]; if (!D) { rm.innerHTML = this.err['dm:' + uid] ? `<p class="ch-e">${esc(this.err['dm:' + uid])}</p>` : '<div class="skeleton" style="padding:24px"><i style="width:50%"></i><i style="width:35%"></i><i style="width:60%"></i></div>'; rm.dataset.u = ''; return; }
    if (rm.dataset.u !== uid) { rm.dataset.u = uid; rm.innerHTML = `<div class="ch-h"><a class="btn sm icon ghost ch-back" href="#chat" data-act="go" data-r="chat" aria-label="กลับ">${ic('arrowLeft')}</a><span id="chWho"></span></div><div class="ch-l" id="chList"></div><div class="ch-c">${this.composer('dm:' + uid, 'พิมพ์ข้อความ…', 'ส่ง')}</div>`; }
    $('#chWho').innerHTML = (D.with.gone ? `<span class="who">${avatar('?')}<span class="wh-n">${esc(D.with.name)}</span></span>` : who(D.with)) + (D.active ? '<small class="ch-on">ใช้งานอยู่</small>' : '');
    const L = $('#chList'), end = L.scrollHeight - L.scrollTop - L.clientHeight < 80 || !L.dataset.n; let day = '';
    L.innerHTML = D.items.length ? D.items.map((m, i) => { const k = new Date(m.createdAt).toLocaleDateString('th-TH', { dateStyle: 'long' }), head = k !== day ? `<div class="ch-d">${(day = k)}</div>` : '', lastMine = m.mine && !D.items.slice(i + 1).some(x => x.mine); return `${head}<div class="ch-b ${m.mine ? 'me' : ''}"><div class="ch-w">${m.sticker ? stk(m.sticker) : ''}${m.body ? `<div class="ch-x">${rich(m.body)}</div>` : ''}${this.imgs(m.images)}${this.reacts(m, 1)}</div><small>${new Date(m.createdAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}${lastMine && m.readAt ? ' · อ่านแล้ว' : ''}${m.mine ? ` <button type="button" class="link-btn" data-cm="dm-del" data-a="${m.id}">ลบ</button>` : ''}</small></div>`; }).join('') : `<div class="ch-0"><p class="muted">เริ่มทักทาย ${esc(D.with.name)} ได้เลย</p></div>`;
    if (end || L.dataset.n !== String(D.items.length)) L.scrollTop = L.scrollHeight; L.dataset.n = D.items.length;
  },
  async search() { const q = this.ch.q.trim(), F = this.ch; if (!q) { F.found = null; this.paint(); return; } const r = await this.act('commUsers', { q }); if (F.q.trim() !== q) return; F.found = r || []; this.paint(); },
  async profile(uid) {
    if (!uid) return; const r = await this.act('commUser', { uid }); if (!r) return; const st = (n, t) => `<div><b>${n}</b><small>${t}</small></div>`;
    openModal(`<div class="pf">${avatar(r.name, 'xl')}<h3>${esc(r.name)}${r.role === 'admin' ? '<em class="wh-ad">ผู้ดูแล</em>' : ''}</h3><p class="muted">@${esc(r.login)}${r.active ? ' · <span class="ch-on">ใช้งานอยู่</span>' : ''}</p>${r.bio ? `<p class="pf-b">${esc(r.bio)}</p>` : ''}<div class="pf-s">${st(r.asks, 'คำถาม')}${st(r.answers, 'คำตอบ')}${st(r.best, 'ถูกเลือก')}${st(r.notices, 'ประกาศ')}</div><p class="small muted">เป็นสมาชิกตั้งแต่ ${new Date(r.createdAt).toLocaleDateString('th-TH', { dateStyle: 'long' })}</p></div>
      <div class="modal-actions">${r.me ? `<button class="btn primary" data-act="go" data-r="account">${ic('edit')} แก้ไขข้อมูลของฉัน</button>` : `<button class="btn ghost" data-cm="block" data-a="${r.uid}">${r.blocked ? 'เลิกบล็อก' : 'บล็อก'}</button><button class="btn primary" data-cm="chat" data-a="${r.uid}" ${r.dmOff ? 'disabled title="ปิดรับข้อความ"' : ''}>${ic('mail')} ${r.dmOff ? 'ปิดรับข้อความ' : 'ส่งข้อความ'}</button>`}</div>`);
  },

  /* ---- เสนอแนะ ---- */
  pIdeas(el) {
    const D = this.d.ideas; if (!D) { el.innerHTML = this.wait('ideas'); return; } const ad = isAdmin(), l = D.items.filter(i => !this.idF || i.status === this.idF);
    el.innerHTML = `<div class="section-head"><h2>${ad ? 'ข้อเสนอจากผู้ใช้ทั้งหมด' : 'ข้อเสนอของฉัน'}</h2><span class="muted">${D.items.length} รายการ</span></div>${D.items.length && ad ? `<div class="cm-bar"><div class="pills"><button class="pill ${this.idF ? '' : 'active'}" data-cm="id-f" data-a="">ทั้งหมด</button>${Object.keys(IDEA_ST).map(k => { const n = D.items.filter(i => i.status === k).length; return n ? `<button class="pill ${this.idF === k ? 'active' : ''}" data-cm="id-f" data-a="${k}">${IDEA_ST[k][0]} ${n}</button>` : ''; }).join('')}</div></div>` : ''}
      ${l.length ? l.map(i => `<article class="card id-i"><div class="row"><span class="badge ${(IDEA_ST[i.status] || IDEA_ST.new)[1]}">${(IDEA_ST[i.status] || IDEA_ST.new)[0]}</span><span class="small muted">${IDEA_K[i.kind]} · ${ago(i.createdAt)}</span><span class="spacer"></span>${ad ? who(i.by, 'sm') : ''}<button class="btn sm icon ghost danger" data-cm="id-del" data-a="${i.id}" aria-label="ลบ">${ic('trash')}</button></div><h3>${esc(i.title)}</h3>${i.body ? `<p>${rich(i.body)}</p>` : ''}${i.reply ? `<div class="id-re"><b>ผู้ดูแลตอบ</b>${rich(i.reply)}</div>` : ''}${ad ? `<div class="row id-ad"><select data-idst="${i.id}" aria-label="สถานะ">${Object.keys(IDEA_ST).map(k => `<option value="${k}" ${i.status === k ? 'selected' : ''}>${IDEA_ST[k][0]}</option>`).join('')}</select><button class="btn sm" data-cm="id-re" data-a="${i.id}">${ic('chat')} ${i.reply ? 'แก้คำตอบ' : 'ตอบกลับ'}</button></div>` : ''}</article>`).join('') : `<div class="card">${emptyBox('bulb', ad ? 'ยังไม่มีข้อเสนอ' : 'ยังไม่เคยส่งข้อเสนอ')}</div>`}`;
  },
  /* ---- หน้าแรก: สิ่งที่เกิดขึ้นล่าสุดในชุมชน ---- */
  pHome(el) {
    const N = this.d.notices, P = this.d.posts; if (!N && !P) { el.innerHTML = ''; return; } const t = N ? noticeTopics(N.items).slice(0, 4) : [], p = P ? P.items.slice(0, 4) : [];
    el.innerHTML = `<div class="grid c2 mt"><div class="card"><div class="card-head"><span class="card-ic">${ic('megaphone')}</span><h3>ประกาศล่าสุด</h3><a class="hint" href="#notices" data-act="go" data-r="notices">ดูทั้งหมด →</a></div>${t.length ? t.map(x => `<a class="hm-r" href="${href('notice', x.last.id)}" data-act="go" data-r="notice" data-a="${x.last.id}"><time>${thDate(x.last.date, 1)}</time><span class="ellipsis">${esc(x.last.title)}</span></a>`).join('') : '<p class="muted small" style="margin:0">ยังไม่มีประกาศที่แบ่งปันไว้</p>'}</div>
      <div class="card"><div class="card-head"><span class="card-ic">${ic('chat')}</span><h3>ถาม-ตอบล่าสุด</h3><a class="hint" href="#board" data-act="go" data-r="board">ไปที่กระดาน →</a></div>${p.length ? p.map(x => `<a class="hm-r" href="${href('post', x.id)}" data-act="go" data-r="post" data-a="${x.id}"><i class="bd-c" style="--c:${bdColor(x.cat)}">${BD_CATS[x.cat] || 'ทั่วไป'}</i><span class="ellipsis">${esc(x.title)}</span><small>${x.replies.length} ตอบ</small></a>`).join('') : '<p class="muted small" style="margin:0">ยังไม่มีคำถาม</p>'}</div></div>`;
  }
};
const fmtGB = b => { b = Number(b) || 0; return b >= 1073741824 ? (b / 1073741824).toFixed(b >= 10737418240 ? 1 : 2) + ' GB' : fmtSize(b); };
const searchBox = (id, v, ph) => `<label class="cm-q">${ic('search')}<input type="search" id="${id}" value="${esc(v)}" placeholder="${ph}" autocomplete="off"></label>`;

VIEWS.notices = () => !CM.on() ? CM.need('อัปเดตประกาศ', 'ประกาศของเนติบัณฑิตยสภาที่ผู้ใช้ช่วยกันแบ่งปัน') : CM.head('อัปเดตประกาศ', 'ประกาศของเนติบัณฑิตยสภาที่ทุกคนช่วยกันอัปโหลด เรื่องเดียวกันจะแสดงฉบับล่าสุดให้', `<button class="btn primary" data-cm="nt-new">${ic('upload')} เพิ่มประกาศ</button>`) + searchBox('ntQ', CM.nt.q, 'ค้นหาประกาศ เช่น วันสอบ ภาค 1') + '<div id="cmBody"></div>';
VIEWS.notice = () => !CM.on() ? CM.need('ประกาศ', '') : `<a class="btn sm ghost cm-back" href="#notices" data-act="go" data-r="notices">${ic('arrowLeft')} ประกาศทั้งหมด</a><div id="cmBody"></div>`;
VIEWS.board = () => !CM.on() ? CM.need('กระดานถาม-ตอบ', 'ถามและช่วยกันตอบกับผู้เรียนคนอื่น') : CM.head('กระดานถาม-ตอบ', 'ถามข้อสงสัย ช่วยกันตอบ เลือกไม่แสดงชื่อได้', `<a class="btn" href="#boardsum" data-act="go" data-r="boardsum">${ic('sparkles')} สรุปถาม-ตอบ</a><button class="btn primary" data-cm="bd-new">${ic('edit')} ตั้งคำถาม</button>`) + searchBox('bdQ', CM.bd.q, 'ค้นหาคำถามหรือคำตอบ') + '<div id="cmBody"></div>';
VIEWS.post = () => !CM.on() ? CM.need('กระทู้', '') : `<div class="pt"><a class="btn sm ghost cm-back" href="#board" data-act="go" data-r="board">${ic('arrowLeft')} กระดานถาม-ตอบ</a><div id="cmBody"></div><div id="cmComp"></div></div>`;
VIEWS.boardsum = () => !CM.on() ? CM.need('สรุปถาม-ตอบ', '') : `<a class="btn sm ghost cm-back" href="#board" data-act="go" data-r="board">${ic('arrowLeft')} กระดานถาม-ตอบ</a>` + CM.head('สรุปถาม-ตอบ', 'คำถามทั้งหมดพร้อมคำตอบที่ดีที่สุด จัดตามวิชา', `<button class="btn" data-act="print">${ic('printer')} พิมพ์</button>`) + '<div id="cmBody"></div>';
VIEWS.chat = () => !CM.on() ? CM.need('ข้อความส่วนตัว', 'คุยกับผู้ใช้คนอื่นแบบตัวต่อตัว') : `<div class="ch" id="cmBody"><aside class="ch-s"><h1>ข้อความ</h1>${searchBox('chQ', CM.ch.q, 'ค้นหาผู้ใช้จากชื่อ')}<div id="chRooms"></div></aside><section id="chRoom" data-u=""></section></div>`;
VIEWS.ideas = () => !CM.on() ? CM.need('เสนอแนะ', 'บอกผู้ดูแลว่าอยากให้ทำอะไรเพิ่ม') : CM.head('เสนอแนะ', isAdmin() ? 'สิ่งที่ผู้ใช้อยากให้ทำเพิ่ม ตั้งสถานะและตอบกลับได้' : 'อยากให้ทำอะไรเพิ่มเติม บอกผู้ดูแลได้โดยตรง มีเพียงผู้ดูแลที่เห็น', '', 'ถึงผู้ดูแลระบบ') + `<div class="card id-f"><div class="pills">${Object.keys(IDEA_K).map((k, i) => `<button type="button" class="pill ${i ? '' : 'active'}" data-cm="id-k" data-a="${k}">${IDEA_K[k]}</button>`).join('')}</div>
  <div class="fm"><input type="text" id="idT" maxlength="160" placeholder="อยากให้ทำอะไร เช่น เพิ่มโหมดอ่านออกเสียง" aria-label="หัวข้อ"><textarea id="idB" rows="3" maxlength="4000" placeholder="รายละเอียดเพิ่มเติม (ไม่ใส่ก็ได้)" aria-label="รายละเอียด"></textarea></div><div class="row"><span class="spacer"></span><button class="btn primary" data-cm="id-send">${ic('send')} ส่งข้อเสนอ</button></div></div><div id="cmBody"></div>`;

document.addEventListener('click', async e => {
  if (!e.target.closest('.bell-wrap')) $('#bellMenu').classList.add('hidden'); if (!e.target.closest('.me-wrap') || e.target.closest('#meMenu .m-item')) $('#meMenu').classList.add('hidden');
  if (e.target.closest('#bellMenu a')) $('#bellMenu').classList.add('hidden');
  if (CM.react && !e.target.closest('.rx-add')) { CM.react = ''; CM.paint(); }
  const el = e.target.closest('[data-cm]'); if (!el) return; const a = el.dataset.a, b = el.dataset.b, put = r => { if (r) { CM.put('posts', r); CM.paint(); } };
  switch (el.dataset.cm) {
    case 'reload': CM.err[a] = ''; CM.load(a); break;
    case 'logout': Auth.logout(); break; case 'logout-all': Auth.logout(true); break;
    case 'readall': { if (isAdmin()) { LS.set('nati.usersSeen', Date.now()); if (CM.users) CM.users.fresh = []; } const r = await CM.act('commRead', { all: 1, notices: Date.now() }); if (r) CM.setPulse(r.comm); break; }
    case 'user': CM.profile(a); break; case 'chat': closeModal(); go('chat', a); break;
    case 'block': { const r = await CM.act('commPrefs', { block: a }); if (r) { SESSION.account.prefs = r.prefs; saveSession(); toast((r.prefs.blocked || []).includes(a) ? 'บล็อกแล้ว บัญชีนี้ส่งข้อความหาคุณไม่ได้' : 'เลิกบล็อกแล้ว', 'ok'); closeModal(); } break; }
    case 'zoom': { const f = await CM.file(a).catch(() => null); if (f) openModal(`<img class="zoom" src="${f.url}" alt="รูปแนบ"><div class="modal-actions"><a class="btn" href="${f.url}" download="image">${ic('download')} บันทึกรูป</a><button class="btn primary" data-act="modal-close">ปิด</button></div>`, { wide: true }); break; }
    // ประกาศ
    case 'nt-cat': CM.nt.cat = a; CM.paint(); break; case 'nt-new': CM.noticeForm(); break;
    case 'nt-edit': CM.noticeForm(CM.d.notices.items.find(n => n.id === a)); break;
    case 'nt-rm': CM.form.files.splice(Number(a), 1); CM.formList(); break;
    case 'nt-del': if (await ask('ลบประกาศนี้?', 'ทุกบัญชีจะไม่เห็นประกาศและไฟล์นี้อีก', { danger: true, ok: 'ลบประกาศ' })) { const r = await CM.act('commNoticeDelete', { id: a }, 'ลบประกาศแล้ว'); if (r) { CM.put('notices', r); go('notices'); } } break;
    case 'nt-save': {
      const F = CM.form, title = $('#ntTitle').value.trim(), date = $('#ntDate').value, files = F.files.filter(f => f.ok).map(f => f.id); if (!files.length) { toast(F.files.some(f => f.dup) ? 'มีคนอัปโหลดไฟล์นี้ไว้แล้ว' : 'กรุณาแนบภาพหรือ PDF ของประกาศ', 'err'); return; } if (!title) { toast('กรุณาใส่ชื่อเรื่อง', 'err'); $('#ntTitle').focus(); return; } if (!date) { toast('กรุณาเลือกวันที่ประกาศ', 'err'); $('#ntDate').focus(); return; }
      el.disabled = true; const old = new Set(((CM.d.notices || {}).items || []).map(n => n.id)), r = await CM.act('commNoticeSave', { id: F.id, title, date, cat: $('#ntCat').value, note: $('#ntNote').value, topicOf: F.topicOf, files }, F.id ? 'บันทึกแล้ว' : 'เผยแพร่ประกาศแล้ว'); el.disabled = false;
      if (r) { CM.put('notices', r); closeModal(); const n = F.id ? { id: F.id } : r.items.find(x => x.mine && !old.has(x.id)); go('notice', n ? n.id : ''); } break;
    }
    case 'nt-dl': { const f = await CM.file(a).catch(x => { toast(x.message, 'err'); }); if (f) { const l = document.createElement('a'); l.href = f.url; l.download = f.name; document.body.appendChild(l); l.click(); l.remove(); } break; }
    // กระดาน
    case 'bd-new': CM.ask(); break; case 'bd-sort': CM.bd.sort = a; CM.bdMax = 30; CM.paint(); break; case 'bd-more': CM.bdMax = (CM.bdMax || 30) + 30; CM.paint(); break;
    case 'aq-cat': CM.aqCat = a; if (!CM.edit) CM.dr('new').cat = a; el.parentNode.querySelectorAll('.pill').forEach(x => x.classList.toggle('active', x === el)); break;
    case 'aq-save': { const p = CM.find(CM.edit); el.disabled = true; const r = await CM.act('commPostSave', { id: CM.edit, title: $('#aqT') ? $('#aqT').value : '', body: $('#aqB').value, cat: CM.aqCat || (p && p.cat) }, 'บันทึกแล้ว'); el.disabled = false; if (r) { closeModal(); put(r); } break; }
    case 'rx-open': CM.react = CM.react === a ? '' : a; CM.paint(); break;
    case 'react': {
      const dm = !!el.dataset.dm, k = 'dm:' + S.route.a, p = dm ? (CM.d[k] || { items: [] }).items.find(m => m.id === a) : CM.find(a); if (!p) return; CM.react = ''; const was = { reacts: Object.assign({}, p.reacts), my: p.my.slice() };
      p.my.forEach(x => { if (!--p.reacts[x]) delete p.reacts[x]; }); p.my = p.my.includes(b) ? [] : [b]; if (p.my.length) p.reacts[b] = (p.reacts[b] || 0) + 1; CM.paint(); // แสดงผลทันที แล้วค่อยยืนยันกับเซิร์ฟเวอร์
      const r = await CM.act('commReact', { id: a, e: b, dm: dm ? 1 : 0 }); Object.assign(p, r ? { reacts: r.reacts, my: r.my } : was); if (r && !dm && CM.d.posts) CM.d.posts.rev = r.rev; CM.paint(); break;
    }
    case 'best': put(await CM.act('commPostFlag', { id: a, flag: 'best' })); break;
    case 'more': CM.menu(a); break;
    case 'p-edit': CM.ask(CM.find(a)); break; case 'p-copy': closeModal(); copyText([CM.find(a).title, CM.find(a).body].filter(Boolean).join('\n\n')); break;
    case 'p-pin': closeModal(); put(await CM.act('commPostFlag', { id: a, flag: 'pin' })); break; case 'p-close': closeModal(); $('#cmComp').innerHTML = ''; put(await CM.act('commPostFlag', { id: a, flag: 'closed' })); break;
    case 'p-del': { const p = CM.find(a); if (!p) return; if (await ask(p.parent ? 'ลบคำตอบนี้?' : 'ลบกระทู้นี้?', p.parent ? '' : 'คำตอบทั้งหมดในกระทู้จะถูกลบด้วย', { danger: true, ok: 'ลบ' })) { const r = await CM.act('commPostDelete', { id: a }, 'ลบแล้ว'); if (r) { CM.put('posts', r); if (p.parent) CM.paint(); else go('board'); } } break; }
    case 'report': { closeModal(); if (await ask('แจ้งผู้ดูแล?', 'ผู้ดูแลจะเข้ามาตรวจสอบเนื้อหานี้', { ok: 'แจ้งผู้ดูแล', icon: 'flag' })) await CM.act('commReport', { id: a }, 'แจ้งผู้ดูแลแล้ว ขอบคุณครับ'); break; }
    case 'cp-st': { const s = CM.cp(el).c.querySelector('.cp-st'); s.classList.toggle('hidden'); break; }
    case 'cp-pick': { const { c, k, d } = CM.cp(el); c.querySelector('.cp-st').classList.add('hidden'); if (/^dm:/.test(k)) CM.cpSend(c, k, a); else { d.sticker = a; c.querySelector('.cp-at').innerHTML = CM.cpAt(d); } break; }
    case 'cp-rm': { const { c, d } = CM.cp(el); if (a === 's') d.sticker = ''; else d.images.splice(Number(a), 1); c.querySelector('.cp-at').innerHTML = CM.cpAt(d); break; }
    case 'cp-send': { const { c, k } = CM.cp(el); if (k === 'new') CM.askSend(c); else CM.cpSend(c, k); break; }
    case 'dg-run': CM.digest(true); break;
    case 'dm-del': if (await ask('ลบข้อความนี้?', 'อีกฝ่ายจะไม่เห็นข้อความนี้ด้วย', { danger: true, ok: 'ลบ' })) { const r = await CM.act('commDmDelete', { id: a, with: S.route.a }); if (r) { CM.d['dm:' + S.route.a] = r; CM.paint(); } } break;
    // เสนอแนะ
    case 'id-k': el.parentNode.querySelectorAll('.pill').forEach(x => x.classList.toggle('active', x === el)); break;
    case 'id-send': { const t = $('#idT').value.trim(); if (!t) { toast('กรุณาพิมพ์สิ่งที่อยากให้ทำ', 'err'); $('#idT').focus(); return; } el.disabled = true; const r = await CM.act('commIdeaSave', { title: t, body: $('#idB').value, kind: ($('.id-f .pill.active') || { dataset: {} }).dataset.a }, 'ส่งถึงผู้ดูแลแล้ว ขอบคุณครับ'); el.disabled = false; if (r) { $('#idT').value = $('#idB').value = ''; r.rev = (CM.pulse.rev || {}).d; CM.put('ideas', r); CM.paint(); } break; }
    case 'id-f': CM.idF = a; CM.paint(); break;
    case 'id-del': if (await ask('ลบข้อเสนอนี้?', '', { danger: true, ok: 'ลบ' })) { const r = await CM.act('commIdeaReply', { id: a, remove: 1 }); if (r) { CM.put('ideas', r); CM.paint(); } } break;
    case 'id-re': { const i = CM.d.ideas.items.find(x => x.id === a); openModal(`<h3>ตอบกลับ</h3><p class="muted small">${esc(i.title)}</p><textarea id="idRe" rows="4" maxlength="2000" style="width:100%">${esc(i.reply || '')}</textarea><div class="modal-actions"><button class="btn" data-act="modal-close">ยกเลิก</button><button class="btn primary" data-cm="id-ok" data-a="${a}">ส่งคำตอบ</button></div>`, { keep: true }); break; }
    case 'id-ok': { const r = await CM.act('commIdeaReply', { id: a, reply: $('#idRe').value }, 'ตอบกลับแล้ว'); if (r) { closeModal(); CM.put('ideas', r); CM.paint(); } break; }
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'ntFiles') { const f = [...t.files]; t.value = ''; CM.formFiles(f); } else if (t.id === 'ntDate') CM.formTopic();
  else if (t.id === 'ntTopic') { CM.form.topicOf = t.value; CM.form.auto = false; CM.formTopic(); } else if (t.id === 'bdCat') { CM.bd.cat = t.value; CM.paint(); }
  else if (t.classList.contains('cp-file')) { const { c, k } = CM.cp(t), f = [...t.files]; t.value = ''; CM.cpFiles(c, k, f); }
  else if (t.classList.contains('cp-mode')) { const { c, d } = CM.cp(t); d.mode = t.value; LS.set('nati.pmode', d.mode); c.querySelector('.cp-id').innerHTML = CM.ident(d); const i = c.querySelector('.cp-alias'); if (i) i.focus(); }
  else if (t.dataset.idst) { const r = await CM.act('commIdeaReply', { id: t.dataset.idst, status: t.value }, 'บันทึกสถานะแล้ว'); if (r) { CM.put('ideas', r); CM.paint(); } }
});
let cmWait = 0;
document.addEventListener('input', e => {
  const t = e.target, later = f => { clearTimeout(cmWait); cmWait = setTimeout(f, 180); };
  if (t.id === 'ntQ') { CM.nt.q = t.value; later(() => CM.paint()); } else if (t.id === 'bdQ') { CM.bd.q = t.value; later(() => CM.paint()); }
  else if (t.id === 'chQ') { CM.ch.q = t.value; CM.ch.found = null; clearTimeout(cmWait); cmWait = setTimeout(() => CM.search(), 350); CM.paint(); }
  else if (t.id === 'ntTitle') later(() => CM.formTopic());
  else if (t.id === 'aqT' && !CM.edit) { CM.dr('new').title = t.value; later(() => { const l = t.value.trim().length > 6 ? ((CM.d.posts || {}).items || []).map(p => [topicSim(t.value, p.title), p]).filter(x => x[0] > .55).sort((a, b) => b[0] - a[0]).slice(0, 3) : [], el = $('#aqSame'); if (el) el.innerHTML = l.length ? `<div class="aq-s"><b>มีคำถามคล้ายกันแล้ว</b>${l.map(x => `<a href="${href('post', x[1].id)}" data-act="go" data-r="post" data-a="${x[1].id}">${esc(x[1].title)} <small>${x[1].replies.length} ตอบ</small></a>`).join('')}</div>` : ''; }); }
  else if (t.classList.contains('cp-alias')) { CM.cp(t).d.alias = t.value; LS.set('nati.palias', t.value); }
  else if (t.closest('.cp') && t.tagName === 'TEXTAREA') { CM.cp(t).d.body = t.value; t.style.height = 'auto'; t.style.height = Math.min(260, t.scrollHeight + 2) + 'px'; }
});
document.addEventListener('paste', e => { const c = e.target.closest && e.target.closest('.cp'), f = c && [...(e.clipboardData || {}).files || []]; if (f && f.length) { e.preventDefault(); CM.cpFiles(c, c.dataset.cp, f); } });
document.addEventListener('keydown', e => { const c = e.target.closest && e.target.closest('.cp'); if (c && e.key === 'Enter' && !e.isComposing && (e.ctrlKey || e.metaKey || (/^dm:/.test(c.dataset.cp) && !e.shiftKey && matchMedia('(pointer:fine)').matches))) { e.preventDefault(); c.querySelector('[data-cm="cp-send"]').click(); } });
// ถามของใหม่ถี่เฉพาะหน้าที่กำลังคุย หน้าอื่นนาน ๆ ครั้ง เพื่อไม่ให้เซิร์ฟเวอร์ทำงานเกินจำเป็น
setInterval(() => { if (!CM.on() || document.hidden || navigator.onLine === false) return; const n = S.route.name, gap = n === 'chat' && S.route.a ? 7000 : /^(?:post|board|notices|ideas)$/.test(n) ? 20000 : 60000; if (Date.now() - CM.last > gap) CM.touch().catch(() => {}); }, 2000);

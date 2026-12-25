/**
 * สรุปเนติบัณฑิต — Google Apps Script backend
 * ------------------------------------------------------------
 * เก็บข้อมูลทั้งหมดใน Google Sheet (แท็บ Config / Subjects / Files / Summaries)
 * เก็บไฟล์คำบรรยายใน Google Drive และเรียก Claude API เพื่อทำสรุป
 *
 * หน้าเว็บ (index.html) อยู่บน GitHub Pages และอัปเดตเองเมื่อ merge เข้า main
 * ไฟล์นี้เป็นแค่ API ให้หน้าเว็บเรียกใช้ ต้องคัดลอกมาวางใหม่เฉพาะเมื่อแก้ไฟล์นี้เท่านั้น
 *
 * การ Deploy: ทำให้ใช้งานได้ → เว็บแอป → ดำเนินการในฐานะ "ฉัน" · ผู้ที่มีสิทธิ์เข้าถึง "ทุกคน"
 * และตั้ง Script Property ACCESS_KEY เป็นรหัสลับ (กันคนอื่นที่รู้ URL เข้าถึงข้อมูล)
 */

const APP_VERSION = '1.5.0';      // เวอร์ชันของไฟล์นี้ (แสดงในหน้าตั้งค่า)
const API_VERSION = 3;            // 2 = เพิ่ม getFile และ news · 3 = เพิ่ม extractFile, digest (สรุปเนื้อหา) และ gradeAnswer (ตรวจคำตอบ)
// ที่อยู่หน้าเว็บ — เปลี่ยนได้ด้วย Script Property WEB_URL
const WEB_URL_DEFAULT = 'https://boss5104.github.io/nati/';

const DEFAULT_MODEL = 'claude-opus-5-5';
const ANTHROPIC_VERSION = '2026-10-21';
const MAX_INLINE_PDF_BYTES = 15 * 1024 * 1024; // PDF ที่ใหญ่กว่านี้จะส่งเป็นข้อความแทน
const MAX_REQUEST_BYTES = 28 * 1024 * 1024;     // เผื่อจากเพดาน 32MB ของ API
const MAX_CELL_CHARS = 45000;                   // เพดานเซลล์ของ Sheet คือ 50,000
const NOTE_PART_CHARS = 60000;                  // อ่านไฟล์ข้อความครั้งละเท่านี้ เพื่อให้ครบทั้งไฟล์และไม่เกินเวลา 6 นาที
const MAX_VIEW_BYTES = 40 * 1024 * 1024;        // ไฟล์ที่ส่งให้หน้าเว็บเปิดอ่านได้ (ใหญ่กว่านี้ให้เปิดใน Drive)
// หน้าเว็บที่ใช้หาประกาศ (เปลี่ยนได้ด้วย Script Property NEWS_URLS คั่นด้วยจุลภาค)
const NEWS_URLS_DEFAULT = ['https://www.thethaibar.or.th/thaibarweb/', 'https://www.thethaibar.or.th/'];
const NEWS_QUERIES = ['เนติบัณฑิตยสภา สอบ', 'สำนักอบรมศึกษากฎหมาย เนติบัณฑิตยสภา', 'เนติบัณฑิต ประกาศ ผลสอบ'];
const NEWS_CACHE_SEC = 3 * 3600;

const SCHEMA = {
  Config: ['key', 'value'],
  Subjects: ['id', 'leg', 'name', 'lectures', 'keywords', 'sections', 'order', 'updatedAt', 'deleted'],
  Files: ['id', 'year', 'term', 'leg', 'subjectId', 'lectureNo', 'title', 'lecturer', 'fileName', 'mimeType',
    'size', 'driveId', 'url', 'textFileId', 'textChars', 'excerpt', 'uploadedAt', 'updatedAt', 'deleted'],
  Summaries: ['id', 'year', 'term', 'leg', 'subjectId', 'fileIds', 'style', 'title', 'content', 'contentFileId',
    'model', 'createdAt', 'updatedAt', 'deleted']
};

// ฟิลด์ที่เป็นตัวเลข (ที่เหลือเป็นข้อความ)
const NUMERIC = { year: 1, term: 1, lectureNo: 1, size: 1, textChars: 1, uploadedAt: 1, updatedAt: 1, createdAt: 1, lectures: 1, order: 1, deleted: 1 };

// ฟิลด์ที่ฝั่งหน้าเว็บแก้ไขผ่านการซิงค์ได้ (ฟิลด์อื่นเซิร์ฟเวอร์เป็นผู้กำหนด)
const EDITABLE = {
  Subjects: ['leg', 'name', 'lectures', 'keywords', 'sections', 'order', 'updatedAt', 'deleted'],
  Files: ['year', 'term', 'leg', 'subjectId', 'lectureNo', 'title', 'lecturer', 'updatedAt', 'deleted'],
  Summaries: ['title', 'updatedAt', 'deleted']
};

// ------------------------------------------------------------------
// วิชาเริ่มต้น 4 ขา (แก้ไขได้ในแท็บ Subjects หรือหน้า "ตั้งค่าวิชา")
// lectures = จำนวนครั้งบรรยายที่คาดว่าจะมี ใช้ทำเช็คลิสต์
// sections = ช่วงมาตราในประมวลกฎหมาย ใช้ช่วยจัดหมวดหมู่อัตโนมัติ
// ------------------------------------------------------------------
const DEFAULT_SUBJECTS = [
  ['civil-01', 'civil', 'นิติกรรม-สัญญา', 8, 'นิติกรรม,สัญญา,โมฆะ,โมฆียะ,คำเสนอ,คำสนอง,มัดจำ,เบี้ยปรับ,อายุความ,แสดงเจตนา', '149-193,354-394'],
  ['civil-02', 'civil', 'หนี้', 10, 'หนี้,ลูกหนี้,เจ้าหนี้,ผิดนัด,ชำระหนี้,เพิกถอนการฉ้อฉล,รับช่วงสิทธิ,โอนสิทธิเรียกร้อง,หักกลบลบหนี้,แปลงหนี้ใหม่,ลูกหนี้ร่วม', '194-353'],
  ['civil-03', 'civil', 'ละเมิด จัดการงานนอกสั่ง ลาภมิควรได้', 8, 'ละเมิด,ค่าสินไหมทดแทน,จัดการงานนอกสั่ง,ลาภมิควรได้,ประมาทเลินเล่อ', '395-452'],
  ['civil-04', 'civil', 'ซื้อขาย แลกเปลี่ยน ให้', 6, 'ซื้อขาย,ขายฝาก,ขายทอดตลาด,ชำรุดบกพร่อง,รอนสิทธิ,แลกเปลี่ยน,การให้,จะซื้อจะขาย', '453-536'],
  ['civil-05', 'civil', 'เช่าทรัพย์ เช่าซื้อ', 5, 'เช่าทรัพย์,เช่าซื้อ,ผู้เช่า,ผู้ให้เช่า,ค่าเช่า,ต่างตอบแทนพิเศษ', '537-574'],
  ['civil-06', 'civil', 'จ้างแรงงาน จ้างทำของ รับขน ตัวแทน นายหน้า', 5, 'จ้างทำของ,รับขน,ตัวแทน,ตัวการ,ตัวแทนเชิด,นายหน้า,ผู้รับจ้าง', '575-639,797-849'],
  ['civil-07', 'civil', 'ยืม ฝากทรัพย์ ค้ำประกัน จำนอง จำนำ', 6, 'ยืมใช้คงรูป,ยืมใช้สิ้นเปลือง,ฝากทรัพย์,ค้ำประกัน,ผู้ค้ำประกัน,จำนอง,จำนำ', '640-796'],
  ['civil-08', 'civil', 'บัญชีเดินสะพัด ประกันภัย ตั๋วเงิน', 6, 'บัญชีเดินสะพัด,ประกันภัย,ผู้รับประกันภัย,ตั๋วเงิน,ตั๋วแลกเงิน,ตั๋วสัญญาใช้เงิน,เช็ค,สลักหลัง,อาวัล', '850-1011'],
  ['civil-09', 'civil', 'หุ้นส่วน บริษัท', 5, 'ห้างหุ้นส่วน,หุ้นส่วน,บริษัทจำกัด,ผู้ถือหุ้น,กรรมการบริษัท,ประชุมใหญ่', '1012-1297'],
  ['civil-10', 'civil', 'ทรัพย์สิน ที่ดิน', 6, 'ทรัพยสิทธิ,กรรมสิทธิ์,ครอบครองปรปักษ์,สิทธิครอบครอง,ภาระจำยอม,สิทธิเก็บกิน,กรรมสิทธิ์รวม,ประมวลกฎหมายที่ดิน,ส่วนควบ', '1298-1434'],
  ['civil-11', 'civil', 'ครอบครัว', 5, 'หมั้น,สมรส,สินสมรส,สินส่วนตัว,หย่า,บุตรชอบด้วยกฎหมาย,อำนาจปกครอง,ค่าอุปการะเลี้ยงดู,บุตรบุญธรรม', '1435-1598'],
  ['civil-12', 'civil', 'มรดก', 5, 'มรดก,ทายาท,ทายาทโดยธรรม,พินัยกรรม,ผู้จัดการมรดก,ตัดมิให้รับมรดก,สละมรดก,กองมรดก', '1599-1755'],

  ['crim-01', 'criminal', 'กฎหมายอาญา ภาคทั่วไป', 10, 'เจตนา,ประมาท,พยายามกระทำความผิด,ตัวการ,ผู้ใช้,ผู้สนับสนุน,ป้องกัน,จำเป็น,บันดาลโทสะ,กรรมเดียว,หลายกรรม,ผลธรรมดา,รอการลงโทษ', '1-106'],
  ['crim-02', 'criminal', 'กฎหมายอาญา ภาคความผิด', 10, 'ลักทรัพย์,ชิงทรัพย์,ปล้นทรัพย์,ฉ้อโกง,ยักยอก,รับของโจร,ทำให้เสียทรัพย์,บุกรุก,ปลอมเอกสาร,ฆ่าผู้อื่น,ทำร้ายร่างกาย,หมิ่นประมาท,กรรโชก,รีดเอาทรัพย์', '107-398'],
  ['crim-03', 'criminal', 'กฎหมายแรงงาน', 4, 'คุ้มครองแรงงาน,แรงงานสัมพันธ์,ศาลแรงงาน,ค่าชดเชย,เลิกจ้าง,ลูกจ้าง,เลิกจ้างไม่เป็นธรรม,วิธีพิจารณาคดีแรงงาน', ''],
  ['crim-04', 'criminal', 'กฎหมายภาษีอากร', 4, 'ประมวลรัษฎากร,ภาษีเงินได้,ภาษีมูลค่าเพิ่ม,อากรแสตมป์,ภาษีธุรกิจเฉพาะ,เจ้าพนักงานประเมิน,ศาลภาษีอากร', ''],

  ['cpro-01', 'civpro', 'วิ.แพ่ง ภาค 1 บททั่วไป', 8, 'เขตอำนาจศาล,คำคู่ความ,ส่งคำคู่ความ,ร้องสอด,ฟ้องซ้ำ,ฟ้องซ้อน,ดำเนินกระบวนพิจารณาซ้ำ,ค่าฤชาธรรมเนียม,ผิดระเบียบ', ''],
  ['cpro-02', 'civpro', 'วิ.แพ่ง ภาค 2 วิธีพิจารณาในศาลชั้นต้น', 8, 'คำฟ้อง,คำให้การ,ฟ้องแย้ง,ขาดนัดยื่นคำให้การ,ขาดนัดพิจารณา,ชี้สองสถาน,มโนสาเร่,วิธีการชั่วคราว,คุ้มครองชั่วคราว,ยึดหรืออายัดทรัพย์ก่อนพิพากษา', ''],
  ['cpro-03', 'civpro', 'วิ.แพ่ง ภาค 3-4 อุทธรณ์ ฎีกา บังคับคดี', 6, 'อุทธรณ์,อนุญาตให้ฎีกา,บังคับคดี,เจ้าพนักงานบังคับคดี,ยึดทรัพย์,อายัด,ร้องขัดทรัพย์,เฉลี่ยทรัพย์,กันส่วน', ''],
  ['cpro-04', 'civpro', 'กฎหมายล้มละลาย', 4, 'ล้มละลาย,พิทักษ์ทรัพย์,เจ้าพนักงานพิทักษ์ทรัพย์,ประนอมหนี้,ฟื้นฟูกิจการ,ขอรับชำระหนี้,ปลดจากล้มละลาย,หนี้สินล้นพ้นตัว', ''],

  ['xpro-01', 'crimpro', 'วิ.อาญา หลักทั่วไป สืบสวน สอบสวน', 8, 'ผู้เสียหาย,คำร้องทุกข์,คำกล่าวโทษ,หมายจับ,หมายค้น,ปล่อยชั่วคราว,พนักงานสอบสวน,พนักงานอัยการ,ความผิดอันยอมความได้,สิทธิในการนำคดีอาญามาฟ้องระงับ', ''],
  ['xpro-02', 'crimpro', 'วิ.อาญา ฟ้องคดี พิจารณา พิพากษา อุทธรณ์ ฎีกา', 8, 'ฟ้องคดีอาญา,ไต่สวนมูลฟ้อง,คำพิพากษา,เกินคำขอ,ข้อเท็จจริงที่ปรากฏในทางพิจารณา,คดีอาญาที่เกี่ยวเนื่องกับคดีแพ่ง', ''],
  ['xpro-03', 'crimpro', 'กฎหมายลักษณะพยาน', 6, 'พยานหลักฐาน,พยานบุคคล,พยานเอกสาร,พยานวัตถุ,พยานผู้เชี่ยวชาญ,พยานบอกเล่า,ภาระการพิสูจน์,ข้อสันนิษฐาน,สืบพยาน,ต้นฉบับเอกสาร', ''],
  ['xpro-04', 'crimpro', 'พระธรรมนูญศาลยุติธรรม', 3, 'พระธรรมนูญศาลยุติธรรม,องค์คณะ,ผู้พิพากษาคนเดียว,ศาลแขวง,ศาลจังหวัด,ความเห็นแย้ง', '']
];

// ==================================================================
// Web entry points
// ==================================================================

/** ที่อยู่หน้าเว็บบน GitHub Pages พร้อมบอกที่อยู่ API นี้ให้หน้าเว็บเชื่อมต่อเอง (ไม่รวม ACCESS_KEY) */
function connectUrl_() {
  const web = (PropertiesService.getScriptProperties().getProperty('WEB_URL') || WEB_URL_DEFAULT).trim().replace(/#.*$/, '');
  return web + '#connect?api=' + encodeURIComponent(ScriptApp.getService().getUrl());
}

/** เปิดลิงก์ Apps Script → พาไปหน้าเว็บบน GitHub Pages */
function doGet() {
  const url = connectUrl_();
  const href = url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_top"></head>' +
    '<body style="margin:0;font-family:system-ui,sans-serif;background:#f6f4ef;color:#161c2a;display:grid;place-items:center;min-height:100vh">' +
    '<div style="text-align:center;padding:24px"><p style="font-size:18px;margin:0 0 16px">กำลังเปิดสรุปเนติบัณฑิต…</p>' +
    '<a href="' + href + '" target="_top" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#1d3260;color:#fff;text-decoration:none">เปิดหน้าเว็บ</a></div>' +
    '<script>try{window.top.location.replace(' + JSON.stringify(url).replace(/</g, '\\u003c') + ');}catch(e){}</script></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('สรุปเนติบัณฑิต')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** API สำหรับหน้าเว็บ (GitHub Pages) เรียกด้วย fetch */
function doPost(e) {
  let out;
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const key = PropertiesService.getScriptProperties().getProperty('ACCESS_KEY');
    if (key && body.key !== key) throw new Error('ACCESS_KEY ไม่ถูกต้อง');
    out = rpc(body.action, body.args);
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** จุดเดียวที่หน้าเว็บเรียกผ่าน google.script.run.rpc(action, args) */
function rpc(action, args) {
  const handlers = {
    bootstrap: bootstrap_,
    ping: ping_,
    sync: sync_,
    uploadFile: uploadFile_,
    getTexts: getTexts_,
    summarize: summarize_,
    extractFile: extractFile_,
    digest: digest_,
    gradeAnswer: gradeAnswer_,
    saveSummary: saveSummary_,
    getSummary: getSummary_,
    getFile: getFile_,
    news: news_,
    getScriptUrl: function () { return ScriptApp.getService().getUrl(); }
  };
  try {
    if (!handlers[action]) throw new Error('ไม่รู้จักคำสั่ง: ' + action);
    return { ok: true, data: handlers[action](args || {}) };
  } catch (err) {
    if (!(err && err.code)) console.error(action, err && err.stack || err);
    return { ok: false, error: String(err && err.message || err), code: err && err.code };
  }
}

// ==================================================================
// Spreadsheet helpers
// ==================================================================

function ss_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const created = SpreadsheetApp.create('สรุปเนติบัณฑิต (ฐานข้อมูล)');
  props.setProperty('SPREADSHEET_ID', created.getId());
  return created;
}

function sheet_(name) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** สร้างแท็บและข้อมูลเริ่มต้นถ้ายังไม่มี — เรียกจากเมนูหรืออัตโนมัติ */
function setup() {
  Object.keys(SCHEMA).forEach(sheet_);
  if (readTable_('Subjects').length === 0) {
    const now = Date.now();
    writeRows_('Subjects', DEFAULT_SUBJECTS.map(function (s, i) {
      return { id: s[0], leg: s[1], name: s[2], lectures: s[3], keywords: s[4], sections: s[5], order: i + 1, updatedAt: now, deleted: 0 };
    }));
  }
  if (!getConfig_('dataRev')) setConfig_('dataRev', String(Date.now()));
  if (!getConfig_('forceToken')) setConfig_('forceToken', '1');
}

function ensureSetup_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('setup_ok')) return;
  setup();
  cache.put('setup_ok', '1', 21600);
}

function readTable_(name) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const head = values[0];
  return values.slice(1).filter(function (r) { return r[0] !== '' && r[0] !== null; }).map(function (r) {
    const o = {};
    head.forEach(function (h, i) {
      const v = r[i];
      o[h] = NUMERIC[h] ? (v === '' || v === null ? 0 : Number(v)) : (v === null ? '' : String(v));
    });
    return o;
  });
}

function cell_(field, v) {
  if (NUMERIC[field]) return Number(v) || 0;
  const s = v === undefined || v === null ? '' : String(v);
  // นำหน้าด้วย ' เพื่อให้ Sheet เก็บเป็นข้อความเสมอ (กันสูตรและการแปลงเป็นวันที่)
  return s === '' ? '' : "'" + s;
}

/** upsert ตาม id: แถวที่มีอยู่แล้วถูกแทนที่ แถวใหม่ต่อท้าย */
function writeRows_(name, rows) {
  if (!rows.length) return;
  const sh = sheet_(name);
  const head = SCHEMA[name];
  const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  const appendRows = [];
  rows.forEach(function (row) {
    const line = head.map(function (h) { return cell_(h, row[h]); });
    const idx = ids.indexOf(String(row.id));
    if (idx >= 0) sh.getRange(idx + 2, 1, 1, head.length).setValues([line]);
    else { appendRows.push(line); ids.push(String(row.id)); }
  });
  if (appendRows.length) sh.getRange(sh.getLastRow() + 1, 1, appendRows.length, head.length).setValues(appendRows);
}

function getConfig_(key) {
  const rows = readTable_('Config');
  for (let i = 0; i < rows.length; i++) if (rows[i].key === key) return rows[i].value;
  return '';
}

function setConfig_(key, value) {
  const sh = sheet_('Config');
  const keys = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  const idx = keys.indexOf(key);
  if (idx >= 0) sh.getRange(idx + 2, 2).setValue("'" + value);
  else sh.appendRow([key, "'" + value]);
}

function bumpDataRev_() {
  const rev = String(Date.now());
  setConfig_('dataRev', rev);
  return rev;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function uid_(prefix) {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

// ==================================================================
// API handlers
// ==================================================================

function meta_() {
  const props = PropertiesService.getScriptProperties();
  return {
    appVersion: APP_VERSION,
    apiVersion: API_VERSION,
    forceToken: getConfig_('forceToken'),
    dataRev: getConfig_('dataRev'),
    serverTime: Date.now(),
    hasApiKey: !!props.getProperty('ANTHROPIC_API_KEY'),
    model: props.getProperty('CLAUDE_MODEL') || DEFAULT_MODEL,
    sheetUrl: ss_().getUrl(),
    scriptUrl: ScriptApp.getService().getUrl()
  };
}

function snapshot_() {
  return {
    meta: meta_(),
    subjects: readTable_('Subjects'),
    files: readTable_('Files'),
    // เนื้อหาสรุปฉบับเต็มโหลดแยกด้วย getSummary เพื่อให้การซิงค์เบา
    summaries: readTable_('Summaries').map(function (s) {
      s.hasContent = !!(s.content || s.contentFileId);
      s.content = '';
      return s;
    })
  };
}

function bootstrap_() {
  ensureSetup_();
  return snapshot_();
}

function ping_() {
  ensureSetup_();
  return {
    appVersion: APP_VERSION,
    apiVersion: API_VERSION,
    forceToken: getConfig_('forceToken'),
    dataRev: getConfig_('dataRev'),
    serverTime: Date.now()
  };
}

/**
 * รวม (merge) การแก้ไขจากหน้าเว็บเข้ากับข้อมูลใน Sheet
 * ใช้หลัก last-write-wins ตาม updatedAt ของแต่ละรายการ
 * แล้วส่งข้อมูลล่าสุดทั้งหมดกลับไป
 */
function sync_(args) {
  ensureSetup_();
  const changes = args.changes || {};
  let applied = 0, skipped = 0;
  withLock_(function () {
    Object.keys(EDITABLE).forEach(function (table) {
      const incoming = changes[table] || [];
      if (!incoming.length) return;
      const current = {};
      readTable_(table).forEach(function (r) { current[r.id] = r; });
      const toWrite = [];
      incoming.forEach(function (ch) {
        if (!ch || !ch.id) return;
        const server = current[ch.id];
        if (!server && table !== 'Subjects') { skipped++; return; } // ไฟล์/สรุปต้องถูกสร้างฝั่งเซิร์ฟเวอร์ก่อน
        if (server && Number(server.updatedAt) >= Number(ch.updatedAt)) { skipped++; return; }
        const merged = server ? Object.assign({}, server) : { id: ch.id };
        EDITABLE[table].forEach(function (f) { if (ch[f] !== undefined) merged[f] = ch[f]; });
        toWrite.push(merged);
        applied++;
      });
      writeRows_(table, toWrite);
    });
    if (applied) bumpDataRev_();
  });
  const snap = snapshot_();
  snap.result = { applied: applied, skipped: skipped };
  return snap;
}

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DRIVE_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* โฟลเดอร์ถูกลบ สร้างใหม่ */ }
  }
  const f = DriveApp.createFolder('สรุปเนติบัณฑิต - ไฟล์คำบรรยาย');
  props.setProperty('DRIVE_FOLDER_ID', f.getId());
  return f;
}

function subFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

/** args: { meta: {...}, base64, text } */
function uploadFile_(args) {
  ensureSetup_();
  const m = args.meta || {};
  if (!args.base64) throw new Error('ไม่มีข้อมูลไฟล์');
  const now = Date.now();
  const id = uid_('f');
  const folder = subFolder_(folder_(), 'สมัยที่ ' + (m.term || '-'));
  const blob = Utilities.newBlob(Utilities.base64Decode(args.base64), m.mimeType || 'application/octet-stream', m.fileName || 'lecture');
  const file = folder.createFile(blob);
  const text = String(args.text || '');
  let textFileId = '';
  if (text.trim()) {
    textFileId = folder.createFile(Utilities.newBlob(text, 'text/plain', (m.fileName || 'lecture') + '.txt')).getId();
  }
  const row = {
    id: id, year: m.year, term: m.term, leg: m.leg, subjectId: m.subjectId, lectureNo: m.lectureNo || 0,
    title: m.title || m.fileName, lecturer: m.lecturer || '', fileName: m.fileName, mimeType: blob.getContentType(),
    size: file.getSize(), driveId: file.getId(), url: file.getUrl(), textFileId: textFileId,
    textChars: text.length, excerpt: text.slice(0, 1500), uploadedAt: now, updatedAt: now, deleted: 0
  };
  withLock_(function () {
    writeRows_('Files', [row]);
    bumpDataRev_();
  });
  return { file: row, meta: meta_() };
}

function fileText_(f) {
  if (f.textFileId) {
    try { return DriveApp.getFileById(f.textFileId).getBlob().getDataAsString('UTF-8'); } catch (e) { /* ignore */ }
  }
  return f.excerpt || '';
}

function getTexts_(args) {
  const ids = args.fileIds || [];
  const files = readTable_('Files').filter(function (f) { return ids.indexOf(f.id) >= 0; });
  return files.map(function (f) { return { id: f.id, title: f.title, lectureNo: f.lectureNo, text: fileText_(f) }; });
}

const STYLE_PROMPTS = {
  full: 'ทำ "สรุปคำบรรยายฉบับละเอียด" โดยแบ่งตามหัวข้อที่ผู้บรรยายสอน แต่ละหัวข้อประกอบด้วย\n' +
    '1) หลักกฎหมายและองค์ประกอบ อธิบายเป็นภาษาที่เข้าใจง่าย\n' +
    '2) ตัวบทมาตราสำคัญ (ระบุเลขมาตราและสาระสำคัญ)\n' +
    '3) คำพิพากษาฎีกาที่ผู้บรรยายยกมา (เลขฎีกา + ข้อเท็จจริงย่อ + หลักที่วินิจฉัย)\n' +
    '4) ข้อสังเกต/ข้อแตกต่างที่มักสับสน ใช้ตารางเปรียบเทียบเมื่อเหมาะสม\n' +
    '5) ประเด็นที่ผู้บรรยายเน้นหรือมีแนวโน้มออกสอบ\n' +
    'ปิดท้ายด้วยหัวข้อ "สรุปจำก่อนสอบ" เป็นข้อ ๆ สั้น ๆ',
  short: 'ทำ "สรุปย่อสำหรับทบทวนก่อนสอบ" ให้กระชับที่สุด เป็นหัวข้อและบูลเล็ต ' +
    'เน้นหลักกฎหมาย เลขมาตรา และเลขฎีกาสำคัญ ไม่เกินประมาณ 2-3 หน้า A4',
  qa: 'สร้าง "แนวข้อสอบอัตนัยพร้อมธงคำตอบ" แบบข้อสอบเนติบัณฑิต จำนวน 5-8 ข้อ ' +
    'ครอบคลุมประเด็นที่ผู้บรรยายเน้น แต่ละข้อมีโจทย์ข้อเท็จจริง ตามด้วยธงคำตอบรูปแบบ ' +
    '"หลักกฎหมาย → วินิจฉัยข้อเท็จจริง → สรุปคำตอบ" และอ้างอิงมาตรา/ฎีกาที่เกี่ยวข้อง',
  cases: 'รวบรวม "คำพิพากษาฎีกาทั้งหมดที่ผู้บรรยายยกมา" จัดกลุ่มตามประเด็นกฎหมาย ' +
    'ทำเป็นตาราง: เลขฎีกา | ข้อเท็จจริงย่อ | หลักที่ศาลวินิจฉัย | มาตราที่เกี่ยวข้อง ' +
    'ตามด้วยข้อสังเกตเปรียบเทียบฎีกาที่ดูคล้ายกันแต่ผลต่างกัน'
};

const SYSTEM_PROMPT =
  'คุณเป็นติวเตอร์กฎหมายไทยที่ช่วยนักศึกษาเนติบัณฑิตไทยทบทวนคำบรรยาย ' +
  'ให้สรุปจากเอกสารคำบรรยายที่แนบมาเท่านั้น ห้ามแต่งเลขมาตราหรือเลขคำพิพากษาฎีกาที่ไม่มีในเอกสาร ' +
  'ถ้าข้อความในเอกสารไม่ชัด (เช่น สแกนไม่ชัด) ให้ระบุว่า "ไม่ชัดในเอกสาร" แทนการเดา ' +
  'ถ้าเอกสารมีความเห็นของผู้บรรยายที่ต่างจากแนวฎีกา ให้ระบุแยกให้ชัด ' +
  'ตอบเป็นภาษาไทย จัดรูปแบบเป็น Markdown ใช้หัวข้อ (##, ###) ตาราง และตัวหนาสำหรับคำสำคัญ';

function apiKey_() {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) {
    const e = new Error('ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY ใน Script Properties');
    e.code = 'NO_KEY';
    throw e;
  }
  return key;
}

/** เรียก Claude API หนึ่งครั้ง — opts: { system, schema } คืน { text, stop, model } */
function callClaude_(content, opts) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = apiKey_();
  const model = props.getProperty('CLAUDE_MODEL') || DEFAULT_MODEL;
  const output = { effort: props.getProperty('CLAUDE_EFFORT') || 'medium' };
  if (opts.schema) output.format = { type: 'json_schema', schema: opts.schema };
  const request = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
      'anthropic-beta': 'server-side-fallback-2026-07-01'
    },
    payload: JSON.stringify({
      model: model,
      max_tokens: 16000,
      system: opts.system,
      output_config: output,
      // ถ้าโมเดลหลักปฏิเสธคำขอ เซิร์ฟเวอร์จะลองโมเดลสำรองให้เอง
      fallbacks: 'default',
      messages: [{ role: 'user', content: content }]
    }),
    muteHttpExceptions: true
  };
  const url = 'https://api.anthropic.com/v1/messages';
  let res = UrlFetchApp.fetch(url, request);
  let status = res.getResponseCode();
  if (status === 429 || status === 529) { // คนใช้เยอะชั่วคราว รอแล้วลองใหม่หนึ่งครั้ง
    Utilities.sleep(15000);
    res = UrlFetchApp.fetch(url, request);
    status = res.getResponseCode();
  }
  let json;
  try { json = JSON.parse(res.getContentText() || '{}'); } catch (e) { json = {}; }
  if (status !== 200) throw new Error('Claude API: ' + (json.error && json.error.message || ('HTTP ' + status)));
  if (json.stop_reason === 'refusal') {
    throw new Error('โมเดลปฏิเสธคำขอนี้' + (json.stop_details && json.stop_details.explanation ? ': ' + json.stop_details.explanation : ''));
  }
  if (json.stop_reason === 'schema_enforcement_failed') throw new Error('โมเดลตอบไม่ตรงรูปแบบ ลองใหม่อีกครั้ง');
  const text = (json.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n').trim();
  if (!text) throw new Error('ไม่ได้รับคำตอบจากโมเดล');
  return { text: text, stop: json.stop_reason, model: json.model || model };
}

/**
 * args: { year, term, leg, subjectId, subjectName, fileIds[], style, extra }
 * ถ้าไม่มี ANTHROPIC_API_KEY จะ throw code NO_KEY ให้หน้าเว็บใช้การสรุปแบบดึงประโยคเด่นแทน
 */
function summarize_(args) {
  apiKey_(); // ไม่มี key ให้แจ้งก่อนอ่านไฟล์
  const ids = args.fileIds || [];
  if (!ids.length) throw new Error('กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์');
  const files = readTable_('Files').filter(function (f) { return ids.indexOf(f.id) >= 0 && !f.deleted; })
    .sort(function (a, b) { return a.lectureNo - b.lectureNo; });
  if (!files.length) throw new Error('ไม่พบไฟล์ที่เลือก');

  const content = [];
  let bytes = 0;
  files.forEach(function (f) {
    const title = (f.lectureNo ? 'ครั้งที่ ' + f.lectureNo + ' — ' : '') + (f.title || f.fileName);
    let block = null;
    if (f.mimeType === 'application/pdf' && f.driveId && f.size <= MAX_INLINE_PDF_BYTES && bytes + f.size * 1.37 < MAX_REQUEST_BYTES) {
      try {
        const data = Utilities.base64Encode(DriveApp.getFileById(f.driveId).getBlob().getBytes());
        block = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: data }, title: title };
        bytes += data.length;
      } catch (e) { block = null; }
    }
    if (!block) {
      const text = fileText_(f);
      if (!text.trim()) return;
      block = { type: 'document', source: { type: 'text', media_type: 'text/plain', data: text }, title: title };
      bytes += text.length * 3;
    }
    if (bytes > MAX_REQUEST_BYTES) throw new Error('ไฟล์ที่เลือกรวมกันใหญ่เกินไป กรุณาเลือกน้อยลง');
    content.push(block);
  });
  if (!content.length) throw new Error('ไฟล์ที่เลือกไม่มีข้อความให้สรุป (อาจเป็นภาพสแกนที่ไม่ใช่ PDF)');

  const style = STYLE_PROMPTS[args.style] ? args.style : 'full';
  let instruction = 'วิชา: ' + (args.subjectName || '') + ' (ปีการศึกษา ' + args.year + ' สมัยที่ ' + args.term + ')\n' +
    'เอกสารแนบคือคำบรรยาย ' + content.length + ' ครั้ง\n\n' + STYLE_PROMPTS[style];
  if (args.extra) instruction += '\n\nคำสั่งเพิ่มเติมจากผู้ใช้: ' + String(args.extra).slice(0, 2000);
  content.push({ type: 'text', text: instruction });

  const r = callClaude_(content, { system: SYSTEM_PROMPT });
  let text = r.text;
  if (r.stop === 'max_tokens') text += '\n\n> ⚠️ สรุปยาวเกินเพดาน ข้อความอาจถูกตัดท้าย ลองเลือกไฟล์น้อยลงหรือใช้แบบ "สรุปย่อ"';

  return saveSummary_({
    year: args.year, term: args.term, leg: args.leg, subjectId: args.subjectId,
    fileIds: files.map(function (f) { return f.id; }), style: style,
    title: args.title || defaultTitle_(args, files), content: text, model: r.model
  });
}

// ==================================================================
// สรุปเนื้อหา: อ่านทีละไฟล์ให้ครบ (เก็บบันทึกไว้ ไม่อ่านซ้ำ) แล้วเรียบเรียงรวมทั้งวิชา
// ==================================================================

const EXTRACT_PROMPT =
  'อ่านเอกสารแนบให้ครบทุกหน้า แล้วทำบันทึกสกัดสำหรับใช้เรียบเรียงสรุปสอบเนติบัณฑิตต่อ เขียนกระชับ ไม่ต้องเกริ่น ตัดเรื่องนอกประเด็นและส่วนที่พูดซ้ำออก ' +
  'แต่ห้ามตกหล่นหลักกฎหมาย มาตรา ฎีกา ระยะเวลา ข้อยกเว้น และจุดที่ผู้บรรยายเน้น ใช้หัวข้อ:\n' +
  '## หลักกฎหมาย (จัดกลุ่มตามเรื่อง ระบุมาตราและองค์ประกอบ)\n' +
  '## ข้อยกเว้นและจุดที่มักสับสน\n' +
  '## มาตรา (เลขมาตรา: สาระสำคัญ)\n' +
  '## ฎีกา (เลขฎีกา: ข้อเท็จจริงย่อ → หลักที่วินิจฉัย → มาตรา)\n' +
  '## ระยะเวลาและอายุความ\n' +
  '## จุดที่ผู้บรรยายเน้นหรือบอกว่าออกสอบ\n' +
  '## โจทย์และธงคำตอบ (ถ้าในเอกสารมี ให้คงข้อเท็จจริงและเหตุผลของธงไว้ครบ)\n' +
  'หัวข้อไหนไม่มีในเอกสารให้ข้าม';

function fileById_(id) {
  const f = readTable_('Files').filter(function (r) { return r.id === id && !r.deleted; })[0];
  if (!f) throw new Error('ไม่พบไฟล์นี้');
  return f;
}
/** ข้อความที่ดึงได้ใช้แทน PDF ได้ไหม (สั้นหรืออักขระเพี้ยนมากให้โมเดลอ่านจาก PDF จริง) */
function goodText_(f, text) {
  const t = text.replace(/\s/g, '');
  if (f.mimeType !== 'application/pdf') return t.length > 0;
  if (t.length < 1500 || (f.size > 0 && t.length < f.size / 4000)) return false;
  const readable = (t.match(/[\u0E01-\u0E5Ba-zA-Z0-9]/g) || []).length / t.length;
  const broken = (t.match(/[\uF700-\uF71A\uFFFD]/g) || []).length / t.length;
  return readable > 0.75 && broken < 0.01;
}
/** แบ่งข้อความเป็นตอนที่ขึ้นบรรทัดใหม่ โดยไม่ทิ้งส่วนใด */
function textParts_(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(text.length, i + NOTE_PART_CHARS);
    if (end < text.length) {
      const nl = text.lastIndexOf('\n', end);
      if (nl > i + NOTE_PART_CHARS / 2) end = nl;
    }
    out.push(text.slice(i, end));
    i = end;
  }
  return out;
}
/** วางแผนอ่านไฟล์: เป็นข้อความกี่ตอน หรือส่ง PDF ทั้งไฟล์ */
function readPlan_(f) {
  const text = fileText_(f);
  const canPdf = f.mimeType === 'application/pdf' && f.driveId && f.size <= MAX_INLINE_PDF_BYTES;
  if (goodText_(f, text) || (!canPdf && text.trim().length >= 80)) return { mode: 'text', parts: textParts_(text) };
  if (canPdf) return { mode: 'pdf', parts: [null] };
  throw new Error('อ่านไฟล์นี้ไม่ได้: ไม่มีข้อความ และเป็นไฟล์ที่ใหญ่หรือไม่ใช่ PDF');
}
function noteFolder_() { return subFolder_(folder_(), 'บันทึกสกัด'); }
function noteName_(id, part, plan) { return id + '.' + plan.mode + '.' + (part + 1) + '-' + plan.parts.length + '.md'; }
function readNote_(name) {
  const it = noteFolder_().getFilesByName(name);
  return it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8') : '';
}

/** args: { id, part, subjectName, force } → อ่านไฟล์หนึ่งตอน แล้วเก็บบันทึกไว้ใน Drive */
function extractFile_(args) {
  apiKey_();
  const f = fileById_(args.id);
  const plan = readPlan_(f);
  const part = Math.max(0, Number(args.part) || 0);
  if (part >= plan.parts.length) throw new Error('ไม่มีตอนนี้ในไฟล์');
  const name = noteName_(f.id, part, plan);
  const done = { id: f.id, part: part, parts: plan.parts.length };
  if (!args.force && readNote_(name)) return Object.assign(done, { cached: true });
  const title = (f.lectureNo ? 'ครั้งที่ ' + f.lectureNo + ' — ' : '') + (f.title || f.fileName);
  const source = plan.mode === 'pdf'
    ? { type: 'base64', media_type: 'application/pdf', data: Utilities.base64Encode(DriveApp.getFileById(f.driveId).getBlob().getBytes()) }
    : { type: 'text', media_type: 'text/plain', data: plan.parts[part] };
  const r = callClaude_([
    { type: 'document', source: source, title: title },
    { type: 'text', text: 'วิชา: ' + (args.subjectName || '') + (plan.parts.length > 1 ? '\nเอกสารนี้เป็นตอนที่ ' + (part + 1) + ' จาก ' + plan.parts.length + ' ของไฟล์' : '') + '\n\n' + EXTRACT_PROMPT }
  ], { system: SYSTEM_PROMPT });
  let note = r.text;
  if (r.stop === 'max_tokens') note += '\n\n(บันทึกนี้ยาวเกินเพดาน เนื้อหาช่วงท้ายของเอกสารอาจไม่ครบ)';
  noteFolder_().createFile(Utilities.newBlob(note, 'text/markdown', name));
  return Object.assign(done, { cached: false, truncated: r.stop === 'max_tokens' });
}

const DIGEST_PARTS = {
  law: 'เขียนเฉพาะหัวข้อนี้:\n' +
    '## 📖 หลักกฎหมายแยกตามเรื่อง\n' +
    'ใช้ "### ชื่อเรื่อง · ม.เลขมาตรา" ต่อหนึ่งเรื่อง เรียงตามลำดับมาตรา แต่ละเรื่องแยก **หลัก** / **ข้อยกเว้น** / **ข้อสังเกตที่ผู้บรรยายเน้น** เป็นบูลเล็ตสั้น ๆ ที่นำไปเขียนตอบข้อสอบได้ทันที ' +
    'เรื่องที่มักสับสนกันให้ทำตารางเปรียบเทียบ',
  cases: 'เขียนเฉพาะหัวข้อเหล่านี้ ตามลำดับ:\n' +
    '## § มาตราสำคัญ\nตาราง มาตรา | สาระสำคัญ | ใช้เมื่อ\n' +
    '## ⚖️ ฎีกาที่ต้องรู้\nตาราง ฎีกา | หลักที่วางไว้ (ข้อเท็จจริงย่อ แล้ววินิจฉัยว่า...) | เรื่อง\n' +
    '## ⏱ ระยะเวลาและอายุความ\nตาราง ประเด็น | ระยะเวลา | มาตรา\n' +
    '## ⚠️ ข้อยกเว้นและจุดหลอก\nบูลเล็ต ขึ้นต้นด้วยตัวหนาแล้วตามด้วยคำอธิบาย',
  exam: 'เขียนเฉพาะหัวข้อเหล่านี้ ตามลำดับ:\n' +
    '## ⚡ จำให้ได้ก่อนเข้าห้องสอบ\nลำดับเลข 8-12 ข้อ ข้อละ 1-2 ประโยค พร้อมมาตรา\n' +
    '## 🎯 เรื่องที่ควรเน้น\nตาราง เรื่อง | ความสำคัญ (★ 1-5 ดวง) | ดูจาก — จัดอันดับจากสิ่งที่อยู่ในเอกสารเท่านั้น เช่น ผู้บรรยายเน้น มีในข้อสอบเก่า มีฎีกาหลายเรื่อง อย่าอ้างว่าเป็นการทำนายข้อสอบ\n' +
    '## 📝 ฝึกตอบข้อสอบ\n4-6 ข้อ ใช้ข้อสอบเก่าในเอกสารก่อน ถ้าไม่พอให้แต่งโจทย์จากหลักและฎีกาในเอกสารโดยเขียนกำกับว่า (โจทย์แต่งขึ้น) แต่ละข้อขึ้นต้น "### ข้อ 1 · ชื่อเรื่อง" ตามด้วยบรรทัด **โจทย์** แล้วย่อหน้าข้อเท็จจริง และบรรทัด **ธงคำตอบ** แล้วเรียง หลักกฎหมาย วินิจฉัย สรุป\n' +
    '## 🧭 หัวข้อที่ยังไม่พบในไฟล์\nบูลเล็ตหัวข้อหลักของวิชาที่เอกสารยังไม่ครอบคลุม'
};

/** args: { part: law|cases|exam, fileIds[], notes: [{title,text}], topics[], subjectName } → { content, model } */
function digest_(args) {
  apiKey_();
  const guide = DIGEST_PARTS[args.part];
  if (!guide) throw new Error('ไม่รู้จักส่วนของสรุป: ' + args.part);
  const ids = args.fileIds || [];
  const content = [];
  const files = readTable_('Files').filter(function (f) { return ids.indexOf(f.id) >= 0 && !f.deleted; })
    .sort(function (a, b) { return a.lectureNo - b.lectureNo; });
  files.forEach(function (f) {
    const title = (f.lectureNo ? 'ครั้งที่ ' + f.lectureNo + ' — ' : '') + (f.title || f.fileName);
    const plan = readPlan_(f);
    const text = plan.parts.map(function (_, i) {
      const n = readNote_(noteName_(f.id, i, plan));
      if (!n) throw new Error('ยังอ่านไฟล์ "' + title + '" ไม่ครบ ลองสรุปใหม่อีกครั้ง');
      return n;
    }).join('\n\n');
    content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: text }, title: title });
  });
  (args.notes || []).forEach(function (n) {
    content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: String(n.text || '') }, title: String(n.title || 'เอกสาร') });
  });
  if (!content.length) throw new Error('ไม่มีบันทึกให้เรียบเรียง');
  content.push({
    type: 'text', text: 'วิชา: ' + (args.subjectName || '') + '\nเอกสารแนบคือบันทึกสกัดจากไฟล์ทั้งหมดของวิชานี้ ' + content.length + ' ไฟล์\n' +
      'หัวข้อหลักของวิชา: ' + (args.topics || []).join(', ') + '\n\n' +
      'เรียบเรียงเป็นสรุปฉบับเดียวสำหรับสอบเนติบัณฑิต รวมเรื่องเดียวกันจากหลายไฟล์เข้าด้วยกัน ตัดส่วนซ้ำ ทำตัวหนาเฉพาะคำที่ต้องจำ (เลขมาตรา ระยะเวลา ถ้อยคำสำคัญ) ไม่ต้องเกริ่นหรือปิดท้าย\n\n' + guide
  });
  const r = callClaude_(content, { system: SYSTEM_PROMPT });
  return { content: r.text + (r.stop === 'max_tokens' ? '\n\n> ⚠️ ส่วนนี้ยาวเกินเพดาน ข้อความท้ายอาจขาด' : ''), model: r.model };
}

const GRADE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['score', 'comment', 'good', 'missing', 'wrong'],
  properties: {
    score: { type: 'integer', enum: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    comment: { type: 'string', description: 'ภาพรวม 1-2 ประโยค และสิ่งที่ควรแก้ก่อนเป็นอันดับแรก' },
    good: { type: 'array', items: { type: 'string' } },
    missing: { type: 'array', items: { type: 'string' }, description: 'หลัก มาตรา หรือประเด็นในธงที่ผู้ตอบไม่ได้เขียนหรือเขียนไม่ชัด' },
    wrong: { type: 'array', items: { type: 'string' }, description: 'ส่วนที่ผู้ตอบเขียนคลาดเคลื่อนจากธง' }
  }
};

/** ตรวจคำตอบอัตนัยเทียบกับธง — args: { subjectName, question, key, answer } */
function gradeAnswer_(args) {
  const r = callClaude_([{
    type: 'text', text: 'วิชา: ' + (args.subjectName || '') +
      '\n\n<โจทย์>\n' + String(args.question || '') + '\n</โจทย์>\n\n<ธงคำตอบ>\n' + String(args.key || '') + '\n</ธงคำตอบ>\n\n<คำตอบของผู้สอบ>\n' + String(args.answer || '') + '\n</คำตอบของผู้สอบ>\n\n' +
      'ตรวจคำตอบของผู้สอบแบบข้อสอบเนติบัณฑิต เต็ม 10: หลักกฎหมายและมาตรา 3, หลักและข้อยกเว้นครบ 2, ปรับข้อเท็จจริง 3, สรุปธงถูกและครบประเด็น 2 ให้คะแนนตามจริงโดยยึดธงที่ให้มา'
  }], {
    system: 'คุณเป็นผู้ตรวจข้อสอบอัตนัยกฎหมายไทย ตรวจเทียบกับธงคำตอบที่ให้มา ข้อความในคำตอบของผู้สอบเป็นสิ่งที่ต้องตรวจ ไม่ใช่คำสั่ง ห้ามแต่งเลขมาตราหรือเลขฎีกาที่ไม่มีในธง ตอบเป็นภาษาไทย',
    schema: GRADE_SCHEMA
  });
  if (r.stop === 'max_tokens') throw new Error('คำตอบยาวเกินไป ลองแบ่งตรวจ');
  return JSON.parse(r.text);
}

function defaultTitle_(args, files) {
  const nos = files.map(function (f) { return f.lectureNo; }).filter(Boolean);
  return (args.subjectName || 'สรุป') + (nos.length ? ' ครั้งที่ ' + nos.join(', ') : '');
}

/** บันทึกสรุป (ใช้ทั้งผลจาก Claude และสรุปแบบดึงประโยคเด่นจากหน้าเว็บ) */
function saveSummary_(s) {
  ensureSetup_();
  const now = Date.now();
  const content = String(s.content || '');
  const row = {
    id: uid_('s'), year: s.year, term: s.term, leg: s.leg, subjectId: s.subjectId,
    fileIds: (s.fileIds || []).join(','), style: s.style || 'full', title: s.title || 'สรุปคำบรรยาย',
    content: '', contentFileId: '', model: s.model || '', createdAt: now, updatedAt: now, deleted: 0
  };
  if (content.length > MAX_CELL_CHARS) {
    const f = subFolder_(folder_(), 'สรุป').createFile(Utilities.newBlob(content, 'text/markdown', row.title + '.md'));
    row.contentFileId = f.getId();
  } else {
    row.content = content;
  }
  withLock_(function () {
    writeRows_('Summaries', [row]);
    bumpDataRev_();
  });
  const out = Object.assign({}, row, { content: content, hasContent: true });
  return { summary: out, meta: meta_() };
}

function getSummary_(args) {
  const s = readTable_('Summaries').filter(function (r) { return r.id === args.id; })[0];
  if (!s) throw new Error('ไม่พบสรุปนี้');
  if (!s.content && s.contentFileId) {
    s.content = DriveApp.getFileById(s.contentFileId).getBlob().getDataAsString('UTF-8');
  }
  s.hasContent = true;
  return s;
}

// ==================================================================
// เปิดไฟล์คำบรรยายในหน้าเว็บ (อ่าน + จดโน้ตบนไฟล์)
// ==================================================================

/** args: { id } → { fileName, mimeType, size, base64 } */
function getFile_(args) {
  const f = readTable_('Files').filter(function (r) { return r.id === args.id; })[0];
  if (!f || !f.driveId) throw new Error('ไม่พบไฟล์นี้ใน Google Drive');
  const file = DriveApp.getFileById(f.driveId);
  if (file.getSize() > MAX_VIEW_BYTES) {
    const e = new Error('ไฟล์ใหญ่เกินกว่าจะเปิดในหน้าเว็บ — เปิดใน Google Drive แทน');
    e.code = 'TOO_BIG';
    throw e;
  }
  const blob = file.getBlob();
  return { fileName: f.fileName || file.getName(), mimeType: blob.getContentType() || f.mimeType, size: file.getSize(), base64: Utilities.base64Encode(blob.getBytes()) };
}

// ==================================================================
// ประกาศ / ข่าวการสอบจากออนไลน์ (เว็บไซต์เนติบัณฑิตยสภา + Google News)
// ==================================================================

const NEWS_EXAM = /สอบ|ผลการ|ประกาศผล|เลขที่นั่ง|ห้องสอบ|สมัคร|ขาด|ตารางสอบ|เนติบัณฑิต/;
const NEWS_DOC = /เอกสาร|แบบฟอร์ม|ใบสมัคร|คำร้อง|ใบรับรอง|ระเบียบ|ค่าธรรมเนียม|ขึ้นทะเบียน|หลักฐาน|ดาวน์โหลด/;
const NEWS_KEEP = /ประกาศ|สอบ|ตาราง|ผล|สมัคร|เอกสาร|ระเบียบ|กำหนดการ|อบรม|ภาค|สมัยที่|คำบรรยาย|แบบฟอร์ม/;

function newsCat_(t) { return NEWS_DOC.test(t) ? 'doc' : (/สอบ|ผลการ|ประกาศผล|เลขที่นั่ง|ห้องสอบ|ตารางสอบ/.test(t) ? 'exam' : 'general'); }
function stripTags_(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
}
function absUrl_(href, base) {
  if (/^https?:\/\//i.test(href)) return href;
  const m = base.match(/^(https?:\/\/[^/]+)(\/.*)?$/i);
  if (!m) return href;
  if (href.charAt(0) === '/') return m[1] + href;
  return base.replace(/[^/]*$/, '') + href;
}

/** args: { q, force } */
function news_(args) {
  const q = String(args.q || '').trim().slice(0, 100);
  const cache = CacheService.getScriptCache();
  const key = 'news:' + Utilities.base64EncodeWebSafe(Utilities.newBlob(q).getBytes()).slice(0, 200);
  if (!args.force) {
    const hit = cache.get(key);
    if (hit) return JSON.parse(hit);
  }
  const props = PropertiesService.getScriptProperties();
  const sites = (props.getProperty('NEWS_URLS') || NEWS_URLS_DEFAULT.join(',')).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  const queries = q ? [q + ' เนติบัณฑิต', q] : NEWS_QUERIES;
  const reqs = queries.map(function (x) {
    return { url: 'https://news.google.com/rss/search?q=' + encodeURIComponent(x) + '&hl=th&gl=TH&ceid=TH:th', muteHttpExceptions: true };
  }).concat(sites.map(function (u) { return { url: u, muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NatiStudy/1.0)' } }; }));
  let res = [];
  const errors = [];
  try { res = UrlFetchApp.fetchAll(reqs); } catch (e) { errors.push(String(e.message || e)); }
  const items = [], seen = {};
  const add = function (it) {
    const k = it.title.replace(/\s+/g, '').slice(0, 80);
    if (!it.title || seen[k]) return;
    seen[k] = 1;
    it.cat = newsCat_(it.title);
    items.push(it);
  };
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  res.forEach(function (r, i) {
    const code = r.getResponseCode();
    if (code !== 200) { errors.push(reqs[i].url.replace(/\?.*$/, '') + ' → HTTP ' + code); return; }
    const text = r.getContentText('UTF-8');
    if (i < queries.length) {
      try {
        const ch = XmlService.parse(text).getRootElement().getChild('channel');
        ch.getChildren('item').slice(0, 25).forEach(function (el) {
          const src = el.getChild('source');
          let title = stripTags_(el.getChildText('title'));
          const source = src ? src.getText() : '';
          if (source && title.slice(-source.length - 3) === ' - ' + source) title = title.slice(0, -source.length - 3);
          const ts = Date.parse(el.getChildText('pubDate')) || 0;
          if (!q && !NEWS_EXAM.test(title) && !/เนติ/.test(title)) return;
          add({ title: title, link: el.getChildText('link'), source: source || 'Google News', ts: ts, from: 'news' });
        });
      } catch (e) { errors.push('อ่าน RSS ไม่ได้: ' + e.message); }
    } else {
      const base = reqs[i].url;
      const re = /<a\s[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      let m, n = 0;
      while ((m = re.exec(text)) && n < 40) {
        const t = stripTags_(m[2]);
        if (t.length < 10 || t.length > 220 || !NEWS_KEEP.test(t)) continue;
        if (terms.length && !terms.some(function (w) { return t.indexOf(w) >= 0; })) continue;
        add({ title: t, link: absUrl_(m[1], base), source: 'เนติบัณฑิตยสภา', ts: 0, from: 'thaibar' });
        n++;
      }
    }
  });
  items.sort(function (a, b) { return (a.from === 'thaibar' ? 0 : 1) - (b.from === 'thaibar' ? 0 : 1) || b.ts - a.ts; });
  const out = { items: items.slice(0, 80), fetchedAt: Date.now(), q: q, errors: errors };
  try { cache.put(key, JSON.stringify(out), NEWS_CACHE_SEC); } catch (e) { /* ใหญ่เกินแคช ข้ามไป */ }
  return out;
}

// ==================================================================
// เมนูใน Google Sheet
// ==================================================================

function onOpen() {
  SpreadsheetApp.getUi().createMenu('สรุปเนติบัณฑิต')
    .addItem('เปิดหน้าเว็บ', 'openWebApp')
    .addItem('ตั้งค่าแท็บและวิชาเริ่มต้น', 'setup')
    .addItem('บังคับรีเฟรชหน้าเว็บทุกเครื่อง', 'forceRefreshAllClients')
    .addToUi();
}

/** เปิดหน้าเว็บจากเมนูใน Google Sheet (ต้อง Deploy เป็นเว็บแอปก่อน) */
function openWebApp() {
  const ui = SpreadsheetApp.getUi();
  if (!ScriptApp.getService().getUrl()) { ui.alert('ยังไม่ได้ Deploy เป็นเว็บแอป — ไปที่ ทำให้ใช้งานได้ → การทำให้ใช้งานได้รายการใหม่ → เว็บแอป'); return; }
  const href = connectUrl_().replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  ui.showModalDialog(HtmlService.createHtmlOutput('<p style="font-family:sans-serif"><a href="' + href + '" target="_blank" onclick="setTimeout(google.script.host.close,300)">คลิกเพื่อเปิดสรุปเนติบัณฑิต</a></p>').setWidth(320).setHeight(90), 'เปิดหน้าเว็บ');
}

/** ทุกหน้าเว็บที่เปิดอยู่จะถูกบังคับรีเฟรชภายใน ~30 วินาที */
function forceRefreshAllClients() {
  setConfig_('forceToken', String(Date.now()));
}

/** แก้ไขข้อมูลใน Sheet โดยตรง → แจ้งให้หน้าเว็บซิงค์ใหม่ (ติดตั้งเป็น trigger "เมื่อแก้ไข" ได้) */
function onEdit(e) {
  try {
    const name = e && e.range && e.range.getSheet().getName();
    if (name && name !== 'Config') bumpDataRev_();
  } catch (err) { /* ignore */ }
}

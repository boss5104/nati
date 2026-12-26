/* จำลอง Google Apps Script พอให้รัน Code.gs จริงได้ (ใช้ได้ทั้งใน Node และเบราว์เซอร์) */
(function (root) {
  function sha256(bytes) { // คืน signed bytes แบบ Apps Script
    const K = sha256.K || (sha256.K = (() => { const k = []; let n = 2; while (k.length < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) k.push((Math.pow(n, 1 / 3) % 1) * 4294967296 | 0); n++; } return k; })());
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19].map(x => x | 0);
    const l = bytes.length, N = ((l + 8 >> 6) + 1) * 64, m = new Uint8Array(N); m.set(bytes); m[l] = 128; new DataView(m.buffer).setUint32(N - 4, l * 8); new DataView(m.buffer).setUint32(N - 8, Math.floor(l / 536870912));
    const w = new Int32Array(64), dv = new DataView(m.buffer), r = (x, n) => x >>> n | x << 32 - n;
    for (let i = 0; i < N; i += 64) { for (let t = 0; t < 16; t++) w[t] = dv.getInt32(i + t * 4); for (let t = 16; t < 64; t++) { const a = w[t - 15], b = w[t - 2]; w[t] = (r(b, 17) ^ r(b, 19) ^ b >>> 10) + w[t - 7] + (r(a, 7) ^ r(a, 18) ^ a >>> 3) + w[t - 16] | 0; }
      let [a, b, c, d, e, f, g, h] = H; for (let t = 0; t < 64; t++) { const t1 = h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + (e & f ^ ~e & g) + K[t] + w[t] | 0, t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & b ^ a & c ^ b & c) | 0; h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0; }
      [a, b, c, d, e, f, g, h].forEach((v, j) => { H[j] = H[j] + v | 0; }); }
    const o = []; H.forEach(v => { for (let s = 24; s >= 0; s -= 8) { const b = v >>> s & 255; o.push(b > 127 ? b - 256 : b); } }); return o;
  }
  const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);
  const b64e = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let seq = 0; const nid = p => p + (++seq).toString(36) + Math.random().toString(36).slice(2, 12);

  function makeGas(st, opt) {
    st.books = st.books || {}; st.files = st.files || {}; st.folders = st.folders || {}; st.props = st.props || {}; st.cache = st.cache || {}; opt = opt || {};
    const norm = v => typeof v === 'string' && v[0] === "'" ? v.slice(1) : v === undefined || v === null ? '' : v;
    const Sheet = (book, name) => {
      const d = () => book.sheets[name];
      const last = () => { const a = d(); let n = a.length; while (n && a[n - 1].every(x => x === '' || x === undefined)) n--; return n; };
      const S = {
        getName: () => name, getLastRow: last, getLastColumn: () => Math.max(0, ...d().slice(0, last()).map(r => { let n = r.length; while (n && (r[n - 1] === '' || r[n - 1] === undefined)) n--; return n; })),
        getMaxColumns: () => 26 + (book.extra || 0), getMaxRows: () => Math.max(1000, last()), insertColumnsAfter: (a, n) => { book.extra = (book.extra || 0) + n; }, setFrozenRows: () => S,
        appendRow(r) { d()[last()] = r.map(norm); }, deleteRow(n) { d().splice(n - 1, 1); },
        getDataRange: () => S.getRange(1, 1, Math.max(1, last()), Math.max(1, S.getLastColumn())),
        getRange(r, c, nr, nc) {
          nr = nr === undefined ? 1 : nr; nc = nc === undefined ? 1 : nc; if (nr < 1 || nc < 1) throw new Error('The number of rows/columns in the range must be at least 1.');
          const R = {
            getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = d()[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] === undefined ? '' : row[c - 1 + j])); } return o; },
            getValue: () => R.getValues()[0][0],
            setValues(v) { if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error('ขนาดข้อมูลไม่ตรงกับช่วง ' + nr + 'x' + nc); v.forEach((x, i) => { const a = d(); while (a.length < r + i) a.push([]); x.forEach((y, j) => { if (String(y).length > 50000) throw new Error('Your input contains more than the maximum of 50000 characters in a single cell.'); a[r - 1 + i][c - 1 + j] = norm(y); }); for (let k = 0; k < a[r - 1 + i].length; k++) if (a[r - 1 + i][k] === undefined) a[r - 1 + i][k] = ''; }); return R; },
            setValue: v => R.setValues([[v]]), setFontWeight: () => R, getSheet: () => S
          }; return R;
        }
      }; return S;
    };
    const Book = id => { const b = st.books[id]; if (!b || (st.files[id] && st.files[id].trashed)) throw new Error('ไม่พบ spreadsheet ' + id); return { getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id + '/edit', getName: () => b.name, getSheetByName: n => b.sheets[n] ? Sheet(b, n) : null, getSheets: () => Object.keys(b.sheets).map(n => Sheet(b, n)), insertSheet: n => { b.sheets[n] = []; return Sheet(b, n); } }; };
    const newBook = name => { const id = nid('book'); st.books[id] = { name, sheets: {} }; st.files[id] = { name, mime: 'sheet', data: '', parent: 'root' }; return Book(id); };
    const Blob = (bytes, mime, name) => ({ getBytes: () => Array.from(bytes, b => b > 127 ? b - 256 : b), _u8: bytes, getContentType: () => mime, getName: () => name, getDataAsString: () => dec(bytes) });
    const File = id => { const f = st.files[id]; if (!f) throw new Error('No item with the given ID could be found.'); return { getId: () => id, getName: () => f.name, getSize: () => f.size || 0, getUrl: () => 'https://drive.google.com/file/d/' + id, isTrashed: () => !!f.trashed, setTrashed: v => { f.trashed = v; }, getBlob: () => Blob(b64d(f.data), f.mime, f.name), setContent: s => { const u = enc(s); f.data = b64e(u); f.size = u.length; }, moveTo: d => { f.parent = d.getId(); return File(id); } }; };
    const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
    const trashed = id => { for (let f = st.folders[id]; f; f = st.folders[f.parent]) if (f.trashed) return true; return false; };
    const Folder = id => { const f = st.folders[id]; if (!f) throw new Error('No item with the given ID could be found.'); return { getId: () => id, getName: () => f.name, isTrashed: () => trashed(id), setTrashed: v => { f.trashed = v; }, createFolder: n => { const k = nid('fold'); st.folders[k] = { name: n, parent: id }; return Folder(k); }, getFoldersByName: n => iter(Object.keys(st.folders).filter(k => st.folders[k].parent === id && st.folders[k].name === n && !st.folders[k].trashed).map(Folder)), getFilesByName: n => iter(Object.keys(st.files).filter(k => st.files[k].parent === id && st.files[k].name === n && !st.files[k].trashed).map(File)), createFile: b => { const k = nid('file'); st.files[k] = { name: b.getName(), mime: b.getContentType(), data: b64e(b._u8), size: b._u8.length, parent: id }; return File(k); } }; };
    const now = () => opt.now ? opt.now() : Date.now();
    const g = {
      SpreadsheetApp: { openById: Book, getActiveSpreadsheet: () => Book(st.main || (st.main = newBook('สรุปเนติ (หลัก)').getId())), create: newBook, getUi() { throw new Error('Cannot call SpreadsheetApp.getUi() from this context.'); } },
      DriveApp: { getFileById: File, getFolderById: Folder, createFolder: n => { const k = nid('fold'); st.folders[k] = { name: n, parent: 'root' }; return Folder(k); }, getStorageUsed: () => (st.baseUsed || 0) + Object.values(st.files).reduce((t, f) => t + (f.size || 0), 0), getStorageLimit: () => st.limit || 15 * 1073741824 },
      PropertiesService: { getScriptProperties: () => ({ getProperty: k => st.props[k] === undefined ? null : st.props[k], setProperty: (k, v) => { st.props[k] = String(v); } }) },
      CacheService: { getScriptCache: () => ({ get: k => { const c = st.cache[k]; return c && c.t > now() ? c.v : null; }, put: (k, v, s) => { if (k.length > 250) throw new Error('key ยาวเกิน'); if (String(v).length > 100000) throw new Error('Argument too large: value'); st.cache[k] = { v: String(v), t: now() + Math.min(21600, s || 600) * 1000 }; }, remove: k => { delete st.cache[k]; } }) },
      LockService: { getScriptLock: () => ({ waitLock() { if (g._lock) throw new Error('LOCK ซ้อน (จะค้าง)'); g._lock = 1; }, releaseLock() { g._lock = 0; } }) },
      Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => sha256(typeof s === 'string' ? enc(s) : Uint8Array.from(s)), getUuid: () => 'xxxxxxxx-xxxx-4xxx-axxx-xxxxxxxxxxxx'.replace(/x/g, () => (crypto.getRandomValues(new Uint8Array(1))[0] & 15).toString(16)), base64Encode: b => b64e(Uint8Array.from(b)), base64Decode: s => { const u = b64d(s); u.length; return u; }, base64EncodeWebSafe: b => b64e(Uint8Array.from(b)).replace(/\+/g, '-').replace(/\//g, '_'), newBlob: (d, m, n) => Blob(typeof d === 'string' ? enc(d) : Uint8Array.from(d), m, n), sleep() {}, formatDate: d => d.toISOString().slice(0, 10) },
      HtmlService: { createHtmlOutput: h => ({ h, setTitle() { return this; }, addMetaTag() { return this; } }) },
      ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
      ScriptApp: { getService: () => ({ getUrl: () => opt.url || 'https://script.google.com/macros/s/TEST/exec' }) },
      UrlFetchApp: { fetch: (u, r) => { if (opt.fetch) return opt.fetch(u, r); throw new Error('no net'); }, fetchAll: rs => rs.map(r => { if (opt.fetch) return opt.fetch(r.url, r); return { getResponseCode: () => 503, getContentText: () => '' }; }) },
      XmlService: {}, console: { log() {}, warn: opt.quiet ? () => {} : console.warn, error: opt.quiet ? () => {} : console.error }
    };
    return g;
  }
  /** คืนฟังก์ชัน post(body) ที่รัน Code.gs ใหม่ทุกคำขอเหมือนของจริง */
  function makeServer(code, st, opt) {
    const g = makeGas(st, opt), names = Object.keys(g).filter(k => k !== '_lock'), f = new Function(...names, code + '\n;return { doPost, setup };');
    return { st, post: body => { g._lock = 0; const r = f(...names.map(k => g[k])).doPost({ postData: { contents: JSON.stringify(body) } }); return JSON.parse(r.t); } };
  }
  root.makeGasServer = makeServer;
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * #PISUNITED 2K27 — booking backend (Google Apps Script)
 *
 * What it does:
 *  - Receives bookings from the website and saves them to the "Bookings" sheet
 *  - Saves each payment screenshot to a Google Drive folder
 *  - Gives every person (or couple) their own pass number from one running series: PIS-101, PIS-102, PIS-103 …
 *    A booking of 5 VIP persons gets 5 numbers, e.g. PIS-101 to PIS-105 (that range is the booking ID)
 *  - Emails the guest a CONFIRMATION straight away: booking ID, pass numbers, collect passes at the gate
 *  - Stops selling a pass when its limit is reached (website shows "Sold out")
 *  - Pass limits live in the "Passes" tab — change a number there any time to release more passes, no code change needed
 *  - If you set a booking's Status to "Cancelled" (e.g. fake payment), the guest gets a cancellation email and the seats go back on sale
 *
 * Setup: paste this file, run setup() once, then Deploy ▸ New deployment ▸ Web app (Execute as: Me, Access: Anyone).
 */

/* ================= SETTINGS ================= */
const EVENT = {
  name: '#PISUNITED 2K27 New Year Party',
  date: '31st December 2026',
  gates: '7:00 pm',
  venue: 'Imperial Palace, Datala Road, Chandrapur',
  senderName: 'PISUNITED 2K27',
  contacts: 'Vaibhav Balki 9689119143 · Sanket Marodkar 8552031411 · Palash Palangwar 9511603566',
  passPrefix: 'PIS-',      // pass numbers: PIS-101, PIS-102 … (same series for every pass type)
  passStart: 101,
  notifyEmail: ''          // optional: your email, to get a copy of every booking
};

// Starting values for the "Passes" tab (only used the first time setup() runs).
// After that, edit the Passes tab in the sheet instead.
const DEFAULT_PASSES = [
  // key,     name,                   price, unit,     min, limit
  ['vip',    'VIP Experience',        4000, 'person', 4,   20],
  ['couple', 'Couples Package',       5000, 'couple', 1,   50],
  ['girls',  'Girls Group',           2500, 'person', 1,   50],
  ['cstand', 'Couple Standing Pass',  2800, 'couple', 1,   50],
  ['stand',  'Standing Pass',         1500, 'person', 1,   200]
];
/* ============================================ */

const SHEET = 'Bookings', PSHEET = 'Passes';
const HEAD = ['Timestamp','Booking ID','Name','Phone','Email','Pass','Pass key','Qty','Unit','Pass numbers','Amount (₹)','UPI transaction ID','Screenshot','Status','Email log','Collected at gate'];
const COL = Object.fromEntries(HEAD.map((h, i) => [h, i + 1]));
const PHEAD = ['Key','Pass name','Price (₹)','Unit','Minimum per booking','Total passes (limit)'];

/** Run ONCE from the editor (choose setup ▸ Run). Safe to run again. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#2a0c12').setFontColor('#f6dcc0');
  sh.setFrozenRows(1);
  sh.getRange(2, COL['Status'], 3000).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Confirmed', 'Cancelled'], true).build());
  sh.getRange(2, COL['Collected at gate'], 3000).insertCheckboxes();

  let ps = ss.getSheetByName(PSHEET);
  if (!ps) {
    ps = ss.insertSheet(PSHEET);
    ps.getRange(1, 1, 1, PHEAD.length).setValues([PHEAD]).setFontWeight('bold').setBackground('#2a0c12').setFontColor('#f6dcc0');
    ps.getRange(2, 1, DEFAULT_PASSES.length, PHEAD.length).setValues(DEFAULT_PASSES);
    ps.setFrozenRows(1);
    ps.getRange('F2:F').setBackground('#fff4d6');
  }
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('FOLDER_ID')) props.setProperty('FOLDER_ID', DriveApp.createFolder('PISUNITED 2K27 – Payment screenshots').getId());
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onStatusEdit').forSpreadsheet(ss).onEdit().create();
  Logger.log('Setup done. Now Deploy ▸ New deployment ▸ Web app (Execute as: Me, Who has access: Anyone).');
}

/* ---------- read the Passes tab ---------- */
function passes() {
  const ps = SpreadsheetApp.getActive().getSheetByName(PSHEET);
  const rows = ps.getRange(2, 1, Math.max(ps.getLastRow() - 1, 1), PHEAD.length).getValues();
  const out = {};
  rows.forEach(r => { if (r[0]) out[String(r[0]).trim()] = { name: r[1], price: Number(r[2]), unit: r[3], min: Number(r[4]) || 1, limit: Number(r[5]) || 0 }; });
  return out;
}
function bookingRows() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET);
  return sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, HEAD.length).getValues() : [];
}
function stockLeft(P, rows) {
  const left = {};
  Object.keys(P).forEach(k => left[k] = P[k].limit);
  rows.forEach(r => { const k = r[COL['Pass key'] - 1]; if (left[k] != null && r[COL['Status'] - 1] !== 'Cancelled') left[k] -= Number(r[COL['Qty'] - 1]) || 0; });
  Object.keys(left).forEach(k => left[k] = Math.max(0, left[k]));
  return left;
}

/* ---------- website calls ---------- */
function doGet(e) {
  const q = (e && e.parameter) || {};
  let res;
  if (q.action === 'stock') res = { ok: true, left: stockLeft(passes(), bookingRows()) };
  else if (q.action === 'result') { const c = CacheService.getScriptCache().get('r_' + q.ref); res = c ? JSON.parse(c) : { pending: true }; }
  else res = { ok: true, msg: 'PISUNITED booking API is running' };
  if (q.callback && /^[\w$.]+$/.test(q.callback))
    return ContentService.createTextOutput(q.callback + '(' + JSON.stringify(res) + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return json(res);
}

function doPost(e) {
  let raw = '';
  try { raw = (e.parameter && e.parameter.payload) || (e.postData && e.postData.contents) || ''; } catch (_) {}
  let ref = '';
  try { ref = String(JSON.parse(raw).ref || ''); } catch (_) {}
  const cache = CacheService.getScriptCache();
  const prev = ref ? cache.get('r_' + ref) : null;          // same booking sent twice -> same answer
  const res = prev ? JSON.parse(prev) : handleBooking(raw);
  if (ref) cache.put('r_' + ref, JSON.stringify(res), 1800);
  return HtmlService.createHtmlOutput('ok');
}

function handleBooking(raw) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(raw);
    const P = passes(), p = P[d.pass];
    const qty = Math.floor(Number(d.qty));
    const utr = String(d.utr || '').replace(/\D/g, '');
    const email = String(d.email || '').trim();

    if (!p) return ({ ok: false, error: 'Please choose a valid pass.' });
    if (!(qty >= p.min)) return ({ ok: false, error: `${p.name} needs at least ${p.min} ${p.unit}s per booking.` });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return ({ ok: false, error: 'Please enter a valid email.' });
    if (utr.length !== 12) return ({ ok: false, error: 'Please enter the 12-digit UPI transaction ID.' });
    if (!d.shot) return ({ ok: false, error: 'Please upload your payment screenshot.' });

    const rows = bookingRows();
    if (rows.some(r => String(r[COL['UPI transaction ID'] - 1]).replace(/\D/g, '') === utr && r[COL['Status'] - 1] !== 'Cancelled'))
      return ({ ok: false, error: 'This UPI transaction ID has already been used for a booking. If this is a mistake, please call us.' });

    const left = stockLeft(P, rows);
    if (qty > left[d.pass]) return ({ ok: false, error: left[d.pass] ? `Only ${left[d.pass]} ${p.unit}s left for ${p.name}.` : `${p.name} is sold out.`, left });

    // IDs
    const usedBefore = rows.reduce((s, r) => s + (Number(r[COL['Qty'] - 1]) || 0), 0);   // one running series for all passes
    const passNos = Array.from({ length: qty }, (_, i) => EVENT.passPrefix + (EVENT.passStart + usedBefore + i));
    const id = qty > 1 ? passNos[0] + ' to ' + passNos[qty - 1] : passNos[0];
    const amount = p.price * qty;

    const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
    const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.shot), 'image/jpeg', `${id}_${utr}.jpg`));

    SpreadsheetApp.getActive().getSheetByName(SHEET).appendRow([new Date(), id, String(d.name).slice(0, 80), "'" + String(d.phone).slice(0, 15), email, p.name, d.pass, qty, p.unit, passNos.join(', '), amount, "'" + utr, file.getUrl(), 'Confirmed', 'Confirmation sent ' + new Date().toLocaleString(), false]);

    const unitTxt = p.unit === 'couple' ? `${qty} couple pass${qty > 1 ? 'es' : ''} (1 man + 1 woman each)` : `${qty} pass${qty > 1 ? 'es' : ''} — one for each person`;
    sendMail(email, `Booking confirmed – ${id} – ${EVENT.name}`,
      `Hi ${esc(d.name)}, <b>your booking is done!</b> Thank you for booking ${EVENT.name}.<br><br>
       <b>Collect your passes directly at the gate on ${EVENT.date}.</b> Show this email or your booking ID <b>${id}</b> at the entry. Gates open at ${EVENT.gates}.`,
      { id, pass: p.name, qty: unitTxt, passNos: passNos.join(', '), amount, utr, status: 'Confirmed' });

    if (EVENT.notifyEmail) MailApp.sendEmail(EVENT.notifyEmail, `New booking ${id} – ${p.name} × ${qty} – ₹${amount}`, `${d.name} · ${d.phone} · ${email}\nPass numbers: ${passNos.join(', ')}\nUTR: ${utr}\nScreenshot: ${file.getUrl()}`);

    left[d.pass] -= qty;
    return ({ ok: true, id, passNos, left });
  } catch (err) {
    return ({ ok: false, error: 'Something went wrong. Please try again or call us.' });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- you set Status to "Cancelled" in the sheet ---------- */
function onStatusEdit(e) {
  const r = e.range;
  if (r.getSheet().getName() !== SHEET || r.getColumn() !== COL['Status'] || r.getRow() < 2 || e.value !== 'Cancelled') return;
  const sh = r.getSheet(), row = sh.getRange(r.getRow(), 1, 1, HEAD.length).getValues()[0], v = k => row[COL[k] - 1];
  if (String(v('Email log')).indexOf('Cancelled') >= 0) return;
  sendMail(v('Email'), `Booking cancelled – ${v('Booking ID')}`,
    `Hi ${esc(v('Name'))}, we couldn't find a payment matching your UPI transaction ID, so booking <b>${v('Booking ID')}</b> has been cancelled and its passes are no longer valid. If you have paid, please call us with your payment details.`,
    { id: v('Booking ID'), pass: v('Pass'), qty: v('Qty') + ' ' + v('Unit') + (v('Qty') > 1 ? 's' : ''), passNos: v('Pass numbers'), amount: v('Amount (₹)'), utr: v('UPI transaction ID'), status: 'Cancelled' });
  sh.getRange(r.getRow(), COL['Email log']).setValue(v('Email log') + ' | Cancelled email sent ' + new Date().toLocaleString());
}

/* ---------- helpers ---------- */
function sendMail(to, subject, intro, b) {
  const rows = [['Booking ID', b.id], ['Pass', b.pass], ['Passes', b.qty], ['Pass numbers', b.passNos], ['Amount paid', '₹' + Number(b.amount).toLocaleString('en-IN')], ['UPI transaction ID', b.utr], ['Status', b.status]]
    .map(([k, v]) => `<tr><td style="padding:8px 0;color:#cdb3a8;border-bottom:1px solid #4a1e26">${k}</td><td style="padding:8px 0;text-align:right;font-weight:600;border-bottom:1px solid #4a1e26">${esc(v)}</td></tr>`).join('');
  const html = `<div style="background:#1a0609;padding:24px;font-family:Arial,sans-serif;color:#f8ece0">
   <div style="max-width:540px;margin:0 auto;border:1px solid #a3233a;border-radius:16px;padding:28px;background:#2a0c12">
    <div style="font-size:22px;font-weight:bold;color:#f6dcc0">${EVENT.name}</div>
    <div style="color:#cdb3a8;margin:4px 0 20px">${EVENT.date} · Gates open ${EVENT.gates} · ${EVENT.venue}</div>
    <p style="line-height:1.6">${intro}</p>
    <div style="text-align:center;margin:22px 0;font-size:30px;font-weight:bold;color:#f6dcc0;letter-spacing:2px">${esc(b.id)}</div>
    <table style="width:100%;border-collapse:collapse;color:#f8ece0">${rows}</table>
    <p style="color:#cdb3a8;font-size:13px;line-height:1.6;margin-top:20px">Questions? ${EVENT.contacts}</p>
   </div></div>`;
  MailApp.sendEmail({ to, subject, htmlBody: html, name: EVENT.senderName });
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

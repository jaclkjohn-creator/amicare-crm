// Excel files are read and written with SheetJS, fetched only when first needed.
var xlsxLib;
async function excel() {
  xlsxLib ||= loadScript('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js').catch(e => { xlsxLib = null; throw e });
  await xlsxLib; return window.XLSX;
}
// the first sheet as rows of text; null (after telling the person) when it cannot be read
async function readSheet(file) {
  try {
    const X = await excel(), book = X.read(await file.arrayBuffer(), { cellDates: true });
    const text = v => v instanceof Date ? new Date(v.getTime() + 432e5).toISOString().slice(0, 10) : String(v ?? '');
    return X.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: '', blankrows: false }).map(r => r.map(text));
  } catch (err) { console.error(err); alert('Could not read the Excel file. Check the file and your internet connection.'); return null }
}
async function saveSheet(filename, title, rows) {
  try {
    const X = await excel(), sheet = X.utils.aoa_to_sheet(rows), book = X.utils.book_new();
    sheet['!cols'] = rows[0].map((_, i) => ({ wch: Math.min(50, Math.max(10, ...rows.map(r => String(r[i] ?? '').length + 2))) }));
    X.utils.book_append_sheet(book, sheet, title); X.writeFile(book, filename);
  } catch (err) { console.error(err); alert('Could not make the Excel file. Check your internet connection and try again.') }
}

// Clock In & Out and Compensation (pay slips). Loaded before app.js, which draws the page.
// The offices, their radius and the working hours are set by the admin ("Office & timings" on this page).
// These are the starting values; Mahim and Bhiwandi have no location until the admin adds one.
var WORK_DEFAULT = { start: '10:00', end: '19:00', limit: 30, every: 5, monthDays: 30, offices: [
  { name: 'Sion office', lat: 19.0483707, lng: 72.8590835, radius: 200, end: '18:30' },
  { name: 'Mahim', lat: '', lng: '', radius: 200 },
  { name: 'Bhiwandi', lat: '', lng: '', radius: 200 }] };
var attMonth = '', attPerson = '';

const workSet = () => ({ ...WORK_DEFAULT, ...db.settings[0]?.work });
// Mahim and Bhiwandi dispatch work at their own place, everyone else at Sion; no location means no check
const officeIndex = role => /^Mahim/.test(role) ? 1 : /^Bhiwandi/.test(role) ? 2 : 0;
const myOffice = () => { const o = workSet().offices[officeIndex(user.role)]; return o && o.lat !== '' && o.lng !== '' ? o : null };
// each office has its own logout time; Sion's is 6:30 PM until the admin changes it
const officeEnd = i => workSet().offices[i]?.end || (i === 0 ? '18:30' : workSet().end);
const clockText = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// this person's hours on one day, changed by approved requests (api/remind.js works them out the same way)
const shiftFor = (name, role, date) => {
  let start = workSet().start, end = officeEnd(officeIndex(role)), away = false;
  const half = clockText(Math.round((mins(start) + mins(end)) / 2));
  (db.attRequests || []).filter(q => q.name === name && q.status === 'Approved').forEach(q => {
    if (q.type === 'Leave' && q.date <= date && date <= (q.to || q.date)) away = true;
    else if (q.date !== date) return;
    else if (q.type === 'Half day') q.half === 'First half' ? start = half : end = half;
    else if (q.type === 'Outside office work' && q.clockOut > end) end = q.clockOut;
  });
  return { start, end, away };
};
const myRecord = () => (db.attendance || []).find(a => a.name === user.name && a.date === day(0));
const nowMins = () => mins(timeNow());
// the Dashboard shows the card to clock in, then again only from 10 minutes before logout time
function dashClock() {
  const mine = myRecord(), shift = shiftFor(user.name, user.role, day(0));
  return (mine ? !mine.clockOut && nowMins() >= mins(shift.end) - 10 : !shift.away) ? clockCardHtml() : '';
}
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
// late: clocked in more than this long after the start (one minute of grace, not shown on screen).
// Overtime: clocked out this long (or more) after the end.
// Each day keeps the hours it was recorded with, so changing the timings does not rewrite past months.
const dayMarks = a => { const [start, end, limit] = a.shift || [workSet().start, workSet().end, workSet().limit];
  const lateBy = a.clockIn ? mins(a.clockIn) - mins(start) : 0, overBy = a.clockOut ? mins(a.clockOut) - mins(end) : 0;
  return { late: lateBy > limit && !(db.attRequests || []).some(q => q.status === 'Approved' && q.type === 'Half day' && q.half === 'First half' && q.name === a.name && q.date === a.date), over: overBy >= limit, lateBy, overBy } };
// every overtime day in the month cancels one late mark
const monthMarks = list => {
  const days = list.map(dayMarks), L = days.filter(m => m.late), O = days.filter(m => m.over), left = Math.max(0, L.length - O.length);
  return { late: L.length, over: O.length, left, lateMin: sum(L, m => m.lateBy), overMin: sum(O, m => m.overBy), need: left * workSet().limit };
};
const span = m => m >= 60 ? hrs(m) : m + 'm';
const daysOf = (n, m) => n ? `${n} day${n === 1 ? '' : 's'} · ${span(m)}` : '—';
// Every 5th late mark left in a month cuts half a day's salary (monthly pay ÷ days in a month ÷ 2).
// The pay slip keeps the net before this cut; it is worked out here so it follows the attendance.
const payOfMonth = (name, month) => {
  const p = slipOf(name, month); if (!p) return null;
  const { every, monthDays } = workSet(), halves = Math.floor(monthMarks(attOf(name, month)).left / every);
  const cut = Math.round(halves * ((+p.basic || 0) + (+p.allowance || 0) || +p.net || 0) / monthDays / 2 * 100) / 100;
  const list = p.adjust || [], plus = sum(list.filter(x => x.kind === 'incentive'), x => x.amount), minus = sum(list.filter(x => x.kind === 'deduction'), x => x.amount);
  return { ...p, halves, cut, list, plus, minus, final: Math.round(((+p.net || 0) + plus - minus - cut) * 100) / 100 };
};
const cutText = p => p.halves ? `${p.halves} half day${p.halves === 1 ? '' : 's'} · ${money(p.cut)}` : '—';

// one overtime day of the set minutes clears one late mark
const toCancel = k => k.left ? `${span(k.need)} more (${k.left} day${k.left === 1 ? '' : 's'} of ${workSet().limit}m+)` : 'Nothing pending';
const remark = a => { const m = dayMarks(a); return [a.byRequest && 'Added by request', a.offline && 'Offline', m.late && 'Late ' + span(m.lateBy), m.over && 'Overtime ' + span(m.overBy)].filter(Boolean).join(' · ') };
const remarkTags = a => { const m = dayMarks(a); return (a.byRequest ? '<span class="tag wait">By request</span> ' : '') + (a.offline ? '<span class="tag mid">Offline</span> ' : '') + (m.late ? `<span class="tag red">Late ${span(m.lateBy)}</span> ` : '') + (m.over ? `<span class="tag good">Overtime ${span(m.overBy)}</span>` : '') || '—' };
const metres = officeDistance;
const timeNow = () => new Date().toTimeString().slice(0, 5);
const workedMins = a => a.clockIn && a.clockOut ? Math.max(0, mins(a.clockOut) - mins(a.clockIn)) : 0;
const hrs = m => m ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : '—';
const monthName = m => new Date(m + '-01T00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const attOf = (name, month) => (db.attendance || []).filter(a => a.name === name && a.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
const slipOf = (name, month) => (db.payslips || []).find(p => p.month === month && sameName(p.name, name));

// asks the phone or computer where it is, only when a button is tapped
const whereAmI = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no(new Error('This device cannot share its location.'));
  navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
    e => no(new Error(e.code === 1 ? 'Allow location access for this site, then try again.' : 'Your location could not be read. Try again.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
});

// the place to record: the office when close enough, otherwise what the person says
async function attPlace(at) {
  const o = myOffice();
  at ||= await whereAmI();
  if (!o) return { place: 'Office location not set', at };
  const near = { o, d: metres(at, o) };
  if (near.d <= o.radius) return { place: o.name, at, away: 0 };
  const why = (await askText(`You are ${near.d >= 1000 ? (near.d / 1000).toFixed(1) + ' km' : near.d + ' m'} from the ${near.o.name}.\nIf you are on field work, type the customer name or the reason.`) || '').trim();
  return why ? { place: 'On field: ' + why, at, away: near.d } : null;
}

async function attClock(button) {
  button.disabled = true;
  const label = button.textContent; button.textContent = 'Checking…';
  // the time is when the button was tapped, not when the checks finish
  const time = timeNow();
  try {
    const at = await readyToPunch();
    if (!at) { button.disabled = false; button.textContent = label; return pointToRequest() }
    if (!await checkFace(faceOf(user.name), saveFace)) { button.disabled = false; button.textContent = label; return }
    const got = await attPlace(at);
    if (!got) { button.disabled = false; button.textContent = label; return }
    const uid = cloud ? cloud.userId : user.id, id = `att-${uid}-${day(0)}`, offline = !navigator.onLine;
    let rec = (db.attendance ||= []).find(a => a.id === id);
    const out = !!rec, done = !!rec?.clockOut;
    if (!rec) db.attendance.push(rec = { id, uid, name: user.name, date: day(0), clockIn: time, clockOut: '', place: got.place, inAt: got.at, away: got.away || 0, shift: [workSet().start, officeEnd(officeIndex(user.role)), workSet().limit], offline, device: deviceName() });
    else if (!rec.clockOut) Object.assign(rec, { outDevice: deviceName(), uid, clockOut: time, outPlace: got.place, outAt: got.at, offline: rec.offline || offline });
    if (cloud) cloud.punched(rec); else save();
    refreshClock();
    if (!done) punchDone(out, time, [rec.date === day(0) && fmt(rec.date), out ? rec.outPlace : rec.place,
      out ? `Worked ${hrs(workedMins(rec))} today. See you tomorrow!` : `Logout time is ${fmtTime(shiftFor(user.name, user.role, day(0)).end)}. Have a good day!`,
      offline && 'No internet. It is saved and will be sent by itself.']);
  } catch (err) { alert(err.message); button.disabled = false; button.textContent = label; pointToRequest() }
}
// redraws the page and any clock card still on screen, so the next button shows at once
function refreshClock() {
  route();
  document.querySelectorAll('dialog .attClock').forEach(c => { c.outerHTML = clockCardHtml() });
}
// after a failed clock in, show where to ask for the entry instead
let nudge = false;
function pointToRequest() {
  if (isAdminRole()) return;
  nudge = true;
  if (location.hash === '#/attendance') attendancePage(); else location.hash = '#/attendance';
  setTimeout(() => document.querySelector('.nudge')?.scrollIntoView({ block: 'center' }), 200);
}

// "December 2026", "Dec 2026", "12/2026" and "2026-12" all mean the same month
function csvMonth(v) {
  const t = String(v || '').trim(), names = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  let m, y, x;
  if ((x = /^(\d{4})-(\d{1,2})/.exec(t))) [y, m] = [x[1], +x[2]];
  else if ((x = /^(\d{1,2})[\/-](\d{4})$/.exec(t))) [m, y] = [+x[1], x[2]];
  else if ((x = /^([a-z]{3})[a-z]*[\s\/-]*(\d{2}|\d{4})$/i.exec(t))) [m, y] = [names.indexOf(x[1].toLowerCase()) + 1, x[2].length === 2 ? '20' + x[2] : x[2]];
  return m >= 1 && m <= 12 ? `${y}-${String(m).padStart(2, '0')}` : '';
}

const SLIP_HEAD = ['Name', 'Month', 'Basic', 'Allowance', 'Incentive', 'Overtime', 'Deductions', 'Net Pay', 'Paid On', 'Note'];
function importSlips(sheet) {
  const rows = sheet.filter(r => r.some(c => String(c).trim()));
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/[^a-z]/g, ''));
  const col = n => head.indexOf(n.toLowerCase().replace(/[^a-z]/g, ''));
  if (col('Name') < 0 || col('Month') < 0) return alert('The Excel sheet needs the columns "Name" and "Month". Download the template to see the layout.');
  const bad = [], unknown = [], good = [];
  rows.forEach((r, i) => {
    const get = n => String(r[col(n)] ?? '').trim(), num = n => +get(n).replace(/[₹,\s]|rs\.?/gi, '') || 0;
    const typed = get('Name'), month = csvMonth(get('Month'));
    if (!typed || !month) return bad.push(i + 2);
    const person = db.users.find(u => sameName(u.name, typed)), name = person?.name || typed;
    if (!person) unknown.push(name);
    const p = { name, month, basic: num('Basic'), allowance: num('Allowance'), incentive: num('Incentive'), overtime: num('Overtime'), deductions: num('Deductions'), paidOn: get('Paid On'), note: get('Note') };
    p.net = get('Net Pay') ? num('Net Pay') : p.basic + p.allowance + p.incentive + p.overtime - p.deductions;
    good.push(p);
  });
  good.forEach(p => {
    const old = slipOf(p.name, p.month);
    if (old) Object.assign(old, p); else (db.payslips ||= []).push({ id: `pay-${p.month}-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, ...p, by: user.name, date: day(0) });
  });
  if (good.length) { save(); attMonth = good[0].month; route() }
  alert(`${good.length} pay slip${good.length === 1 ? '' : 's'} saved.` + (bad.length ? `\nSkipped (no name or month) on line ${bad.join(', ')}.` : '') + (unknown.length ? `\nNo login matches: ${unknown.join(', ')}. Only admins can see these.` : ''));
}

function slipTemplate() {
  const people = db.users.filter(u => u.status !== 'Inactive' && !['Super Admin', 'Admin'].includes(u.role));
  saveSheet('payslips-template.xlsx', 'Pay slips', [SLIP_HEAD, ...people.map(u => [u.name, day(0).slice(0, 7), '', '', '', '', '', '', '', ''])]);
}

// one person's month: attendance and compensation on one PDF
async function slipPdf(button, name, month) {
  button.disabled = true;
  try {
    repLib ||= loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')).catch(e => { repLib = null; throw e });
    await repLib;
    const p = payOfMonth(name, month), list = attOf(name, month).slice().reverse(), u = db.users.find(x => x.name === name), doc = new window.jspdf.jsPDF();
    const rs = v => 'Rs. ' + (+v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    doc.setFontSize(15); doc.text(org().company, 14, 16);
    doc.setFontSize(11); doc.text(`Pay slip and monthly report - ${monthName(month)}`, 14, 24);
    doc.setFontSize(9); doc.text(`${name}${u ? ' (' + u.role + ')' : ''}`, 14, 31);
    doc.text(`Days present: ${list.length}    Hours worked: ${hrs(sum(list, workedMins))}`, 14, 36);
    const k = monthMarks(list);
    doc.text(`Late: ${daysOf(k.late, k.lateMin)}    Overtime: ${daysOf(k.over, k.overMin)}`.replace(/[·—]/g, '-'), 14, 41);
    doc.text(`Late marks left: ${k.left}    To cancel them: ${toCancel(k)}`, 14, 46);
    let y = 50;
    const table = (head, body) => { doc.autoTable({ startY: y, head: [head], body, styles: { fontSize: 8 } }); y = doc.lastAutoTable.finalY + 6 };
    if (p) table(['Compensation', 'Amount'], [['Basic', rs(p.basic)], ['Allowance', rs(p.allowance)], ['Incentive', rs(p.incentive)], ['Overtime', rs(p.overtime)], ['Deductions', '- ' + rs(p.deductions)], ['Late cut (' + p.halves + ' half day)', '- ' + rs(p.cut)], ['Net pay', rs(p.final)], ...(p.paidOn ? [['Paid on', p.paidOn]] : []), ...(p.note ? [['Note', p.note]] : [])]);
    else table(['Compensation'], [['Pay slip not uploaded for this month']]);
    if (p?.list.length) table(['Date', 'Type', 'Reason', 'Amount'], p.list.map(x => [fmt(x.date), x.kind === 'incentive' ? 'Incentive' : 'Deduction', x.reason, (x.kind === 'incentive' ? '+ ' : '- ') + rs(x.amount)]));
    const asked = monthRequests(name, month);
    if (asked.length) table(['Request', 'Date', 'Time', 'Reason'], asked.map(q => [reqType(q), reqDates(q), reqTimes(q).replace('—', '-'), q.reason]));
    table(['Date', 'Clock in', 'Clock out', 'Hours', 'Remark', 'Place'], list.length ? list.map(a => [fmt(a.date), fmtTime(a.clockIn), a.clockOut ? fmtTime(a.clockOut) : '-', a.clockOut ? hrs(workedMins(a)) : '-', remark(a).replace('·', '/') || '-', a.place]) : [[{ content: 'No clock in recorded', colSpan: 6 }]]);
    doc.save(`payslip-${name.replace(/\s+/g, '-').toLowerCase()}-${month}.pdf`);
  } catch (err) { console.error(err); alert('Could not make the PDF. Check your internet connection and try again.') }
  button.disabled = false;
}

// the Clock In / Clock Out card, on this page and on the Dashboard
function clockCardHtml() {
  const mine = (db.attendance || []).find(a => a.name === user.name && a.date === day(0));
  return `<div class="card attClock"><div><div class="mute">Today, ${esc(fmt(day(0)))}</div>
      <b>${!mine ? 'You have not clocked in' : !mine.clockOut ? `Clocked in at ${fmtTime(mine.clockIn)}` : `${fmtTime(mine.clockIn)} to ${fmtTime(mine.clockOut)} · ${hrs(workedMins(mine))}`}</b>
      <div class="mute">${mine && !mine.clockOut ? `Logout time ${fmtTime(shiftFor(user.name, user.role, day(0)).end)} · ` : ''}${mine ? esc(mine.place) + (dayMarks(mine).late ? ' · <span class="tag red">Late</span>' : '') + (cloud && pendingPunches().some(p => p.id === mine.id) ? ' · <span class="tag wait">Waiting to send</span>' : '') : `Starts ${fmtTime(shiftFor(user.name, user.role, day(0)).start)}. ${myOffice() ? `Works within ${myOffice().radius} m of the ${esc(myOffice().name)}, or as field work` : 'Your location is recorded'}`}</div>${remindButton()}</div>
    ${mine?.clockOut ? '<span class="tag good">Done for today</span>' : `<button type="button" class="primary" data-clock>${mine ? 'Clock Out' : 'Clock In'}</button>`}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('button[data-clock]'); if (b) attClock(b) });

// the menu link always opens the main page, not the person last looked at
document.addEventListener('click', e => {
  if (!e.target.closest('a[href="#/attendance"]')) return;
  attPerson = ''; attMonth = '';
  if (location.hash === '#/attendance') attendancePage(); // same address, so nothing else redraws it
});

function attendancePage() {
  const boss = isAdminRole(), thisMonth = day(0).slice(0, 7);
  attMonth ||= thisMonth;
  const months = [...new Set([thisMonth, attMonth, ...(db.attendance || []).map(a => a.date.slice(0, 7)), ...(db.payslips || []).map(p => p.month)])].sort().reverse();
  const staffNames = [...new Set([...db.users.filter(u => u.status !== 'Inactive' && !['Super Admin', 'Admin'].includes(u.role)).map(u => u.name), ...(db.payslips || []).map(p => p.name), ...(db.attendance || []).map(a => a.name)])];
  const person = boss ? attPerson : user.name;
  const mine = (db.attendance || []).find(a => a.name === user.name && a.date === day(0));
  const pdfBtn = (n, m) => `<button type="button" class="attDl" data-slip="${esc(n)}" data-month="${m}" title="Download pay slip and report as PDF"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>Download PDF</button>`;
  const editBtn = (n, m) => boss ? `<button type="button" class="attDl" data-pay="${esc(n)}" data-month="${m}">✎ Edit pay</button> ` : '';
  // admin marks the month's pay as paid; everyone else just sees whether it is
  const paidBtn = (n, m) => { const p = slipOf(n, m); if (!p) return ''; if (!boss) return p.paidOn ? '<span class="tag good">Paid</span> ' : '<span class="tag wait">Not paid</span> ';
    return `<button type="button" class="attDl ${p.paidOn ? 'paid' : ''}" data-paid="${esc(n)}" data-month="${m}" title="${p.paidOn ? 'Paid on ' + esc(p.paidOn) + '. Click to undo' : 'Mark this pay as paid'}">${p.paidOn ? '✓ Paid' : 'Mark paid'}</button> ` };
  const table = (head, rows, empty) => `<div class="card scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.length ? rows.join('') : `<tr><td colspan="${head.length}" class="mute">${empty}</td></tr>`}</table></div>`;


  let body;
  if (!person) {
    const today = (db.attendance || []).filter(a => a.date === day(0));
    body = `<h3>Today</h3><p class="mute">${today.length} of ${staffNames.length} clocked in</p>
      ${table(['Name', 'Clock in', 'Clock out', 'Remark', 'Place', 'Device'], staffNames.map(n => { const a = today.find(x => x.name === n), asked = (db.attRequests || []).filter(q => q.name === n && (q.sent === day(0) || (q.date <= day(0) && day(0) <= (q.to || q.date)))).map(q => `<div><span class="tag ${q.status === 'Approved' ? 'good' : q.status === 'Rejected' ? 'red' : 'wait'}">${esc(reqType(q))} · ${q.status}</span> <span class="mute">${esc(q.reason)}${sentInfo(q) ? ' · ' + esc(sentInfo(q)) : ''}</span></div>`).join(''); return `<tr class="attRow" data-person="${esc(n)}"><td>${esc(who(n))}</td><td>${a ? fmtTime(a.clockIn) : onLeave(n, day(0)) ? '<span class="tag mid">On leave</span>' : '<span class="tag wait">Not yet</span>'}</td><td>${a?.clockOut ? fmtTime(a.clockOut) : '—'}</td><td>${a ? remarkTags(a) : ''}${asked || (a ? '' : '—')}</td><td>${a ? esc(a.place) : '—'}</td><td>${a ? devices(a) : '—'}</td></tr>` }), 'No staff yet')}
      <h3>${esc(monthName(attMonth))}</h3><p class="mute">Click a name to see that person's report.</p>
      ${table(['Name', 'Days present', 'Hours', 'Late', 'Overtime', 'Late left', 'Overtime needed', 'Late cut', 'Net pay', 'Report'], staffNames.map(n => { const list = attOf(n, attMonth), p = payOfMonth(n, attMonth), k = monthMarks(list); return `<tr class="attRow" data-person="${esc(n)}"><td><b>${esc(who(n))}</b> ›</td><td>${list.length}</td><td>${hrs(sum(list, workedMins))}</td><td>${daysOf(k.late, k.lateMin)}</td><td>${daysOf(k.over, k.overMin)}</td><td><b>${k.left}</b></td><td>${toCancel(k)}</td><td>${p ? cutText(p) : '—'}</td><td>${p ? money(p.final) : '<span class="mute">Not added</span>'}</td><td style="white-space:nowrap">${paidBtn(n, attMonth)}${editBtn(n, attMonth)}${pdfBtn(n, attMonth)}</td></tr>` }), 'No staff yet')}`;
  } else {
    const list = attOf(person, attMonth), p = payOfMonth(person, attMonth);
    const k = monthMarks(list);
    const history = months.filter(m => slipOf(person, m) || attOf(person, m).length);
    body = `<h3>${esc(who(person))} · ${esc(monthName(attMonth))}</h3>
      <div class="attTiles"><div class="card"><div class="mute">Days present</div><b>${list.length}</b></div><div class="card"><div class="mute">Hours worked</div><b>${hrs(sum(list, workedMins))}</b></div><div class="card"><div class="mute">Late marks</div><b>${daysOf(k.late, k.lateMin)}</b></div><div class="card"><div class="mute">Overtime</div><b>${daysOf(k.over, k.overMin)}</b></div><div class="card"><div class="mute">Late left</div><b>${k.left}</b></div><div class="card"><div class="mute">Overtime needed</div><b>${k.left ? span(k.need) : '—'}</b></div><div class="card"><div class="mute">Late cut</div><b>${p ? cutText(p) : '—'}</b></div><div class="card"><div class="mute">Net pay</div><b>${p ? money(p.final) : '—'}</b></div></div>
      <p class="mute">${k.late} late − ${k.over} overtime = <b>${k.left} late mark${k.left === 1 ? '' : 's'}</b>. To cancel: <b>${toCancel(k)}</b>. Every ${workSet().every} late marks left cut half a day's salary. Late means clocking in ${workSet().limit} minutes or more after ${fmtTime(workSet().start)}; overtime means clocking out ${workSet().limit} minutes or more after ${fmtTime(officeEnd(officeIndex(db.users.find(u => u.name === person)?.role || '')))}.</p>
      <div class="payBtns">${boss ? `<button type="button" class="attDl" data-adjust="incentive">+ Incentive</button> <button type="button" class="attDl" data-adjust="deduction">− Deduction</button> ` : ''}${paidBtn(person, attMonth)}${editBtn(person, attMonth)}${pdfBtn(person, attMonth)}${boss ? (faceOf(person) ? ' <button type="button" class="attDl" data-faceoff>Reset face registration</button>' : ' <span class="faceNone">👤 Face not registered yet</span>') : ''}</div>
      <h3>Incentives and deductions</h3>
      ${table(['Date', 'Type', 'Reason', 'Amount', 'Added by', ...(boss ? [''] : [])], (p?.list || []).map(x => `<tr><td>${esc(fmt(x.date))}</td><td><span class="tag ${x.kind === 'incentive' ? 'good' : 'red'}">${x.kind === 'incentive' ? 'Incentive' : 'Deduction'}</span></td><td>${esc(x.reason)}</td><td>${x.kind === 'incentive' ? '+' : '−'} ${money(x.amount)}</td><td>${esc(x.by)}</td>${boss ? `<td><button type="button" class="btn" data-unadjust="${esc(x.id)}">Remove</button></td>` : ''}</tr>`), 'None added this month')}
            ${p ? `<p class="mute">Basic ${money(p.basic)} · Allowance ${money(p.allowance)} · Incentive ${money(p.incentive)} · Overtime ${money(p.overtime)} · Deductions ${money(p.deductions)}${p.plus ? ' · Added incentive ' + money(p.plus) : ''}${p.minus ? ' · Added deduction ' + money(p.minus) : ''} · Late cut ${money(p.cut)}${p.paidOn ? ' · Paid on ' + esc(p.paidOn) : ''}${p.note ? ' · ' + esc(p.note) : ''}</p>` : ''}
      <h3>Leave and requests</h3>
      ${table(['Type', 'Date', 'Time', 'Reason', 'Sent', 'Status'], monthRequests(person, attMonth, true).map(q => `<tr><td>${esc(reqType(q))}</td><td>${esc(reqDates(q))}</td><td>${esc(reqTimes(q))}</td><td>${esc(q.reason)}</td><td>${esc(sentInfo(q) || fmt(q.sent))}</td><td>${q.status}${q.decidedBy ? ' by ' + esc(q.decidedBy) : ''}</td></tr>`), 'None this month')}
      <h3>Attendance</h3>
      ${table(['Date', 'Clock in', 'Clock out', 'Hours', 'Remark', 'Place', 'Device'], list.map(a => `<tr><td>${esc(fmt(a.date))}</td><td>${fmtTime(a.clockIn)}</td><td>${a.clockOut ? fmtTime(a.clockOut) : '—'}</td><td>${hrs(workedMins(a))}</td><td>${remarkTags(a)}</td><td>${esc(a.place)}</td><td>${devices(a)}</td></tr>`), 'No clock in recorded this month')}
      <h3>Monthly records</h3>
      ${table(['Month', 'Days present', 'Hours', 'Late', 'Overtime', 'Late left', 'Late cut', 'Net pay', 'Report'], history.map(m => { const l = attOf(person, m), s = payOfMonth(person, m); return `<tr><td>${esc(monthName(m))}</td><td>${l.length}</td><td>${hrs(sum(l, workedMins))}</td><td>${daysOf(monthMarks(l).late, monthMarks(l).lateMin)}</td><td>${daysOf(monthMarks(l).over, monthMarks(l).overMin)}</td><td>${monthMarks(l).left}</td><td>${s ? cutText(s) : '—'}</td><td>${s ? money(s.final) : '—'}</td><td style="white-space:nowrap">${paidBtn(person, m)}${editBtn(person, m)}${pdfBtn(person, m)}</td></tr>` }), 'No records yet')}`;
  }

  $('#main').innerHTML = `<div class="attPage">${boss && person ? '<button type="button" class="btn attBack" data-allstaff>← All staff</button>' : ''}<div class="attHead"><h2>Clock In &amp; Out · Compensation</h2>
      <label>Month <select data-month-pick>${months.map(m => `<option value="${m}" ${m === attMonth ? 'selected' : ''}>${esc(monthName(m))}</option>`).join('')}</select></label>
      ${boss ? `<label>Staff <select data-person-pick><option value="">All staff</option>${staffNames.map(n => `<option value="${esc(n)}" ${n === attPerson ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <button type="button" class="btn" data-office>⚙ Office &amp; timings</button>
      <button type="button" class="btn" data-template>Excel template</button><label class="btn primary">↑ Upload pay slips Excel<input type="file" accept=".xlsx,.xls" data-slipfile hidden></label>` : ''}</div>
    ${cloud?.noAttendance ? '<p class="bad">Nothing on this page is saved yet: run attendance.sql in Supabase once.</p>' : ''}
    ${clockCardHtml()}${requestsHtml(!person && isAdminRole() ? (faceOf(user.name) ? '<button type="button" class="attDl" data-faceoff>Reset my face registration</button>' : '<span class="faceNone">👤 Your face is not registered yet</span>') : '')}${body}</div>`;

  const page = document.querySelector('.attPage');
  page.onclick = e => {
    const b = e.target.closest('button');
    if (!b) { const row = e.target.closest('[data-person]'); if (row) { attPerson = row.dataset.person; attendancePage() } return }
    if (b.hasAttribute('data-office')) officeDialog();
    if (b.hasAttribute('data-allstaff')) { attPerson = ''; attendancePage() }
    if (b.dataset.slip) slipPdf(b, b.dataset.slip, b.dataset.month);
    else if (b.dataset.adjust) adjustDialog(person, attMonth, b.dataset.adjust);
    else if (b.dataset.unadjust) removeAdjust(person, attMonth, b.dataset.unadjust);
    else if (b.dataset.paid) togglePaid(b.dataset.paid, b.dataset.month);
    else if (b.dataset.request) requestDialog(b.dataset.request);
    else if (b.dataset.approve) decideRequest(b.dataset.approve, true);
    else if (b.dataset.reject) decideRequest(b.dataset.reject, false);
    else if (b.hasAttribute('data-faceoff')) resetFace(person || user.name);
    else if (b.dataset.pay) payDialog(b.dataset.pay, b.dataset.month);
    else if (b.hasAttribute('data-template')) slipTemplate();
  };
  page.onchange = e => {
    const t = e.target;
    if (t.matches('[data-month-pick]')) { attMonth = t.value; attendancePage() }
    else if (t.matches('[data-person-pick]')) { attPerson = t.value; attendancePage() }
    else if (t.matches('[data-slipfile]') && t.files[0]) { readSheet(t.files[0]).then(rows => rows && importSlips(rows)); t.value = '' }
  };
}

// "19.04, 72.85", or a full Google Maps address that holds the pin
function readPoint(text) {
  const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(text) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(text) || /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/.exec(text);
  return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { lat: +m[1], lng: +m[2] } : null;
}

function officeDialog() {
  const w = workSet(), d = document.createElement('dialog'); d.className = 'readyDlg officeDlg';
  d.innerHTML = `<form novalidate><div class="rdHead"><b>Office &amp; timings</b><button type="button" class="btn" data-x>Close</button></div>
    <div class="officeRow"><label>Work starts<input type="time" name="start" value="${esc(w.start)}"></label><label>Work ends (other offices)<input type="time" name="end" value="${esc(w.end)}"></label><label>Late / overtime after (minutes)<input type="number" name="limit" min="1" value="${+w.limit}"></label></div>
    <div class="officeRow"><label>Late marks for a half day cut<input type="number" name="every" min="1" value="${+w.every}"></label><label>Days in a salary month<input type="number" name="monthDays" min="1" max="31" value="${+w.monthDays}"></label></div>
    ${w.offices.map((o, i) => `<fieldset><legend>${esc(o.name)}</legend><label>Location<input name="at${i}" value="${o.lat === '' ? '' : esc(o.lat + ', ' + o.lng)}" placeholder="19.0483, 72.8590 or a Google Maps address"></label>
      <div class="officeRow"><label>Radius (metres)<input type="number" name="radius${i}" min="20" value="${+o.radius}"></label><button type="button" class="btn" data-here="${i}">📍 Use where I am now</button></div><label>Logout time<input type="time" name="end${i}" value="${esc(officeEnd(i))}"></label></fieldset>`).join('')}
    <p class="mute">In Google Maps, right-click the office and click the numbers to copy them. Leave a location empty to record without checking the distance.</p>
    <div class="actions"><button type="submit" class="primary">Save</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const form = d.querySelector('form'), f = form.elements;
  d.querySelectorAll('[data-here]').forEach(b => b.onclick = async () => { try { const at = await whereAmI(); f['at' + b.dataset.here].value = at.lat.toFixed(7) + ', ' + at.lng.toFixed(7) } catch (err) { alert(err.message) } });
  form.onsubmit = e => {
    e.preventDefault();
    const limit = +f.limit.value, every = Math.floor(+f.every.value), monthDays = +f.monthDays.value;
    if (!(every >= 1) || !(monthDays >= 1 && monthDays <= 31)) return alert('Enter the late marks for a half day and the days in a salary month.');
    if (!f.start.value || !f.end.value || f.end.value <= f.start.value || !(limit > 0)) return alert('Enter a start time, a later end time and the minutes.');
    const offices = [];
    for (const [i, o] of w.offices.entries()) {
      const text = f['at' + i].value.trim(), at = text ? readPoint(text) : { lat: '', lng: '' }, radius = +f['radius' + i].value;
      if (!at) return alert(o.name + ': that location could not be read. Paste numbers like 19.0483, 72.8590. A short maps.app.goo.gl link does not work; open it first and copy the long address.');
      if (!(radius >= 20)) return alert(o.name + ': the radius must be 20 metres or more.');
      const end = f['end' + i].value;
      if (end && end <= f.start.value) return alert(o.name + ': the logout time must be after work starts.');
      offices.push({ name: o.name, ...at, radius, end });
    }
    if (!db.settings.length) db.settings.push({ id: 'org' });
    db.settings[0].work = { start: f.start.value, end: f.end.value, limit, every, monthDays, offices };
    save(); d.close(); route();
  };
}

// Demo only: sample clock ins for last month and this month, and pay slips, so the page has something to show.
// Never runs with Supabase. Sundays are off; a few days are late or overtime.
function seedAttendance() {
  if (db.attSeeded) return;
  const now = new Date(), pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const clock = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`, today = iso(now);
  const people = db.users.filter(u => u.status !== 'Inactive' && !['Super Admin', 'Admin'].includes(u.role));
  const has = new Set(db.attendance.map(a => a.id));
  people.forEach((u, p) => {
    const place = u.role === 'Mahim Dispatch' ? 'Mahim' : u.role === 'Bhiwandi Dispatch' ? 'Bhiwandi' : 'Sion office';
    for (let d = new Date(now.getFullYear(), now.getMonth() - 1, 1); iso(d) <= today; d.setDate(d.getDate() + 1)) {
      const date = iso(d), n = (d.getDate() * 7 + p * 5 + d.getMonth()) % 23, id = `att-${u.id}-${date}`;
      // today: only the dispatch people, so everyone else can still try Clock In
      if (d.getDay() === 0 || n === 0 || has.has(id) || (date === today && !/Dispatch/.test(u.role))) continue;
      const late = n === 3 || n === 11 || (p % 3 === 0 && n === 17), over = n === 7 || n === 19;
      db.attendance.push({ id, name: u.name, date, clockIn: clock((late ? 635 : 595) + n % 9), clockOut: date === today ? '' : clock((over ? 1175 : 1140) + n % 7),
        place: /^Sales/.test(u.role) && n === 5 ? 'On field: customer visit' : place, shift: ['10:00', '19:00', 30] });
    }
    for (let back = 2; back >= 0; back--) {
      const month = iso(new Date(now.getFullYear(), now.getMonth() - back, 1)).slice(0, 7);
      if (slipOf(u.name, month)) continue;
      const basic = /Manager/.test(u.role) ? 35000 : /Operations|Head/.test(u.role) ? 28000 : /Sales/.test(u.role) ? 22000 : 18000;
      const allowance = 2000, incentive = /^Sales/.test(u.role) ? 1500 + p * 500 : 0, overtime = back * 300 + p % 3 * 200, deductions = 500;
      db.payslips.push({ id: `pay-${month}-${u.id}`, name: u.name, month, basic, allowance, incentive, overtime, deductions, net: basic + allowance + incentive + overtime - deductions,
        paidOn: back ? '05/' + iso(new Date(now.getFullYear(), now.getMonth() - back + 1, 1)).slice(5, 7) : '', note: back ? '' : 'Not paid yet' });
    }
  });
  db.attSeeded = true;
}

function addPay(name, month, parts) {
  const old = slipOf(name, month);
  if (old) Object.assign(old, parts); else (db.payslips ||= []).push({ id: `pay-${month}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, month, ...parts, by: user.name, date: day(0) });
}

// admin changes one person's pay for one month; the net pay follows the parts until it is typed by hand
function payDialog(name, month) {
  if (!isAdminRole()) return;
  // a month without a pay slip starts from the person's latest earlier basic and allowance
  const last = (db.payslips || []).filter(x => sameName(x.name, name) && x.month < month).sort((a, b) => b.month.localeCompare(a.month))[0];
  const p = slipOf(name, month) || (last ? { basic: last.basic, allowance: last.allowance, net: (+last.basic || 0) + (+last.allowance || 0) } : {}), d = document.createElement('dialog'); d.className = 'readyDlg officeDlg';
  const num = (k, label) => `<label>${label}<input type="number" step="any" name="${k}" value="${p[k] ?? ''}"></label>`;
  d.innerHTML = `<form><div class="rdHead"><b>Pay · ${esc(name)} · ${esc(monthName(month))}</b><button type="button" class="btn" data-x>Close</button></div>
    <div class="officeRow">${num('basic', 'Basic')}${num('allowance', 'Allowance')}</div>
    <div class="officeRow">${num('incentive', 'Incentive')}${num('overtime', 'Overtime')}</div>
    <div class="officeRow">${num('deductions', 'Deductions')}${num('net', 'Net pay before late cut')}</div>
    <div class="officeRow"><label>Paid on<input name="paidOn" value="${esc(p.paidOn || '')}"></label><label>Note<input name="note" value="${esc(p.note || '')}"></label></div>
    <div class="actions"><button type="submit" class="primary">Save</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const form = d.querySelector('form'), f = form.elements;
  form.oninput = e => { if (['basic', 'allowance', 'incentive', 'overtime', 'deductions'].includes(e.target.name)) f.net.value = +f.basic.value + +f.allowance.value + +f.incentive.value + +f.overtime.value - +f.deductions.value };
  form.onsubmit = e => {
    e.preventDefault();
    if (f.net.value === '') return alert('Enter the net pay.');
    const rec = { name, month, paidOn: f.paidOn.value.trim(), note: f.note.value.trim() };
    ['basic', 'allowance', 'incentive', 'overtime', 'deductions', 'net'].forEach(k => rec[k] = +f[k].value || 0);
    addPay(name, month, rec);
    save(); d.close(); route();
  };
}

// an incentive or a deduction with its reason, added on top of the month's pay
function adjustDialog(name, month, kind) {
  if (!isAdminRole()) return;
  const title = kind === 'incentive' ? 'Add incentive' : 'Add deduction', d = document.createElement('dialog'); d.className = 'readyDlg officeDlg';
  d.innerHTML = `<form><div class="rdHead"><b>${title} · ${esc(name)} · ${esc(monthName(month))}</b><button type="button" class="btn" data-x>Close</button></div>
    <label>Amount (₹)<input type="number" name="amount" min="1" step="any" required></label>
    <label>Reason<input name="reason" maxlength="200" required></label>
    <div class="actions"><button type="submit" class="primary">${title}</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const form = d.querySelector('form'), f = form.elements;
  form.onsubmit = e => {
    e.preventDefault();
    const amount = +f.amount.value, reason = f.reason.value.trim();
    if (!(amount > 0) || !reason) return alert('Enter the amount and the reason.');
    if (!slipOf(name, month)) {
      const last = (db.payslips || []).filter(x => sameName(x.name, name) && x.month < month).sort((a, b) => b.month.localeCompare(a.month))[0];
      const basic = +last?.basic || 0, allowance = +last?.allowance || 0;
      addPay(name, month, { basic, allowance, incentive: 0, overtime: 0, deductions: 0, net: basic + allowance });
    }
    const slip = slipOf(name, month);
    slip.adjust = [...(slip.adjust || []), { id: 'adj' + Date.now(), kind, amount, reason, date: day(0), time: timeNow(), by: user.name }];
    save(); d.close(); route();
  };
}
async function removeAdjust(name, month, id) {
  const slip = slipOf(name, month);
  if (!isAdminRole() || !slip || !await ask('Remove this entry?')) return;
  slip.adjust = (slip.adjust || []).filter(x => x.id !== id);
  save(); route();
}

async function togglePaid(name, month) {
  const p = slipOf(name, month); if (!isAdminRole() || !p) return;
  if (p.paidOn) { if (!await ask(`Mark ${name}'s pay for ${monthName(month)} as not paid?`)) return; p.paidOn = '' }
  else { if (!await ask(`Mark ${name}'s pay of ${money(payOfMonth(name, month).final)} for ${monthName(month)} as paid?`)) return; p.paidOn = fmt(day(0)); if (/^not paid/i.test(p.note || '')) p.note = '' }
  save(); route();
}

// ---------- face registration ----------
const faceOf = name => (db.faces || []).find(f => sameName(f.name, name))?.descriptor;
function saveFace(descriptor) {
  (db.faces ||= []).push({ id: `face-${cloud ? cloud.userId : user.id}`, name: user.name, descriptor });
  save();
}
async function resetFace(name) {
  if (!isAdminRole() || !await ask(`Delete ${name}'s registered face? They register again at their next clock in.`)) return;
  db.faces = db.faces.filter(f => !sameName(f.name, name)); save(); route();
}

// ---------- requests: the employee asks, admin or operations approves ----------
const reqType = q => q.type || 'Missed clock in';
const reqDates = q => fmt(q.date) + (q.to && q.to !== q.date ? ' to ' + fmt(q.to) : '');
const reqTimes = q => q.half || (q.clockIn ? fmtTime(q.clockIn) + (q.clockOut ? ' to ' + fmtTime(q.clockOut) : '') : '—');
const sentInfo = q => [q.sentTime && `sent ${q.sent === q.date ? '' : fmt(q.sent) + ' '}${fmtTime(q.sentTime)}`, q.device && 'from ' + q.device.toLowerCase()].filter(Boolean).join(' ');
const devices = a => [...new Set([a.device, a.outDevice].filter(Boolean))].join(' / ') || '—';
const onLeave = (name, date) => (db.attRequests || []).some(q => q.status === 'Approved' && q.type === 'Leave' && q.name === name && q.date <= date && date <= (q.to || q.date));
const monthRequests = (name, month, every) => (db.attRequests || []).filter(q => (every || q.status === 'Approved') && q.name === name && q.date.slice(0, 7) <= month && month <= (q.to || q.date).slice(0, 7)).sort((a, b) => a.date.localeCompare(b.date));
const canApproveEntry = () => ['Super Admin', 'Admin', 'Operations'].includes(user.role);
const openRequests = () => (db.attRequests || []).filter(q => q.status === 'Pending' && canApproveEntry() && (q.name !== user.name || isAdminRole()));
// one button per kind of request; "forgot to clock in" is only asked while today has no clock in and it is late
function requestButtons() {
  if (isAdminRole()) return '';
  const clockedIn = (db.attendance || []).some(a => a.name === user.name && a.date === day(0)), forgot = !clockedIn && mins(timeNow()) > mins(workSet().start) + +workSet().limit;
  return `<div class="reqBtns">${clockedIn ? '<b>Request for</b>' : ''}${Object.keys(REQUEST_TYPES).map(t => `<button type="button" class="attDl${nudge && t === 'Missed clock in' ? ' nudge' : ''}" data-request="${t}">${t === 'Missed clock in' && forgot ? 'Forgot to clock in? Send a request' : t}</button>`).join('')}</div>`;
}
function requestsHtml(side = '') {
  const mine = (db.attRequests || []).filter(q => q.name === user.name).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5), waiting = openRequests();
  const tag = q => `<span class="tag ${q.status === 'Approved' ? 'good' : q.status === 'Rejected' ? 'red' : 'wait'}">${q.status}</span>${q.decidedBy ? ` <span class="mute">by ${esc(q.decidedBy)}${q.answer ? ': ' + esc(q.answer) : ''}</span>` : ''}`;
  const rows = (list, approve) => `<div class="card scroll"><table><tr>${approve ? '<th>Name</th>' : ''}<th>Type</th><th>Date</th><th>Time</th><th>Reason</th><th>${approve ? '' : 'Status'}</th></tr>${list.map(q => `<tr>${approve ? `<td>${esc(who(q.name))}</td>` : ''}<td>${esc(reqType(q))}</td><td>${esc(reqDates(q))}</td><td>${esc(reqTimes(q))}</td><td>${esc(q.reason)}</td><td style="white-space:nowrap">${approve ? `<button type="button" class="attDl" data-approve="${esc(q.id)}">Approve</button> <button type="button" class="attDl" data-reject="${esc(q.id)}">Reject</button>` : tag(q)}</td></tr>`).join('')}</table></div>`;
  return (waiting.length ? `<h3>Requests waiting for approval (${waiting.length})</h3>${rows(waiting, true)}` : '')
    + `<div class="reqRow">${requestButtons()}${side}</div>`
    + (mine.length ? `<h3>My requests</h3>${rows(mine)}` : '');
}

const ENTRY_REASONS = ['Phone not working', 'Phone battery was dead', 'Left phone at home', 'No internet', 'Forgot to clock in', 'Forgot to clock out', 'Camera not working', 'Face not matching', 'Location not working', 'App not opening', 'On field work or customer visit'];

// what each kind of request asks for
const REQUEST_TYPES = {
  'Missed clock in': { fields: ['date', 'times', 'reason'], label: 'Why was it not entered', reasons: ENTRY_REASONS },
  'Half day': { fields: ['date', 'half', 'reason'], label: 'Reason', reasons: ['Not feeling well', 'Doctor visit', 'Family function', 'Personal work', 'Emergency'] },
  'Leave': { fields: ['date', 'to', 'reason'], label: 'Reason', reasons: ['Not feeling well', 'Family function', 'Personal work', 'Emergency', 'Out of town'] },
  'Outside office work': { fields: ['date', 'times', 'reason'], label: 'Details', reasons: ['Customer visit', 'Bank work', 'Delivery or pickup', 'Supplier visit', 'Courier'] },
  'Other': { fields: ['date', 'reason'], label: 'Details', reasons: [] }
};

function requestDialog(first = 'Missed clock in') {
  nudge = false; document.querySelector('.nudge')?.classList.remove('nudge');
  const d = document.createElement('dialog'); d.className = 'readyDlg officeDlg';
  d.innerHTML = `<form><div class="rdHead"><b>Send a request</b><button type="button" class="btn" data-x>Close</button></div>
    <div class="reasonBtns" data-types>${Object.keys(REQUEST_TYPES).map(x => `<button type="button">${x}</button>`).join('')}</div><div data-fields></div>
    <div class="actions"><button type="submit" class="primary">Send for approval</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const form = d.querySelector('form'), f = form.elements, types = d.querySelector('[data-types]'), box = d.querySelector('[data-fields]');
  const star = '<span class="reqStar">*</span>';
  let type;
  const show = name => {
    type = name;
    const t = REQUEST_TYPES[name], has = x => t.fields.includes(x);
    for (const b of types.children) b.setAttribute('aria-pressed', b.textContent === name);
    box.innerHTML = `<div class="officeRow"><label>${has('to') ? 'From date' : 'Date'} ${star}<input type="date" name="date" ${name === 'Missed clock in' ? `max="${day(0)}"` : ''} value="${day(0)}" required></label>
        ${has('to') ? `<label>To date ${star}<input type="date" name="to" value="${day(0)}" required></label>` : ''}
        ${has('half') ? `<label>Which half ${star}<select name="half" required><option>First half</option><option>Second half</option></select></label>` : ''}</div>
      ${has('times') ? `<div class="officeRow"><label>${name === 'Missed clock in' ? 'Clock in time' : 'From time'} ${star}<input type="time" name="clockIn" required></label>${name === 'Missed clock in' ? '' : `<label>To time (leave blank if not done)<span class="clearWrap"><input type="time" name="clockOut"><button type="button" class="btn" data-clear hidden>Clear</button></span></label>`}</div>` : ''}
      <label>${t.label} ${star}<input name="reason" maxlength="200" placeholder="${t.reasons.length ? 'Tap one below or type your own' : 'Type here'}" autocomplete="off" required></label>
      <div class="reasonBtns" data-reasons>${t.reasons.map(x => `<button type="button" aria-pressed="false">${esc(x)}</button>`).join('')}</div>`;
    const clear = box.querySelector('[data-clear]'), reasons = box.querySelector('[data-reasons]');
    if (clear) { f.clockOut.oninput = () => { clear.hidden = !f.clockOut.value }; clear.onclick = () => { f.clockOut.value = ''; clear.hidden = true } }
    const mark = () => { for (const b of reasons.children) b.setAttribute('aria-pressed', b.textContent === f.reason.value) };
    reasons.onclick = e => { const b = e.target.closest('button'); if (b) { f.reason.value = b.textContent; mark() } };
    f.reason.oninput = mark;
    if (name === 'Missed clock in') {
      // today's clock in time starts as the time the CRM was opened on this device; it can be changed
      const fill = () => { f.clockIn.value = f.date.value === day(0) ? openedToday() : '' };
      f.date.onchange = fill; fill();
    }
  };
  types.onclick = e => { const b = e.target.closest('button'); if (b) show(b.textContent) };
  show(first);
  form.onsubmit = e => {
    e.preventDefault();
    const q = { type };
    for (const k of ['date', 'to', 'half', 'clockIn', 'clockOut', 'reason']) if (f[k]) q[k] = f[k].value.trim();
    const needs = REQUEST_TYPES[type].fields;
    if (!q.date || !q.reason || (needs.includes('to') && !q.to) || (needs.includes('times') && !q.clockIn)) return alert('Fill in all the fields marked with a star.');
    if (type === 'Missed clock in' && q.date > day(0)) return alert('The date cannot be in the future.');
    if (q.to && q.to < q.date) return alert('The to date must be on or after the from date.');
    if (q.clockOut && q.clockOut <= q.clockIn) return alert('The second time must be after the first.');
    if ((db.attRequests || []).some(x => x.name === user.name && reqType(x) === type && x.status !== 'Rejected' && x.date <= (q.to || q.date) && q.date <= (x.to || x.date))) return alert('You have already sent this request for that date.');
    const uid = cloud ? cloud.userId : user.id;
    (db.attRequests ||= []).push({ id: `req-${uid}-${Date.now()}`, uid, name: user.name, clockIn: '', clockOut: '', ...q, status: 'Pending', sent: day(0), sentTime: timeNow(), device: deviceName() });
    save(); d.close(); route();
  };
}

async function decideRequest(id, yes) {
  const q = (db.attRequests || []).find(x => x.id === id);
  if (!q || q.status !== 'Pending' || !openRequests().includes(q)) return;
  let answer = '';
  const type = reqType(q);
  if (yes) { if (!await ask(`Approve ${type.toLowerCase()} for ${q.name}?\n${reqDates(q)}${q.clockIn || q.half ? ', ' + reqTimes(q) : ''}\n${q.reason}`)) return }
  else { answer = (await askText('Why is it rejected?') || '').trim(); if (!answer) return }
  Object.assign(q, { status: yes ? 'Approved' : 'Rejected', decidedBy: user.name, decidedOn: day(0), answer });
  // only a missed clock in or outside work adds attendance; outside work never changes times already recorded
  if (yes && (type === 'Missed clock in' || type === 'Outside office work')) {
    const recId = `att-${q.uid}-${q.date}`, w = workSet(), old = (db.attendance ||= []).find(a => a.id === recId), outside = type === 'Outside office work';
    if (!old || !outside) {
      const rec = { id: recId, uid: q.uid, name: q.name, date: q.date, clockIn: q.clockIn, clockOut: q.clockOut || old?.clockOut || '', place: old?.place || (outside ? 'Outside work: ' + q.reason : 'Added by request'), byRequest: true, approvedBy: user.name, shift: old?.shift || [w.start, w.end, w.limit] };
      if (old) Object.assign(old, rec); else db.attendance.push(rec);
    }
  }
  save(); route();
}

// keeps what the no-internet screen needs, and shows waiting clock ins until they are sent
function offlineReady() {
  db.faces ||= []; db.attRequests ||= [];
  if (!cloud) return;
  pendingPunches().filter(p => p.uid === cloud.userId).forEach(p => { const i = db.attendance.findIndex(a => a.id === p.id); if (i < 0) db.attendance.push(p); else db.attendance[i] = p });
  const snap = readJson(SNAP, {}), mineFace = faceOf(user.name);
  // a face registered while offline is saved now
  if (!mineFace && snap.id === cloud.userId && snap.newFace && snap.face) saveFace(snap.face);
  const w = workSet();
  localStorage.setItem(SNAP, JSON.stringify({ id: cloud.userId, name: user.name, face: faceOf(user.name) || null, office: myOffice(), shift: [w.start, w.end, w.limit], today: db.attendance.find(a => a.name === user.name && a.date === day(0)) || null }));
  cloud.flush();
}
addEventListener('punch-sent', () => { if (location.hash === '#/attendance' || location.hash === '#/home') route() });
addEventListener('load', () => setTimeout(() => { if (typeof user !== 'undefined' && user) { offlineReady(); warmFaces(); greet() } }, 1500));

// ---------- reminders on the phone ----------
// my calls, follow-ups, payment reminders and tasks for the next 30 days, each to ring 10 minutes before
function upcomingReminders() {
  const last = day(30), now = Date.now();
  return allReminders().filter(x => x.kind !== 'inactive' && x.date >= day(0) && x.date <= last && (x.owner || user.name) === user.name).map(x => {
    const time = x.time || workSet().start, at = new Date(`${x.date}T${time}:00+05:30`).getTime() - 10 * 60000;
    return { id: `${cloud?.userId || user.id}|${x.id}|${x.date}|${time}`, at: new Date(at).toISOString(), title: `${x.cat || 'Reminder'} · ${x.title}`, body: [fmtTime(time), x.reason].filter(Boolean).join(' · '), href: './' + (x.href || '#/reminders'), due: at };
  }).filter(x => x.due > now - 3600e3).map(({ due, ...x }) => x);
}
let queued = '';
async function syncReminders() {
  if (!cloud?.pushKey || typeof user === 'undefined' || !user) return;
  const rows = upcomingReminders(), now = JSON.stringify(rows);
  if (now === queued) return;
  try { await cloud.queueReminders(rows); queued = now } catch (err) { console.warn('Reminders not queued', err) }
}
setInterval(syncReminders, 60000);
addEventListener('load', () => setTimeout(syncReminders, 4000));
function remindButton() {
  if (deviceName() !== 'Phone') return ''; // reminders are for phones only
  const on = cloud && localStorage.getItem('amicare-push') === cloud.userId && window.Notification?.permission === 'granted';
  return on ? '<span class="tag good">✓ Reminders on</span>' : '<button type="button" class="attDl" data-remind>🔔 Turn on phone reminders</button>';
}
async function subscribePush() {
  const reg = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(cloud.pushKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await cloud.savePush(sub.endpoint);
}
// computers have no button: the browser asks to allow notifications at the first click after logging in
// (browsers only let a page ask in answer to a click)
let pcAsked = false;
document.addEventListener('click', async () => {
  if (pcAsked || deviceName() !== 'Computer' || !cloud?.pushKey || typeof user === 'undefined' || !user) return;
  if (!('serviceWorker' in navigator && 'PushManager' in window && window.Notification) || Notification.permission === 'denied') return;
  pcAsked = true;
  if (localStorage.getItem('amicare-push') === cloud.userId && Notification.permission === 'granted') return;
  try { if (await Notification.requestPermission() === 'granted') await subscribePush() }
  catch (err) { console.warn('Notifications not turned on', err) }
});
async function turnOnReminders(button) {
  if (!cloud) return alert('Reminders work on the live site, when you log in with your username and password.');
  if (!cloud.pushKey) return alert('Reminders are not set up yet. The push keys need adding in Vercel.');
  if (!('serviceWorker' in navigator && 'PushManager' in window && window.Notification)) return alert('This browser cannot show reminders. On iPhone, first add the CRM to your home screen and open it from there.');
  button.disabled = true;
  try {
    if (await Notification.requestPermission() !== 'granted') return alert('Notifications are blocked. Tap the icon left of the web address, open Permissions and allow Notifications, then try again.');
    await subscribePush();
    route();
  } catch (err) { console.error(err); alert('Could not turn on reminders. Check your internet, and that reminders.sql has been run in Supabase.') }
  finally { button.disabled = false }
}
document.addEventListener('click', e => { const b = e.target.closest('button[data-remind]'); if (b) turnOnReminders(b) });

// ---------- logout reminders inside the app: 10 minutes before, and on time ----------
function clockAlerts() {
  if (typeof user === 'undefined' || !user || isAdminRole() || document.body.classList.contains('locked')) return;
  const mine = myRecord(), end = shiftFor(user.name, user.role, day(0)).end, left = mins(end) - nowMins();
  // the Dashboard gains or loses the card as the time comes
  if (/^(#\/home)?$/.test(location.hash) && !document.querySelector('dialog[open]') && !!dashClock() !== !!document.querySelector('#main .attClock')) route();
  if (!mine || mine.clockOut || left > 10) return;
  const when = left > 0 ? 'soon' : 'now', key = `amicare-logout-${user.id}-${day(0)}-${end}-${when}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');
  const text = left > 0 ? `Logout time is ${fmtTime(end)}. Remember to clock out.` : `It is logout time (${fmtTime(end)}). Please clock out.`;
  pushNotif({ id: key, sector: 'Attendance', title: left > 0 ? 'Logout time is near' : 'Time to clock out', text, href: '#/attendance' });
  alert(text);
}
setInterval(clockAlerts, 30000);
addEventListener('load', () => setTimeout(clockAlerts, 3000));

// ---------- when this person first opened the CRM today, by the device's clock ----------
function openedToday() {
  if (document.body.classList.contains('locked') || typeof user === 'undefined' || !user) return '';
  const key = `amicare-opened-${user.id}`, [date, time] = (localStorage.getItem(key) || '').split(' ');
  if (date === day(0)) return time;
  localStorage.setItem(key, `${day(0)} ${timeNow()}`);
  return timeNow();
}
addEventListener('load', openedToday);
document.addEventListener('click', openedToday, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) openedToday() });

// ---------- greeting with the Clock In card, once each time the CRM is opened, until clocked in ----------
function greet() {
  if (isAdminRole() || document.body.classList.contains('locked') || document.querySelector('dialog[open]')) return;
  const seen = `amicare-greeted-${user.id}-${day(0)}`;
  if (sessionStorage.getItem(seen) || (db.attendance || []).some(a => a.name === user.name && a.date === day(0))) return;
  sessionStorage.setItem(seen, '1');
  const hour = new Date().getHours(), words = hour < 12 ? ['Good morning', '☀️'] : hour < 17 ? ['Good afternoon', '🌤️'] : ['Good evening', '🌙'];
  const d = document.createElement('dialog'); d.className = 'readyDlg greetDlg';
  d.innerHTML = `<div class="greetTop"><span>${words[1]}</span><h2>${words[0]}, ${esc(user.name.split(' ')[0])}!</h2><p class="mute">Have a good day at work.</p></div>${clockCardHtml()}<button type="button" class="btn" data-later>Not now</button>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  d.onclick = e => { if (e.target.closest('[data-later], [data-clock]')) d.close() };
}

// ---- new employee setup: the documents an admin asks for, and each person's uploads ----
// ready-made things an admin can ask for, in one tap. Nothing is asked until the admin adds it.
const DOC_TEMPLATES = [['Aadhaar card', 'file'], ['PAN card', 'file'], ['Passport size photo', 'file'], ['Bank passbook or cancelled cheque', 'file'], ['Address proof', 'file'],
  ['Emergency contact', 'text'], ['Home address', 'text'], ['Date of birth', 'text'], ['Blood group', 'text']];
const docsOff = () => !!cloud?.noDocs;
const docTypes = () => db.docTypes ||= [];
const docOf = (uid, type) => (db.staffDocs || []).find(d => d.uid === uid && d.type === type);
const missingDocs = uid => docsOff() ? [] : docTypes().filter(t => t.required && !docOf(uid, t.id));
// what a person still has to do: their profile, their face for attendance, then anything the admin made mandatory
const setupLeft = u => docsOff() ? [] : [...((db.staffDocs || []).some(d => d.id === 'info-' + u.id) ? [] : ['Profile details']),
  ...(faceOf(u.name) ? [] : ['Face for attendance']), ...missingDocs(u.id).map(t => t.name)];
const setupLink = () => location.origin + location.pathname + '#/setup';

// shown on the employee's own dashboard until every mandatory document is in
function docsReminder() {
  const left = isAdminRole() ? [] : setupLeft(user);
  return left.length ? `<div class="card docsDue"><div><b>Finish your setup</b><p>${left.map(esc).join(', ')}</p></div><a class="btn primary" href="#/setup">Complete now</a></div>` : '';
}

const docView = d => !d ? '' : d.value !== undefined ? `<span>${esc(d.value)}</span>` : String(d.file).startsWith('data:image')
  ? `<img class="docThumb" src="${esc(d.file)}" alt="${esc(d.name)}" data-full="1" title="Click to open">`
  : `<a class="btn" href="${esc(d.file)}" download="${esc(d.fileName || d.name)}">↓ Download</a>`;

function setupPage() {
  if (docsOff()) return void ($('#main').innerHTML = '<div class="head"><h1>My setup</h1></div><p class="mute">Document upload is not switched on yet. Ask your admin.</p>');
  const info = (db.staffDocs || []).find(d => d.id === 'info-' + user.id) || {}, types = docTypes(), face = faceOf(user.name);
  $('#main').innerHTML = `<div class="head"><h1>My setup</h1><a class="btn" href="#/home">Go to dashboard</a></div>
    <form class="card setupForm" id="setupInfo"><h3>Your details</h3>
      <label>Name, as on your documents<input name="fullName" value="${esc(info.fullName || user.name)}" required maxlength="80"></label>
      <label>Phone number<input name="phone" type="tel" value="${esc(info.phone || '')}" required maxlength="15"></label>
      <div class="actions"><button class="primary">Save details</button></div></form>
    <div class="card"><h3>Face for attendance</h3>${face ? '<p><span class="tag good">Registered</span></p>' : '<p class="mute">Used only to check that it is you when you clock in or out.</p><button type="button" class="btn primary" id="setupFace">Register my face</button>'}</div>
    <div class="card"><h3>Documents and details</h3><p class="mute">You can use the CRM without them and add them later.</p>
      ${types.length ? types.map(t => { const d = docOf(user.id, t.id); if (t.kind === 'text') return `<div class="docRow"><span><b>${esc(t.name)}</b> <span class="tag ${d ? 'good' : t.required ? 'red' : 'mid'}">${d ? 'Saved' : t.required ? 'Mandatory' : 'Optional'}</span></span><form class="docActs" data-doctext="${esc(t.id)}"><input name="value" value="${esc(d?.value || '')}" aria-label="${esc(t.name)}" required maxlength="200"><button class="btn">Save</button></form></div>`; return `<div class="docRow"><span><b>${esc(t.name)}</b> <span class="tag ${d ? 'good' : t.required ? 'red' : 'mid'}">${d ? 'Uploaded' : t.required ? 'Mandatory' : 'Optional'}</span></span>
        <span class="docActs">${docView(d)}<label class="btn">${d ? 'Replace' : 'Upload'}<input type="file" accept="image/*,.pdf" data-docup="${esc(t.id)}" hidden></label></span></div>` }).join('') : '<p class="mute">Nothing else is asked for right now.</p>'}
    </div>`;
  $('#setupInfo').onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    putStaffDoc({ id: 'info-' + user.id, uid: user.id, name: user.name, type: 'info', fullName: v.fullName.trim(), phone: v.phone.trim() }) && alert('Details saved.');
  };
  const fb = $('#setupFace'); if (fb) fb.onclick = async () => { if (await checkFace(undefined, saveFace)) setupPage() };
  document.querySelectorAll('[data-doctext]').forEach(form => form.onsubmit = e => {
    e.preventDefault();
    const t = types.find(x => x.id === form.dataset.doctext), value = form.elements.value.value.trim(); if (!t || !value) return;
    if (putStaffDoc({ id: 'doc-' + user.id + '-' + t.id, uid: user.id, name: user.name, type: t.id, value, date: day(0) })) setupPage();
  });
  document.querySelectorAll('[data-docup]').forEach(i => i.onchange = async () => {
    const f = i.files[0], t = types.find(x => x.id === i.dataset.docup); if (!f || !t) return;
    const pdf = f.type === 'application/pdf';
    if (!pdf && !f.type.startsWith('image/')) return alert('Choose a photo or a PDF.');
    if (pdf && f.size > 2e6) return alert('This PDF is over 2 MB. Upload a smaller one or a photo.');
    let file;
    try { file = pdf ? await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f) }) : await shrink(f) }
    catch { return alert('Could not read that file.') }
    if (putStaffDoc({ id: 'doc-' + user.id + '-' + t.id, uid: user.id, name: user.name, type: t.id, file, fileName: f.name, date: day(0) })) setupPage();
  });
}
function putStaffDoc(rec) {
  const list = db.staffDocs ||= [], i = list.findIndex(d => d.id === rec.id), was = list[i];
  i < 0 ? list.push(rec) : list[i] = rec;
  try { save(); return true } catch { i < 0 ? list.pop() : list[i] = was; alert('Not enough browser storage for this file. Upload a smaller one.'); return false }
}

// the admin's list on Users & Roles: who has sent what
function staffDocsCard() {
  if (!isAdminRole() || docsOff()) return '';
  return `<div class="card upDrafts"><b>Employee setup</b>${db.users.filter(u => u.status === 'Active' && u.role !== 'Super Admin').map(u => { const left = setupLeft(u); return `<div class="upRow"><span><b>${esc(u.name)}</b> <span class="mute">${esc(u.role)}</span> <span class="tag ${left.length ? 'red' : 'good'}" title="${esc(left.join(', '))}">${left.length ? left.length + ' pending' : 'Complete'}</span></span><span class="docActs"><button type="button" class="btn" data-docsof="${esc(u.id)}">View</button><button type="button" class="btn" data-setuplink="${esc(u.id)}">Send link</button></span></div>` }).join('')}</div>`;
}
const docDialog = html => {
  const d = document.createElement('dialog'); d.className = 'readyDlg docsDlg'; d.innerHTML = html;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  d.addEventListener('click', e => { if (e.target.closest('[data-x]')) d.close() });
  return d;
};
function setupLinkDialog(u, login) {
  const link = setupLink(), text = `Hi ${u.name}, set up your Ami Care CRM account: ${link}` + (login ? ` (username: ${login})` : '') + '. Ask me for your password.';
  const d = docDialog(`<b>Setup link for ${esc(u.name)}</b><p class="mute">They log in with their own username and password, then add their details, face and documents.</p>
    <input readonly value="${esc(link)}" aria-label="Setup link">
    <div class="actions"><button type="button" class="primary" data-copy>Copy message</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">WhatsApp</a><button type="button" data-x>Close</button></div>`);
  d.querySelector('[data-copy]').onclick = async e => { try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied' } catch { d.querySelector('input').select() } };
}
function docNeedsDialog() {
  const row = t => `<div class="docNeed" data-id="${esc(t.id)}"><input name="docName" value="${esc(t.name)}" placeholder="Name" maxlength="60" aria-label="Name"><select aria-label="Type"><option value="file">Upload</option><option value="text" ${t.kind === 'text' ? 'selected' : ''}>Typed</option></select><label><input type="checkbox" ${t.required ? 'checked' : ''}> Mandatory</label><button type="button" data-del aria-label="Remove">✕</button></div>`;
  const d = docDialog(`<form><b>Ask employees for more</b><p class="mute">Profile details and face for attendance are always asked. Add anything else here; a mandatory one shows on the employee's dashboard until it is done.</p>
    <div class="docTemplates">${DOC_TEMPLATES.map(([name], i) => `<button type="button" data-tpl="${i}">+ ${esc(name)}</button>`).join('')}</div>
    <div data-rows>${docTypes().map(row).join('')}</div><button type="button" data-more>+ Add your own</button>
    <div class="actions"><button type="submit" class="primary">Save</button><button type="button" data-x>Cancel</button></div></form>`);
  const rows = d.querySelector('[data-rows]');
  const add = (name, kind) => { rows.insertAdjacentHTML('beforeend', row({ id: 'dt' + Date.now() + rows.children.length, name, kind, required: false })); return rows.lastElementChild };
  d.querySelector('[data-more]').onclick = () => add('', 'file').querySelector('input').focus();
  d.addEventListener('click', e => {
    e.target.closest('[data-del]')?.closest('.docNeed').remove();
    const b = e.target.closest('[data-tpl]'); if (!b) return;
    const [name, kind] = DOC_TEMPLATES[b.dataset.tpl];
    if (![...rows.querySelectorAll('[name=docName]')].some(i => sameName(i.value, name))) add(name, kind);
  });
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    db.docTypes = [...rows.children].map(r => ({ id: r.dataset.id, name: r.querySelector('[name=docName]').value.trim(), kind: r.querySelector('select').value, required: r.querySelector('[type=checkbox]').checked })).filter(t => t.name);
    save(); d.close(); route();
  };
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-docneeds]')) return docNeedsDialog();
  const link = e.target.closest('[data-setuplink]'), view = e.target.closest('[data-docsof]');
  const u = db.users.find(x => x.id === (link?.dataset.setuplink || view?.dataset.docsof)); if (!u) return;
  if (link) return setupLinkDialog(u, u.username);
  const info = (db.staffDocs || []).find(d => d.id === 'info-' + u.id);
  docDialog(`<b>${esc(u.name)}</b><p class="mute">${info ? esc(info.fullName) + ' · ' + esc(info.phone) : 'Details not filled in yet'} · Face ${faceOf(u.name) ? 'registered' : 'not registered'}</p>
    ${docTypes().map(t => { const d = docOf(u.id, t.id); return `<div class="docRow"><span><b>${esc(t.name)}</b> <span class="tag ${d ? 'good' : t.required ? 'red' : 'mid'}">${d ? 'Received' : t.required ? 'Missing' : 'Not sent'}</span></span><span class="docActs">${docView(d)}</span></div>` }).join('')}
    <div class="actions"><button type="button" data-x>Close</button></div>`);
});

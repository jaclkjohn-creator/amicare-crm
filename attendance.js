// Clock In & Out and Compensation (pay slips). Loaded before app.js, which draws the page.
// The offices, their radius and the working hours are set by the admin ("Office & timings" on this page).
// These are the starting values; Mahim and Bhiwandi have no location until the admin adds one.
var WORK_DEFAULT = { start: '10:00', end: '19:00', limit: 30, every: 5, monthDays: 30, offices: [
  { name: 'Sion office', lat: 19.0483707, lng: 72.8590835, radius: 200 },
  { name: 'Mahim', lat: '', lng: '', radius: 200 },
  { name: 'Bhiwandi', lat: '', lng: '', radius: 200 }] };
var attMonth = '', attPerson = '';

const workSet = () => ({ ...WORK_DEFAULT, ...db.settings[0]?.work });
// Mahim and Bhiwandi dispatch work at their own place, everyone else at Sion; no location means no check
const myOffice = () => { const o = workSet().offices[/^Mahim/.test(user.role) ? 1 : /^Bhiwandi/.test(user.role) ? 2 : 0]; return o && o.lat !== '' && o.lng !== '' ? o : null };
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
// late: clocked in this long (or more) after the start. Overtime: clocked out this long after the end.
// Each day keeps the hours it was recorded with, so changing the timings does not rewrite past months.
const dayMarks = a => { const [start, end, limit] = a.shift || [workSet().start, workSet().end, workSet().limit];
  const lateBy = a.clockIn ? mins(a.clockIn) - mins(start) : 0, overBy = a.clockOut ? mins(a.clockOut) - mins(end) : 0;
  return { late: lateBy >= limit, over: overBy >= limit, lateBy, overBy } };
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
const remark = a => { const m = dayMarks(a); return [m.late && 'Late ' + span(m.lateBy), m.over && 'Overtime ' + span(m.overBy)].filter(Boolean).join(' · ') };
const remarkTags = a => { const m = dayMarks(a); return (m.late ? `<span class="tag red">Late ${span(m.lateBy)}</span> ` : '') + (m.over ? `<span class="tag good">Overtime ${span(m.overBy)}</span>` : '') || '—' };
const metres = (a, b) => {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(x)));
};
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
async function attPlace() {
  const o = myOffice(), at = await whereAmI();
  if (!o) return { place: 'Office location not set', at };
  const near = { o, d: metres(at, o) };
  if (near.d <= o.radius) return { place: o.name, at, away: 0 };
  const why = (prompt(`You are ${near.d >= 1000 ? (near.d / 1000).toFixed(1) + ' km' : near.d + ' m'} from the ${near.o.name}.\nIf you are on field work, type the customer name or the reason.`) || '').trim();
  return why ? { place: 'On field: ' + why, at, away: near.d } : null;
}

async function attClock(button) {
  button.disabled = true;
  try {
    const got = await attPlace();
    if (!got) { button.disabled = false; return }
    const id = `att-${cloud ? cloud.userId : user.id}-${day(0)}`;
    let rec = (db.attendance ||= []).find(a => a.id === id);
    if (!rec) db.attendance.push({ id, name: user.name, date: day(0), clockIn: timeNow(), clockOut: '', place: got.place, inAt: got.at, away: got.away || 0, shift: [workSet().start, workSet().end, workSet().limit] });
    else if (!rec.clockOut) Object.assign(rec, { clockOut: timeNow(), outPlace: got.place, outAt: got.at });
    save(); route();
  } catch (err) { alert(err.message); button.disabled = false }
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
function importSlips(text) {
  const rows = parseCsv(text).filter(r => r.some(c => String(c).trim()));
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/[^a-z]/g, ''));
  const col = n => head.indexOf(n.toLowerCase().replace(/[^a-z]/g, ''));
  if (col('Name') < 0 || col('Month') < 0) return alert('The CSV needs the columns "Name" and "Month". Download the template to see the layout.');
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
  const people = db.users.filter(u => u.status !== 'Inactive');
  const csv = [SLIP_HEAD, ...people.filter(u => !['Super Admin', 'Admin'].includes(u.role)).map(u => [u.name, day(0).slice(0, 7), '', '', '', '', '', '', '', ''])].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv' })); a.download = 'payslips-template.csv'; a.click();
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
      <div class="mute">${mine ? esc(mine.place) + (dayMarks(mine).late ? ' · <span class="tag red">Late</span>' : '') : `Starts ${fmtTime(workSet().start)}. ${myOffice() ? `Works within ${myOffice().radius} m of the ${esc(myOffice().name)}, or as field work` : 'Your location is recorded'}`}</div></div>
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
      ${table(['Name', 'Clock in', 'Clock out', 'Remark', 'Place'], staffNames.map(n => { const a = today.find(x => x.name === n); return `<tr class="attRow" data-person="${esc(n)}"><td>${esc(who(n))}</td><td>${a ? fmtTime(a.clockIn) : '<span class="tag wait">Not yet</span>'}</td><td>${a?.clockOut ? fmtTime(a.clockOut) : '—'}</td><td>${a ? remarkTags(a) : '—'}</td><td>${a ? esc(a.place) : '—'}</td></tr>` }), 'No staff yet')}
      <h3>${esc(monthName(attMonth))}</h3><p class="mute">Click a name to see that person's report.</p>
      ${table(['Name', 'Days present', 'Hours', 'Late', 'Overtime', 'Late left', 'Overtime needed', 'Late cut', 'Net pay', 'Report'], staffNames.map(n => { const list = attOf(n, attMonth), p = payOfMonth(n, attMonth), k = monthMarks(list); return `<tr class="attRow" data-person="${esc(n)}"><td><b>${esc(who(n))}</b> ›</td><td>${list.length}</td><td>${hrs(sum(list, workedMins))}</td><td>${daysOf(k.late, k.lateMin)}</td><td>${daysOf(k.over, k.overMin)}</td><td><b>${k.left}</b></td><td>${toCancel(k)}</td><td>${p ? cutText(p) : '—'}</td><td>${p ? money(p.final) : '<span class="mute">Not added</span>'}</td><td style="white-space:nowrap">${paidBtn(n, attMonth)}${editBtn(n, attMonth)}${pdfBtn(n, attMonth)}</td></tr>` }), 'No staff yet')}`;
  } else {
    const list = attOf(person, attMonth), p = payOfMonth(person, attMonth);
    const k = monthMarks(list);
    const history = months.filter(m => slipOf(person, m) || attOf(person, m).length);
    body = `<h3>${esc(who(person))} · ${esc(monthName(attMonth))}</h3>
      <div class="attTiles"><div class="card"><div class="mute">Days present</div><b>${list.length}</b></div><div class="card"><div class="mute">Hours worked</div><b>${hrs(sum(list, workedMins))}</b></div><div class="card"><div class="mute">Late marks</div><b>${daysOf(k.late, k.lateMin)}</b></div><div class="card"><div class="mute">Overtime</div><b>${daysOf(k.over, k.overMin)}</b></div><div class="card"><div class="mute">Late left</div><b>${k.left}</b></div><div class="card"><div class="mute">Overtime needed</div><b>${k.left ? span(k.need) : '—'}</b></div><div class="card"><div class="mute">Late cut</div><b>${p ? cutText(p) : '—'}</b></div><div class="card"><div class="mute">Net pay</div><b>${p ? money(p.final) : '—'}</b></div></div>
      <p class="mute">${k.late} late − ${k.over} overtime = <b>${k.left} late mark${k.left === 1 ? '' : 's'}</b>. To cancel: <b>${toCancel(k)}</b>. Every ${workSet().every} late marks left cut half a day's salary. Late means clocking in ${workSet().limit} minutes or more after ${fmtTime(workSet().start)}; overtime means clocking out ${workSet().limit} minutes or more after ${fmtTime(workSet().end)}.</p>
      ${boss ? `<button type="button" class="attDl" data-adjust="incentive">+ Incentive</button> <button type="button" class="attDl" data-adjust="deduction">− Deduction</button> ` : ''}${paidBtn(person, attMonth)}${editBtn(person, attMonth)}${pdfBtn(person, attMonth)}
      <h3>Incentives and deductions</h3>
      ${table(['Date', 'Type', 'Reason', 'Amount', 'Added by', ...(boss ? [''] : [])], (p?.list || []).map(x => `<tr><td>${esc(fmt(x.date))}</td><td><span class="tag ${x.kind === 'incentive' ? 'good' : 'red'}">${x.kind === 'incentive' ? 'Incentive' : 'Deduction'}</span></td><td>${esc(x.reason)}</td><td>${x.kind === 'incentive' ? '+' : '−'} ${money(x.amount)}</td><td>${esc(x.by)}</td>${boss ? `<td><button type="button" class="btn" data-unadjust="${esc(x.id)}">Remove</button></td>` : ''}</tr>`), 'None added this month')}
            ${p ? `<p class="mute">Basic ${money(p.basic)} · Allowance ${money(p.allowance)} · Incentive ${money(p.incentive)} · Overtime ${money(p.overtime)} · Deductions ${money(p.deductions)}${p.plus ? ' · Added incentive ' + money(p.plus) : ''}${p.minus ? ' · Added deduction ' + money(p.minus) : ''} · Late cut ${money(p.cut)}${p.paidOn ? ' · Paid on ' + esc(p.paidOn) : ''}${p.note ? ' · ' + esc(p.note) : ''}</p>` : ''}
      <h3>Attendance</h3>
      ${table(['Date', 'Clock in', 'Clock out', 'Hours', 'Remark', 'Place'], list.map(a => `<tr><td>${esc(fmt(a.date))}</td><td>${fmtTime(a.clockIn)}</td><td>${a.clockOut ? fmtTime(a.clockOut) : '—'}</td><td>${hrs(workedMins(a))}</td><td>${remarkTags(a)}</td><td>${esc(a.place)}</td></tr>`), 'No clock in recorded this month')}
      <h3>Monthly records</h3>
      ${table(['Month', 'Days present', 'Hours', 'Late', 'Overtime', 'Late left', 'Late cut', 'Net pay', 'Report'], history.map(m => { const l = attOf(person, m), s = payOfMonth(person, m); return `<tr><td>${esc(monthName(m))}</td><td>${l.length}</td><td>${hrs(sum(l, workedMins))}</td><td>${daysOf(monthMarks(l).late, monthMarks(l).lateMin)}</td><td>${daysOf(monthMarks(l).over, monthMarks(l).overMin)}</td><td>${monthMarks(l).left}</td><td>${s ? cutText(s) : '—'}</td><td>${s ? money(s.final) : '—'}</td><td style="white-space:nowrap">${paidBtn(person, m)}${editBtn(person, m)}${pdfBtn(person, m)}</td></tr>` }), 'No records yet')}`;
  }

  $('#main').innerHTML = `<div class="attPage">${boss && person ? '<button type="button" class="btn attBack" data-allstaff>← All staff</button>' : ''}<div class="attHead"><h2>Clock In &amp; Out · Compensation</h2>
      <label>Month <select data-month-pick>${months.map(m => `<option value="${m}" ${m === attMonth ? 'selected' : ''}>${esc(monthName(m))}</option>`).join('')}</select></label>
      ${boss ? `<label>Staff <select data-person-pick><option value="">All staff</option>${staffNames.map(n => `<option value="${esc(n)}" ${n === attPerson ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <button type="button" class="btn" data-office>⚙ Office &amp; timings</button>
      <button type="button" class="btn" data-template>CSV template</button><label class="btn primary">↑ Upload pay slips CSV<input type="file" accept=".csv,text/csv" data-slipfile hidden></label>` : ''}</div>
    ${cloud?.noAttendance ? '<p class="bad">Nothing on this page is saved yet: run attendance.sql in Supabase once.</p>' : ''}
    ${clockCardHtml()}${body}</div>`;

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
    else if (b.dataset.pay) payDialog(b.dataset.pay, b.dataset.month);
    else if (b.hasAttribute('data-template')) slipTemplate();
  };
  page.onchange = e => {
    const t = e.target;
    if (t.matches('[data-month-pick]')) { attMonth = t.value; attendancePage() }
    else if (t.matches('[data-person-pick]')) { attPerson = t.value; attendancePage() }
    else if (t.matches('[data-slipfile]') && t.files[0]) { t.files[0].text().then(importSlips); t.value = '' }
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
    <div class="officeRow"><label>Work starts<input type="time" name="start" value="${esc(w.start)}"></label><label>Work ends<input type="time" name="end" value="${esc(w.end)}"></label><label>Late / overtime after (minutes)<input type="number" name="limit" min="1" value="${+w.limit}"></label></div>
    <div class="officeRow"><label>Late marks for a half day cut<input type="number" name="every" min="1" value="${+w.every}"></label><label>Days in a salary month<input type="number" name="monthDays" min="1" max="31" value="${+w.monthDays}"></label></div>
    ${w.offices.map((o, i) => `<fieldset><legend>${esc(o.name)}</legend><label>Location<input name="at${i}" value="${o.lat === '' ? '' : esc(o.lat + ', ' + o.lng)}" placeholder="19.0483, 72.8590 or a Google Maps address"></label>
      <div class="officeRow"><label>Radius (metres)<input type="number" name="radius${i}" min="20" value="${+o.radius}"></label><button type="button" class="btn" data-here="${i}">📍 Use where I am now</button></div></fieldset>`).join('')}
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
      offices.push({ name: o.name, ...at, radius });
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
function removeAdjust(name, month, id) {
  const slip = slipOf(name, month);
  if (!isAdminRole() || !slip || !confirm('Remove this entry?')) return;
  slip.adjust = (slip.adjust || []).filter(x => x.id !== id);
  save(); route();
}

function togglePaid(name, month) {
  const p = slipOf(name, month); if (!isAdminRole() || !p) return;
  if (p.paidOn) { if (!confirm(`Mark ${name}'s pay for ${monthName(month)} as not paid?`)) return; p.paidOn = '' }
  else { if (!confirm(`Mark ${name}'s pay of ${money(payOfMonth(name, month).final)} for ${monthName(month)} as paid?`)) return; p.paidOn = fmt(day(0)); if (/^not paid/i.test(p.note || '')) p.note = '' }
  save(); route();
}

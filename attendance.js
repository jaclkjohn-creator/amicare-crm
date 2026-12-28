// Clock In & Out and Compensation (pay slips). Loaded before app.js, which draws the page.
// The offices, their radius and the working hours are set by the admin ("Office & timings" on this page).
// These are the starting values; Mahim and Bhiwandi have no location until the admin adds one.
var WORK_DEFAULT = { start: '10:00', end: '19:00', limit: 30, offices: [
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
  return { late: !!a.clockIn && mins(a.clockIn) - mins(start) >= limit, over: !!a.clockOut && mins(a.clockOut) - mins(end) >= limit } };
// every overtime day in the month cancels one late mark
const monthMarks = list => { const late = list.filter(a => dayMarks(a).late).length, over = list.filter(a => dayMarks(a).over).length; return { late, over, left: Math.max(0, late - over) } };
const remark = a => { const m = dayMarks(a); return [m.late && 'Late', m.over && 'Overtime'].filter(Boolean).join(' · ') };
const remarkTags = a => { const m = dayMarks(a); return (m.late ? '<span class="tag red">Late</span> ' : '') + (m.over ? '<span class="tag good">Overtime</span>' : '') || '—' };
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
  const people = db.users.filter(u => u.status !== 'Inactive' && !true);
  const csv = [SLIP_HEAD, ...people.filter(u => !['Super Admin', 'Admin'].includes(u.role)).map(u => [u.name, day(0).slice(0, 7), '', '', '', '', '', '', '', ''])].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv' })); a.download = 'payslips-template.csv'; a.click();
}

// one person's month: attendance and compensation on one PDF
async function slipPdf(button, name, month) {
  button.disabled = true;
  try {
    repLib ||= loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')).catch(e => { repLib = null; throw e });
    await repLib;
    const p = slipOf(name, month), list = attOf(name, month).slice().reverse(), u = db.users.find(x => x.name === name), doc = new window.jspdf.jsPDF();
    const rs = v => 'Rs. ' + (+v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
    doc.setFontSize(15); doc.text(org().company, 14, 16);
    doc.setFontSize(11); doc.text(`Pay slip and monthly report - ${monthName(month)}`, 14, 24);
    doc.setFontSize(9); doc.text(`${name}${u ? ' (' + u.role + ')' : ''}`, 14, 31);
    doc.text(`Days present: ${list.length}    Hours worked: ${hrs(sum(list, workedMins))}`, 14, 36);
    const k = monthMarks(list);
    doc.text(`Late marks: ${k.late}    Overtime days: ${k.over}    Late marks after overtime: ${k.left}`, 14, 41);
    let y = 45;
    const table = (head, body) => { doc.autoTable({ startY: y, head: [head], body, styles: { fontSize: 8 } }); y = doc.lastAutoTable.finalY + 6 };
    if (p) table(['Compensation', 'Amount'], [['Basic', rs(p.basic)], ['Allowance', rs(p.allowance)], ['Incentive', rs(p.incentive)], ['Overtime', rs(p.overtime)], ['Deductions', '- ' + rs(p.deductions)], ['Net pay', rs(p.net)], ...(p.paidOn ? [['Paid on', p.paidOn]] : []), ...(p.note ? [['Note', p.note]] : [])]);
    else table(['Compensation'], [['Pay slip not uploaded for this month']]);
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

function attendancePage() {
  const boss = isAdminRole(), thisMonth = day(0).slice(0, 7);
  attMonth ||= thisMonth;
  const months = [...new Set([thisMonth, attMonth, ...(db.attendance || []).map(a => a.date.slice(0, 7)), ...(db.payslips || []).map(p => p.month)])].sort().reverse();
  const staffNames = [...new Set([...db.users.filter(u => u.status !== 'Inactive' && !['Super Admin', 'Admin'].includes(u.role)).map(u => u.name), ...(db.payslips || []).map(p => p.name), ...(db.attendance || []).map(a => a.name)])];
  const person = boss ? attPerson : user.name;
  const mine = (db.attendance || []).find(a => a.name === user.name && a.date === day(0));
  const pdfBtn = (n, m) => `<button type="button" class="btn" data-slip="${esc(n)}" data-month="${m}">⤓ Download</button>`;
  const table = (head, rows, empty) => `<div class="card scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.length ? rows.join('') : `<tr><td colspan="${head.length}" class="mute">${empty}</td></tr>`}</table></div>`;


  let body;
  if (!person) {
    const today = (db.attendance || []).filter(a => a.date === day(0));
    body = `<h3>Today</h3><p class="mute">${today.length} of ${staffNames.length} clocked in</p>
      ${table(['Name', 'Clock in', 'Clock out', 'Remark', 'Place'], staffNames.map(n => { const a = today.find(x => x.name === n); return `<tr class="attRow" data-person="${esc(n)}"><td>${esc(who(n))}</td><td>${a ? fmtTime(a.clockIn) : '<span class="tag wait">Not yet</span>'}</td><td>${a?.clockOut ? fmtTime(a.clockOut) : '—'}</td><td>${a ? remarkTags(a) : '—'}</td><td>${a ? esc(a.place) : '—'}</td></tr>` }), 'No staff yet')}
      <h3>${esc(monthName(attMonth))}</h3><p class="mute">Click a name to see that person's report.</p>
      ${table(['Name', 'Days present', 'Hours', 'Late', 'Overtime', 'Late left', 'Net pay', 'Report'], staffNames.map(n => { const list = attOf(n, attMonth), p = slipOf(n, attMonth), k = monthMarks(list); return `<tr class="attRow" data-person="${esc(n)}"><td><b>${esc(who(n))}</b> ›</td><td>${list.length}</td><td>${hrs(sum(list, workedMins))}</td><td>${k.late}</td><td>${k.over}</td><td><b>${k.left}</b></td><td>${p ? money(p.net) : '<span class="mute">Not uploaded</span>'}</td><td>${pdfBtn(n, attMonth)}</td></tr>` }), 'No staff yet')}`;
  } else {
    const list = attOf(person, attMonth), p = slipOf(person, attMonth);
    const k = monthMarks(list);
    const history = months.filter(m => slipOf(person, m) || attOf(person, m).length);
    body = `${boss ? '<p><button type="button" class="btn" data-allstaff>← All staff</button></p>' : ''}<h3>${esc(who(person))} · ${esc(monthName(attMonth))}</h3>
      <div class="attTiles"><div class="card"><div class="mute">Days present</div><b>${list.length}</b></div><div class="card"><div class="mute">Hours worked</div><b>${hrs(sum(list, workedMins))}</b></div><div class="card"><div class="mute">Late marks</div><b>${k.late}</b></div><div class="card"><div class="mute">Overtime days</div><b>${k.over}</b></div><div class="card"><div class="mute">Late left</div><b>${k.left}</b></div><div class="card"><div class="mute">Net pay</div><b>${p ? money(p.net) : '—'}</b></div></div>
      <p class="mute">${k.late} late − ${k.over} overtime = <b>${k.left} late mark${k.left === 1 ? '' : 's'}</b>. Late means clocking in ${workSet().limit} minutes or more after ${fmtTime(workSet().start)}; overtime means clocking out ${workSet().limit} minutes or more after ${fmtTime(workSet().end)}.</p>
      ${pdfBtn(person, attMonth)}
      ${p ? `<p class="mute">Basic ${money(p.basic)} · Allowance ${money(p.allowance)} · Incentive ${money(p.incentive)} · Overtime ${money(p.overtime)} · Deductions ${money(p.deductions)}${p.paidOn ? ' · Paid on ' + esc(p.paidOn) : ''}${p.note ? ' · ' + esc(p.note) : ''}</p>` : ''}
      ${table(['Date', 'Clock in', 'Clock out', 'Hours', 'Remark', 'Place'], list.map(a => `<tr><td>${esc(fmt(a.date))}</td><td>${fmtTime(a.clockIn)}</td><td>${a.clockOut ? fmtTime(a.clockOut) : '—'}</td><td>${hrs(workedMins(a))}</td><td>${remarkTags(a)}</td><td>${esc(a.place)}</td></tr>`), 'No clock in recorded this month')}
      <h3>Monthly records</h3>
      ${table(['Month', 'Days present', 'Hours', 'Late left', 'Net pay', 'Report'], history.map(m => { const l = attOf(person, m), s = slipOf(person, m); return `<tr><td>${esc(monthName(m))}</td><td>${l.length}</td><td>${hrs(sum(l, workedMins))}</td><td>${monthMarks(l).left}</td><td>${s ? money(s.net) : '—'}</td><td>${pdfBtn(person, m)}</td></tr>` }), 'No records yet')}`;
  }

  $('#main').innerHTML = `<div class="attPage"><div class="attHead"><h2>Clock In &amp; Out · Compensation</h2>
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
    ${w.offices.map((o, i) => `<fieldset><legend>${esc(o.name)}</legend><label>Location<input name="at${i}" value="${o.lat === '' ? '' : esc(o.lat + ', ' + o.lng)}" placeholder="19.0483, 72.8590 or a Google Maps address"></label>
      <div class="officeRow"><label>Radius (metres)<input type="number" name="radius${i}" min="20" value="${+o.radius}"></label><button type="button" class="btn" data-here="${i}">📍 Use where I am now</button></div></fieldset>`).join('')}
    <p class="mute">In Google Maps, right-click the office and click the numbers to copy them. Leave a location empty to record without checking the distance.</p>
    <div class="actions"><button type="submit" class="primary">Save</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const form = d.querySelector('form'), f = form.elements;
  d.querySelectorAll('[data-here]').forEach(b => b.onclick = async () => { try { const at = await whereAmI(); f['at' + b.dataset.here].value = at.lat.toFixed(7) + ', ' + at.lng.toFixed(7) } catch (err) { alert(err.message) } });
  form.onsubmit = e => {
    e.preventDefault();
    const limit = +f.limit.value;
    if (!f.start.value || !f.end.value || f.end.value <= f.start.value || !(limit > 0)) return alert('Enter a start time, a later end time and the minutes.');
    const offices = [];
    for (const [i, o] of w.offices.entries()) {
      const text = f['at' + i].value.trim(), at = text ? readPoint(text) : { lat: '', lng: '' }, radius = +f['radius' + i].value;
      if (!at) return alert(o.name + ': that location could not be read. Paste numbers like 19.0483, 72.8590. A short maps.app.goo.gl link does not work; open it first and copy the long address.');
      if (!(radius >= 20)) return alert(o.name + ': the radius must be 20 metres or more.');
      offices.push({ name: o.name, ...at, radius });
    }
    if (!db.settings.length) db.settings.push({ id: 'org' });
    db.settings[0].work = { start: f.start.value, end: f.end.value, limit, offices };
    save(); d.close(); route();
  };
}

// What Clock In needs even with no internet: the face check, the list waiting to be sent,
// and a small screen for when the CRM itself cannot load. Loaded before boot.js, so it uses nothing else.
// The app's own pop-ups in place of the browser's. ask() gives true/false, askText() the text or null.
function popUp(message, { cancel = true, input = false } = {}) {
  return new Promise(done => {
    const d = document.createElement('dialog'); d.className = 'popDlg';
    d.innerHTML = `<form method="dialog"><p></p>${input ? '<input name="answer" maxlength="200" autocomplete="off">' : ''}<div><button class="btn primary" value="ok">OK</button>${cancel ? '<button class="btn" value="" formnovalidate>Cancel</button>' : ''}</div></form>`;
    d.querySelector('p').textContent = String(message);
    d.onclose = () => { const ok = d.returnValue === 'ok'; d.remove(); done(input ? (ok ? d.querySelector('input').value : null) : ok) };
    document.body.append(d); d.showModal();
  });
}
const ask = message => popUp(message), askText = message => popUp(message, { input: true });

const PENDING = 'amicare-attendance-pending', SNAP = 'amicare-offline';
const readJson = (k, none) => { try { return JSON.parse(localStorage.getItem(k)) || none } catch { return none } };
const pendingPunches = () => readJson(PENDING, []);
// one entry per person per day: a clock out replaces the waiting clock in
const keepPunch = rec => localStorage.setItem(PENDING, JSON.stringify([...pendingPunches().filter(p => p.id !== rec.id), rec]));
const dropPunch = rec => localStorage.setItem(PENDING, JSON.stringify(pendingPunches().filter(p => p.id !== rec.id || p.clockOut !== rec.clockOut)));

const FACE_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15';
const FACE_MATCH = 0.5; // how different two pictures of a face may be; smaller is stricter
var faceReady;
function loadFaces() {
  faceReady ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = FACE_URL + '/dist/face-api.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('no script')) }; document.head.append(s);
  }).then(() => Promise.all(['tinyFaceDetector', 'faceLandmark68Net', 'faceRecognitionNet'].map(n => faceapi.nets[n].loadFromUri(FACE_URL + '/model'))))
    .catch(e => { faceReady = null; throw new Error('The face check could not load. Open the CRM once with internet, then try again.') });
  return faceReady;
}
const faceNumbers = async picture => {
  const found = await faceapi.detectSingleFace(picture, new faceapi.TinyFaceDetectorOptions({ inputSize: 320 })).withFaceLandmarks().withFaceDescriptor();
  return found ? Array.from(found.descriptor) : null;
};
const faceGap = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));

// loads the face check before it is needed, and runs it once so that the first real scan is quick
const warmFaces = () => loadFaces().then(() => { const c = document.createElement('canvas'); c.width = c.height = 160; return faceNumbers(c) }).catch(() => { });

// a registration holds three samples (an older one holds a single set of numbers); the closest one counts
const faceSamples = saved => Array.isArray(saved[0]) ? saved : [saved];
const faceDistance = (seen, saved) => Math.min(...faceSamples(saved).map(f => faceGap(seen, f)));
const FACE_STEPS = ['Hold the phone at eye level and look straight at the camera', 'Now hold the phone a little lower', 'Phone back up, and turn your head slightly to one side'];

// Before the camera opens: the location and the camera are both checked, with help when one is off.
// Gives the position, or null when the person gives up.
const ACCESS_HELP = {
  gps: ['📍 Turn on location', 'Your location (GPS) is off or could not be read. Swipe down from the top of the phone, turn on Location, then tap Try again. If Google asks to improve location accuracy, tap Turn on.'],
  place: ['📍 Allow location', 'Location is blocked for this site. Tap the icon beside the web address, open Permissions, set Location to Allow, then tap Try again.'],
  camera: ['📷 Allow the camera', 'The camera is blocked or in use. Tap the icon beside the web address, open Permissions, set Camera to Allow, close other camera apps, then tap Try again.']
};
const accessHelp = problem => new Promise(done => {
  const d = document.createElement('dialog'); d.className = 'readyDlg accessDlg';
  d.innerHTML = `<h3>${ACCESS_HELP[problem][0]}</h3><p>${ACCESS_HELP[problem][1]}</p>
    ${problem === 'gps' ? '<a class="btn" href="https://www.google.com/maps" target="_blank" rel="noopener">Open Google Maps to switch on location</a>' : ''}
    ${problem === 'place' && 'HTMLGeolocationElement' in window ? '<p>Or use this button from your browser:</p><geolocation accuracymode="precise"></geolocation>' : ''}
    <button type="button" class="primary" data-again>Try again</button><button type="button" class="btn" data-stop>Cancel</button>`;
  document.body.append(d); d.showModal();
  let again = false; d.onclose = () => { d.remove(); done(again) };
  // Chrome's own button can allow location from inside the page, even after Block; once it does, carry on
  d.querySelector('geolocation')?.addEventListener('location', e => { if (e.target.position) { again = true; d.close() } });
  d.querySelector('[data-again]').onclick = () => { again = true; d.close() }; d.querySelector('[data-stop]').onclick = () => d.close();
});
// a reading up to a minute old is used at once; a new GPS fix indoors can take many seconds
const POSITION = { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 };
const allowed = name => navigator.permissions?.query({ name }).then(p => p.state === 'granted', () => false) ?? Promise.resolve(false);
// reads the location ahead of the tap, only where the person has already allowed it, so no pop-up appears
const warmLocation = async () => { if (!document.hidden && await allowed('geolocation')) navigator.geolocation.getCurrentPosition(() => { }, () => { }, POSITION) };
addEventListener('load', warmLocation);
document.addEventListener('visibilitychange', warmLocation);

async function readyToPunch() {
  for (;;) {
    let at, problem;
    try {
      if (!navigator.geolocation) throw {};
      const p = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, POSITION));
      at = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) };
    } catch (e) { problem = e.code === 1 ? 'place' : 'gps' }
    // the camera is only opened here to ask for it; once allowed, the face check opens it straight away
    if (!problem && await allowed('camera')) return at;
    if (!problem) try { (await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })).getTracks().forEach(t => t.stop()); return at } catch { problem = 'camera' }
    if (!await accessHelp(problem)) return null;
  }
}

// The confirmation after a clock in or out, so there is no doubt that it went through
function punchDone(out, time, lines) {
  document.querySelector('.doneDlg')?.remove();
  const [h, m] = time.split(':'), d = document.createElement('dialog'); d.className = 'readyDlg doneDlg' + (out ? ' out' : '');
  d.innerHTML = `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36"/><path d="M24 41l11 11 22-24"/></svg>
    <h2>${out ? 'Clocked out' : 'Clocked in'}</h2><div class="doneTime">${+h % 12 || 12}:${m} <small>${h < 12 ? 'AM' : 'PM'}</small></div>
    <div class="doneLines"></div><button type="button" class="primary">OK</button>`;
  // text only: a field visit reason is typed by the person
  lines.filter(Boolean).forEach(text => d.querySelector('.doneLines').append(Object.assign(document.createElement('p'), { textContent: text })));
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('button').onclick = () => d.close();
  navigator.vibrate?.([80, 60, 160]);
  setTimeout(() => d.open && d.close(), 8000);
}

// Opens the camera. With a saved face it waits for the same person; without one it takes three samples.
// Gives what it saw, or null when cancelled. No picture is kept.
async function scanFace(saved) {
  const d = document.createElement('dialog'); d.className = 'readyDlg faceDlg';
  d.innerHTML = `<form method="dialog"><b>${saved ? 'Look at the camera' : 'Register your face'}</b><div class="faceView"><video autoplay muted playsinline></video><i class="faceBox"></i><span class="faceTick">✓</span></div><p data-say>Loading face check…</p><button class="btn">Cancel</button></form>`;
  document.body.append(d); d.showModal();
  const video = d.querySelector('video'), say = d.querySelector('[data-say]'), title = d.querySelector('b');
  let open = true, stream; d.onclose = () => { open = false };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // the square stays put; only what is inside it (and a little around it) is looked at, which is also quicker
  const view = d.querySelector('.faceView'), box = d.querySelector('.faceBox'), crop = document.createElement('canvas');
  crop.width = crop.height = 320;
  const inFrame = () => {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w) return video;
    // the video fills the view and is trimmed at the edges, so screen positions are turned into picture positions
    const scale = Math.max(view.clientWidth / w, view.clientHeight / h), side = box.offsetWidth * 1.25 / scale;
    const x = (box.offsetLeft + box.offsetWidth / 2 + (w * scale - view.clientWidth) / 2) / scale, y = (box.offsetTop + box.offsetHeight / 2 + (h * scale - view.clientHeight) / 2) / scale;
    crop.getContext('2d').drawImage(video, x - side / 2, y - side / 2, side, side, 0, 0, 320, 320);
    return crop;
  };
  // the corners light up while a face is in the square
  const track = async () => {
    while (open) {
      let found;
      try { found = await faceapi.detectSingleFace(inFrame(), new faceapi.TinyFaceDetectorOptions({ inputSize: 160 })) } catch { }
      view.classList.toggle('found', !!found);
      await wait(200);
    }
  };
  // keeps looking for a face that passes; null when cancelled
  const look = async (passes, hint, failed) => {
    for (const end = Date.now() + 30000; open && Date.now() < end;) {
      const seen = await faceNumbers(inFrame());
      if (seen && passes(seen)) return open ? seen : null;
      say.textContent = seen ? hint : 'Put your face inside the square, in good light.';
      await wait(150);
    }
    if (open) throw new Error(failed);
    return null;
  };
  try {
    await loadFaces();
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }) }
    catch { throw new Error('Allow the camera for this site to clock in. If the camera does not work, send a missed entry request.') }
    if (!open) return null;
    video.srcObject = stream; await video.play();
    say.textContent = 'Looking for your face…';
    track();
    if (saved) {
      const seen = await look(seen => faceDistance(seen, saved) < FACE_MATCH, 'This face does not match. Hold still in good light.', 'The face did not match. Try again in better light, or send a missed entry request.');
      if (seen) { view.classList.add('ok'); say.textContent = '✓ Face matched'; await wait(700) }
      return open ? seen : null;
    }
    const samples = [];
    for (const [n, step] of FACE_STEPS.entries()) {
      title.textContent = `Register your face · ${n + 1} of ${FACE_STEPS.length}`;
      say.textContent = (n ? '✓ Saved. ' : '') + step;
      await wait(n ? 2500 : 1500);
      const seen = await look(x => !n || faceGap(x, samples[0]) < 0.6, 'This looks different from the first sample. Only one person can register.', 'No face was found. Try again in better light.');
      if (!seen) return null;
      samples.push(seen);
      say.textContent = step;
    }
    view.classList.add('ok'); title.textContent = 'Face registered'; say.textContent = '✓ Done. You can now clock in.';
    await wait(1200);
    return open ? samples : null;
  } finally { open = false; stream?.getTracks().forEach(t => t.stop()); d.close(); d.remove() }
}

// the face check for clocking in: registers the face the first time. save(numbers) stores a new one.
async function checkFace(saved, save) {
  if (!saved && !await ask('Face check for Clock In\n\nThe first time, the camera records your face as a set of numbers (no photo is kept). It is used only to check that it is you when you clock in or out. An admin can delete it.\n\nDo you agree?')) return false;
  const seen = await scanFace(saved);
  if (!seen) return false;
  if (!saved) save(seen);
  return true;
}

const deviceName = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'Phone' : 'Computer';

const officeDistance = (a, b) => {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(x)));
};

// Shown instead of the CRM when there is no internet: clock in or out, to be sent later.
function offlineScreen(snap) {
  const pad = n => String(n).padStart(2, '0'), now = () => new Date();
  const today = () => `${now().getFullYear()}-${pad(now().getMonth() + 1)}-${pad(now().getDate())}`;
  const id = () => `att-${snap.id}-${today()}`;
  const mine = () => pendingPunches().find(p => p.id === id()) || (snap.today?.id === id() ? snap.today : null);
  document.body.classList.add('locked');
  document.querySelector('#login')?.remove();
  document.body.insertAdjacentHTML('beforeend', '<div id="login"><form class="card"></form></div>');
  const box = document.querySelector('#login form');
  const draw = () => {
    const a = mine(), waiting = pendingPunches().filter(p => p.uid === snap.id).length;
    box.innerHTML = `<img src="logo.webp" alt=""><h1>No internet</h1><p><b></b></p>
      <p>${!a ? 'You have not clocked in today.' : a.clockOut ? `Today: ${a.clockIn} to ${a.clockOut}` : `Clocked in at ${a.clockIn}`}</p>
      ${a?.clockOut ? '' : `<button type="button" class="btn primary" data-punch>${a ? 'Clock Out' : 'Clock In'}</button>`}
      <p class="mute">${waiting ? waiting + ' entry waiting to send' : 'Your time is saved on this phone and sent when the internet returns.'}</p>
      <p class="err" role="alert"></p><button type="button" class="btn" data-retry>Try connecting again</button>`;
    box.querySelector('b').textContent = snap.name;
    box.querySelector('[data-retry]').onclick = () => location.reload();
    const punch = box.querySelector('[data-punch]');
    if (punch) punch.onclick = async () => {
      punch.disabled = true;
      // the time is when the button was tapped, not when the checks finish
      const t = now(), time = `${pad(t.getHours())}:${pad(t.getMinutes())}`;
      try {
        const at = await readyToPunch();
        if (!at || !await checkFace(snap.face, f => { snap.face = f; snap.newFace = true; localStorage.setItem(SNAP, JSON.stringify(snap)) })) return draw();
        let place = 'Office location not set', away = 0;
        if (snap.office) {
          const d = officeDistance(at, snap.office);
          if (d <= snap.office.radius) place = snap.office.name;
          else {
            const why = (await askText(`You are ${d} m from the ${snap.office.name}.\nIf you are on field work, type the customer name or the reason.`) || '').trim();
            if (!why) return draw();
            place = 'On field: ' + why; away = d;
          }
        }
        const old = mine();
        keepPunch(old ? { ...old, clockOut: time, outPlace: place, outAt: at, offline: true }
          : { id: id(), uid: snap.id, name: snap.name, date: today(), clockIn: time, clockOut: '', place, inAt: at, away, shift: snap.shift, offline: true, device: deviceName() });
        draw();
        punchDone(!!old, time, [place, 'No internet. It is saved on this phone and will be sent by itself.']);
      } catch (err) { draw(); box.querySelector('.err').textContent = err.message }
    };
  };
  draw();
  addEventListener('online', () => location.reload());
}

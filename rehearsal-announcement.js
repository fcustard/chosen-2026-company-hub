// Dancer dress-rehearsal notice, including visitors who land directly on My Calls.
import { findPerson } from './personal-calls.js?v=20261217-earlycalls1';
export const REHEARSAL_NOTICE_EXPIRES = Date.parse('2026-12-20T00:00:00-05:00');
const SEEN_KEY = 'chosen2026-dancers-20261219-dress-v2';

export function initRehearsalAnnouncement({ doc = document, win = window, now = () => Date.now(), fetcher = fetch } = {}) {
  if (now() >= REHEARSAL_NOTICE_EXPIRES || doc.getElementById('rehearsal-announcement')) return;

  const dialog = doc.createElement('dialog');
  dialog.id = 'rehearsal-announcement';
  dialog.className = 'rehearsalNotice';
  dialog.setAttribute('aria-labelledby', 'rehearsal-notice-title');
  dialog.setAttribute('aria-describedby', 'rehearsal-notice-summary');
  dialog.innerHTML = `
    <div class="rehearsalNoticeHeader">
      <div><p class="rehearsalNoticeEyebrow">DANCERS · SATURDAY, DECEMBER 19</p>
        <h2 id="rehearsal-notice-title">Dress rehearsal: What to wear</h2></div>
      <button type="button" class="rehearsalNoticeClose" data-notice-close aria-label="Close announcement">Close</button>
    </div>
    <div class="rehearsalNoticeBody" tabindex="0" role="region" aria-label="Rehearsal announcement details">
      <div class="rehearsalNoticeFacts">
        <p id="rehearsal-notice-summary"><strong>All dancers:</strong> Come dressed in <strong>ALL FITTED BLACK (LEGGINGS, NOT SHORTS).</strong></p>
        <p>Put on your <strong>headpieces</strong> and <strong>black jazz shoes</strong> as soon as you arrive.</p>
      </div>
      <h3>Travelers &amp; Villagers</h3>
      <p>If you change from <strong>Scene 9 to Scene 10</strong> or <strong>Scene 10 to Scene 11</strong>, practice your quick changes using your traveler or villager costume.</p>
      <p><strong>You do not need to wear your dresses.</strong> Put the costume pieces over your all-black clothes.</p>
      <h3>Angels</h3>
      <p>Put your <strong>Angel Dress</strong> and <strong>Overlay</strong> over your <strong>FITTED BLACK TOP AND LEGGINGS</strong>. Wear your <strong>white shoes</strong>.</p>
      <p><strong>You do not need to put on the unitard.</strong></p>
      <h3>Important reminder</h3>
      <p>Watch the main <strong>CHOSEN group chat</strong> today and throughout production weekend for important announcements, updates, and instructions.</p>
    </div>
    <div class="rehearsalNoticeActions">
      <a class="btn primary" href="schedule.html">View My Calls</a>
      <a class="btn" href="company.html#help">Production Help</a>
      <button class="btn" type="button" data-notice-close>Close announcement</button>
    </div>`;

  const banner = doc.createElement('aside');
  banner.className = 'rehearsalNoticeBanner';
  banner.setAttribute('aria-label', 'Dancer dress rehearsal update');
  banner.innerHTML = `<div><strong>Dancers · Saturday, December 19 · Dress rehearsal</strong><span>Wear all fitted black: leggings, not shorts.</span></div><button class="btn" type="button" aria-haspopup="dialog" aria-controls="rehearsal-announcement">Read dancer instructions</button>`;
  const reopen = banner.querySelector('button');
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = 'rehearsal-announcement.css?v=20261218-weekend2';
  doc.head.append(stylesheet);
  doc.body.append(dialog);
  const header = doc.querySelector('header');
  if (header) header.after(banner); else doc.body.prepend(banner);

  let timer;
  let expired = false;
  const expire = () => {
    if (now() < REHEARSAL_NOTICE_EXPIRES) return false;
    expired = true;
    win.clearTimeout(timer);
    if (dialog.open) dialog.close();
    dialog.remove();
    banner.remove();
    doc.removeEventListener('visibilitychange', expire);
    doc.removeEventListener('chosen-person-change', maybeShow);
    doc.removeEventListener('change', onNameChange);
    win.removeEventListener('storage', maybeShow);
    win.removeEventListener('pageshow', expire);
    return true;
  };
  let selectedDancer = '';
  const seenKey = () => selectedDancer ? SEEN_KEY + ':' + selectedDancer : '';
  const show = () => {
    if (expire() || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.querySelector('[data-notice-close]').focus();
    try { if (seenKey()) win.localStorage.setItem(seenKey(), 'seen'); } catch (_) { /* Private browsing still gets a dismissible notice. */ }
  };
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };
  dialog.querySelectorAll('[data-notice-close]').forEach(button => button.addEventListener('click', close));
  dialog.querySelectorAll('a').forEach(link => link.addEventListener('click', close));
  dialog.addEventListener('close', () => { if (!expired && !banner.hidden) reopen.focus(); });
  reopen.addEventListener('click', show);
  doc.addEventListener('visibilitychange', expire);
  win.addEventListener('pageshow', expire);
  timer = win.setTimeout(expire, REHEARSAL_NOTICE_EXPIRES - now());
  // Before selection, the labeled notice remains available. Once a person is
  // selected, only dancers see it. The seen state belongs to each dancer.
  let peoplePromise;
  let revision = 0;
  async function maybeShow() {
    if (expire()) return;
    const request = ++revision;
    try {
      const saved = win.localStorage.getItem('chosen2026-person') || '';
      if (!saved) {
        selectedDancer = '';
        banner.hidden = false;
        return;
      }
      peoplePromise ||= fetcher('company.json', { cache: 'no-store' })
        .then(async response => response.ok ? (await response.json()).people || [] : []);
      const people = await peoplePromise;
      if (expire() || request !== revision) return;
      const person = findPerson(people, saved);
      const isDancer = person?.groups?.includes('Dancers') || person?.danceEnsemble === true;
      selectedDancer = isDancer ? person.id : '';
      // If the roster cannot be checked, leave the labeled notice accessible.
      banner.hidden = !!person && !isDancer;
      if (banner.hidden && dialog.open) close();
      if (isDancer && !dialog.open && !win.localStorage.getItem(seenKey())) show();
    } catch (_) { /* The labeled notice stays usable if storage is unavailable. */ }
  }
  function onNameChange(event) {
    if (event.target?.id === 'castSelect') void maybeShow();
  }
  doc.addEventListener('chosen-person-change', maybeShow);
  doc.addEventListener('change', onNameChange);
  win.addEventListener('storage', maybeShow);
  return maybeShow();
}

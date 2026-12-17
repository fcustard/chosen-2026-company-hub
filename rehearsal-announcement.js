// One company-wide notice, including visitors who land directly on My Calls.
export const REHEARSAL_NOTICE_EXPIRES = Date.parse('2026-12-17T22:30:00-05:00');
const SEEN_KEY = 'chosen2026-rehearsal-20261217-finaltech-v1';

export function initRehearsalAnnouncement({ doc = document, win = window, now = () => Date.now() } = {}) {
  if (now() >= REHEARSAL_NOTICE_EXPIRES || doc.getElementById('rehearsal-announcement')) return;

  const dialog = doc.createElement('dialog');
  dialog.id = 'rehearsal-announcement';
  dialog.className = 'rehearsalNotice';
  dialog.setAttribute('aria-labelledby', 'rehearsal-notice-title');
  dialog.setAttribute('aria-describedby', 'rehearsal-notice-summary');
  dialog.innerHTML = `
    <div class="rehearsalNoticeHeader">
      <div><p class="rehearsalNoticeEyebrow">CHOSEN FAMILY · THURSDAY, DECEMBER 17</p>
        <h2 id="rehearsal-notice-title">Tonight: final technical rehearsal</h2></div>
      <button type="button" class="rehearsalNoticeClose" data-notice-close aria-label="Close announcement">Close</button>
    </div>
    <div class="rehearsalNoticeBody" tabindex="0" role="region" aria-label="Rehearsal announcement details">
      <p id="rehearsal-notice-summary">All cast, dancers and crew are required tonight, including lighting, audio, LED, stage, props and wardrobe.</p>
      <div class="rehearsalNoticeFacts">
        <p>⏰ <strong>Be ready to begin at 6:30 PM.</strong><br>Arrive early enough for check-in, costume preparation and mic fitting.</p>
        <p>📍 <strong>The Faith Center · AUDITORIUM</strong></p>
      </div>
      <dl class="rehearsalNoticeSchedule">
        <div><dt>Children</dt><dd><strong>6:30–9:30 PM</strong><br>Parents and guardians: plan for 9:30 PM pickup and sign out with youth leadership.</dd></div>
        <div class="rehearsalNoticeDismissal"><dt>Teens, adults &amp; crew</dt><dd><strong>6:30–10:30 PM</strong></dd></div>
      </dl>
      <p>This is our <strong>final technical rehearsal and Bishop’s production preview.</strong> The extra hour is needed to ensure everything is ready for the production.</p>
      <p><strong>Come prepared:</strong> off script, with assigned shoes, proper undergarments, costume pieces and hair ready as directed. Bring water.</p>
      <p><strong>Stay focused:</strong> keep backstage quiet, follow stage-management instructions and remain available until your scheduled release.</p>
      <p>Running late or absent? Use <a href="company.html#help">Report Absence / Late</a>. For questions, use <strong>Production Help</strong> on the Hub.</p>
      <p>Thank you for helping us bring everything together! 🙏🏽</p>
      <p class="rehearsalNoticeMotto">“We practice how we perform!”</p>
    </div>
    <div class="rehearsalNoticeActions">
      <a class="btn primary" href="schedule.html">View My Calls</a>
      <a class="btn" href="company.html#help">Production Help</a>
      <button class="btn" type="button" data-notice-close>Close announcement</button>
    </div>`;

  const banner = doc.createElement('aside');
  banner.className = 'rehearsalNoticeBanner';
  banner.setAttribute('aria-label', 'Tonight’s rehearsal update');
  banner.innerHTML = `<div><strong>Tonight · December 17 · Auditorium · Ready at 6:30 PM</strong><span>Children: release 9:30 PM · Teens, adults &amp; crew: through 10:30 PM</span></div><button class="btn" type="button" aria-haspopup="dialog" aria-controls="rehearsal-announcement">Tonight’s rehearsal update</button>`;
  const reopen = banner.querySelector('button');
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = 'rehearsal-announcement.css?v=20261217-finaltech1';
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
    win.removeEventListener('pageshow', expire);
    return true;
  };
  const show = () => {
    if (expire()) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.querySelector('[data-notice-close]').focus();
    try { win.localStorage.setItem(SEEN_KEY, 'seen'); } catch (_) { /* Private browsing still gets a dismissible notice. */ }
  };
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };
  dialog.querySelectorAll('[data-notice-close]').forEach(button => button.addEventListener('click', close));
  dialog.querySelectorAll('a').forEach(link => link.addEventListener('click', close));
  dialog.addEventListener('close', () => { if (!expired) reopen.focus(); });
  reopen.addEventListener('click', show);
  doc.addEventListener('visibilitychange', expire);
  win.addEventListener('pageshow', expire);
  timer = win.setTimeout(expire, REHEARSAL_NOTICE_EXPIRES - now());
  let seen = false;
  try { seen = Boolean(win.localStorage.getItem(SEEN_KEY)); } catch (_) { /* Storage is optional. */ }
  if (!seen) show();
}

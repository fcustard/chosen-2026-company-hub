// One company-wide notice, including visitors who land directly on My Calls.
export const REHEARSAL_NOTICE_EXPIRES = Date.parse('2026-12-12T15:00:00-05:00');
const SEEN_KEY = 'chosen2026-rehearsal-20261212-studio-v1';

export function initRehearsalAnnouncement({ doc = document, win = window, now = () => Date.now() } = {}) {
  if (now() >= REHEARSAL_NOTICE_EXPIRES || doc.getElementById('rehearsal-announcement')) return;

  const dialog = doc.createElement('dialog');
  dialog.id = 'rehearsal-announcement';
  dialog.className = 'rehearsalNotice';
  dialog.setAttribute('aria-labelledby', 'rehearsal-notice-title');
  dialog.setAttribute('aria-describedby', 'rehearsal-notice-summary');
  dialog.innerHTML = `
    <div class="rehearsalNoticeHeader">
      <div><p class="rehearsalNoticeEyebrow">CHOSEN FAMILY · SATURDAY, DECEMBER 12</p>
        <h2 id="rehearsal-notice-title">Ready for rehearsal</h2></div>
      <button type="button" class="rehearsalNoticeClose" data-notice-close aria-label="Close announcement">Close</button>
    </div>
    <div class="rehearsalNoticeBody" tabindex="0" role="region" aria-label="Rehearsal announcement details">
      <p id="rehearsal-notice-summary">Every minute counts. Please read today's arrival, location, and dismissal plan.</p>
      <div class="rehearsalNoticeFacts">
        <p>⏰ <strong>Arrive BEFORE 10:00 AM.</strong><br>Allow time to get into costume and be ready to rehearse at 10:00 AM.</p>
        <p>📍 <strong>Rehearsal is in the STUDIO.</strong><br>Park on the <strong>EAST SIDE</strong> of the building.</p>
      </div>
      <dl class="rehearsalNoticeSchedule">
        <div><dt>10:00 AM–2:30 PM</dt><dd>Rehearsal</dd></div>
        <div><dt>2:30–3:00 PM</dt><dd>Change out of costumes, organize props, and account for every costume and prop.</dd></div>
        <div class="rehearsalNoticeDismissal"><dt>3:00 PM · Dismissal</dt><dd>Everyone must remain until cleanup is complete.</dd></div>
      </dl>
      <p><strong>Bishop's production preview is Thursday, December 17.</strong> We have three rehearsals before the preview—December 12, 14, and 16—and only one more on-stage rehearsal, Monday, December 14.</p>
      <p>Arrive on time, come prepared, stay focused, minimize distractions, and support one another. Let's give God our very best! 🙌🏽</p>
      <p class="rehearsalNoticeMotto">“We practice how we perform!”</p>
    </div>
    <div class="rehearsalNoticeActions">
      <a class="btn primary" href="schedule.html">View My Calls</a>
      <button class="btn" type="button" data-notice-close>Close announcement</button>
    </div>`;

  const banner = doc.createElement('aside');
  banner.className = 'rehearsalNoticeBanner';
  banner.setAttribute('aria-label', 'December 12 rehearsal update');
  banner.innerHTML = `<div><strong>December 12 · Studio rehearsal · 10:00 AM–3:00 PM</strong><span>Arrive BEFORE 10:00 AM. Park on the EAST SIDE.</span></div><button class="btn" type="button" aria-haspopup="dialog" aria-controls="rehearsal-announcement">Read rehearsal announcement</button>`;
  const reopen = banner.querySelector('button');
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = 'rehearsal-announcement.css?v=20261212-studio1';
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
  dialog.querySelector('a').addEventListener('click', close);
  dialog.addEventListener('close', () => { if (!expired) reopen.focus(); });
  reopen.addEventListener('click', show);
  doc.addEventListener('visibilitychange', expire);
  win.addEventListener('pageshow', expire);
  timer = win.setTimeout(expire, REHEARSAL_NOTICE_EXPIRES - now());
  let seen = false;
  try { seen = Boolean(win.localStorage.getItem(SEEN_KEY)); } catch (_) { /* Storage is optional. */ }
  if (!seen) show();
}

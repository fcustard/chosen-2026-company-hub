async function load() {
  try {
    const r = await fetch('content.json', { cache: 'no-store' });
    return await r.json();
  } catch (e) {
    return null;
  }
}

function link(el, u) {
  if (!el || !u || u === '#') return;

  el.href = u;

  if (u.startsWith('http')) {
    el.target = '_blank';
    el.rel = 'noopener';
  }
}

function esc(v = '') {
  return String(v).replace(
    /[&<>"']/g,
    c =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[c]
  );
}

function lines(v = '') {
  return esc(v).replace(/\r?\n/g, '<br>');
}

function prepHtml(value = '') {
  const text = String(value);
  const marker = '⚠️ IMPORTANT REMINDERS';
  const markerIndex = text.indexOf(marker);
  if (markerIndex < 0) return '<p>' + lines(text) + '</p>';

  const intro = text.slice(0, markerIndex).trim();
  const reminderText = text.slice(markerIndex + marker.length).trim();
  const [listText, ...closingParagraphs] = reminderText.split(/\r?\n\s*\r?\n/);
  const bullets = listText.split(/\r?\n/)
    .map(line => line.replace(/^[•-]\s*/, '').trim())
    .filter(Boolean);
  const items = bullets.map(bullet => {
    const label = esc(bullet).replace(
      /(Sanctuary stage|OFF SCRIPT|\b\d{1,2}:\d{2} [AP]M\b)/g,
      '<strong>$1</strong>'
    );
    return '<li>' + label + '</li>';
  }).join('');
  const closing = closingParagraphs.map(paragraph =>
    '<p>' + lines(paragraph) + '</p>'
  ).join('');

  return [
    intro ? '<p>' + lines(intro) + '</p>' : '',
    '<section class="call-reminders" aria-label="Important reminders">',
    '<h3>⚠️ IMPORTANT REMINDERS</h3>',
    '<ul>' + items + '</ul>',
    closing,
    '</section>'
  ].join('');
}

function publicationBadges(status) {
  return `<div class="callPublicationBadges"><span class="status">${esc(status.eventLabel)}</span><span class="status ${status.pending ? 'assignmentsPending' : 'assignmentsPublished'}">${esc(status.personalLabel)}</span></div>`;
}

function isDriveTrackUrl(u) {
  return /^https:\/\/drive\.google\.com\//i.test(String(u || ''));
}

function btn(t, u, c = '') {
  return !u || u === '#'
    ? `<span class="btn ${c}" aria-disabled="true">${esc(t)} soon</span>`
    : `<a class="btn ${c}" href="${esc(u)}" ${
        u.startsWith('http')
          ? 'target="_blank" rel="noopener"'
          : ''
      }>${esc(t)}</a>`;
}

async function selectedCompanyPerson() {
  try {
    const saved = localStorage.getItem('chosen2026-person');
    if (!saved) return null;
    const response = await fetch('company.json', { cache: 'no-store' });
    if (!response.ok) return null;
    const roster = await response.json();
    return roster.people?.find(person => person.id === saved ||
      person.legacyIds?.includes(saved)) || null;
  } catch (_) {
    return null;
  }
}

function resourceScopeControls(list, person, noun, controlsBefore = list) {
  if (!list || !person) return;
  const items = [...list.querySelectorAll('[data-assigned]')];
  const assigned = items.filter(item => item.dataset.assigned === 'true');
  let mine = assigned.length > 0 && !location.hash.startsWith('#track-');
  const controls = document.createElement('div');
  controls.className = 'resourceScope';
  controls.innerHTML = `<div class="actions"><button class="btn" type="button" data-scope="mine"${assigned.length ? '' : ' disabled'}>My ${noun}</button><button class="btn" type="button" data-scope="all">All ${noun}</button></div><p class="note" role="status"></p>`;
  controlsBefore.before(controls);
  const render = () => {
    items.forEach(item => { item.hidden = mine && item.dataset.assigned !== 'true'; });
    controls.querySelectorAll('[data-scope]').forEach(button => {
      const on = (button.dataset.scope === 'mine') === mine;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('primary', on);
    });
    controls.querySelector('[role="status"]').textContent = mine
      ? `${assigned.length} ${noun} connected to ${person.name}'s assigned scenes.`
      : assigned.length ? `Showing all ${items.length} published ${noun}.`
      : `No scene-linked ${noun} were found for this person. Showing all published ${noun}.`;
  };
  controls.querySelectorAll('[data-scope]').forEach(button => button.addEventListener('click', () => {
    mine = button.dataset.scope === 'mine'; render();
  }));
  render();
  return () => {
    mine = false;
    render();
  };
}


function homeQuestDayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function homeQuestWeekKey(value) {
  const key = homeQuestDayKey(value);
  if (!key) return '';
  const day = new Date(key + 'T00:00:00Z');
  const monday = new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * 86400000);
  return monday.toISOString().slice(0, 10);
}

let homeQuestRenderVersion = 0;
async function renderHomeQuest(content) {
  const version = ++homeQuestRenderVersion;
  const lead = document.querySelector('#homeQuestLead');
  const meta = document.querySelector('#homeQuestMeta');
  const link = document.querySelector('#homeQuestLink');
  if (!lead || !meta || !link) return;

  lead.textContent = 'Try one short game for your next rehearsal. All jobs count.';
  meta.textContent = 'Pick a scene when you play. Your progress stays on this device.';
  link.textContent = 'Play Show Quest ✦';

  let selectedId = '';
  let saved = {};
  try {
    selectedId = localStorage.getItem('chosen2026-person') || '';
    const all = JSON.parse(localStorage.getItem('chosen2026-show-quest-v2') || '{}');
    saved = all && typeof all === 'object' ? all : {};
  } catch (_) { return; }

  const person = selectedId ? await selectedCompanyPerson() : null;
  if (version !== homeQuestRenderVersion) return;
  if (selectedId && !person) return; // Keep the guest text if the person cannot be checked.

  const data = saved[person?.id || 'guest'];
  if (!data || typeof data !== 'object') return;

  const approved = resourceList(content.scripts).filter(item =>
    item.approved === true && item.companyPublish === true &&
    /^scene-\d{2}\.html$/.test(item.readUrl || ''));
  const scene = approved.find(item => item.scene === data.preferredScene &&
    (!person?.scenes?.length || person.scenes.some(number => Number(number) === Number(item.scene))));
  const sceneLabel = scene ? `Scene ${Number(scene.scene)}: ${scene.title}` : 'Pick a scene when you play';
  const paths = { act: 'Act', sing: 'Sing', dance: 'Dance', crew: 'Make the show' };
  const plays = Array.isArray(data.plays) ? data.plays.filter(item => item && item.at) : [];
  const path = paths[data.preferredPath] ? data.preferredPath : plays.at(-1)?.path;
  const today = homeQuestDayKey(new Date());
  const thisWeek = homeQuestWeekKey(new Date());
  const days = new Set(plays.filter(item => item.path === path &&
    homeQuestWeekKey(item.at) === thisWeek).map(item => homeQuestDayKey(item.at)));
  const count = Math.min(days.size, 3);
  const didToday = plays.some(item => homeQuestDayKey(item.at) === today);

  if (plays.length) {
    lead.textContent = didToday
      ? 'Nice work today! Want to try a new twist?'
      : 'Your next small win is ready. Try one game today.';
    link.textContent = didToday ? 'Play another game ✦' : "Play today's quest ✦";
    meta.textContent = `${sceneLabel}. ${count} of 3 days this week${path && paths[path] ? ' for ' + paths[path] : ''}. Saved on this device.`;
  } else {
    meta.textContent = `${sceneLabel}. Your progress stays on this device.`;
  }
}

function showPersonPath(person, message, links) {
  const panel = document.querySelector('#personPath');
  if (!panel || !person) return;
  panel.innerHTML = `<strong>${esc(person.name)} · ${esc(message)}</strong>
    <div class="actions">${links.map(([label, url]) => btn(label, url)).join('')}
    <a class="btn" href="company.html#my-role">Change person</a></div>`;
  panel.hidden = false;
}


/**
 * Resource payloads may arrive in either of these shapes:
 *
 *   scripts: [ ... ]
 *
 * or
 *
 *   scripts: {
 *     items: [ ... ],
 *     current: [ ... ],
 *     count: 12
 *   }
 *
 * The current build.mjs uses the object shape. Older app.js expected
 * the array shape, which made Scripts and Music render blank even when
 * content.json contained valid resources.
 */
function resourceList(payload) {
  if (!payload) return [];

  if (Array.isArray(payload)) {
    return payload;
  }

  if (typeof payload === 'object') {
    if (Array.isArray(payload.current) && payload.current.length) {
      return payload.current;
    }

    if (Array.isArray(payload.items)) {
      return payload.items;
    }

    if (Array.isArray(payload.resources)) {
      return payload.resources;
    }

    if (Array.isArray(payload.files)) {
      return payload.files;
    }
  }

  return [];
}

function emptyResourceCard(title, message) {
  return `
    <article class="row">
      <div class="badge">—</div>

      <div>
        <h3>${esc(title)}</h3>
        <p>${esc(message)}</p>
      </div>
    </article>
  `;
}


function formatLongDate(value) {
  if (!value) return '';

  const raw = String(value).trim();

  // Already human-readable, such as "September 5, 2026".
  if (/^[A-Za-z]+\s+\d{1,2},\s+\d{4}$/.test(raw)) {
    return raw;
  }

  let date = null;

  // Handle plain spreadsheet-style date strings without timezone drift.
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (m) {
    date = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00Z`);
  } else {
    date = new Date(raw);
  }

  if (Number.isNaN(date.getTime())) {
    return raw;
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/New_York'
  }).format(date);
}

function displayDateLabel(record) {
  if (!record) return '';

  return formatLongDate(
    record.dateDisplay ||
    record.longDate ||
    record.dateLabel ||
    record.date ||
    record.dateIso ||
    record.start
  );
}

function thisWeekLocationHtml(x = {}) {
  const raw = String(x.location || '').trim();
  const short = String(
    x.locationShort ||
      raw ||
      'Location TBD'
  ).trim();

  if (/^https?:\/\//i.test(raw)) {
    return `<a class="locationLink" href="${esc(raw)}" target="_blank" rel="noopener">Join virtual rehearsal ↗</a>`;
  }

  return esc(short || 'Location TBD');
}

/**
 * CHOSEN 2026 — Next Published Rehearsal
 *
 * IMPORTANT:
 * Home's "Next Rehearsal" is determined from the published
 * company rehearsal schedule.
 *
 * It deliberately ignores:
 * - saved person
 * - My Calls
 * - calledPeopleIds
 * - calledGroups
 * - exactCallStatus
 *
 * Publication determines whether the rehearsal exists.
 * Exact Calls determines whether a specific person is called.
 */
function getNextPublishedRehearsal(rehearsals, now = new Date()) {
  if (!Array.isArray(rehearsals)) return null;

  return rehearsals
    .filter(r => {
      if (!r || !r.start || !r.end || !r.title) return false;

      const status = String(r.status || '')
        .trim()
        .toUpperCase();

      const title = String(r.title || '')
        .trim()
        .toUpperCase();

      if (status === 'NO REHEARSAL') return false;
      if (title.includes('NO REHEARSAL')) return false;

      const start = new Date(r.start);
      const end = new Date(r.end);

      if (Number.isNaN(start.getTime())) return false;
      if (Number.isNaN(end.getTime())) return false;

      return end >= now;
    })
    .sort(
      (a, b) =>
        new Date(a.start).getTime() -
        new Date(b.start).getTime()
    )[0] || null;
}

document.addEventListener('DOMContentLoaded', async () => {
  // Run independently of content loading so rehearsal notices appear first.
  void import('./rehearsal-announcement.js?v=20261218-weekend2')
    .then(({ initRehearsalAnnouncement }) => initRehearsalAnnouncement())
    .catch(error => console.error('Unable to load rehearsal announcement.', error));
  const m = document.querySelector('#menuBtn');
  const n = document.querySelector('#nav');

  if (m && n) {
    m.onclick = () => {
      const o = n.classList.toggle('open');
      m.setAttribute('aria-expanded', o);
    };

    n.querySelectorAll('a').forEach(a =>
      a.addEventListener('click', () => {
        n.classList.remove('open');
        m.setAttribute('aria-expanded', 'false');
      })
    );

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && n.classList.contains('open')) {
        n.classList.remove('open');
        m.setAttribute('aria-expanded', 'false');
        m.focus();
      }
    });
  }

  const calendarFeedInput = document.querySelector('#calendarFeedUrl');
  const copyCalendarFeed = document.querySelector('#copyCalendarFeed');
  if (calendarFeedInput && copyCalendarFeed) {
    copyCalendarFeed.addEventListener('click', async () => {
      const status = document.querySelector('#calendarFeedStatus');
      try {
        await navigator.clipboard.writeText(calendarFeedInput.value);
        if (status) status.textContent = 'Link copied. In Apple Calendar, use Add Subscription Calendar; in Google Calendar, use From URL.';
      } catch (_) {
        calendarFeedInput.focus();
        calendarFeedInput.select();
        if (status) status.textContent = 'Link selected. Copy it, then use Add Subscription Calendar in Apple Calendar or From URL in Google Calendar.';
      }
    });
  }

  const d = await load();

  if (!d) {
    const helper = document.querySelector('#homePersonHelp');
    if (helper) helper.textContent = 'The rehearsal plan could not load. Refresh this page or open My Calls.';
    const title = document.querySelector('#homeCallTitle');
    if (title) title.textContent = 'Call information is temporarily unavailable';
    const select = document.querySelector('#homePerson');
    if (select) select.innerHTML = '<option value="">Company names are temporarily unavailable</option>';
    return;
  }

  document.querySelectorAll('[data-link]').forEach(a =>
    link(a, d.links?.[a.dataset.link])
  );
  if (calendarFeedInput && d.links?.calendarFeed) calendarFeedInput.value = d.links.calendarFeed;


  /*
   * ============================================================
   * HOME
   * ============================================================
   */

  if (document.body.dataset.page === 'home') {
    document.addEventListener('chosen-person-change', () => void renderHomeQuest(d));
    try {
      const { initHomeDashboard } = await import('./home-dashboard.js?v=20261218-weekend2');
      await initHomeDashboard(d);
    } catch (error) {
      console.error('Unable to load the personal rehearsal plan.', error);
      const helper = document.querySelector('#homePersonHelp');
      if (helper) helper.textContent = 'Your plan could not load. Refresh this page or choose your name in Company.';
      const title = document.querySelector('#homeCallTitle');
      if (title) title.textContent = 'Open My Calls for your current plan';
    }
    void renderHomeQuest(d);
  }

  /*
   * ============================================================
   * THIS WEEK
   * ============================================================
   */

  if (document.body.dataset.page === 'week') {
    const { callPublicationStatus } = await import('./personal-calls.js?v=20261030-flow1');
    const w = d.thisWeek || {};

    weekLabel.textContent =
      w.label || 'THIS WEEK';

    weekTitle.textContent =
      w.title || 'This Week';

    weekIntro.textContent =
      'See this week’s company rehearsal plan. Check My Calls for your own report and scheduled-through times.';

    const weekCallLink = document.querySelector('#weekCallLink');
    try {
      if (weekCallLink && localStorage.getItem('chosen2026-person')) {
        weekCallLink.textContent = 'Open My Calls';
        weekCallLink.href = 'schedule.html';
      }
    } catch (e) {}

    weekList.innerHTML = (w.rehearsals || [])
      .map(
        x => `
          <article class="rehearsal">
            <div class="rehTop">
              <div>
                <p class="ey">${esc(displayDateLabel(x) || x.date)}</p>
                <h2>${esc(x.title)}</h2>
              </div>
              ${publicationBadges(callPublicationStatus(x))}
            </div>

            <div class="rehFacts">
              <div>
                <b>OVERALL REHEARSAL WINDOW</b>
                <span>${esc(x.time)}</span>
              </div>

              <div>
                <b>WHERE</b>
                <span>${thisWeekLocationHtml(x)}</span>
              </div>
            </div>

            <div class="rehBody">
              <div>
                <b>WHO IS CALLED</b>
                <p>${lines(x.called)}</p>
              </div>

              <div>
                <b>WHAT WE'RE WORKING ON</b>
                <p>${lines(x.work)}</p>
              </div>

              <div>
                <b>PREP</b>
                ${prepHtml(x.prep)}
              </div>

              ${
                x.notice
                  ? `
                    <div class="callout">
                      <b>IMPORTANT</b>
                      <p>${lines(x.notice)}</p>
                    </div>
                  `
                  : ''
              }
            </div>

            <div class="actions">
              ${btn(
                'Scripts',
                x.scriptUrl || (resourceList(d.scripts).length ? 'scripts.html' : '#'),
                'primary'
              )}
              ${btn(
                'Music',
                x.musicUrl || (resourceList(d.music).length ? 'music.html' : '#')
              )}
              <a class="btn" href="schedule.html">
                Full schedule
              </a>
            </div>
          </article>
        `
      )
      .join('');

    const help = document.querySelector('.help');

    if (help) {
      const h = help.querySelector('h2');

      if (h) {
        h.textContent = 'Before you leave home';
      }

      const p = help.querySelector('p');

      if (p) {
        p.textContent =
          'This page lists company rehearsals. Choose your name on Company to see only your personal calls.';
      }

      const a = help.querySelector('a');

      if (a) {
        a.textContent = 'Choose my name';
        a.href = 'company.html#my-role';
        a.removeAttribute('target');
        a.removeAttribute('rel');
      }
    }
  }

  /*
   * ============================================================
   * SCRIPTS
   * ============================================================
   */

  if (document.body.dataset.page === 'scripts') {
    const list = document.querySelector('#scriptsList');
    const scripts = resourceList(d.scripts);
    const person = await selectedCompanyPerson();
    const scenes = new Set([
      ...(person?.scenes || []),
      ...(person?.danceScenes || [])
    ].map(Number));
    const ordered = [...scripts].sort((a, b) => Number(a.scene) - Number(b.scene));
    if (person) showPersonPath(person,
      `${scenes.size ? `Your scenes: ${[...scenes].sort((a, b) => a - b).join(', ')}. ` : ''}Switch to All scenes for the full show order.`,
      [['My Calls', 'schedule.html'], ['My Lines roles', 'lines.html'],
        ...(person.danceEnsemble ? [['Dance tracks', 'music.html']] : [])]);

    if (list) {
      list.innerHTML = ordered.length
        ? ordered
            .map(
              s => `
                <article class="row scriptRow${scenes.has(Number(s.scene)) ? ' yourScene' : ''}" data-assigned="${scenes.has(Number(s.scene))}">
                  <div class="badge">
                    ${esc(s.scene || s.id || '')}
                  </div>

                  <div>
                    <h3>Scene ${esc(s.scene || '')}: ${esc(s.title || s.name || 'Untitled script')}${scenes.has(Number(s.scene)) ? ' · Your scene' : ''}</h3>
                    <p>${esc(s.status || 'Current company material')}</p>
                  </div>

                  <div class="actions">
                    ${btn(`Read Scene ${s.scene}: ${s.title || s.name}`, s.readUrl || s.url, 'primary')}
                    ${btn(`Scene ${s.scene} PDF`, s.pdfUrl)}
                  </div>
                </article>
              `
            )
            .join('')
        : emptyResourceCard(
            'Scripts coming soon',
            'No current script materials are published to the company Hub yet.'
          );
      resourceScopeControls(list, person, 'scenes');
    }
  }

  /*
   * ============================================================
   * MUSIC
   * ============================================================
   */

  if (document.body.dataset.page === 'music') {
    const list = document.querySelector('#musicList');
    let lyricSheets = {};
    try {
      const response = await fetch('data/lyrics.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Lyrics data returned HTTP ${response.status}`);
      lyricSheets = await response.json();
    } catch (error) {
      console.error('Unable to load published lyric sheets.', error);
    }

    const renderTrackLyrics = track => {
      const id = track.id || String(track.title || track.name || '').toLowerCase()
        .normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const sheet = lyricSheets[id];
      if (!sheet) return '';
      const source = sheet.reuse ? lyricSheets[sheet.reuse] : sheet;
      if (!source || !Array.isArray(source.sections) || !source.sections.length) return '';
      const heading = sheet.availability === 'instrumental'
        ? 'Read vocal lyrics'
        : sheet.availability === 'full' ? 'Read lyrics' : 'Read scripted words';
      const sections = source.sections.map(section => `
        <section class="track-lyrics-section">
          <h4>${esc(section.heading)}</h4>
          <p class="track-lyrics-text">${esc(section.text)}</p>
        </section>`).join('');
      return `
        <details class="track-lyrics">
          <summary>${heading} · ${esc(sheet.label || source.label || 'Rehearsal text')}</summary>
          <div class="track-lyrics-body">
            <p class="track-lyrics-note">${esc(sheet.note || source.note || '')}</p>
            ${source.credit ? `<p class="track-lyrics-credit">${esc(source.credit)}</p>` : ''}
            ${sections}
            ${/^scene-\d{2}\.html$/.test(source.source || '') ? `<p><a href="${esc(source.source)}">Read the full scene</a></p>` : ''}
          </div>
        </details>`;
    };

    let music = resourceList(d.music);
    const person = await selectedCompanyPerson();

    // Keep approved music available when the calendar-driven Hub build is
    // temporarily blocked. data/music.json is independently validated and
    // contains no rehearsal schedule or participant data.
    if (!music.length) {
      try {
        const response = await fetch('data/music.json', { cache: 'no-store' });

        if (!response.ok) {
          throw new Error(`Music data returned HTTP ${response.status}`);
        }

        const sourceMusic = resourceList(await response.json());

        music = sourceMusic.filter(
          track =>
            track &&
            track.approved === true &&
            track.companyPublish === true &&
            track.playUrl &&
            track.playUrl !== '#'
        );
      } catch (error) {
        console.error('Unable to load approved music data.', error);
      }
    }

    const danceScenes = new Set([...(person?.scenes || []), ...(person?.danceScenes || [])].map(Number));
    if (person) showPersonPath(person,
      danceScenes.size ? `Your assigned scenes: ${[...danceScenes].sort((a,b) => a-b).join(', ')}` : 'Current company tracks',
      [['My Calls', 'schedule.html'], ['My scene scripts', 'scripts.html'], ['My Lines roles', 'lines.html']]);
    if (danceScenes.size) music = [...music].sort((a, b) =>
      Number((b.scenes || []).some(scene => danceScenes.has(Number(scene)))) -
      Number((a.scenes || []).some(scene => danceScenes.has(Number(scene)))));

    if (list) {
      const trackName = track => track.title || track.name || 'Untitled track';
      const songGroups = new Map();
      const suffix = / \((Instrumental|With Vocals|Without Lead Vocal|All Parts Together)\)$/i;
      for (const track of music) {
        const title = trackName(track).replace(suffix, '');
        const scenes = [...new Set((track.scenes || []).map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
        const key = JSON.stringify([title, scenes]);
        if (!songGroups.has(key)) songGroups.set(key, { title, scenes, tracks: [] });
        songGroups.get(key).tracks.push(track);
      }
      list.innerHTML = music.length
        ? [...songGroups.values()].map(({ title, scenes, tracks }) => {
            const sceneLabel = scenes.length ? `Scene${scenes.length > 1 ? 's' : ''} ${scenes.join(', ')}` : '';
            const assigned = scenes.some(scene => danceScenes.has(scene));
            const defaultVersion = tracks.some(track => / \(With Vocals\)$/i.test(trackName(track)))
              ? 'Original Rehearsal Track' : 'With Vocals';
            const metadata = [sceneLabel, tracks.length === 1 ? tracks[0].type : ''].filter(Boolean).map(esc).join(' · ');
            return `
              <section class="music-track-group">
                <h3>${esc(title)}</h3>
                ${metadata ? `<p class="note">${metadata}</p>` : ''}
                ${tracks.map(track => {
                  const name = trackName(track);
                  const url = track.playUrl || track.url;
                  const playable = url && url !== '#';
                  const inDrive = isDriveTrackUrl(url);
                  const version = name.match(suffix)?.[1] || defaultVersion;
                  return `
                    <div class="music-track-version" data-assigned="${assigned}" id="track-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}">
                      ${tracks.length > 1 ? `<h4>${esc(version)}</h4>` : ''}
                      ${playable && !inDrive ? `<audio class="track-player" controls preload="metadata" src="${esc(url)}" aria-label="Play ${esc(name)}">
                        Your browser does not support audio playback.
                      </audio>` : ''}
                      ${renderTrackLyrics(track)}
                      <div class="music-track-links">
                        ${playable && inDrive ? btn(`Play ${name} in Google Drive`, url, 'primary') : ''}
                        ${playable && !inDrive ? `<a href="${esc(url)}" aria-label="Open ${esc(name)} audio" target="_blank" rel="noopener">Open audio</a>` : ''}
                        ${track.lyricsUrl && track.lyricsUrl !== '#' ? btn(`${name} lyrics`, track.lyricsUrl) : ''}
                      </div>
                    </div>`;
                }).join('')}
              </section>`;
          }).join('')
        : emptyResourceCard('Music coming soon', 'No current rehearsal tracks are published to the company Hub yet.');
      const showAllTracks = resourceScopeControls(list, person, 'tracks', document.querySelector('#personPath') || list);
      const singerPractice = document.querySelector('#singer-practice');
      const revealTrack = hash => {
        if (hash === '#singer-practice' && singerPractice) {
          singerPractice.open = true;
          requestAnimationFrame(() => singerPractice.scrollIntoView());
          return;
        }
        if (hash === '#rehearsal-tracks') {
          showAllTracks?.();
          return;
        }
        if (!hash.startsWith('#track-')) return;
        let id;
        try {
          id = decodeURIComponent(hash.slice(1));
        } catch {
          return;
        }
        // Previously shared Finale links should still land on the current rehearsal mix.
        if (id === 'track-Chosen-Finale--All-Parts-Together-') id = 'track-Chosen-Finale--Without-Lead-Vocal-';
        const track = document.getElementById(id);
        if (!track || !list.contains(track)) return;
        if (track.hidden) showAllTracks?.();
        requestAnimationFrame(() => track.scrollIntoView());
      };
      window.addEventListener('hashchange', () => revealTrack(location.hash));
      singerPractice?.querySelector('.singer-song-links')?.addEventListener('click', event => {
        const link = event.target.closest('a');
        if (link?.hash === location.hash) revealTrack(link.hash);
      });
      document.querySelector('a[href="#singer-practice"]')?.addEventListener('click', () => {
        revealTrack('#singer-practice');
      });
      revealTrack(location.hash);
    }
  }

  /*
   * ============================================================
   * SCHEDULE
   * ============================================================
   */

  if (document.body.dataset.page === 'schedule') {
    const all = d.schedule?.rehearsals || [];
    const now = new Date();

    function groupLabel(value = '') {
      if (typeof value === 'string') {
        return value.trim();
      }

      if (value && typeof value === 'object') {
        return String(
          value.name ||
            value.label ||
            value.title ||
            value.id ||
            ''
        ).trim();
      }

      return String(value || '').trim();
    }

    function normalizeGroupList(values) {
      if (!Array.isArray(values)) {
        return [];
      }

      return Array.from(
        new Set(
          values
            .map(groupLabel)
            .filter(Boolean)
        )
      );
    }

    const allGroups = normalizeGroupList(
      d.schedule?.availableGroups ||
        d.schedule?.groups ||
        []
    );

    const storageKey =
      'chosen2026-call-groups';

    const personKey =
      'chosen2026-person';

    let personalView = false;
    let person = null;

    /*
     * Person IDs can arrive from different sources with or without
     * the Exact Calls "P-" prefix.
     *
     * Example:
     *   company.json: charla-yvonne-cornelius
     *   content.json: P-charla-yvonne-cornelius
     *
     * These helpers keep My Calls exact without relying on broad
     * group fallbacks.
     */
    const { samePersonId, personMatchesCall, personalCallSummary, callPublicationStatus } = await import('./personal-calls.js?v=20261217-earlycalls1');

    try {
      const personId =
        localStorage.getItem(personKey);

      if (personId) {
        const rr = await fetch(
          'company.json',
          { cache: 'no-store' }
        );

        if (rr.ok) {
          const roster = await rr.json();

          person =
            (roster.people || []).find(
              p => samePersonId(p.id, personId) ||
                (p.legacyIds || []).some(
                  legacyId => samePersonId(legacyId, personId)
                )
            ) || null;

          if (person?.id && person.id !== personId) {
            localStorage.setItem(
              personKey,
              person.id
            );
          }

          personalView = !!person && new URLSearchParams(location.search).get('view') !== 'all';
        }
      }
    } catch (e) {}

    function norm(v = '') {
      return String(v)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    }

    function parseDateParts(x) {
      const dt = new Date(x.start);

      return {
        dow: new Intl.DateTimeFormat(
          'en-US',
          {
            weekday: 'short',
            timeZone: 'America/New_York'
          }
        )
          .format(dt)
          .toUpperCase(),

        mon: new Intl.DateTimeFormat(
          'en-US',
          {
            month: 'short',
            timeZone: 'America/New_York'
          }
        )
          .format(dt)
          .toUpperCase(),

        day: new Intl.DateTimeFormat(
          'en-US',
          {
            day: '2-digit',
            timeZone: 'America/New_York'
          }
        ).format(dt)
      };
    }

    function locationInfo(x) {
      const raw =
        String(x.location || '').trim();

      const short =
        String(
          x.locationShort ||
          raw ||
          'TBD'
        ).trim();

      const isUrl =
        /^https?:\/\//i.test(raw);

      const isVirtual =
        isUrl ||
        /zoom|virtual|off[- ]?site/i.test(
          raw + ' ' + short
        );

      let address =
        raw.includes('|')
          ? raw
              .split('|')
              .slice(1)
              .join('|')
              .trim()
          : raw;

      if (!address || address === 'TBD') {
        address = short;
      }

      return {
        raw,
        short,
        isUrl,
        isVirtual,
        address
      };
    }

    function mapChoices(x) {
      const loc = locationInfo(x);

      if (loc.isUrl) {
        return `
          <a
            class="locationLink"
            href="${esc(loc.raw)}"
            target="_blank"
            rel="noopener"
          >
            Join virtual rehearsal ↗
          </a>
        `;
      }

      if (loc.isVirtual) {
        return `
          <span class="locationPlain">
            ${esc(loc.short)}
          </span>
        `;
      }

      if (
        !loc.address ||
        loc.address === 'TBD'
      ) {
        return `
          <span class="locationPlain">
            ${esc(loc.short)}
          </span>
        `;
      }

      const q =
        encodeURIComponent(loc.address);

      const apple =
        `https://maps.apple.com/?q=${q}`;

      const google =
        `https://www.google.com/maps/search/?api=1&query=${q}`;

      const waze =
        `https://www.waze.com/ul?q=${q}&navigate=yes`;

      return `
        <details class="directionsMenu">
          <summary class="locationLink">
            ${esc(loc.short)}
            <span aria-hidden="true">↗</span>
          </summary>

          <div class="directionsChoices">
            <a
              href="${google}"
              target="_blank"
              rel="noopener"
            >
              Google Maps
            </a>

            <a
              href="${apple}"
              target="_blank"
              rel="noopener"
            >
              Apple Maps
            </a>

            <a
              href="${waze}"
              target="_blank"
              rel="noopener"
            >
              Waze
            </a>
          </div>
        </details>
      `;
    }

    let selected = [];

    try {
      const saved = JSON.parse(
        localStorage.getItem(storageKey) ||
        '[]'
      );

      if (Array.isArray(saved)) {
        selected = normalizeGroupList(saved).filter(
          g => allGroups.includes(g)
        );

        if (selected.length) {
          localStorage.setItem(
            storageKey,
            JSON.stringify(selected)
          );
        } else {
          localStorage.removeItem(storageKey);
        }
      }
    } catch (e) {}

    const filterWrap =
      document.querySelector(
        '#callGroupFilters'
      );

    const filterCount =
      document.querySelector(
        '#filterCount'
      );

    const upcomingList =
      document.querySelector(
        '#upcomingSchedule'
      );

    const pastList =
      document.querySelector(
        '#pastSchedule'
      );

    const upcomingEmpty =
      document.querySelector(
        '#upcomingEmpty'
      );

    const clearBtn =
      document.querySelector(
        '#clearCallFilters'
      );

    const personalPanel =
      document.querySelector(
        '#personalSchedulePanel'
      );

    const personalTitle =
      document.querySelector(
        '#personalScheduleTitle'
      );

    const personalLead =
      document.querySelector(
        '#personalScheduleLead'
      );

    const showMine =
      document.querySelector(
        '#showMyCalls'
      );

    const showAll =
      document.querySelector(
        '#showAllCalls'
      );

    const groupPanel =
      document.querySelector(
        '#groupFilterPanel'
      );

    /*
     * EXACT PERSONALIZATION
     *
     * Do not infer broad role groups when
     * Exact Calls data exists.
     */
    const personMatches = x => personMatchesCall(person, x);

    function groupMatches(x) {
      if (
        personalView &&
        person
      ) {
        return personMatches(x);
      }

      if (!selected.length) {
        return true;
      }

      const groups =
        normalizeGroupList(x.callGroups);

      if (
        groups.includes('Full Company')
      ) {
        return true;
      }

      return selected.some(
        g => groups.includes(g)
      );
    }

    function renderFilters() {
      if (!filterWrap) return;

      filterWrap.innerHTML =
        `
          <button
            type="button"
            class="filterChip${
              selected.length
                ? ''
                : ' active'
            }"
            data-all-calls="true"
            aria-pressed="${
              selected.length
                ? 'false'
                : 'true'
            }"
          >
            All Calls
          </button>
        ` +
        allGroups
          .map(g => {
            const on =
              selected.includes(g);

            return `
              <button
                type="button"
                class="filterChip${
                  on ? ' active' : ''
                }"
                data-group="${esc(g)}"
                aria-pressed="${
                  on ? 'true' : 'false'
                }"
              >
                ${esc(g)}
              </button>
            `;
          })
          .join('');

      const allCallsBtn =
        filterWrap.querySelector(
          '[data-all-calls]'
        );

      if (allCallsBtn) {
        allCallsBtn.addEventListener(
          'click',
          () => {
            selected = [];

            localStorage.removeItem(
              storageKey
            );

            renderFilters();
            renderSchedule();
          }
        );
      }

      filterWrap
        .querySelectorAll(
          '[data-group]'
        )
        .forEach(b =>
          b.addEventListener(
            'click',
            () => {
              const g =
                b.dataset.group;

              selected =
                selected.includes(g)
                  ? selected.filter(
                      x => x !== g
                    )
                  : [...selected, g];

              localStorage.setItem(
                storageKey,
                JSON.stringify(selected)
              );

              renderFilters();
              renderSchedule();
            }
          )
        );

      if (clearBtn) {
        clearBtn.hidden =
          !selected.length;

        clearBtn.onclick = () => {
          selected = [];

          localStorage.removeItem(
            storageKey
          );

          renderFilters();
          renderSchedule();
        };
      }
    }

    const card = x => {
      const dp =
        parseDateParts(x);

      const showDay = x.showDay;
      const { report: personalArrival, through: personalEnd } = personalView && person
        ? personalCallSummary(person, x)
        : {};
      const reportTime = showDay && personalArrival
        ? `Your report time: ${personalArrival}`
        : '';
      const callBlocks = String(x.called || '').match(
        /\b\d{1,2}:\d{2}\s*(?:AM|PM)?\s*[–-]\s*\d{1,2}:\d{2}\s*(?:AM|PM)?/gi
      ) || [];
      const needsCallBlock = personalView && person &&
        !showDay && !personalArrival && callBlocks.length > 1;
      const timeDetails = showDay
        ? [
            reportTime || `Crew call: ${showDay.crewCall}`,
            ...(reportTime ? [] : [...(showDay.principalCall ? [`Mary & Joseph: ${showDay.principalCall}`] : []), `Other cast: ${showDay.companyCall}`]),
            `Show begins: ${showDay.showtime}`,
            `Tentative show end: ${showDay.tentativeEnd} (not release)`
          ].map(line => `<span class="callTimeLine">${esc(line)}</span>`).join('')
        : personalArrival
          ? `<span class="callTimeLine">Report at ${esc(personalArrival)}</span>${personalEnd ? `<span class="callTimeLine">Scheduled through ${esc(personalEnd)}</span>` : ''}`
        : needsCallBlock
          ? `<span class="callTimeLine">${esc(x.time)}</span><span class="callTimeHelp">Review the call blocks below for your report time. Confirm with production if your time is unclear.</span>`
        : `<span>${esc(x.time)}</span>`;

      return `
        <article class="scheduleCard" id="call-${String(x.eventKey || x.id || '').replace(/[^a-zA-Z0-9_-]/g, '-')}">
          <div class="scheduleCardGrid">

            <div
              class="dateBlock"
              aria-label="${esc(
                x.day || x.date
              )}"
            >
              <span class="dateDow">
                ${dp.dow}
              </span>

              <span class="dateMonth">
                ${dp.mon}
              </span>

              <span class="dateDay">
                ${dp.day}
              </span>
            </div>

            <div class="scheduleMain">

              <div class="scheduleTop">
                <div>
                  <h2>
                    ${esc(x.title)}
                  </h2>
                </div>

                ${publicationBadges(callPublicationStatus(x))}
              </div>

              <div class="scheduleFacts">

                <div>
                  <b>${showDay ? 'CALL & SHOW TIMES' : personalArrival ? 'YOUR CALL' : 'OVERALL REHEARSAL WINDOW'}</b>
                  ${timeDetails}
                </div>

                <div>
                  <b>WHERE</b>
                  ${mapChoices(x)}
                </div>

              </div>

              ${showDay ? `<div class="callout"><p><a href="show-day.html"><strong>Show Day Command Center</strong></a></p>${personalView && person && showDay.recordingPeopleIds?.some(id => samePersonId(id, person.id)) ? `<p><strong>Your recording:</strong> ${esc(showDay.recordingWhen)}. Go to ${esc(showDay.recordingLocation)}.</p>` : ""}<p>Adults: help clean up after pictures. Minors: wait for approval. Parents: pick up at the front of the stage after release.</p></div>` : ""}
              <div class="groupTags">
                ${normalizeGroupList(x.callGroups)
                  .filter(g => !personalView || !person || g === "Full Company" || (person.groups || []).includes(g))
                  .map(
                    g =>
                      `<span>${esc(g)}</span>`
                  )
                  .join('')}
              </div>

              <details${needsCallBlock ? ' open' : ''}>
                <summary>
                  ${needsCallBlock ? 'Review your call block' : 'View rehearsal details'}
                </summary>

                <div class="scheduleDetails">

                  ${
                    x.called
                      ? `
                        <div>
                          <b>WHO IS CALLED</b>
                          <p>
                            ${lines(x.called)}
                          </p>
                        </div>
                      `
                      : ''
                  }

                  ${
                    x.work
                      ? `
                        <div>
                          <b>
                            WHAT WE'RE WORKING ON
                          </b>
                          <p>
                            ${lines(x.work)}
                          </p>
                        </div>
                      `
                      : ''
                  }

                  ${
                    x.prep
                      ? `
                        <div>
                          <b>PREP</b>
                          ${prepHtml(x.prep)}
                        </div>
                      `
                      : ''
                  }

                  ${
                    x.notice
                      ? `
                        <div class="callout">
                          <b>IMPORTANT</b>
                          <p>
                            ${lines(x.notice)}
                          </p>
                        </div>
                      `
                      : ''
                  }

                </div>
              </details>

            </div>
          </div>
        </article>
      `;
    };

    function renderSchedule() {
      const upcoming =
        all.filter(
          x =>
            new Date(x.end) >= now &&
            groupMatches(x)
        );

      const past =
        all
          .filter(
            x =>
              new Date(x.end) < now &&
              groupMatches(x)
          )
          .reverse();

      if (upcomingList) {
        upcomingList.innerHTML =
          upcoming
            .map(card)
            .join('');
      }

      if (pastList) {
        pastList.innerHTML =
          past
            .map(card)
            .join('');
      }

      if (upcomingEmpty) {
        upcomingEmpty.hidden =
          upcoming.length > 0;

        upcomingEmpty.textContent =
          personalView && person
            ? "You don't have any upcoming confirmed calls right now. Check All Calls to see the full company schedule."
            : selected.length
              ? 'No upcoming rehearsals match your selected call group(s).'
              : 'No upcoming published rehearsals.';
      }

      if (filterCount) {
        filterCount.textContent =
          personalView && person
            ? `Personalized for ${person.name}`
            : selected.length
              ? `${selected.length} call group${
                  selected.length === 1
                    ? ''
                    : 's'
                } selected`
              : 'Showing all calls';
      }
    }

    function renderPersonalControls() {
      const guestHeading=document.querySelector("#scheduleGuestHeading");
      if (guestHeading) guestHeading.hidden=!!person;
      if (!person) {
        if (personalPanel) {
          personalPanel.hidden = true;
        }

        if (groupPanel) {
          groupPanel.hidden = false;
        }

        return;
      }

      if (personalPanel) {
        personalPanel.hidden = false;

        const first =
          String(person.name || '')
            .split(/\s+/)[0] || '';

        if (personalTitle) {
          personalTitle.textContent =
            `${first}, here are your calls`;
        }

        if (personalLead) {
          personalLead.textContent =
            personalView
              ? 'Showing only rehearsals you are specifically called for.'
              : 'Showing the full company schedule.';
        }
      }

      if (groupPanel) {
        groupPanel.hidden =
          personalView;
      }

      if (showMine) {
        showMine.classList.toggle(
          'primary',
          personalView
        );

        showMine.onclick = () => {
          personalView = true;

          renderPersonalControls();
          renderSchedule();
        };
      }

      if (showAll) {
        showAll.classList.toggle(
          'primary',
          !personalView
        );

        showAll.onclick = () => {
          personalView = false;
          selected = [];

          localStorage.removeItem(
            storageKey
          );

          renderPersonalControls();
          renderFilters();
          renderSchedule();
        };
      }
    }

    if (location.hash.startsWith('#call-')) selected = [];
    renderPersonalControls();
    renderFilters();
    renderSchedule();
    if (location.hash.startsWith('#call-')) {
      requestAnimationFrame(() =>
        document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
      );
    }

    const pastToggle =
      document.querySelector(
        '#pastToggle'
      );

    const pastWrap =
      document.querySelector(
        '#pastWrap'
      );

    if (
      pastToggle &&
      pastWrap
    ) {
      pastToggle.addEventListener(
        'click',
        () => {
          const open =
            pastWrap.hidden;

          pastWrap.hidden =
            !open;

          pastToggle.textContent =
            open
              ? 'Hide past rehearsals'
              : 'Show past rehearsals';

          pastToggle.setAttribute(
            'aria-expanded',
            String(open)
          );
        }
      );
    }
  }
});

// Remind the full company about Saturday, including on direct My Calls links.
function showSaturdayRehearsalReminder() {
  if (Date.now() >= Date.parse('2026-11-21T19:00:00Z')) return;

  const style = document.createElement('style');
  style.textContent = `
.chosen-rehearsal-banner{background:#0d1726;color:#fffdf8;border-bottom:4px solid #d9ae57;padding:12px max(18px,calc((100vw - 1080px)/2));font:16px/1.5 Arial,sans-serif}
.chosen-rehearsal-banner strong{display:block;color:#f3ce81}
.chosen-rehearsal-banner a{color:#f3ce81;text-decoration:underline}`;
  document.head.append(style);

  const banner = document.createElement('aside');
  banner.className = 'chosen-rehearsal-banner';
  banner.setAttribute('aria-label', 'Rehearsal reminder');
  const heading = document.createElement('strong');
  heading.textContent = 'Saturday, November 21 · Full-company rehearsal';
  const calls = document.createElement('a');
  calls.href = 'schedule.html';
  calls.textContent = 'Check My Calls';
  banner.append(heading, document.createTextNode('10:00 AM–2:00 PM in the Sanctuary. This is our last rehearsal in November. Please arrive on time and off script. '), calls);

  const header = document.querySelector('header');
  if (header) header.after(banner); else document.body.prepend(banner);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showSaturdayRehearsalReminder);
else showSaturdayRehearsalReminder();

import fs from 'node:fs';
import { approvedDressEarlyRole, calendarLocalBounds } from './calendar-merge.mjs';

const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));

const scripts = read('data/scripts.json');
const music = read('data/music.json');
const rehearsals = read('data/rehearsals.json');
const site = read('data/site.json');
const company = read('data/company.json');
const peopleById = new Map(company.people.map(person => [person.id, person]));

const errors = [];

// The Apple and Google options must use the Hub's approved public feed.
// Google opens its From URL screen; the copied URL is what users subscribe to.
try {
  const feed = new URL(site.links.calendarFeed);
  const apple = new URL(site.links.appleCalendar);
  const google = new URL(site.links.googleCalendar);
  const schedule = fs.readFileSync('schedule.html', 'utf8');
  const googleCard = schedule.match(/<a\s+id="googleCalendarLink"[^>]*>/)?.[0] || '';
  const appleCard = schedule.match(/<a\b[^>]*\bdata-link="appleCalendar"[^>]*>/)?.[0] || '';
  if (feed.protocol !== 'https:' || !feed.pathname.endsWith('/chosen-calendar.ics') ||
      apple.protocol !== 'webcal:' || apple.host !== feed.host ||
      apple.pathname !== feed.pathname ||
      google.hostname !== 'calendar.google.com' ||
      google.pathname !== '/calendar/u/0/r' ||
      !googleCard.includes('data-link="googleCalendar"') ||
      !googleCard.includes(`href="${site.links.googleCalendar}"`) ||
      !appleCard.includes(`href="${site.links.appleCalendar}"`) ||
      !schedule.includes(`value="${site.links.calendarFeed}"`) ||
      !fs.existsSync('chosen-calendar.ics')) {
    errors.push('Apple and Google Calendar must use the published Hub subscription feed');
  }
} catch (_) {
  errors.push('Hub calendar subscription URL is missing or invalid');
}

// SCRIPT SAFETY CHECKS
for (const s of scripts) {
  if (s.companyPublish && !s.approved) {
    errors.push(
      `SCRIPT ${s.scene}: companyPublish=true but approved=false`
    );
  }

  if (
    s.companyPublish &&
    (!s.readUrl ||
      s.readUrl === '#' ||
      !s.pdfUrl ||
      s.pdfUrl === '#')
  ) {
    errors.push(
      `SCRIPT ${s.scene}: published script is missing Read/PDF URLs`
    );
  }
}

// MUSIC SAFETY CHECKS
for (const m of music) {
  if (m.companyPublish && !m.approved) {
    errors.push(
      `MUSIC ${m.title}: companyPublish=true but approved=false`
    );
  }

  if (
    m.companyPublish &&
    (!m.playUrl || m.playUrl === '#')
  ) {
    errors.push(
      `MUSIC ${m.title}: published track has no playUrl`
    );
  }
}

// REHEARSAL DATA CHECKS
for (const r of rehearsals) {
  if (!r.id || !r.start || !r.end || !r.title) {
    errors.push(
      `REHEARSAL: missing required field in ${r.id || 'unknown rehearsal'}`
    );
  }

  if (new Date(r.end) <= new Date(r.start)) {
    errors.push(
      `REHEARSAL ${r.id}: end must be after start`
    );
  }

  if (r.showDay) {
    const clock = value => new Intl.DateTimeFormat('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true,
      timeZone: 'America/New_York',
    }).format(new Date(value));
    const { crewCall, companyCall, showtime, tentativeEnd } = r.showDay;
    const minute = value => {
      const match = String(value || '').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
      return match ? (Number(match[1]) % 12) * 60 + Number(match[2]) +
        (match[3] === 'PM' ? 720 : 0) : NaN;
    };
    if (clock(r.start) !== crewCall || clock(r.end) !== tentativeEnd ||
      ![crewCall, companyCall, showtime, tentativeEnd].every(value =>
        Number.isFinite(minute(value))) ||
      !(minute(crewCall) < minute(companyCall) &&
        minute(companyCall) < minute(showtime) &&
        minute(showtime) < minute(tentativeEnd))) {
      errors.push(`REHEARSAL ${r.id}: Show Day start/end and calls disagree`);
    }
  }

  if (r.personalCallTimes) {
    const calledIds = r.calledPeopleIds || [];
    const timedIds = Object.keys(r.personalCallTimes);
    const expected = new Set(calledIds);

    if (
      r.exactCallStatus !== 'READY' ||
      timedIds.length !== expected.size ||
      timedIds.some(id => !expected.has(id)) ||
      calledIds.some(id => !r.personalCallTimes[id])
    ) {
      errors.push(`REHEARSAL ${r.id}: personal call times must cover the exact called roster`);
    }

    if (timedIds.some(id => !/^\d{1,2}:\d{2} (?:AM|PM)$/.test(r.personalCallTimes[id]))) {
      errors.push(`REHEARSAL ${r.id}: invalid personal call time`);
    }
  }

  if (r.personalCallEndTimes) {
    const calledIds = r.calledPeopleIds || [];
    const endIds = Object.keys(r.personalCallEndTimes);
    const expected = new Set(calledIds);
    if (
      !r.personalCallTimes ||
      r.exactCallStatus !== 'READY' ||
      endIds.length !== expected.size ||
      endIds.some(id => !expected.has(id)) ||
      calledIds.some(id => !r.personalCallEndTimes[id])
    ) {
      errors.push(`REHEARSAL ${r.id}: personal end times must cover the exact called roster`);
    }

    for (const id of endIds) {
      const arrival = r.personalCallTimes?.[id];
      const departure = r.personalCallEndTimes[id];
      if (!/^\d{1,2}:\d{2} (?:AM|PM)$/.test(departure)) {
        errors.push(`REHEARSAL ${r.id}: invalid personal end time for ${id}`);
        continue;
      }
      const minute = value => {
        const m = String(value || '').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
        return m && +m[1] >= 1 && +m[1] <= 12 && +m[2] <= 59
          ? +m[1] % 12 * 60 + +m[2] + (m[3] === 'PM' ? 720 : 0) : NaN;
      };
      // The source uses local Sheet clocks, but Show Day uses ISO offsets.
      // Compare both in the same local clock, not the Actions runner time zone.
      const first = minute(arrival);
      const last = minute(departure);
      const bounds = calendarLocalBounds(r);
      const role = approvedDressEarlyRole(r, first);
      const person = peopleById.get(id);
      const crew = (person?.groups || []).includes('Crew/Tech');
      const approvedEarly = role === 'crew' ? crew :
        role === 'cast' ? !crew && person?.companyType === 'Performer' : false;
      if (
        !bounds || !Number.isFinite(first) || !Number.isFinite(last) ||
        (first < bounds.start && !approvedEarly) || last > bounds.end || last <= first
      ) {
        errors.push(`REHEARSAL ${r.id}: personal window outside the event for ${id}`);
      }
    }
  }
}

// STOP AUTOMATION IF SOMETHING IS WRONG
if (errors.length) {
  console.error('\nCHOSEN HUB VALIDATION FAILED\n');

  errors.forEach(error => {
    console.error('• ' + error);
  });

  process.exit(1);
}

console.log(
  `Validation passed: ${scripts.length} script records, ` +
  `${music.length} music records, ` +
  `${rehearsals.length} rehearsal records.`
);

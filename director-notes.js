import { findPerson } from './personal-calls.js?v=20261217-earlycalls1';

// Notes are guidance, not new calls or team assignments.
export function noteRoles(person) {
  if (!person) return [];
  const labels = [person.companyType, person.primaryAssignment, person.roles,
    ...(person.departments || []), ...(person.groups || []),
    ...(person.assignments || []).flatMap(a => [a.department, a.assignment, ...(a.callGroups || [])])]
    .filter(Boolean).join(' ').toLowerCase();
  const roles = [];
  if (/performer|\bcast\b|danc(er|e)|ensemble/.test(labels) || person.danceEnsemble === true || person.scenes?.length) roles.push('cast');
  if (/stage manag|stage assist/.test(labels)) roles.push('stage-management');
  if (/wardrobe|costume/.test(labels)) roles.push('wardrobe');
  if (/\bprops?\b/.test(labels)) roles.push('props');
  if (/\brunners?\b/.test(labels)) roles.push('runners');
  if (/stage\s*hands?|stage\s*crew|set\s*\/\s*scenic|building sets|\bscenic\b/.test(labels)) roles.push('stagehands');
  if (/\baudio\b|\bsound\b|microphone|\blighting\b|\bled\b/.test(labels)) roles.push('tech');
  return roles;
}
export async function initDirectorNotes(root = document, fetcher = fetch, storage) {
  const filter = root.querySelector('#notes-filter');
  const select = root.querySelector('#notes-role');
  const status = root.querySelector('#notes-status');
  const print = root.querySelector('#print-backstage');
  if (!filter || !select || !status || !print) return;
  if (!storage) { try { storage = localStorage; } catch (_) {} }
  let saved = '';
  try { saved = storage?.getItem('chosen2026-person') || ''; } catch (_) {}
  const sections = [...root.querySelectorAll('[data-note-role]')];
  const mine = select.querySelector('option[value="mine"]');
  let roles = [];
  const setView = () => {
    const mode = select.value;
    const visible = mode === 'mine' ? roles : [mode];
    sections.forEach(section => { section.hidden = mode !== 'all' && !visible.includes(section.dataset.noteRole); });
    if (mode === 'mine') {
      const names = sections.filter(s => visible.includes(s.dataset.noteRole)).map(s => s.querySelector('h2').textContent);
      status.textContent = 'Showing notes for: ' + names.join(', ') + '. Everyone’s notes are always shown.';
    } else if (mode === 'all') status.textContent = 'Showing all notes. Pick a role to see only its notes.';
    else status.textContent = 'Showing your chosen role and notes for everyone.';
  };
  select.addEventListener('change', setView);
  print.addEventListener('click', () => window.print());
  filter.hidden = false;
  print.hidden = false;
  // Show everything when we cannot match an active assignment.
  if (saved) {
    const people = await Promise.all(['data/company.json', 'company.json'].map(async url => {
      try { const r = await fetcher(url, {cache:'no-store'}); return r.ok ? (await r.json()).people || [] : []; }
      catch (_) { return []; }
    }));
    roles = [...new Set(people.flatMap(list => noteRoles(findPerson(list, saved))))];
    if (roles.length) {
      mine.hidden = false;
      // Preserve a manual choice made while the roster was loading.
      if (select.value === 'all' && !select.dataset.touched) select.value = 'mine';
    }
  }
  setView();
}
if (typeof document !== 'undefined') {
  const select = document.querySelector('#notes-role');
  select?.addEventListener('change', () => { select.dataset.touched = 'true'; });
  void initDirectorNotes();
}

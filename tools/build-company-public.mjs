#!/usr/bin/env node
/**
 * Build the company call selector consumed by Home, Company and My Calls.
 *
 * data/company.json is the canonical, automation-synced company feed. The
 * browser-facing roster includes active performers and production members with
 * published calls. Do not copy contact information or private notes.
 *
 * Existing role labels remain stable for active members. Refresh call groups from
 * the approved source and include production members without inventing cast roles.
 */
import fs from 'node:fs/promises';

const INPUT = 'data/company.json';
const REHEARSALS_INPUT = 'data/rehearsals.json';
const JSON_OUTPUT = 'company.json';

function normalizeId(value) {
  return String(value || '').trim().replace(/^P-/i, '');
}

function normalizeScenes(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
}

const source = JSON.parse(await fs.readFile(INPUT, 'utf8'));
if (!source || !Array.isArray(source.people)) {
  throw new Error(`${INPUT} must contain a people array.`);
}

const rehearsalsSource = JSON.parse(await fs.readFile(REHEARSALS_INPUT, 'utf8'));
const rehearsals = Array.isArray(rehearsalsSource)
  ? rehearsalsSource
  : Array.isArray(rehearsalsSource?.rehearsals)
    ? rehearsalsSource.rehearsals
    : [];

let existing = { schemaVersion: 1, source: 'CHOSEN 2026 Company Roster', people: [] };
try {
  existing = JSON.parse(await fs.readFile(JSON_OUTPUT, 'utf8'));
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}
if (!Array.isArray(existing.people)) {
  throw new Error(`${JSON_OUTPUT} must contain a people array.`);
}

const normalizedName = value => String(value || '').trim().toLowerCase();
const danceScenesFor = person => [...new Set((person?.assignments || [])
  .filter(assignment => assignment.type === 'Dance Ensemble')
  .flatMap(assignment => String(assignment.scope || '').match(/\b\d{1,2}\b/g) || [])
  .map(Number))].sort((a, b) => a - b);
const eligible = person => ["performer", "production"].includes(String(person.companyType || "").trim().toLowerCase()) && String(person.reviewStatus || "").toUpperCase() === "READY";
const sourceById = new Map(source.people.map(person => [normalizeId(person.id), person]));
const sourceByName = new Map(source.people.map(person => [normalizedName(person.name), person]));
// A former public listing for the same performer. Keep the old device ID as
// an alias, while publishing only the canonical Admin Master Sheets profile.
const legacyProfileIds = new Map([
  ['annette-jordan', 'annetta-johnson'],
]);
const aliasesFor = id => [...legacyProfileIds]
  .filter(([, canonical]) => canonical === id)
  .map(([legacy]) => legacy);
const calledIds = new Set();
const calledNames = new Set();
for (const rehearsal of rehearsals) {
  for (const id of rehearsal.calledPeopleIds || []) calledIds.add(normalizeId(id));
  for (const person of rehearsal.calledPeople || []) {
    calledNames.add(normalizedName(person?.displayName || person?.name || person));
  }
}

const people = [];
const includedIds = new Set();

for (const current of existing.people) {
  const currentId = normalizeId(current.id);
  const successorId = legacyProfileIds.get(currentId);
  if (successorId && sourceById.get(successorId)?.companyType === 'Performer') continue;
  const person = sourceById.get(currentId) || sourceByName.get(normalizedName(current.name));

  // Preserve unmatched legacy profiles. Remove a profile only when the
  // canonical record explicitly says the person is no longer ready for publication.
  if (person && !eligible(person)) continue;

  const legacyIds = aliasesFor(currentId);
  const { danceScenes: _oldDanceScenes, ...stableProfile } = current;
  const dancer = person ? person.danceEnsemble === true : current.danceEnsemble;
  people.push({
    ...stableProfile,
    ...(person ? { companyType: person.companyType, groups: person.groups || [] } : {}),
    danceEnsemble: dancer,
    ...(person && dancer ? { danceScenes: danceScenesFor(person) } : {}),
    ...(legacyIds.length ? { legacyIds } : {}),
  });
  includedIds.add(currentId);
}

for (const person of source.people) {
  if (!eligible(person)) continue;
  const id = normalizeId(person.id);
  if (includedIds.has(id) || people.some(current => normalizedName(current.name) === normalizedName(person.name))) continue;
  if (!calledIds.has(id) && !calledNames.has(normalizedName(person.name))) continue;

  people.push({
    id,
    name: String(person.name || '').trim(),
    companyType: person.companyType,
    ...(aliasesFor(id).length ? { legacyIds: aliasesFor(id) } : {}),
    roles: String(person.roles || person.primaryAssignment || '').trim(),
    scenes: normalizeScenes(person.scenes),
    understudy: person.understudy ? String(person.understudy).trim() : null,
    danceEnsemble: person.danceEnsemble === true,
    ...(person.danceEnsemble === true ? { danceScenes: danceScenesFor(person) } : {}),
    groups: Array.isArray(person.groups) ? person.groups.map(String).map(v => v.trim()).filter(Boolean) : [],
  });
}

people.sort((a, b) => a.name.localeCompare(b.name));

if (source.people.length && !people.length) {
  throw new Error('Refusing to publish an empty company roster from non-empty company data.');
}

const ids = new Set();
for (const person of people) {
  if (!person.id || !person.name) throw new Error('Published person is missing an id or name.');
  if (ids.has(person.id)) throw new Error(`Duplicate public person id: ${person.id}`);
  ids.add(person.id);
}

const publicRoster = {
  schemaVersion: existing.schemaVersion || 1,
  source: existing.source || 'CHOSEN 2026 Company Roster',
  people,
};

await fs.writeFile(JSON_OUTPUT, `${JSON.stringify(publicRoster, null, 2)}\n`, 'utf8');

console.log(`Company call roster built: ${people.length} people.`);

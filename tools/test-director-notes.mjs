import test from 'node:test';
import assert from 'node:assert/strict';
import { noteRoles } from '../director-notes.js';

test('uses actual assignments, never assumes crew is a single department', () => {
  assert.deepEqual(noteRoles({companyType:'Performer', roles:'Dancer / Ensemble'}), ['cast']);
  assert.deepEqual(noteRoles({companyType:'Production', primaryAssignment:'Back Stage Costumes, Props'}), ['wardrobe','props']);
  assert.deepEqual(noteRoles({companyType:'Production',primaryAssignment:'Sound and microphones, Lighting, Setup and cleanup',departments:['Stagehands']}), ['stagehands','tech']);
  assert.deepEqual(noteRoles({companyType:'Production',primaryAssignment:'Administration / Floater',groups:['Crew/Tech']}), []);
  assert.deepEqual(noteRoles({assignments:[{department:'Stage Manager'},{department:'Runners'}]}), ['stage-management','runners']);
  assert.deepEqual(noteRoles(null), []);
});

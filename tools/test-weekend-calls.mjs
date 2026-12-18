import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalPersonId, personMatchesCall, personalCallSummary } from '../personal-calls.js';
import { relevantUpdates } from '../home-dashboard.js';
const read = path => JSON.parse(fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
test('the selector covers every READY named call on final dress and show day', () => {
  const roster=read('company.json').people;
  const active=read('data/company.json').people.filter(p=>p.reviewStatus==='READY' && ['Performer','Production'].includes(p.companyType));
  const activeIds=new Set(active.map(p=>canonicalPersonId(p.id)));
  const byId=new Map(roster.map(p=>[canonicalPersonId(p.id),p]));
  for(const key of ['CHOSEN-20261219-REH','CHOSEN-20261220-SHOW']){
    const call=read('content.json').schedule.rehearsals.find(x=>x.eventKey===key);
    assert.equal(call.exactCallStatus,'READY');
    for(const id of call.calledPeopleIds){
      const p=byId.get(canonicalPersonId(id));
      assert.ok(p, 'Missing named call in selector: '+id);
      assert.ok(activeIds.has(canonicalPersonId(id)));
      assert.ok(personMatchesCall(p,call));
      const times=personalCallSummary(p,call);
      assert.ok(times.report,'Missing report time: '+id);
      if(key==='CHOSEN-20261220-SHOW'){
        assert.equal(times.showtime,'6:00 PM');
        assert.equal(times.through,'');
      } else assert.ok(times.through);
    }
  }
  assert.equal(roster.length, new Set(roster.map(p=>canonicalPersonId(p.id))).size);
});
test('role- and person-targeted updates are not shown to unrelated visitors', () => {
  const base={published:true,publishedAt:'2026-12-18T05:00:00Z',expiresAt:'2026-12-20T05:00:00Z'};
  const notices=[{...base,id:'dancers',groups:['Dancers']},{...base,id:'person',peopleIds:['P-actor']},{...base,id:'all'}];
  const now=new Date('2026-12-19T12:00:00Z');
  assert.deepEqual(relevantUpdates(notices,{id:'crew',groups:['Crew/Tech']},now).map(p=>p.id),['all']);
  assert.deepEqual(relevantUpdates(notices,{id:'actor',groups:['Dancers']},now).map(p=>p.id),['dancers','person','all']);
  assert.deepEqual(relevantUpdates(notices,null,now).map(p=>p.id),['all']);
});

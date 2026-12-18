import test from 'node:test';
import assert from 'node:assert/strict';
import { initRehearsalAnnouncement, REHEARSAL_NOTICE_EXPIRES } from '../rehearsal-announcement.js';

// Exercise navigation persistence, blocked storage, and an open page crossing
// dismissal time. Native dialog focus/keyboard/scroll behavior is checked in UI.
async function page({ storage = new Map([['chosen2026-person','dancer']]), time = '2026-12-19T23:59:59-05:00', blocked = false } = {}) {
  const elements = [], docEvents = {}, winEvents = {};
  let clock = Date.parse(time), timer;
  class Element {
    handlers = {}; children = []; attrs = {}; open = false; removed = false; focused = false;
    constructor(tag = '') { this.tag = tag; elements.push(this); }
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'open') this.open = true; }
    removeAttribute(k) { delete this.attrs[k]; if (k === 'open') this.open = false; }
    append(e) { this.children.push(e); }
    prepend(e) { this.children.unshift(e); }
    after(e) { this.children.push(e); }
    remove() { this.removed = true; }
    focus() { this.focused = true; }
    addEventListener(k, f) { this.handlers[k] = f; }
    querySelector(s) { return this.querySelectorAll(s)[0]; }
    querySelectorAll(s) {
      this.selectors ||= {};
      return this.selectors[s] ||= [new Element(s)];
    }
    showModal() { this.open = true; }
    close() { this.open = false; this.handlers.close?.(); }
  }
  const header = new Element('header');
  const doc = { head:new Element('head'), body:new Element('body'),
    createElement: tag => new Element(tag),
    getElementById: id => elements.find(e => e.id === id && !e.removed),
    querySelector: () => header,
    addEventListener: (k,f) => {docEvents[k]=f;},
    removeEventListener: k => {delete docEvents[k];} };
  const win = { get localStorage() { if(blocked) throw Error('Storage disabled'); return {
    getItem: key => storage.get(key), setItem: (key,v) => storage.set(key,v) }; },
    setTimeout: (f,ms) => {timer={f,ms}; return 1;}, clearTimeout: () => {},
    addEventListener: (k,f) => {winEvents[k]=f;}, removeEventListener:k => {delete winEvents[k];} };
  const fetcher = async () => ({ok:true, json:async()=>({people:[{id:'dancer',groups:['Dancers']},{id:'actor',groups:['Principals/Featured']}]})});
  const start = () => initRehearsalAnnouncement({doc,win,now:()=>clock,fetcher});
  await start();
  return {elements,storage,start,doc,winEvents,docEvents,get timer(){return timer;},
    tick: value => {clock=Date.parse(value);},
    dialog:elements.find(e=>e.tag==='dialog'), banner:elements.find(e=>e.tag==='aside')};
}

test('new notice opens once across Hub pages and can be reopened after closing', async () => {
  const p=await page(); assert.equal(p.dialog.open,true); assert.equal(p.storage.size,2);
  p.dialog.querySelector('[data-notice-close]').handlers.click();
  assert.equal(p.dialog.open,false); assert.equal(p.banner.querySelector('button').focused,true);
  const next=await page({storage:p.storage}); assert.equal(next.dialog.open,false);
  next.banner.querySelector('button').handlers.click(); assert.equal(next.dialog.open,true);
  await next.start(); assert.equal(next.elements.filter(e=>e.tag==='dialog').length,1);
});

test('midnight Eastern cutoff removes even an already open notice and its reopen control', async () => {
  assert.equal(new Date(REHEARSAL_NOTICE_EXPIRES).toISOString(),'2026-12-20T05:00:00.000Z');
  const p=await page(); assert.equal(p.timer.ms,1000);
  p.tick('2026-12-20T00:00:00-05:00'); p.timer.f();
  assert.equal(p.dialog.open,false); assert.equal(p.dialog.removed,true); assert.equal(p.banner.removed,true);
  assert.equal((await page({time:'2026-12-20T05:00:00Z'})).dialog,undefined);
});

test('returning from a suspended tab or browser history enforces expiry', async () => {
  for(const event of ['visibilitychange','pageshow']) {
    const p=await page(); p.tick('2026-12-20T05:01:00Z');
    (event==='pageshow'?p.winEvents:p.docEvents)[event]();
    assert.equal(p.dialog.removed,true); assert.equal(p.banner.removed,true);
  }
});

test('blocked local storage still permits closing, reopening, and expiry', async () => {
  const p=await page({blocked:true}); assert.equal(p.dialog.open,false);
  p.banner.querySelector('button').handlers.click(); assert.equal(p.dialog.open,true);
  p.dialog.querySelector('[data-notice-close]').handlers.click(); assert.equal(p.dialog.open,false);
  p.banner.querySelector('button').handlers.click(); assert.equal(p.dialog.open,true);
  p.tick('2026-12-20T05:00:00Z'); p.timer.f(); assert.equal(p.dialog.removed,true);
});

test('other departments hide the notice; unselected visitors can still read it', async () => {
  for (const storage of [new Map([['chosen2026-person','actor']]), new Map()]) {
    const p = await page({storage});
    assert.equal(p.dialog.open,false);
    assert.equal(p.banner.hidden, storage.has('chosen2026-person'));
    assert.match(p.banner.innerHTML,/Dancers · Saturday, December 19/);
    assert.match(p.dialog.innerHTML,/Scene 9 to Scene 10/);
    assert.match(p.dialog.innerHTML,/Scene 10 to Scene 11/);
    assert.match(p.dialog.innerHTML,/Angel Dress/);
    assert.match(p.dialog.innerHTML,/white shoes/);
    if (!p.banner.hidden) { p.banner.querySelector('button').handlers.click(); assert.equal(p.dialog.open,true); }
  }
});
test('choosing a dancer opens the notice on the home page', async () => {
  const p = await page({storage:new Map()});
  assert.equal(p.dialog.open,false);
  p.storage.set('chosen2026-person','P-dancer');
  await p.docEvents['chosen-person-change']();
  assert.equal(p.dialog.open,true);
});

test('changing from a dancer to another role removes the distracting banner', async () => {
  const p=await page();
  p.storage.set('chosen2026-person','actor');
  await p.docEvents['chosen-person-change']();
  assert.equal(p.banner.hidden,true);
  assert.equal(p.dialog.open,false);
  p.storage.set('chosen2026-person','dancer');
  await p.docEvents['chosen-person-change']();
  assert.equal(p.banner.hidden,false);
  assert.equal(p.dialog.open,false);
});

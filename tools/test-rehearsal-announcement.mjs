import test from 'node:test';
import assert from 'node:assert/strict';
import { initRehearsalAnnouncement, REHEARSAL_NOTICE_EXPIRES } from '../rehearsal-announcement.js';

// Exercise navigation persistence, blocked storage, and an open page crossing
// dismissal time. Native dialog focus/keyboard/scroll behavior is checked in UI.
function page({ storage = new Map(), time = '2026-12-17T22:29:59-05:00', blocked = false } = {}) {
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
  const start = () => initRehearsalAnnouncement({doc,win,now:()=>clock});
  start();
  return {elements,storage,start,doc,winEvents,docEvents,get timer(){return timer;},
    tick: value => {clock=Date.parse(value);},
    dialog:elements.find(e=>e.tag==='dialog'), banner:elements.find(e=>e.tag==='aside')};
}

test('new notice opens once across Hub pages and can be reopened after closing', () => {
  const p=page(); assert.equal(p.dialog.open,true); assert.equal(p.storage.size,1);
  p.dialog.querySelector('[data-notice-close]').handlers.click();
  assert.equal(p.dialog.open,false); assert.equal(p.banner.querySelector('button').focused,true);
  const next=page({storage:p.storage}); assert.equal(next.dialog.open,false);
  next.banner.querySelector('button').handlers.click(); assert.equal(next.dialog.open,true);
  next.start(); assert.equal(next.elements.filter(e=>e.tag==='dialog').length,1);
});

test('10:30 PM Eastern cutoff removes even an already open notice and its reopen control', () => {
  assert.equal(new Date(REHEARSAL_NOTICE_EXPIRES).toISOString(),'2026-12-18T03:30:00.000Z');
  const p=page(); assert.equal(p.timer.ms,1000);
  p.tick('2026-12-17T22:30:00-05:00'); p.timer.f();
  assert.equal(p.dialog.open,false); assert.equal(p.dialog.removed,true); assert.equal(p.banner.removed,true);
  assert.equal(page({time:'2026-12-18T03:30:00Z'}).dialog,undefined);
});

test('returning from a suspended tab or browser history enforces expiry', () => {
  for(const event of ['visibilitychange','pageshow']) {
    const p=page(); p.tick('2026-12-18T03:31:00Z');
    (event==='pageshow'?p.winEvents:p.docEvents)[event]();
    assert.equal(p.dialog.removed,true); assert.equal(p.banner.removed,true);
  }
});

test('blocked local storage still permits closing, reopening, and expiry', () => {
  const p=page({blocked:true}); assert.equal(p.dialog.open,true);
  p.dialog.querySelector('[data-notice-close]').handlers.click(); assert.equal(p.dialog.open,false);
  p.banner.querySelector('button').handlers.click(); assert.equal(p.dialog.open,true);
  p.tick('2026-12-18T03:30:00Z'); p.timer.f(); assert.equal(p.dialog.removed,true);
});

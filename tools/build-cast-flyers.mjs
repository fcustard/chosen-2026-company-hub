import fs from 'node:fs';
import path from 'node:path';
import { primaryNavigation } from './navigation.mjs';
import { generalFlyersStylesheet, renderGeneralFlyers } from './render-general-flyers.mjs';
const root=process.cwd();
const records=JSON.parse(fs.readFileSync('data/cast-flyers.json','utf8'));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const seen=new Set();
const flyerPath=(p,format)=>`resources/cast-flyers/${p.slug}-${format}.${p.imageExtension ?? "png"}`;
const imageLabel=p=>p.imageExtension === "jpg" ? "JPEG" : "PNG";
for(const p of records){
 if(seen.has(p.slug))throw Error('Duplicate performer '+p.name);seen.add(p.slug);
 for(const format of ['post','story']){
 const f=flyerPath(p,format);
 if(!fs.existsSync(path.join(root,f)))throw Error('Missing flyer '+f);
 }
}
const flyerUrl=(p,format)=>`${flyerPath(p,format)}${p.imageVersion?'?v='+encodeURIComponent(p.imageVersion):''}`;
const cards=records.sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<article class="flyer-card" data-name="${esc(p.name)}"><a href="${flyerUrl(p,'post')}" target="_blank" rel="noopener" aria-label="View ${esc(p.name)} flyer"><img loading="lazy" decoding="async" src="${flyerUrl(p,'post')}" alt="CHOSEN flyer featuring ${esc(p.name)}, ${esc(p.role)}" width="1122" height="1402"></a><div class="flyer-info"><h2>${esc(p.name)}</h2><p>${esc(p.role)}</p><div class="flyer-actions"><a class="button" href="${flyerUrl(p,'post')}" download>Download Post<span>4:5 � ${imageLabel(p)}</span></a><a class="button secondary" href="${flyerUrl(p,'story')}" download>Download Story<span>9:16 � ${imageLabel(p)}</span></a></div><a class="view-story" href="${flyerUrl(p,'story')}" target="_blank" rel="noopener">View Story</a></div></article>`).join('\n');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0d1726"><title>Cast Flyers | CHOSEN 2026</title><meta name="description" content="Find your CHOSEN cast flyer. Download a Post or Story and invite your friends to The Faith Center on December 20, 2026 at 6 PM. Free admission."><link rel="stylesheet" href="styles.css?v=20261012-menu2"><link rel="stylesheet" href="site-flow.css?v=20261030-flow1"><link rel="stylesheet" href="cast-flyers.css?v=20261107">${generalFlyersStylesheet}<script defer src="app.js?v=20261217-finaltech1"></script><script defer src="cast-flyers.js"></script></head><body><header class="sitebar"><div class="inner"><a class="brand" href="index.html"><small>THE FAITH CENTER PRESENTS</small><b>CHOSEN 2026</b><span>Company Hub</span></a><button id="menuBtn" class="menu" type="button" aria-controls="nav" aria-expanded="false">Menu</button>${primaryNavigation('cast-flyers.html')}</div></header><main class="flyers-page"><a class="back-link" href="resources.html"> Back to Resources</a><section class="flyers-intro"><p class="eyebrow">INVITE YOUR FRIENDS</p><h1>Your CHOSEN flyer.</h1><p>Find your name. Save your flyer. Share it with your friends!</p><p class="show-details"><strong>Sunday, December 20, 2026 � 6 PM</strong><br>The Faith Center � Free admission</p></section><div class="flyer-help"><strong>Pick the size you need.</strong><p><b>Post:</b> for Instagram and Facebook feeds.<br><b>Story:</b> for Instagram Stories and WhatsApp Status.</p><p>On a phone, tap Download. If your flyer opens, press and hold the image to save it.</p></div><div class="flyer-help"><strong>Ready to share?</strong><p>Copy a caption, grab Story text, and follow the launch-week plan.</p><a href="cast-launch-kit.html">Open the cast launch kit</a> � <a href="chosen.html">Get the guest invitation link</a></div>${renderGeneralFlyers()}<div class="flyer-search"><label for="flyer-search">Find your name</label><input id="flyer-search" type="search" placeholder="Type your name" autocomplete="off" aria-controls="flyer-grid"><p id="flyer-count" role="status" aria-live="polite">${records.length} performers</p></div><div class="flyer-grid" id="flyer-grid">${cards}</div><p id="flyer-empty" hidden>No match. Try your first or last name.</p></main><footer><b>CHOSEN 2026</b><span>Broadway Church Production &amp; Dance SystemT</span></footer></body></html>`;
fs.writeFileSync('cast-flyers.html',html);
console.log('Built Cast Flyers: '+records.length+' performers, '+records.length*2+' verified image links.');



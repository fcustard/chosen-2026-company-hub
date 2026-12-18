
const CHOSEN_PERSON_KEY='chosen2026-person';

async function loadCompanyRoster(){
  const r=await fetch('company.json',{cache:'no-store'});
  if(!r.ok) throw new Error('Company roster unavailable');
  return await r.json();
}
function cEsc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function danceLabel(p){
  const scenes=Array.isArray(p.danceScenes)?p.danceScenes:[];
  return scenes.length ? `Dance Ensemble · ${scenes.length===1?'Scene':'Scenes'} ${scenes.join(', ')}` : 'Dance Ensemble';
}

document.addEventListener('DOMContentLoaded',async()=>{
  let roster;
  try{roster=await loadCompanyRoster()}catch(e){return}
  const people=Array.isArray(roster.people)?roster.people:[];
  let show=null;
  try { const r=await fetch('content.json',{cache:'no-store'}); if(r.ok){const c=await r.json(); show=(c.schedule?.rehearsals||[]).find(x=>x.eventKey==='CHOSEN-20261220-SHOW' && new Date(x.end)>=new Date());} } catch (_) {}
  const select=document.querySelector('#castSelect');
  const result=document.querySelector('#roleResult');
  if(!select||!result)return;

  people.forEach(p=>{
    const o=document.createElement('option');
    o.value=p.id;
    o.textContent=p.name;
    select.appendChild(o);
  });

  function renderPerson(){
    const p=people.find(x=>x.id===select.value);
    if(!p){result.hidden=true;return}
    localStorage.setItem(CHOSEN_PERSON_KEY,p.id);

    const crew=p.companyType==='Production';
    const cards=crew ? [] : [
      `<div><small>MY SCENES</small><strong>${cEsc((p.scenes||[]).join(', '))}</strong></div>`
    ];
    if(p.understudy) cards.push(`<div><small>UNDERSTUDY</small><strong>${cEsc(p.understudy)}</strong></div>`);
    if(p.danceEnsemble) cards.push(`<div><small>DANCE</small><strong>${cEsc(danceLabel(p))}</strong></div>`);

    const idKey=id=>String(id||'').replace(/^P-/i,'').toLowerCase();
    const report=show&&Object.entries(show.personalCallTimes||{}).find(([id])=>[p.id,...(p.legacyIds||[])].some(x=>idKey(id)===idKey(x)))?.[1];
    const recording=show?.showDay?.recordingPeopleIds?.some(id=>[p.id,...(p.legacyIds||[])].some(x=>idKey(id)===idKey(x)));
    result.innerHTML=`
      <div class="savedPersonTop"><span class="savedBadge">REMEMBERED ON THIS DEVICE</span><button id="forgetPerson" class="textBtn" type="button">Change person</button></div>
      <h3>Hi, ${cEsc(p.name.split(/\s+/)[0])}.</h3>
      <div class="roleTitle">${cEsc(p.roles)}</div>
      ${cards.length ? `<div class="roleMeta${cards.length===1?' single':''}">${cards.join('')}</div>` : ""}
      ${report ? `<div class="callout"><h4>Sunday, Dec 20</h4><p><strong>Your report: ${cEsc(report)}</strong> · Show: 6:00 PM</p>${recording ? `<p><strong>Your recording:</strong> ${cEsc(show.showDay.recordingWhen)}. Go to ${cEsc(show.showDay.recordingLocation)}.</p>` : ""}<p><a href="show-day.html">Read the full show day plan</a></p></div>` : ""}
      <div class="roleActions">
        <a class="btn primary" href="schedule.html">My Calls</a>
        ${crew ? '<a class="btn" href="production.html">Production plan</a><a class="btn" href="director-notes.html">Director’s Notes</a>' : '<a class="btn" href="scripts.html">My scene scripts</a><a class="btn" href="lines.html">My Lines roles</a>'}
        ${p.danceEnsemble ? '<a class="btn" href="music.html">Dance rehearsal tracks</a>' : ''}
      </div>`;
    result.hidden=false;

    const forget=document.querySelector('#forgetPerson');
    if(forget)forget.onclick=()=>{
      localStorage.removeItem(CHOSEN_PERSON_KEY);
      select.value='';
      result.hidden=true;
      select.focus();
    };
  }

  select.addEventListener('change',renderPerson);
  const saved=localStorage.getItem(CHOSEN_PERSON_KEY);
  const remembered=people.find(p=>p.id===saved||(p.legacyIds||[]).includes(saved));
  if(remembered){
    select.value=remembered.id;
    renderPerson();
  }

  const toggle=document.querySelector('#danceToggle');
  const rosterEl=document.querySelector('#danceRoster');
  if(toggle&&rosterEl){
    rosterEl.hidden=true; // FIX 1: always collapsed on page load
    toggle.setAttribute('aria-expanded','false');
    toggle.textContent='View Dance Ensemble';
    const dancers=people.filter(p=>p.danceEnsemble);
    rosterEl.innerHTML=dancers.map(p=>`<p><strong>${cEsc(p.name)}</strong> <span>— ${cEsc(danceLabel(p).replace(/^Dance Ensemble · /,''))}</span></p>`).join('');
    toggle.onclick=()=>{
      const open=rosterEl.hidden;
      rosterEl.hidden=!open;
      toggle.setAttribute('aria-expanded',String(open));
      toggle.textContent=open?'Hide Dance Ensemble':'View Dance Ensemble';
    };
  }
});

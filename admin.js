boot(async()=>{
if(!eventInfo){location.replace('admin.html');throw Error('Neznámý turnaj');}document.querySelector('h1').textContent=eventInfo.title;
const $=id=>document.getElementById(id),status=s=>$('status').textContent=s;let d=blank(),version,busy=false;const name=id=>esc(d.teams.find(t=>t.id===id)?.name||'Bude určeno');const opts=(items,selected)=>items.map(([v,n])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(n)}</option>`).join('');const run=fn=>async e=>{e?.preventDefault();if(busy)return;try{await fn(e)}catch(e){status(e.message)}};
let editorAccess = null;
// Portál V2.2 má pouze vlastníka. V2.3 používá navíc původní kontrolu pověření.
async function currentAccess() {
  if(typeof portalAccess==='function') return portalAccess();
  const {data:{session}}=await db.auth.getSession();
  if(!session) return {role:'anonymous'};
  const {data,error}=await db.auth.getUser();
  if(error || !data?.user || data.user.id!==session.user.id) throw Error('Přihlas se prosím znovu.');
  return {role:data.user.id===ADMIN_ID?'owner':'denied',uid:data.user.id};
}
const allowedHere = access => access.role === 'owner' ||
  (access.role === 'delegate' && eventId === christmasId && eventTable() === 'turnaj' && eventRow() === 1);

function hideEditor() {
  editorAccess = null;
  $('app').hidden = true;
  $('login').hidden = false;
  $('view').replaceChildren();
  $('access-info').textContent = '';
  $('overview-link').hidden = false;
  d = blank();
  version = undefined;
}

async function save(n) {
  busy = true;
  try {
    cleanEventState(n);
    if (db) {
      const current = await currentAccess();
      if (!editorAccess || current.uid !== editorAccess.uid || !allowedHere(current)) {
        hideEditor();
        const reason = 'Přístup skončil nebo se změnil účet. Změny nebyly uloženy.';
        status(reason);
        throw Error(reason);
      }
      const {data,error} = await db.from(eventTable())
        .update({data:n,updated_at:new Date().toISOString()})
        .eq('id',eventRow()).eq('updated_at',version).select('updated_at').maybeSingle();
      if (error) throw error;
      if (!data) throw Error('Konflikt nebo chybějící oprávnění. Obnov stránku.');
      version = data.updated_at;
    } else localStorage.setItem(eventKey(eventId),JSON.stringify(n));
    d = n;
    status(db ? 'Uloženo online.' : 'Uloženo místně – testovací režim.');
  } finally { busy = false; }
}
async function init() {
  hideEditor();
  status('');
  if (db) {
    const access = await currentAccess();
    if (!allowedHere(access)) {
      if (access.role === 'delegate') {
        $('overview-link').href = christmasAdminURL;
        $('overview-link').textContent = 'Přejít na Vánoční turnaj';
        status('Tento účet má přístup pouze k vánočnímu turnaji.');
      } else if (access.role === 'denied') {
        status('Tento účet nemá platný přístup k turnaji. Obrať se na pořadatele.');
      }
      return;
    }
    const {data,error} = await db.from(eventTable()).select('*').eq('id',eventRow()).single();
    if (error) throw error;
    d = data.data;
    version = data.updated_at;
    editorAccess = access;
    $('overview-link').href = 'admin.html?v=260';
    $('overview-link').textContent = 'Přehled turnajů';
    if (access.role === 'delegate') {
      $('overview-link').href = 'tournament.html?v=260&id=' + christmasId;
      $('overview-link').textContent = 'Veřejné výsledky';
      $('access-info').textContent = 'Zástupce · přístup do ' + czechDay(access.through) + ' včetně';
    }
  } else {
    d = loadEvent();
    status('Testovací režim bez databáze.');
  }
  $('login').hidden = true;
  $('app').hidden = false;
  teams();
}
$('login').onsubmit = run(async () => {
  const password = $('password').value;
  $('password').value = '';
  const {error} = await db.auth.signInWithPassword({email:$('email').value.trim(),password});
  if (error) throw Error('Přihlášení se nezdařilo. Zkontroluj e-mail a heslo.');
  await init();
});

function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=run(fn);$('nav').append(b);}button('Týmy',teams);button('Soupisky',players);button('Rozpis',schedule);button('Zápasy',matches);button('Ocenění',awardsPage);button('Záloha',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)]));a.download=eventId+'.json';a.click();URL.revokeObjectURL(a.href)});button('Odhlásit',async()=>{if(db){const {error}=await db.auth.signOut();if(error)throw error;hideEditor();await init();}});
function usedTeam(id){return d.matches.some(m=>m.result&&(m.home===id||m.away===id));}
function usedPlayer(id){return d.matches.some(m=>m.result&&['home','away'].some(side=>{const r=m.result[side];return r&&(r.keeper===id||r.lineup?.includes(id)||Object.hasOwn(r.goals||{},id));}));}
function teams(editId=null){const t=d.teams.find(t=>t.id===editId);$('view').innerHTML=`<h2>Týmy</h2>${d.teams.map(t=>`<article>${esc(t.name)} · ${esc(t.group)} <button data-edit="${esc(t.id)}">Upravit</button> <button data-delete="${esc(t.id)}">Odstranit</button></article>`).join('')}<form id="f"><label>Název <input id="name" required maxlength="100" value="${esc(t?.name)}"></label><label>Skupina <select id="group">${opts([['A','A'],['B','B']],t?.group||'A')}</select></label><button>${t?'Uložit změny':'Přidat tým'}</button>${t?'<button type="button" id="cancel">Zrušit</button>':''}</form>`;if(t)$('cancel').onclick=()=>teams();$('view').querySelectorAll('[data-edit]').forEach(b=>b.onclick=run(()=>teams(b.dataset.edit)));$('view').querySelectorAll('[data-delete]').forEach(b=>b.onclick=run(async()=>{const id=b.dataset.delete;if(usedTeam(id)||d.matches.length)throw Error('Tým nelze odstranit při existujícím rozpisu. Před zahájením jej nejprve zruš.');if(!confirm('Odstranit tým včetně celé soupisky?'))return;const n=structuredClone(d);n.teams=n.teams.filter(t=>t.id!==id);await save(n);teams();}));$('f').onsubmit=run(async()=>{const n=structuredClone(d),v=$('name').value.trim(),g=$('group').value;if(!v||n.teams.some(x=>x.id!==editId&&x.name.toLowerCase()===v.toLowerCase()))throw Error('Neplatný nebo duplicitní tým.');if(t){if(g!==t.group&&d.matches.length)throw Error('Před změnou skupiny zruš rozpis.');Object.assign(n.teams.find(x=>x.id===editId),{name:v,group:g});}else{if(d.matches.length||n.teams.length>=12)throw Error('Zruš rozpis nebo zkontroluj limit 12 týmů.');n.teams.push({id:crypto.randomUUID(),name:v,group:g,players:[]});}await save(n);teams();});}
function players(editId=null){const old=d.teams.find(t=>t.players.some(p=>p.id===editId)),p=old?.players.find(p=>p.id===editId);$('view').innerHTML=`<h2>Soupisky</h2><form id="f"><label>Tým <select id="team">${opts(d.teams.map(t=>[t.id,t.name]),old?.id)}</select></label><label>Jméno <input id="name" required value="${esc(p?.name)}"></label><label>Číslo <input id="number" type="number" min="0" value="${esc(p?.number)}"></label><label>Pozice <select id="pos">${opts([['P','Hráč'],['G','Brankář']],p?.position||'P')}</select></label><button>${p?'Uložit změny':'Přidat'}</button>${p?'<button type="button" id="cancel">Zrušit</button>':''}</form>${rosterCards(d,true)}`;if(p)$('cancel').onclick=()=>players();$('view').querySelectorAll('[data-edit]').forEach(b=>b.onclick=run(()=>players(b.dataset.edit)));$('view').querySelectorAll('[data-delete]').forEach(b=>b.onclick=run(async()=>{const id=b.dataset.delete;if(usedPlayer(id))throw Error('Hráč je evidován v odehraném zápase. Nelze odstranit.');if(!confirm('Odstranit hráče ze soupisky?'))return;const n=structuredClone(d);for(const t of n.teams)t.players=t.players.filter(p=>p.id!==id);await save(n);players();}));$('f').onsubmit=run(async()=>{const n=structuredClone(d),t=n.teams.find(t=>t.id===$('team').value),v=$('name').value.trim(),pos=$('pos').value;if(!t||!v)throw Error('Vyber tým a jméno.');if(p&&usedPlayer(p.id)&&(t.id!==old.id||pos!==p.position))throw Error('Po evidenci v zápase nelze měnit tým ani pozici.');const entry={id:p?.id||crypto.randomUUID(),name:v,number:$('number').value,position:pos};if(p&&t.id===old.id){Object.assign(t.players.find(x=>x.id===p.id),entry);}else{if(p)n.teams.find(x=>x.id===old.id).players=n.teams.find(x=>x.id===old.id).players.filter(x=>x.id!==p.id);t.players.push(entry);}await save(n);players();});}
function localTime(v){const x=new Date(v);return new Date(+x-x.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function schedule(){const editable=!d.matches.some(m=>m.result);$('view').innerHTML=`<h2>Generátor rozpisu</h2><p>8–12 týmů ve dvou rovnoměrných skupinách.</p><form id="f"><label>Začátek (místní čas ČR) <input id="start" type="datetime-local" required value="${d.matches.length?localTime(d.matches[0].time):eventInfo.date+'T'+(eventInfo.time||'')}"></label><label>Skupiny (min) <input id="gm" type="number" min="1" value="12" required></label><label>Play-off (min) <input id="pm" type="number" min="1" value="12" required></label><label>Finále (min) <input id="fm" type="number" min="1" value="12" required></label><label>Pauza (min) <input id="pause" type="number" min="0" value="3" required></label><button ${editable?'':'disabled'}>Vygenerovat</button></form><p>${d.matches.length} zápasů</p><button id="clear" ${editable?'':'disabled'}>Zrušit rozpis před zahájením</button>${projectBracket(d).matches.map((m,i)=>`<article><b>${m.id==='B'?'O 3. místo':esc(m.phase)} · ${m.homeVacant?'Volný los':name(m.home)} – ${m.awayVacant?'Volný los':name(m.away)} ${byeText(m)}</b><label>Čas <input type="datetime-local" id="time${i}" value="${localTime(m.time)}" ${m.result?'disabled':''}></label><label>Délka <input type="number" min="1" id="dur${i}" value="${esc(m.duration??12)}" ${m.result?'disabled':''}></label><label>Pauza po zápase <input type="number" min="0" id="gap${i}" value="${esc(m.breakAfter??3)}"></label><button data-time="${i}" ${m.result?'disabled':''}>Uložit čas a posunout další</button> ${editable&&i>0&&isGroup(m)&&isGroup(d.matches[i-1])?`<button data-up="${i}">↑ Posunout výše</button>`:''}</article>`).join('')}`;
$('f').onsubmit=run(async()=>{if(d.matches.length&&!confirm('Nahradit dosavadní rozpis?'))return;const n=structuredClone(d);generate(n,$('start').value,+$('gm').value,+$('pm').value,+$('pause').value,+$('fm').value);await save(n);schedule();});$('clear').onclick=run(async()=>{if(!editable||!confirm('Zrušit rozpis?'))return;const n=structuredClone(d);n.matches=[];n.locked=false;delete n.live;delete n.bestPlayer;delete n.withdrawn;delete n.tieOrder;await save(n);schedule();});
function reflow(n,i){for(let j=i+1;j<n.matches.length;j++){const prev=n.matches[j-1],m=n.matches[j];if(m.result)throw Error('Nelze posunout již odehraný zápas.');m.time=new Date(+new Date(prev.time)+((prev.duration??12)+(prev.breakAfter??3))*60000).toISOString();}}
$('view').querySelectorAll('[data-time]').forEach(b=>b.onclick=run(async()=>{const i=+b.dataset.time,n=structuredClone(d),m=n.matches[i],time=new Date($('time'+i).value),duration=+$('dur'+i).value,breakAfter=+$('gap'+i).value;if(!Number.isFinite(+time)||!Number.isInteger(duration)||duration<1||!Number.isInteger(breakAfter)||breakAfter<0)throw Error('Neplatný čas nebo délka.');const prev=n.matches[i-1];if(prev&&+time<+new Date(prev.time)+((prev.duration??12)+(prev.breakAfter??3))*60000)throw Error('Zápas se překrývá s předchozím.');Object.assign(m,{time:time.toISOString(),duration,breakAfter});reflow(n,i);await save(n);schedule();}));$('view').querySelectorAll('[data-up]').forEach(b=>b.onclick=run(async()=>{const i=+b.dataset.up,n=structuredClone(d),time=n.matches[i-1].time;[n.matches[i-1],n.matches[i]]=[n.matches[i],n.matches[i-1]];n.matches[i-1].time=time;reflow(n,i-1);await save(n);schedule();}));}
function awardEditor() {
  const people=mvpOptions(d);
  return `<section class="panel control26">
    <h2>Ocenění</h2>
    <p>Nejlepšího hráče vybírá pořadatel. Po dohrání turnaje se volba zobrazí spolu s ostatními cenami.</p>
    <label for="pick-mvp">Nejlepší hráč turnaje</label>
    <select id="pick-mvp">${opts([['','Zatím nevybrán'],...people.map(p=>[p.id,p.team+' · '+
      (p.number!=null&&p.number!==''?'#'+p.number+' ':'')+p.name])],d.bestPlayer||'')}</select>
    <button id="save-mvp" type="button">Uložit volbu</button>
    ${people.length?'':'<p>Výběr se doplní po zápisu prvního zápasu.</p>'}
  </section>`;
}
function awardsPage() {
  $('view').innerHTML=awardEditor();
  $('save-mvp').onclick=run(async()=>{
    const n=structuredClone(d);
    setBestPlayer(n,$('pick-mvp').value);
    await save(n);
    awardsPage();
  });
}

function adminLive() {
  if(!d.matches.length || d.matches.every(resolved)) return '';
  const state=liveStatus(d), m=state.current;
  const title=m?`${name(m.home)} – ${name(m.away)}`:state.paused?'Přestávka':'Právě se nehraje';
  const options=orderedGames(d).filter(m=>isPlayable(d,m));
  return `<section class="panel control26">
    <h3>Právě se hraje</h3>
    <p><b>${title}</b>${state.manual?' · ručně vybráno':state.paused?'':' · podle rozpisu'}</p>
    ${m?`<button type="button" id="live-edit">Zadat výsledek tohoto zápasu</button>`:''}
    <label for="pick-live">Zobrazení na webu</label>
    <select id="pick-live">
      <option value="">Automaticky podle rozpisu</option>
      <option value="pause" ${state.paused?'selected':''}>Přestávka</option>
      ${options.map(x=>`<option value="${esc(x.id)}" ${state.manual&&x.id===m.id?'selected':''}>
        ${gameTime(x)} · ${name(x.home)} – ${name(x.away)}</option>`).join('')}
    </select>
    <button id="save-live" type="button">Použít na webu</button>
    <p>Pokud se začátek posune, vyber konkrétní zápas. Po uložení jeho výsledku se obnoví automatické zobrazení. Přestávku ukončíš změnou výběru.</p>
  </section>`;
}
function bindLive() {
  if($('live-edit')) {
    const m=liveStatus(d).current;
    if(m) $('live-edit').onclick=run(()=>edit(m.id));
  }
  if($('save-live')) $('save-live').onclick=run(async()=>{
    const n=structuredClone(d);
    setLive(n,$('pick-live').value);
    await save(n);
    matches();
  });
}


function matches() {
  const projection=projectBracket(d);
  const started=playoffStarted(d), ready=groupsFinished(d);
  const ties=ready && !d.locked ? ['A','B'].flatMap(g=>unresolved(d,g)) : [];
  const labels={Q1:'Čtvrtfinále 1',Q2:'Čtvrtfinále 2',Q3:'Čtvrtfinále 3',Q4:'Čtvrtfinále 4',
    S1:'Semifinále 1',S2:'Semifinále 2',B:'O 3. místo',F:'Finále'};
  const side=(m,k)=>m[k+'Vacant']?'Volný los':name(m[k]);
  function decider(m) {
    if (!scoreInfo(m)?.sn) return '';
    const scorer=shootoutPlayer(m,d.teams);
    return `<p class="le-decider-name">Rozhodující nájezd · ${scorer ? esc(scorer.name) : 'střelec neuveden'}</p>`;
  }
  const out=d.teams.filter(t=>withdrawn(d,t.id));
  const withdrawPanel=`<details class="po-control" id="withdraw-panel">
      <summary>Odstoupení týmu${out.length?' ('+out.length+')':''}</summary>
      <p>Výsledky skupiny zůstanou v platnosti. Další týmy ze stejné skupiny se posunou výš.
      Bez náhradníka soupeř postoupí bez boje. Změnu lze vrátit do zápisu prvního výsledku play-off.</p>
      <div class="withdraw-cols">${['A','B'].map(g=>`<div><h4>Skupina ${g}</h4>
        ${standings(d,g).map(t=>`<div class="withdraw-row"><span>${name(t.id)}
          ${withdrawn(d,t.id)?'<small class="out-tag">Odstoupil</small>':''}</span>
          <button type="button" class="${withdrawn(d,t.id)?'':'withdraw'}" data-out="${esc(t.id)}">
          ${withdrawn(d,t.id)?'Vrátit tým':'Vyřadit z play-off'}</button></div>`).join('')}</div>`).join('')}</div>
    </details>`;
  const tiePanel=ties.map(({g,start,ids},k)=>`<fieldset class="po-choices">
    <legend>Skupina ${g} · úplná shoda</legend>
    <p>Všechna kritéria jsou stejná. Urči pořadí podle rozhodnutí pořadatele.</p>
    ${ids.map((_,j)=>`<label>${start+j+1}. místo pro nasazení
      <select id="tie-${k}-${j}"><option value="">Vyber tým</option>
      ${ids.map(id=>`<option value="${esc(id)}">${name(id)}</option>`).join('')}</select>
    </label>`).join('')}</fieldset>`).join('');
  $('view').innerHTML=`<h2>Zápasy</h2>${adminLive()}
    ${!d.matches.length?'<p>Nejdřív vygeneruj rozpis.</p>':`<section class="panel seed-panel">
      <h3>${started?'Play-off probíhá nebo skončilo':'Před play-off'}</h3>
      ${out.length?`<p class="po-out">Mimo play-off · ${out.map(t=>esc(t.name)).join(', ')}</p>`:''}
      ${started?'':withdrawPanel}
      ${d.locked?'<p>Nasazení je potvrzené.</p>':`<p>${ready?'Zkontroluj obsazení čtvrtfinále a potvrď nasazení.':'Pavouk ukazuje matematicky jistá místa. Nasazení potvrdíš po dohrání skupin.'}</p>
      ${tiePanel}<button id="seed" ${ready?'':'disabled'}>Potvrdit skupiny a nasadit play-off</button>`}
    </section>`}
    ${projection.matches.map(m=>`<article>
      <small>${isGroup(m)?'Skupina '+esc(m.phase):esc(labels[m.id]||m.phase)}${bye(m)?'':' · '+new Date(m.time).toLocaleString('cs-CZ')}
      ${!isGroup(m)&&!d.locked?' · Předběžné nasazení':''}</small>
      <p>${side(m,'home')} – ${side(m,'away')} <strong>${esc(scoreInfo(m)?.text||byeText(m))}</strong></p>
      ${decider(m)}
      ${m.home && m.away && (isGroup(m)||d.locked)?`<button data-id="${esc(m.id)}">${m.result?'Opravit':'Zadat výsledek'}</button>`:''}
    </article>`).join('')}`;
  bindLive();
  if($('seed')) $('seed').onclick=run(async()=>{
    const choices=ties.map(({ids},k)=>ids.map((_,j)=>$('tie-'+k+'-'+j).value));
    const n=structuredClone(d);
    seed(n,choices);
    await save(n);
    matches();
  });
  $('view').querySelectorAll('[data-out]').forEach(b=>b.onclick=run(async()=>{
    const id=b.dataset.out, remove=!withdrawn(d,id);
    const title=d.teams.find(t=>t.id===id).name;
    const message=remove?'Vyřadit tým „'+title+'“ z play-off?':'Vrátit tým „'+title+'“ do play-off?';
    if(!confirm(message+' Výsledky skupiny zůstanou zachované.'+(d.locked?' Nasazení bude třeba znovu potvrdit.':''))) return;
    const n=structuredClone(d);
    setWithdrawal(n,id,remove);
    await save(n);
    matches();
    if($('withdraw-panel')) $('withdraw-panel').open=true;
  }));
  $('view').querySelectorAll('[data-id]').forEach(b=>b.onclick=run(()=>edit(b.dataset.id)));
}

function edit(id) {
  const match = d.matches.find(m => m.id === id);
  const group = isGroup(match);
  if(!group && (!d.locked || !match.home || !match.away)) throw Error('Zápas zatím není nasazen.');
  const lockedScore = group && d.locked && d.matches.some(m => !isGroup(m) && m.result);
  resultEditor($('view'), match, d.teams, lockedScore, matches, async result => {
    if (busy) throw Error('Probíhá ukládání. Zkus to znovu za chvíli.');
    const n = structuredClone(d);
    const x = n.matches.find(m => m.id === id);
    const changed = !x.result || ['h','a','sh','sa'].some(k => result[k] !== (x.result[k] ?? 0));
    if (changed && lockedScore) throw Error('Po zahájení play-off nelze změnit skóre ve skupině.');
    x.result = result;
    // Při pouhé úpravě účasti a střelců neměníme nasazení ani další výsledky.
    if (changed) {
      if (group && n.locked) {
        if (!confirm('Změna skóre zruší nasazení play-off. Po opravě ho znovu potvrď. Pokračovat?')) return;
        clearSeeding(n);
      }
      const before = n.matches.filter(m => m.result).length;
      if (!group) advance(n);
      if (n.matches.filter(m => m.result).length < before &&
          !confirm('Změna vítěze smaže navazující výsledky. Pokračovat?')) return;
    }
    await save(n);
    matches();
  },previousLineups(d,match));
}
run(init)();
});

// Zápis zápasu se sestavami. Změny až do uložení zůstávají ve formuláři.
function resultEditor(container, match, teams, lockedScore, back, saveResult, defaults={}) {
  const get = id => document.getElementById('le-' + id);
  const old = match.result;
  const group = isGroup(match);
  const sides = ['home', 'away'];
  const team = side => teams.find(t => t.id === match[side]);
  const key = side => side === 'home' ? 'h' : 'a';
  const displayName = p => (p.number != null && p.number !== '' ? '#' + p.number + ' · ' : '') + p.name;
  const scoreField = (id,label) => `<label>${esc(label)}
    <input id="le-${id}" type="number" min="0" step="1" inputmode="numeric" value="${esc(old?.[id] ?? 0)}"
      ${id.length === 1 ? 'required' : ''} ${lockedScore ? 'readonly' : ''}></label>`;
  function card(side) {
    const t = team(side), entry = old ? old[side] : defaults[side];
    const keepers = t.players.filter(p => p.position === 'G');
    const options = keepers.map(p => `<option value="${esc(p.id)}" ${entry?.keeper === p.id ? 'selected' : ''}>${esc(displayName(p))}</option>`).join('');
    const rows = t.players.map((p,i) => {
      const prefix = 'le-' + side + '-' + i;
      const label = esc(displayName(p));
      const checked = playedIn(entry,p.id);
      return `<div class="le-player" id="${prefix}">
        <label><input id="${prefix}-in" type="checkbox" ${checked ? 'checked' : ''} aria-label="Nastoupil – ${label}">
          <span>${label}${p.position === 'G' ? '<small> (B)</small>' : ''}</span></label>
        <div class="le-step">
          <button type="button" id="${prefix}-minus" aria-label="Odebrat gól – ${label}">−</button>
          <input type="number" inputmode="numeric" step="1" min="0" id="${prefix}-goals"
            aria-label="Góly – ${label}" value="${esc(old && checked ? entry.goals?.[p.id] ?? 0 : 0)}" required>
          <button type="button" id="${prefix}-plus" aria-label="Přidat gól – ${label}">+</button>
        </div></div>`;
    }).join('');
    return `<article class="le-team">
      <h3>${esc(t.name)}</h3>
      ${!old && defaults[side]?'<p class="le-prefill">Sestava z minulého zápasu · zkontroluj účast a brankáře.</p>':''}
      <label class="le-keeper">Brankář
        <select id="le-${side}-keeper" required><option value="">Vyber brankáře</option>${options}</select>
      </label>
      ${keepers.length ? '' : '<p class="le-warning">Nejdřív doplň brankáře do soupisky.</p>'}
      <div class="le-tools">
        <button type="button" id="le-${side}-all">Označit všechny</button>
        <span id="le-${side}-count" aria-live="polite"></span>
      </div>
      <div class="le-head"><span>Nastoupil</span><span>Góly</span></div>
      ${rows}
      <p class="le-total" id="le-${side}-total" aria-live="polite"></p>
    </article>`;
  }

  container.innerHTML = `<form id="le-form" class="le-form">
    <button id="le-back" type="button">← Zpět</button>
    <h2>${esc(team('home').name)} – ${esc(team('away').name)}</h2>
    ${lockedScore ? '<p>Play-off už začalo. Ve skupině lze upravit sestavu a střelce, skóre je uzamčené.</p>' : ''}
    ${group?'':'<p class="le-note">Zadej skóre a góly hráčů po základní době. Při remíze vyplň nájezdy zvlášť. Střelce rozhodujícího nájezdu vybereš pod sestavami.</p>'}
    <div class="le-score">${scoreField('h','Skóre domácích')}${scoreField('a','Skóre hostů')}</div>
    ${group ? '' : `<details ${old && old.h === old.a ? 'open' : ''}><summary>Nájezdy při remíze</summary>
      <div class="le-score">${scoreField('sh','Nájezdy domácích')}${scoreField('sa','Nájezdy hostů')}</div></details>`}
    <h3>Sestavy</h3>
    <p>Zaškrtni hráče, kteří nastoupili. U hráčů bez gólu ponech 0. Vybraný brankář se započítá automaticky.</p>
    ${old && sides.some(s => !Array.isArray(old[s]?.lineup)) ? '<p class="le-note">Starší zápis počítal s celou soupiskou. Před uložením můžeš výběr upravit.</p>' : ''}
    <div class="le-columns">${sides.map(card).join('')}</div>
    ${group ? '' : `<section class="le-decider" id="le-decider" hidden>
      <div id="le-sn-score" aria-live="polite"></div>
      <label for="le-scorer">Střelec rozhodujícího nájezdu <small>(nepovinné)</small></label>
      <select id="le-scorer" aria-describedby="le-sn-help le-sn-info"></select>
      <p id="le-sn-info" role="status"></p>
      <p id="le-sn-help">Gól za nájezd se přičte automaticky po výběru střelce. Do gólů ze hry ho nezadávej. Průměr brankářů se nemění.</p>
    </section>`}
    <div class="le-actions">
      <p id="le-error" role="alert" class="le-warning"></p>
      <button id="le-save" type="submit">Uložit výsledek</button>
    </div>
  </form>`;

  let updateScorer = () => {};
  function connect(side) {
    const t = team(side);
    const select = get(side + '-keeper');
    const score = get(key(side));
    const controls = t.players.map((p,i) => {
      const prefix = side + '-' + i;
      return {p, row:get(prefix), box:get(prefix+'-in'), input:get(prefix+'-goals'),
        minus:get(prefix+'-minus'), plus:get(prefix+'-plus')};
    });
    let lastKeeper = select.value;
    function update() {
      let count = 0, total = 0;
      for (const {p,row,box,input,minus,plus} of controls) {
        const keeper = select.value !== '' && select.value === p.id;
        if (keeper) box.checked = true;
        box.disabled = keeper;
        const active = box.checked;
        row.dataset.active = String(active);
        input.disabled = plus.disabled = !active;
        minus.disabled = !active || Number(input.value) <= 0;
        if (active) {
          count++;
          total += Number(input.value);
        }
      }
      get(side+'-count').textContent = 'Nastoupilo ' + count + ' z ' + controls.length;
      const summary = get(side+'-total');
      summary.textContent = 'Připsané góly ' + total + ' z ' + (score.value || '0');
      summary.dataset.complete = String(total === Number(score.value));
      get('error').textContent = '';
      updateScorer();
    }
    for (const {p,box,input,minus,plus} of controls) {
      box.onchange = () => {
        if (!box.checked && Number(input.value) > 0 &&
            !confirm(displayName(p) + ' má zapsané góly. Vyřadit ze sestavy a odebrat tyto góly?')) {
          box.checked = true;
        }
        if (!box.checked) input.value = '0';
        update();
      };
      input.oninput = update;
      const step = by => {
        if (!box.checked) return;
        input.value = String(Math.max(0, Number(input.value) + by));
        update();
      };
      minus.onclick = () => step(-1);
      plus.onclick = () => step(1);
    }
    select.onchange = () => {
      const previous = controls.find(c => c.p.id === lastKeeper);
      if (previous && !Number(previous.input.value)) previous.box.checked = false;
      lastKeeper = select.value;
      update();
    };
    get(side+'-all').onclick = () => {
      for (const c of controls) c.box.checked = true;
      update();
    };
    score.oninput = update;
    update();
    return () => {
      const keeper = select.value;
      if (!keeper || !t.players.some(p => p.id === keeper && p.position === 'G'))
        throw Error(t.name + ' – vyber brankáře.');
      const active = controls.filter(c => c.box.checked || c.p.id === keeper);
      const lineup = active.map(c => c.p.id);
      const goals = Object.fromEntries(active.map(c => [c.p.id, Number(c.input.value)]));
      if (Object.values(goals).some(g => !Number.isSafeInteger(g) || g < 0))
        throw Error(t.name + ' – zkontroluj počty gólů.');
      if (Object.values(goals).reduce((a,b) => a+b, 0) !== Number(score.value))
        throw Error(t.name + ' – součet gólů hráčů neodpovídá skóre.');
      return {keeper, goals, lineup};
    };
  }
  const readHome = connect('home'), readAway = connect('away');
  if (!group) {
    const panel = get('decider'), select = get('scorer');
    let previousSide = shootoutSide(match);
    function describe() {
      const i = previousSide ? team(previousSide).players.findIndex(p => p.id === select.value) : -1;
      const regular = i < 0 ? 0 : Number(get(previousSide+'-'+i+'-goals').value);
      get('sn-info').textContent = select.disabled
        ? 'Nejdřív v sestavě označ hráče vítězného týmu.'
        : select.value ? `Góly hráče v zápase · ${regular} ze hry + 1 za nájezd = ${regular + 1}`
        : 'Bez výběru se gól připíše pouze týmu.';
    }
    updateScorer = () => {
      const fields = ['h','a','sh','sa'];
      const result = Object.fromEntries(fields.map(k => [k, Number(get(k).value)]));
      const valid = fields.every(k => (k.length===2 || get(k).value !== '') && Number.isSafeInteger(result[k]) && result[k] >= 0);
      const draft = {...match, result};
      const side = valid ? shootoutSide(draft) : null;
      panel.hidden = !side;
      if (!side) {
        select.disabled = true;
        select.value = '';
        previousSide = null;
        return;
      }
      const t = team(side);
      const active = t.players.filter((p,i) => get(side+'-'+i+'-in').checked || get(side+'-keeper').value === p.id);
      const keep = side === previousSide ? select.value : '';
      previousSide = side;
      get('sn-score').textContent = scoreInfo(draft).text + ' · Vítěz ' + t.name;
      const choices = '<option value="">Střelec neuveden</option>' + active.map(p =>
        `<option value="${esc(p.id)}">${esc(displayName(p))}</option>`).join('');
      if (select.innerHTML !== choices) select.innerHTML = choices;
      select.disabled = !active.length;
      select.value = active.some(p => p.id === keep) ? keep : '';
      describe();
    };
    select.onchange = describe;
    get('sh').oninput = get('sa').oninput = updateScorer;
    updateScorer();
    select.value = shootoutPlayer(match,teams)?.id || '';
    describe();
  }
  get('back').onclick = back;
  const form = get('form');
  let saving = false;
  form.onsubmit = async event => {
    event.preventDefault();
    if (saving) return;
    const message = get('error'), submit = get('save');
    try {
      const result = {h:+get('h').value, a:+get('a').value,
        sh:group ? 0 : +get('sh').value, sa:group ? 0 : +get('sa').value};
      if (Object.values(result).some(n => !Number.isSafeInteger(n) || n < 0))
        throw Error('Skóre musí být celé nezáporné číslo.');
      if (!group && result.h === result.a && result.sh === result.sa) {
        form.querySelector('details').open = true;
        throw Error('Při remíze v play-off vyplň nájezdy tak, aby určily vítěze.');
      }
      if (!group && result.h !== result.a && (result.sh || result.sa)) {
        form.querySelector('details').open = true;
        throw Error('Nájezdy lze vyplnit pouze při remíze.');
      }
      result.home = readHome();
      result.away = readAway();
      if (!group && get('scorer').value && shootoutSide({...match,result})) {
        result.shootoutScorer = get('scorer').value;
        if (!shootoutPlayer({...match,result},teams))
          throw Error('Vyber střelce ze sestavy vítězného týmu.');
      }
      message.textContent = '';
      saving = submit.disabled = true;
      form.inert = true;
      await saveResult(result);
    } catch (e) {
      message.textContent = e.message;
    } finally {
      saving = submit.disabled = false;
      form.inert = false;
    }
  };
}

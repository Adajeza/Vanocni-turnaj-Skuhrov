boot(async()=>{
if(!eventInfo){location.replace('admin.html');throw Error('Neznámý turnaj');}document.querySelector('h1').textContent=eventInfo.title;
const $=id=>document.getElementById(id),status=s=>$('status').textContent=s;let d=blank(),version,busy=false;const name=id=>esc(d.teams.find(t=>t.id===id)?.name||'Bude určeno');const opts=(items,selected)=>items.map(([v,n])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(n)}</option>`).join('');const run=fn=>async e=>{e?.preventDefault();if(busy)return;try{await fn(e)}catch(e){status(e.message)}};async function save(n){busy=true;try{if(db){const {data,error}=await db.from(eventTable()).update({data:n,updated_at:new Date().toISOString()}).eq('id',eventRow()).eq('updated_at',version).select('updated_at').maybeSingle();if(error)throw error;if(!data)throw Error('Konflikt nebo chybějící oprávnění. Obnov stránku.');version=data.updated_at;}else localStorage.setItem(eventKey(eventId),JSON.stringify(n));d=n;status(db?'Uloženo online.':'Uloženo místně – testovací režim.');}finally{busy=false;}}async function init(){if(db){const {data:{session}}=await db.auth.getSession();if(!session||session.user.id!==ADMIN_ID){$('login').hidden=false;$('app').hidden=true;return;}const {data,error}=await db.from(eventTable()).select('*').eq('id',eventRow()).single();if(error)throw error;d=data.data;version=data.updated_at;}else{d=loadEvent();status('Testovací režim bez databáze.');}$('login').hidden=true;$('app').hidden=false;teams();}$('login').onsubmit=run(async()=>{const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});$('password').value='';if(error)throw error;await init();});function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=run(fn);$('nav').append(b);}button('Týmy',teams);button('Soupisky',players);button('Rozpis',schedule);button('Zápasy',matches);button('Záloha',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)]));a.download=eventId+'.json';a.click();URL.revokeObjectURL(a.href)});button('Odhlásit',async()=>{if(db){await db.auth.signOut();await init();}});
function usedTeam(id){return d.matches.some(m=>m.result&&(m.home===id||m.away===id));}
function usedPlayer(id){return d.matches.some(m=>m.result&&['home','away'].some(side=>{const r=m.result[side];return r&&(r.keeper===id||r.lineup?.includes(id)||Object.hasOwn(r.goals||{},id));}));}
function teams(editId=null){const t=d.teams.find(t=>t.id===editId);$('view').innerHTML=`<h2>Týmy</h2>${d.teams.map(t=>`<article>${esc(t.name)} · ${esc(t.group)} <button data-edit="${esc(t.id)}">Upravit</button> <button data-delete="${esc(t.id)}">Odstranit</button></article>`).join('')}<form id="f"><label>Název <input id="name" required maxlength="100" value="${esc(t?.name)}"></label><label>Skupina <select id="group">${opts([['A','A'],['B','B']],t?.group||'A')}</select></label><button>${t?'Uložit změny':'Přidat tým'}</button>${t?'<button type="button" id="cancel">Zrušit</button>':''}</form>`;if(t)$('cancel').onclick=()=>teams();$('view').querySelectorAll('[data-edit]').forEach(b=>b.onclick=run(()=>teams(b.dataset.edit)));$('view').querySelectorAll('[data-delete]').forEach(b=>b.onclick=run(async()=>{const id=b.dataset.delete;if(usedTeam(id)||d.matches.length)throw Error('Tým nelze odstranit při existujícím rozpisu. Před zahájením jej nejprve zruš.');if(!confirm('Odstranit tým včetně celé soupisky?'))return;const n=structuredClone(d);n.teams=n.teams.filter(t=>t.id!==id);await save(n);teams();}));$('f').onsubmit=run(async()=>{const n=structuredClone(d),v=$('name').value.trim(),g=$('group').value;if(!v||n.teams.some(x=>x.id!==editId&&x.name.toLowerCase()===v.toLowerCase()))throw Error('Neplatný nebo duplicitní tým.');if(t){if(g!==t.group&&d.matches.length)throw Error('Před změnou skupiny zruš rozpis.');Object.assign(n.teams.find(x=>x.id===editId),{name:v,group:g});}else{if(d.matches.length||n.teams.length>=12)throw Error('Zruš rozpis nebo zkontroluj limit 12 týmů.');n.teams.push({id:crypto.randomUUID(),name:v,group:g,players:[]});}await save(n);teams();});}
function players(editId=null){const old=d.teams.find(t=>t.players.some(p=>p.id===editId)),p=old?.players.find(p=>p.id===editId);$('view').innerHTML=`<h2>Soupisky</h2><form id="f"><label>Tým <select id="team">${opts(d.teams.map(t=>[t.id,t.name]),old?.id)}</select></label><label>Jméno <input id="name" required value="${esc(p?.name)}"></label><label>Číslo <input id="number" type="number" min="0" value="${esc(p?.number)}"></label><label>Pozice <select id="pos">${opts([['P','Hráč'],['G','Brankář']],p?.position||'P')}</select></label><button>${p?'Uložit změny':'Přidat'}</button>${p?'<button type="button" id="cancel">Zrušit</button>':''}</form>${d.teams.map(t=>`<article><b>${esc(t.name)}</b>${t.players.map(p=>`<p>${esc(p.number)} ${esc(p.name)} (${p.position==='G'?'Brankář':'Hráč'}) <button data-edit="${esc(p.id)}">Upravit</button> <button data-delete="${esc(p.id)}">Odstranit</button></p>`).join('')}</article>`).join('')}`;if(p)$('cancel').onclick=()=>players();$('view').querySelectorAll('[data-edit]').forEach(b=>b.onclick=run(()=>players(b.dataset.edit)));$('view').querySelectorAll('[data-delete]').forEach(b=>b.onclick=run(async()=>{const id=b.dataset.delete;if(usedPlayer(id))throw Error('Hráč je evidován v odehraném zápase. Nelze odstranit.');if(!confirm('Odstranit hráče ze soupisky?'))return;const n=structuredClone(d);for(const t of n.teams)t.players=t.players.filter(p=>p.id!==id);await save(n);players();}));$('f').onsubmit=run(async()=>{const n=structuredClone(d),t=n.teams.find(t=>t.id===$('team').value),v=$('name').value.trim(),pos=$('pos').value;if(!t||!v)throw Error('Vyber tým a jméno.');if(p&&usedPlayer(p.id)&&(t.id!==old.id||pos!==p.position))throw Error('Po evidenci v zápase nelze měnit tým ani pozici.');const entry={id:p?.id||crypto.randomUUID(),name:v,number:$('number').value,position:pos};if(p&&t.id===old.id){Object.assign(t.players.find(x=>x.id===p.id),entry);}else{if(p)n.teams.find(x=>x.id===old.id).players=n.teams.find(x=>x.id===old.id).players.filter(x=>x.id!==p.id);t.players.push(entry);}await save(n);players();});}
function localTime(v){const x=new Date(v);return new Date(+x-x.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function schedule(){const editable=!d.matches.some(m=>m.result);$('view').innerHTML=`<h2>Generátor rozpisu</h2><p>8–12 týmů ve dvou rovnoměrných skupinách.</p><form id="f"><label>Začátek (místní čas ČR) <input id="start" type="datetime-local" required value="${d.matches.length?localTime(d.matches[0].time):eventInfo.date+'T'+(eventInfo.time||'')}"></label><label>Skupiny (min) <input id="gm" type="number" min="1" value="12" required></label><label>Play-off (min) <input id="pm" type="number" min="1" value="12" required></label><label>Finále (min) <input id="fm" type="number" min="1" value="12" required></label><label>Pauza (min) <input id="pause" type="number" min="0" value="3" required></label><button ${editable?'':'disabled'}>Vygenerovat</button></form><p>${d.matches.length} zápasů</p><button id="clear" ${editable?'':'disabled'}>Zrušit rozpis před zahájením</button>${d.matches.map((m,i)=>`<article><b>${esc(m.phase)} · ${name(m.home)} – ${name(m.away)}</b><label>Čas <input type="datetime-local" id="time${i}" value="${localTime(m.time)}" ${m.result?'disabled':''}></label><label>Délka <input type="number" min="1" id="dur${i}" value="${m.duration??12}" ${m.result?'disabled':''}></label><label>Pauza po zápase <input type="number" min="0" id="gap${i}" value="${m.breakAfter??3}"></label><button data-time="${i}" ${m.result?'disabled':''}>Uložit čas a posunout další</button> ${editable&&i>0&&isGroup(m)&&isGroup(d.matches[i-1])?`<button data-up="${i}">↑ Posunout výše</button>`:''}</article>`).join('')}`;
$('f').onsubmit=run(async()=>{if(d.matches.length&&!confirm('Nahradit dosavadní rozpis?'))return;const n=structuredClone(d);generate(n,$('start').value,+$('gm').value,+$('pm').value,+$('pause').value,+$('fm').value);await save(n);schedule();});$('clear').onclick=run(async()=>{if(!editable||!confirm('Zrušit rozpis?'))return;const n=structuredClone(d);n.matches=[];n.locked=false;await save(n);schedule();});
function reflow(n,i){for(let j=i+1;j<n.matches.length;j++){const prev=n.matches[j-1],m=n.matches[j];if(m.result)throw Error('Nelze posunout již odehraný zápas.');m.time=new Date(+new Date(prev.time)+((prev.duration??12)+(prev.breakAfter??3))*60000).toISOString();}}
$('view').querySelectorAll('[data-time]').forEach(b=>b.onclick=run(async()=>{const i=+b.dataset.time,n=structuredClone(d),m=n.matches[i],time=new Date($('time'+i).value),duration=+$('dur'+i).value,breakAfter=+$('gap'+i).value;if(!Number.isFinite(+time)||!Number.isInteger(duration)||duration<1||!Number.isInteger(breakAfter)||breakAfter<0)throw Error('Neplatný čas nebo délka.');const prev=n.matches[i-1];if(prev&&+time<+new Date(prev.time)+((prev.duration??12)+(prev.breakAfter??3))*60000)throw Error('Zápas se překrývá s předchozím.');Object.assign(m,{time:time.toISOString(),duration,breakAfter});reflow(n,i);await save(n);schedule();}));$('view').querySelectorAll('[data-up]').forEach(b=>b.onclick=run(async()=>{const i=+b.dataset.up,n=structuredClone(d),time=n.matches[i-1].time;[n.matches[i-1],n.matches[i]]=[n.matches[i],n.matches[i-1]];n.matches[i-1].time=time;reflow(n,i-1);await save(n);schedule();}));}
function matches(){ $('view').innerHTML=`<h2>Zápasy</h2><button id="seed" ${d.locked?'disabled':''}>Potvrdit skupiny a nasadit play-off</button>${d.matches.map(m=>`<article><small>${m.phase} · ${new Date(m.time).toLocaleString('cs-CZ')}</small><p>${name(m.home)} – ${name(m.away)} ${m.result?`${m.result.h}:${m.result.a}`:''}</p>${m.home&&m.away?`<button data-id="${m.id}">${m.result?'Opravit':'Zadat výsledek'}</button>`:''}</article>`).join('')}`;$('seed').onclick=run(async()=>{const n=structuredClone(d);seed(n);await save(n);matches();});$('view').querySelectorAll('[data-id]').forEach(b=>b.onclick=run(()=>edit(b.dataset.id)));}
function edit(id) {
  const match = d.matches.find(m => m.id === id);
  const group = isGroup(match);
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
        if (!confirm('Přepočítat nasazení play-off?')) return;
        seed(n);
      }
      const before = n.matches.filter(m => m.result).length;
      advance(n);
      if (n.matches.filter(m => m.result).length < before &&
          !confirm('Změna vítěze smaže navazující výsledky. Pokračovat?')) return;
    }
    await save(n);
    matches();
  });
}
run(init)();
});

// Zápis zápasu se sestavami. Změny až do uložení zůstávají ve formuláři.
function resultEditor(container, match, teams, lockedScore, back, saveResult) {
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
    const t = team(side), entry = old?.[side];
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
            aria-label="Góly – ${label}" value="${esc(checked ? entry.goals?.[p.id] ?? 0 : 0)}" required>
          <button type="button" id="${prefix}-plus" aria-label="Přidat gól – ${label}">+</button>
        </div></div>`;
    }).join('');
    return `<article class="le-team">
      <h3>${esc(t.name)}</h3>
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
    <div class="le-score">${scoreField('h','Skóre domácích')}${scoreField('a','Skóre hostů')}</div>
    ${group ? '' : `<details ${old && old.h === old.a ? 'open' : ''}><summary>Nájezdy při remíze</summary>
      <div class="le-score">${scoreField('sh','Nájezdy domácích')}${scoreField('sa','Nájezdy hostů')}</div></details>`}
    <h3>Sestavy</h3>
    <p>Zaškrtni hráče, kteří nastoupili. U hráčů bez gólu ponech 0. Vybraný brankář se započítá automaticky.</p>
    ${old && sides.some(s => !Array.isArray(old[s]?.lineup)) ? '<p class="le-note">Starší zápis počítal s celou soupiskou. Před uložením můžeš výběr upravit.</p>' : ''}
    <div class="le-columns">${sides.map(card).join('')}</div>
    <div class="le-actions">
      <p id="le-error" role="alert" class="le-warning"></p>
      <button id="le-save" type="submit">Uložit výsledek</button>
    </div>
  </form>`;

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

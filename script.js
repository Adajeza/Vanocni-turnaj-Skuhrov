// Florbal Skuhrov V2.5 – veřejná stránka jednoho turnaje
boot(async () => {
  if (!eventInfo || !new URLSearchParams(location.search).get('id')) {
    location.replace('index.html');
    return;
  }
  const $ = id => document.getElementById(id);
  document.title = $('title').textContent = eventInfo.title;
  $('event-admin').href = 'tournament-admin.html?v=250&id=' + encodeURIComponent(eventId);
  document.body.classList.add(eventInfo.theme);
  document.querySelector('.hero-sub').textContent = 'Florbal Skuhrov · Oficiální výsledkový servis';
  document.querySelector('.hero-kicker').textContent = eventInfo.theme === 'summer'
    ? '☀ FLORBAL • SKUHROV ☀' : '❄ FLORBAL • SKUHROV ❄';

  let d = eventBlank(eventInfo);
  let tab = 'Tabulky';
  const team = id => d.teams.find(t => t.id === id);
  const name = id => esc(team(id)?.name || 'Bude určeno');
  const stages = {
    Q1: 'Čtvrtfinále 1', Q2: 'Čtvrtfinále 2', Q3: 'Čtvrtfinále 3', Q4: 'Čtvrtfinále 4',
    S1: 'Semifinále 1', S2: 'Semifinále 2', B: 'O 3. místo', F: 'Finále'
  };
  const slots = {
    Q1: ['1. ze skupiny A', '4. ze skupiny B'], Q2: ['2. ze skupiny B', '3. ze skupiny A'],
    Q3: ['1. ze skupiny B', '4. ze skupiny A'], Q4: ['2. ze skupiny A', '3. ze skupiny B'],
    S1: ['Vítěz ČF 1', 'Vítěz ČF 2'], S2: ['Vítěz ČF 3', 'Vítěz ČF 4'],
    F: ['Vítěz SF 1', 'Vítěz SF 2'], B: ['Poražený SF 1', 'Poražený SF 2']
  };
  const phase = m => isGroup(m) ? 'Skupina ' + esc(m.phase) : esc(stages[m.id] || m.phase);
  const sideName = (m, side) => m[side+'Vacant'] ? 'Volný los' : m[side] ? name(m[side]) :
    esc(slots[m.id]?.[side === 'home' ? 0 : 1] || 'Bude určeno');
  const dateFormat = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
  const kickOff = m => Number.isFinite(Date.parse(m?.time))
    ? dateFormat.format(new Date(m.time)) : 'Čas bude upřesněn';
  function score(m) {
    const s=scoreInfo(m);
    return s ? s.h+':'+s.a : '–';
  }
  function shootout(m) {
    if (scoreInfo(m)?.sn) return 'po nájezdech';
    if (m?.result && !isGroup(m) && m.result.h===m.result.a) return 'Nájezdy zatím bez výsledku';
    return '';
  }
  const trigger = m => `type="button" ${scoreInfo(m)?.sn ? `title="${esc(scoreInfo(m).text)}"` : ''} aria-haspopup="dialog" aria-controls="match-detail" data-match-id="${esc(m.id)}"`;
  const detailLink = '<span class="md-link">Detail <span aria-hidden="true">›</span></span>';

  function match(m) {
    const sn = shootout(m) || byeText(m);
    return `<button ${trigger(m)} class="md-row${sn ? ' md-has-sn' : ''}">
      <span class="md-meta"><b>${phase(m)}</b>${bye(m)?'':' · '+kickOff(m)}</span>
      <span class="md-pair"><span>${sideName(m, 'home')}</span>
        <strong>${score(m)}</strong><span>${sideName(m, 'away')}</span></span>
      ${sn ? `<span class="md-penalties">${sn}</span>` : ''}
      ${detailLink}
    </button>`;
  }

  function nextCard() {
    const m = d.matches.filter(m => !m.result && m.home && m.away && Number.isFinite(Date.parse(m.time)))
      .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))[0];
    return m ? `<button ${trigger(m)} class="next-card">
      <small>NEJBLIŽŠÍ NEDOHRANÝ ZÁPAS · ${phase(m)}</small>
      <strong>${name(m.home)} — ${name(m.away)}</strong>
      <span>${kickOff(m)}</span>${detailLink}</button>` : '';
  }

  function playoff() {
    const get = id => d.matches.find(m => m.id === id);
    function tile(id) {
      const m = get(id), r = scoreInfo(m), win = winner(m);
      const sides = ['home', 'away'].map((side, i) =>
        `<span class="po-side ${win && win === m[side] ? 'po-win' : ''}">
          <span>${m ? sideName(m, side) : slots[id][i]}</span><strong>${r ? esc(i ? r.a : r.h) : '–'}</strong>
        </span>`).join('');
      const body = `<span class="po-label">${stages[id]}${m ? detailLink : ''}</span>${sides}
        <span class="po-note">${r?.sn ? r.text : byeText(m) || shootout(m) || kickOff(m)}</span>`;
      return m ? `<button ${trigger(m)} class="po-tile po-${id}">${body}</button>`
        : `<article class="po-tile po-${id}">${body}</article>`;
    }
    const champion = d.locked && winner(get('F'));
    const out = d.teams.filter(t=>withdrawn(d,t.id));
    return `<div class="po-wrap"><h2>Play-off</h2>
      <p class="po-intro">${d.locked ? 'Vyřazovací část turnaje' : 'Pavouk průběžně ukazuje jistá místa. Nasazení po skupinách potvrdí pořadatel.'}</p>
      ${out.length?`<p class="po-out">Mimo play-off · ${out.map(t=>esc(t.name)).join(', ')}<br>Pořadí pro nasazení se počítá bez těchto týmů.</p>`:''}
      ${champion ? `<div class="po-champion">🏆 Vítěz turnaje: ${name(champion)}</div>` : ''}
      <div class="po-grid"><h3 class="po-h1">Čtvrtfinále</h3><h3 class="po-h2">Semifinále</h3><h3 class="po-h3">Finále</h3>
        ${['Q1','Q2','Q3','Q4','S1','S2','F'].map(tile).join('')}
        <div class="po-link po-l1"></div><div class="po-link po-l2"></div><div class="po-link po-l3"></div>
      </div><div class="po-bronze">${tile('B')}</div></div>`;
  }

  function playerName(player, fallback) {
    if (!player) return `<span class="md-muted">${fallback}</span>`;
    const number = player.number == null || player.number === '' ? '' :
      `<span class="md-number">#${esc(player.number)}</span>`;
    return `<span class="md-person">${number}<span>${esc(player.name || fallback)}</span></span>`;
  }

  function sideDetail(m, side, scorer) {
    const home = side === 'home';
    const entry = m.result[side];
    const players = (team(m[side])?.players || []).filter(p => playedIn(entry, p.id));
    const keeper = entry?.keeper == null ? null : players.find(p => p.id === entry.keeper);
    const goals = home ? m.result.h : m.result.a;
    const conceded = home ? m.result.a : m.result.h;
    // Statistika i detail respektují stejnou sestavu, včetně účastníků bez gólu.
    const recorded = new Map(Object.entries(entry?.goals || {})
      .filter(([id]) => playedIn(entry, id))
      .map(([id, n]) => [id, Number(n)])
      .filter(([, n]) => Number.isInteger(n) && n >= 0));
    const total = [...recorded.values()].reduce((sum, n) => sum + n, 0);
    const incomplete = total !== Number(goals);
    const goalsFor = p => {
      const regular = recorded.get(String(p.id)) ?? (incomplete ? null : 0);
      return regular === null ? null : regular + Number(p === scorer);
    };
    const playerWithNote = (p, fallback) => p && p === scorer
      ? `<span>${playerName(p, fallback)}<small class="md-decider">Včetně rozhodujícího nájezdu</small></span>`
      : playerName(p, fallback);
    const lineup = players.filter(p => p !== keeper).map(player => ({player, n: goalsFor(player)}));
    for (const [id, n] of recorded) {
      if (n > 0 && !players.some(p => String(p.id) === id)) lineup.push({player: null, n});
    }
    lineup.sort((a, b) => (b.n ?? -1) - (a.n ?? -1)
      || (a.player?.name || '').localeCompare(b.player?.name || '', 'cs'));
    const count = n => `<strong class="md-count${n ? '' : ' md-quiet'}"
      aria-label="Vstřelené góly: ${n ?? 'neuvedeno'}">${n ?? '–'}</strong>`;
    const list = lineup.map(({player,n}) =>
      `<li>${playerWithNote(player, 'Neznámý střelec')}${count(n)}</li>`).join('');
    return `<section class="md-team">
      <h3>${sideName(m, side)}</h3>
      <h4>Hráči <span>Góly</span></h4>
      ${list ? `<ul>${list}</ul>` : '<p class="md-muted">Hráči neuvedeni</p>'}
      ${incomplete ? '<p class="md-muted">Zápis střelců neodpovídá skóre.</p>' : ''}
      <div class="md-keeper"><h4>Brankář ${keeper ? '<span>Góly</span>' : ''}</h4>
        <div class="md-keeper-row">${playerWithNote(keeper, 'Brankář neuveden')}${keeper ? count(goalsFor(keeper)) : ''}</div>
        ${keeper ? `<p class="md-muted">Obdržené góly <b>${esc(conceded)}</b></p>` : ''}
      </div></section>`;
  }

  function matchDetail(m) {
    const sn = shootout(m), win = winner(m);
    const scorer = shootoutPlayer(m, d.teams);
    const duration = Number.isFinite(m.duration) && m.duration > 0 ? ' · ' + m.duration + ' min' : '';
    return `<div class="md-board">
      <p class="md-stage">${phase(m)}</p>
      <p class="md-time">${bye(m)?byeText(m):kickOff(m)+duration}</p>
      <div class="md-pair" id="detail-score"><span>${sideName(m,'home')}</span>
        <strong>${m.result ? score(m) : bye(m) ? '–' : 'vs'}</strong><span>${sideName(m,'away')}</span></div>
      ${sn ? `<p class="md-sn">${sn}${win ? `<br>Po základní době ${esc(m.result.h)}:${esc(m.result.a)} · Nájezdy ${esc(m.result.sh)}:${esc(m.result.sa)}<br>Vítěz · ${name(win)}` : ''}</p>` : ''}
      ${scorer ? `<p class="md-decider-name">Rozhodující nájezd · <b>${esc(scorer.name)}</b></p>` : ''}
    </div>
    ${bye(m) ? `<p class="md-wait">${win ? name(win)+' · '+byeText(m).toLowerCase() : byeText(m)}
        <span>Tento zápas se nehraje a nepočítá se do statistik.</span></p>` :
      m.result ? `<div class="md-teams">${sideDetail(m, 'home', scorer)}${sideDetail(m, 'away', scorer)}</div>`
      : `<p class="md-wait">${m.home && m.away ? 'Výsledek zatím není zapsaný.' : 'Týmy zatím nejsou určené.'}
        <span>Po zápase se tu zobrazí skóre, hráči s počtem gólů a brankáři.</span></p>`}`;
  }

  // Detail používá jen aktuální turnaj a stejné načtení dat jako výsledky.
  const dialog = $('match-detail');
  let selected = null, origin = null;
  const findMatch = id => d.matches.find(m => String(m.id) === id);
  document.querySelector('main').addEventListener('click', event => {
    const button = event.target.closest('button[data-match-id]');
    if (!button) return;
    const m = findMatch(button.dataset.matchId);
    if (!m) return;
    selected = String(m.id);
    origin = button.closest('#next-match') ? $('next-match') : $('view');
    $('detail-content').innerHTML = matchDetail(m);
    dialog.showModal();
    dialog.scrollTop = 0;
    document.documentElement.classList.add('md-open');
  });
  $('detail-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
      dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    document.documentElement.classList.remove('md-open');
    const back = Array.from(origin?.querySelectorAll('button[data-match-id]') || []).find(b => b.dataset.matchId === selected);
    (back || $('nav').querySelector('[aria-pressed="true"]'))?.focus({preventScroll:true});
    $('detail-content').replaceChildren();
    selected = origin = null;
  });

  function clock() {
    const times = d.matches.map(m => Date.parse(m.time)).filter(Number.isFinite);
    const start = times.length ? Math.min(...times) : Date.parse(eventInfo.date + 'T' + (eventInfo.time || '00:00') + ':00');
    if (!times.length && !eventInfo.time) {
      $('event-date').textContent = eventDate(eventInfo);
      $('countdown').textContent = 'Čas začátku bude upřesněn';
      return;
    }
    $('event-date').textContent = new Date(start).toLocaleString('cs-CZ', {
      timeZone:'Europe/Prague',weekday:'long',day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'
    });
    const sec = Math.ceil((start - Date.now()) / 1000);
    $('countdown').textContent = sec <= 0
      ? d.matches.length && d.matches.every(resolved) ? 'Turnaj ukončen' : 'Turnajový den'
      : `Do začátku: ${Math.floor(sec/86400)} d · ${Math.floor(sec/3600)%24} h · ${Math.floor(sec/60)%60} min · ${sec%60} s`;
  }

  const table = (heads, rows) => `<div class="scroll"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const playerLabel = p => `<span class="stat-name">${esc(p.name)}</span><small class="stat-team">${esc(p.team)}</small>`;
  const row = (cells, cls='') => `<tr class="${cls}">${cells.map(x => `<td>${x}</td>`).join('')}</tr>`;
  function groupTable(g) {
    let places=0;
    const rows=standings(d,g).map((t,i)=>{
      const out=withdrawn(d,t.id);
      if(!out) places++;
      const qualifies=!out && places<=4;
      const label=out?'<small class="out-tag">Odstoupil z play-off</small>':'';
      return row([i+1,name(t.id)+label,t.z,t.v,t.r,t.p,`${esc(t.gf)}:${esc(t.ga)}`,t.b],qualifies?'qual':'');
    });
    return `<h2>Skupina ${g}</h2>`+table(['#','Tým','Z','V','R','P','Skóre','B'],rows);
  }
  function ranking(keepers) {
    const people=leaderboard(statistics(d),keepers);
    const help=keepers ? 'Nižší průměr obdržených gólů je lepší. Při shodě rozhoduje více odchytaných zápasů.'
      : 'Při stejném počtu gólů je výš hráč s méně zápasy.';
    const heads=keepers ? ['#','Brankář / tým','Z','OG','Průměr'] : ['#','Hráč / tým','Z','Góly'];
    return `<h2>${keepers?'Brankáři':'Střelci'}</h2><p class="rank-help">${help} Při úplné shodě je místo dělené.</p>`+
      table(heads,people.map(p=>{
        const values=keepers ? [p.z,p.ga,goalieAverage(p)] : [p.played,p.g];
        const medal=['🥇','🥈','🥉'][p.rank-1]||'';
        return row([`<span class="rank">${p.rank}. <span aria-hidden="true">${medal}</span></span>`,playerLabel(p),...values],
          p.rank<=3?'medal-'+(p.rank-1):'');
      }));
  }
  function content() {
    if (tab==='Tabulky') return ['A','B'].map(groupTable).join('');
    if (tab==='Rozpis' || tab==='Výsledky')
      return d.matches.filter(m=>tab==='Rozpis'||m.result||(d.locked && resolved(m))).map(match).join('');
    if (tab==='Play-off') return playoff();
    if (tab==='Soupisky') return '<h2>Soupisky</h2>'+rosterCards(d);
    if (tab==='Střelci' || tab==='Brankáři') return ranking(tab==='Brankáři');
  }

  function render() {
    clock();
    $('next-match').innerHTML = nextCard();
    for (const b of $('nav').children) b.setAttribute('aria-pressed', String(b.textContent === tab));
    $('view').innerHTML = content() || '<p>Zatím nejsou žádná data.</p>';
    if (dialog.open) {
      const m = findMatch(selected);
      if (m) $('detail-content').innerHTML = matchDetail(m);
      else dialog.close();
    }
  }
  for (const t of ['Tabulky','Rozpis','Výsledky','Play-off','Soupisky','Střelci','Brankáři']) {
    const b = document.createElement('button');
    b.textContent = t;
    b.onclick = () => { tab = t; render(); };
    $('nav').append(b);
  }

  let refreshing = false, previous;
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      let next;
      if (db) {
        const {data,error} = await db.from(eventTable()).select('data').eq('id',eventRow()).single();
        if (error) throw error;
        next = data.data;
      } else next = loadEvent();
      $('status').textContent = db ? '' : 'Místní testovací režim – data nejsou online.';
      const stamp = JSON.stringify(next);
      if (stamp !== previous) {
        d = projectBracket(next);
        render();
        previous = stamp;
      }
    } catch (e) {
      $('status').textContent = 'Načtení selhalo: ' + e.message;
    } finally {
      refreshing = false;
    }
  }
  refresh();
  setInterval(refresh, 15000);
  setInterval(clock, 1000);
});

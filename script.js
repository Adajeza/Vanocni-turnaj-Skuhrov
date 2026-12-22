// Florbal Skuhrov V2.2 – veřejná stránka jednoho turnaje
boot(async () => {
  if (!eventInfo || !new URLSearchParams(location.search).get('id')) {
    location.replace('index.html');
    return;
  }
  const $ = id => document.getElementById(id);
  document.title = $('title').textContent = eventInfo.title;
  $('event-admin').href = 'tournament-admin.html?v=220&id=' + encodeURIComponent(eventId);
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
  const sideName = (m, side) => m[side] ? name(m[side]) :
    esc(slots[m.id]?.[side === 'home' ? 0 : 1] || 'Bude určeno');
  const dateFormat = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague', day: 'numeric', month: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
  const kickOff = m => Number.isFinite(Date.parse(m?.time))
    ? dateFormat.format(new Date(m.time)) : 'Čas bude upřesněn';
  const score = m => m.result ? esc(m.result.h) + ':' + esc(m.result.a) : '–';
  // B je také ID utkání o bronz. O skupině rozhoduje společná funkce z logic.js.
  const decidedByShootout = r => Number.isInteger(r.sh) && Number.isInteger(r.sa)
    && r.sh >= 0 && r.sa >= 0 && r.sh !== r.sa;
  function shootout(m) {
    const r = m?.result;
    if (!r || isGroup(m) || r.h !== r.a) return '';
    return decidedByShootout(r)
      ? 'Nájezdy ' + r.sh + ':' + r.sa : 'Nájezdy zatím bez výsledku';
  }
  function wonBy(m) {
    const r = m?.result;
    if (!r || !m.home || !m.away) return null;
    if (r.h === r.a && (isGroup(m) || !decidedByShootout(r))) return null;
    return winner(m);
  }
  const trigger = m => `type="button" aria-haspopup="dialog" aria-controls="match-detail" data-match-id="${esc(m.id)}"`;
  const detailLink = '<span class="md-link">Detail <span aria-hidden="true">›</span></span>';

  function match(m) {
    const sn = shootout(m);
    return `<button ${trigger(m)} class="md-row${sn ? ' md-has-sn' : ''}">
      <span class="md-meta"><b>${phase(m)}</b> · ${kickOff(m)}</span>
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
      const m = get(id), r = m?.result, win = wonBy(m);
      const sides = ['home', 'away'].map((side, i) =>
        `<span class="po-side ${win && win === m[side] ? 'po-win' : ''}">
          <span>${m ? sideName(m, side) : slots[id][i]}</span><strong>${r ? esc(i ? r.a : r.h) : '–'}</strong>
        </span>`).join('');
      const body = `<span class="po-label">${stages[id]}${m ? detailLink : ''}</span>${sides}
        <span class="po-note">${shootout(m) || kickOff(m)}</span>`;
      return m ? `<button ${trigger(m)} class="po-tile po-${id}">${body}</button>`
        : `<article class="po-tile po-${id}">${body}</article>`;
    }
    const champion = wonBy(get('F'));
    return `<div class="po-wrap"><h2>Play-off</h2>
      <p class="po-intro">${d.locked ? 'Vyřazovací část turnaje' : 'Postupující týmy budou doplněny po skončení skupin.'}</p>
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

  function sideDetail(m, side) {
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
    const goalsFor = p => recorded.get(String(p.id)) ?? (incomplete ? null : 0);
    const lineup = players.filter(p => p !== keeper).map(player => ({player, n: goalsFor(player)}));
    for (const [id, n] of recorded) {
      if (n > 0 && !players.some(p => String(p.id) === id)) lineup.push({player: null, n});
    }
    lineup.sort((a, b) => (b.n ?? -1) - (a.n ?? -1)
      || (a.player?.name || '').localeCompare(b.player?.name || '', 'cs'));
    const count = n => `<strong class="md-count${n ? '' : ' md-quiet'}"
      aria-label="Vstřelené góly: ${n ?? 'neuvedeno'}">${n ?? '–'}</strong>`;
    const list = lineup.map(({player,n}) =>
      `<li>${playerName(player, 'Neznámý střelec')}${count(n)}</li>`).join('');
    return `<section class="md-team">
      <h3>${sideName(m, side)}</h3>
      <h4>Hráči <span>Góly</span></h4>
      ${list ? `<ul>${list}</ul>` : '<p class="md-muted">Hráči neuvedeni</p>'}
      ${incomplete ? '<p class="md-muted">Zápis střelců neodpovídá skóre.</p>' : ''}
      <div class="md-keeper"><h4>Brankář ${keeper ? '<span>Góly</span>' : ''}</h4>
        <div class="md-keeper-row">${playerName(keeper, 'Brankář neuveden')}${keeper ? count(goalsFor(keeper)) : ''}</div>
        ${keeper ? `<p class="md-muted">Obdržené góly <b>${esc(conceded)}</b></p>` : ''}
      </div></section>`;
  }

  function matchDetail(m) {
    const sn = shootout(m), win = wonBy(m);
    const duration = Number.isFinite(m.duration) && m.duration > 0 ? ' · ' + m.duration + ' min' : '';
    return `<div class="md-board">
      <p class="md-stage">${phase(m)}</p>
      <p class="md-time">${kickOff(m)}${duration}</p>
      <div class="md-pair" id="detail-score"><span>${sideName(m,'home')}</span>
        <strong>${m.result ? score(m) : 'vs'}</strong><span>${sideName(m,'away')}</span></div>
      ${sn ? `<p class="md-sn">${sn}${win ? ' · Vítěz: ' + name(win) : ''}</p>` : ''}
    </div>
    ${m.result ? `<div class="md-teams">${sideDetail(m, 'home')}${sideDetail(m, 'away')}</div>`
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
      ? d.matches.length && d.matches.every(m => m.result) ? 'Turnaj ukončen' : 'Turnajový den'
      : `Do začátku: ${Math.floor(sec/86400)} d · ${Math.floor(sec/3600)%24} h · ${Math.floor(sec/60)%60} min · ${sec%60} s`;
  }

  const table = (heads, rows) => `<div class="scroll"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const playerLabel = p => `<span class="stat-name">${esc(p.name)}</span><small class="stat-team">${esc(p.team)}</small>`;
  const medal = i => ['🥇','🥈','🥉'][i] || i+1;
  const row = (cells, cls='') => `<tr class="${cls}">${cells.map(x => `<td>${x}</td>`).join('')}</tr>`;
  function content() {
    if (tab === 'Tabulky') return ['A','B'].map(g => `<h2>Skupina ${g}</h2>` +
      table(['#','Tým','Z','V','R','P','Skóre','B'], standings(d,g).map((t,i) =>
        row([i+1,name(t.id),t.z,t.v,t.r,t.p,`${t.gf}:${t.ga}`,t.b], i<4?'qual':'')))).join('');
    if (tab === 'Rozpis' || tab === 'Výsledky')
      return d.matches.filter(m => tab === 'Rozpis' || m.result).map(match).join('');
    if (tab === 'Play-off') return playoff();
    const stats = statistics(d);
    if (tab === 'Soupisky') return d.teams.map(t => `<article><h3>${esc(t.name)}</h3>${t.players.map(p =>
      `<p>${esc(p.number)} ${esc(p.name)} ${p.position === 'G' ? '(B)' : ''} · Z: ${stats.find(x=>x.id===p.id)?.played||0}</p>`).join('')}</article>`).join('');
    if (tab === 'Střelci') return table(['#','Hráč / tým','Z','Góly'], stats.filter(p=>p.played>0)
      .sort((a,b)=>b.g-a.g).map((p,i)=>row([medal(i),playerLabel(p),p.played,p.g],i<3?'medal-'+i:'')));
    if (tab === 'Brankáři') return table(['#','Brankář / tým','Z','OG','Průměr'], stats.filter(p=>p.position==='G'&&p.z)
      .sort((a,b)=>a.ga/a.z-b.ga/b.z).map((p,i)=>row([medal(i),playerLabel(p),p.z,p.ga,(p.ga/p.z).toFixed(2).replace('.',',')],i<3?'medal-'+i:'')));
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
        d = next;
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

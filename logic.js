const isGroup=m=>m.id!=='B'&&['A','B'].includes(m.phase);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const blank=()=>({edition:11,year:2026,teams:[],matches:[],locked:false});
function generate(d,start,groupMin,playMin,pause,finalMin=playMin){if(d.matches.some(m=>m.result))throw Error('Rozpis nelze přegenerovat po zahájení.');const groups=['A','B'].map(g=>d.teams.filter(t=>t.group===g).map(t=>t.id));if(d.teams.length<8||d.teams.length>12||Math.abs(groups[0].length-groups[1].length)>1)throw Error('Rozděl 8–12 týmů rovnoměrně.');const queues=groups.map((ids,i)=>{const a=[...ids];if(a.length%2)a.push(null);const out=[];for(let r=0;r<a.length-1;r++){for(let j=0;j<a.length/2;j++)if(a[j]&&a[a.length-1-j])out.push({phase:['A','B'][i],home:a[j],away:a[a.length-1-j]});a.splice(1,0,a.pop());}return out;});let time=new Date(start);if(!Number.isFinite(+time))throw Error('Neplatný začátek.');const out=[];function add(m,min){out.push({...m,id:m.id||crypto.randomUUID(),time:time.toISOString(),result:null,duration:min,breakAfter:pause});time=new Date(+time+(min+pause)*60000);}while(queues.some(q=>q.length)){for(const q of queues)if(q.length){const last=out.slice(-3);const rank=m=>last.reduce((v,x,i)=>v+([x.home,x.away].some(id=>id===m.home||id===m.away)?(i+1)**2:0),0);let best=0;for(let i=1;i<q.length;i++)if(rank(q[i])<rank(q[best]))best=i;add(q.splice(best,1)[0],groupMin);}}for(const id of ['Q1','Q2','Q3','Q4','S1','S2','B','F'])add({id,phase:id,home:null,away:null},id==='F'?finalMin:playMin);d.matches=out;d.locked=false;delete d.live;delete d.bestPlayer;delete d.withdrawn;delete d.tieOrder;}
// V2.6. Pořadí je společné pro tabulky, předběžnou projekci a potvrzené nasazení.
const withdrawn = (d,id) => !!d.withdrawn?.includes(id);
const playoffStarted = d => d.matches.some(m => !isGroup(m) && m.result);
const groupGames = (d,g) => d.matches.filter(m => isGroup(m) && m.phase===g);
const points = (x,y) => x>y ? 3 : x===y ? 1 : 0;
const groupOrder = (a,b) => b.b-a.b || b.mini-a.mini || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf;
function standings(d,g) {
  const rows=d.teams.filter(t=>t.group===g).map(t=>({id:t.id,z:0,v:0,r:0,p:0,gf:0,ga:0,b:0,mini:0}));
  const byId=new Map(rows.map(t=>[t.id,t]));
  const games=groupGames(d,g).filter(m=>m.result && byId.has(m.home) && byId.has(m.away));
  for (const {home,away,result:{h,a}} of games) {
    for (const [t,x,y] of [[byId.get(home),h,a],[byId.get(away),a,h]]) {
      t.z++; t.gf+=x; t.ga+=y; t.v+=+(x>y); t.r+=+(x===y); t.p+=+(x<y); t.b+=points(x,y);
    }
  }
  for(const {home,away,result:{h,a}} of games) {
    const x=byId.get(home), y=byId.get(away);
    if(x.b===y.b) { x.mini+=points(h,a); y.mini+=points(a,h); }
  }
  const decision=d.tieOrder?.[g] || [];
  return rows.sort((a,b)=>groupOrder(a,b)||decision.indexOf(a.id)-decision.indexOf(b.id));
}
function groupReady(d,g) {
  const ids=d.teams.filter(t=>t.group===g).map(t=>t.id);
  const games=groupGames(d,g);
  const pairs=new Set(games.map(m=>[ids.indexOf(m.home),ids.indexOf(m.away)].sort().join(',')));
  return ids.length>=4 && ids.length<=6 && games.length===ids.length*(ids.length-1)/2 &&
    pairs.size===games.length && games.every(m=>m.home!==m.away && ids.includes(m.home) && ids.includes(m.away));
}
const groupsFinished=d=>['A','B'].every(g=>groupReady(d,g) && groupGames(d,g).every(m=>m.result));
function unresolved(d,g) {
  if(!groupReady(d,g) || groupGames(d,g).some(m=>!m.result)) return [];
  const order=d.tieOrder?.[g] || [];
  const rows=standings(d,g).filter(t=>!withdrawn(d,t.id));
  const sets=[];
  for(let i=0;i<rows.length && i<4;) {
    let end=i+1;
    while(end<rows.length && !groupOrder(rows[i],rows[end])) end++;
    const ids=rows.slice(i,end).map(t=>t.id);
    if(ids.length>1 && !ids.every(id=>order.includes(id))) sets.push({g,start:i,ids});
    i=end;
  }
  return sets;
}

// Skóre i góly v sestavě zůstávají po základní době. Střelec nájezdu se ukládá zvlášť.
function scoreInfo(m) {
  const r=m?.result;
  if(!r) return null;
  const sn=!isGroup(m) && r.h===r.a && Number.isInteger(r.sh) && Number.isInteger(r.sa)
    && r.sh>=0 && r.sa>=0 && r.sh!==r.sa;
  const h=Number(r.h)+Number(sn && r.sh>r.sa), a=Number(r.a)+Number(sn && r.sa>r.sh);
  return {h,a,sn,text:h+':'+a+(sn?' po nájezdech':'')};
}
function bye(m) {
  return !!m && !isGroup(m) && !m.result && !!(m.homeVacant || m.awayVacant);
}
const resolved=m=>!!m?.result || (bye(m) && !!(m.home || m.homeVacant) && !!(m.away || m.awayVacant));
function winner(m) {
  if(bye(m)) return m.home || m.away || null;
  const s=scoreInfo(m);
  return !s || s.h===s.a ? null : s.h>s.a ? m.home : m.away;
}
function byeText(m) {
  if(!bye(m)) return '';
  if(!winner(m)) return resolved(m) ? 'Zápas se nehraje' : 'Volný los';
  return ['B','F'].includes(m.id) ? 'Vítězství bez boje' : 'Postup bez boje';
}
function leaderboard(people,goalies=false) {
  // Porovnej zlomky bez zaokrouhlení. Abeceda jen usnadní orientaci na sdíleném místě.
  const compare=goalies ? (a,b)=>a.ga*b.z-b.ga*a.z || b.z-a.z
    : (a,b)=>b.g-a.g || a.played-b.played;
  const rows=people.filter(p=>goalies ? p.z>0 : p.played>0)
    .sort((a,b)=>compare(a,b) || a.name.localeCompare(b.name,'cs') || a.team.localeCompare(b.team,'cs'));
  let rank=0;
  return rows.map((p,i)=>{
    if(!i || compare(rows[i-1],p)) rank=i+1;
    return {...p,rank};
  });
}

// Vyzkoušíme všechny kombinace V/R/P, nikoli odhad maximálního počtu branek.
// Neznámé skóre má minimální základ 1:0, 0:0 nebo 0:1. Marže i počet
// gólů přičtených oběma soupeřům mohou růst bez omezení.
function certainSeeds(d,g) {
  const result=Array(4).fill(null);
  if(!groupReady(d,g)) return result;
  const rows=standings(d,g), n=rows.length;
  const all=rows.map((t,i)=>i), active=all.filter(i=>!withdrawn(d,rows[i].id));
  // false = jistě prázdné místo, null = zatím neznámý soupeř.
  for(let k=active.length;k<4;k++) result[k]=false;
  const zeros=()=>Array(n).fill(0);
  const pts=rows.map(t=>t.b), diff=rows.map(t=>t.gf-t.ga), goals=rows.map(t=>t.gf);
  const h2h=all.map(zeros), pending=[], left=zeros(), wins=zeros(), losses=zeros(), mini=zeros();
  const pair=all.map(zeros);
  for(const m of groupGames(d,g)) {
    const x=rows.findIndex(t=>t.id===m.home), y=rows.findIndex(t=>t.id===m.away);
    if(!m.result) {
      pending.push([x,y]); left[x]++; left[y]++; pair[x][y]=pair[y][x]=1;
    } else {
      const {h,a}=m.result; h2h[x][y]=points(h,a); h2h[y][x]=points(a,h);
    }
  }
  if(!pending.length) {
    const uncertain=new Set(unresolved(d,g).flatMap(t=>t.ids));
    active.slice(0,4).forEach((i,k)=>{if(!uncertain.has(rows[i].id)) result[k]=rows[i].id;});
    return result;
  }
  // Kandidát musí mít stejné jednoznačné pořadí při každém možném dohrání.
  const candidates=new Map(active.map(i=>[i,-1]));
  // Už na body jisté pozice nemusí procházet strom výsledků.
  for(const i of active) {
    const above=active.filter(j=>pts[j]>pts[i]+3*left[i]).length;
    const below=active.filter(j=>pts[i]>pts[j]+3*left[j]).length;
    if(above>=4 || above+below===active.length-1) {
      candidates.delete(i);
      if(above<4) result[above]=rows[i].id;
    }
  }
  if(!candidates.size) return result;
  function ahead(i,j) {
    if(pts[i]!==pts[j]) return pts[i]>pts[j];
    if(mini[i]!==mini[j]) return mini[i]>mini[j];
    // Jakákoli budoucí prohra i nebo výhra j umožňuje libovolně změnit rozdíl.
    if(losses[i] || wins[j]) return false;
    if(diff[i]!==diff[j]) return diff[i]>diff[j];
    // Při stejném rozdílu lze j přidat góly bez vlivu na i pouze v jiném duelu.
    return goals[i]>goals[j] && left[j]===pair[i][j];
  }
  // Výjimečně má dohraný tým jisté místo mezi dvěma soupeři, kteří si
  // při vyšší marži svého jediného rozhodnutého duelu přesně vymění strany.
  // Při rovnosti rozdílu musí mít oba jistě více vstřelených gólů než i.
  function swapPartner(i,j) {
    if(left[i] || wins[j]+losses[j]!==1) return -1;
    const k=active.find(k=>k!==i && k!==j && pair[j][k] && h2h[j][k]!==1);
    if(k===undefined || wins[k]+losses[k]!==1 || pts[k]!==pts[i] || mini[k]!==mini[i]) return -1;
    const [x,y]=wins[j]?[j,k]:[k,j];
    const change=diff[i]-diff[x];
    return change>0 && change===diff[y]-diff[i]+1 && goals[x]+change>goals[i] && goals[y]>goals[i] ? k : -1;
  }
  function inspect() {
    for(const i of active) {
      mini[i]=0;
      for(const j of all) if(pts[i]===pts[j]) mini[i]+=h2h[i][j];
    }
    for(const [i,old] of candidates) {
      let rank=0;
      for(const j of active) {
        if(i===j) continue;
        if(ahead(j,i)) rank++;
        else if(!ahead(i,j)) {
          const k=swapPartner(i,j);
          if(k<0) {rank=-1;break;}
          if(j<k) rank++;
        }
      }
      if(rank<0 || rank>=4 || (old>=0 && old!==rank)) candidates.delete(i);
      else candidates.set(i,rank);
    }
  }
  function apply(x,y,outcome,sign) {
    const h=+(outcome===1), a=+(outcome===-1);
    const u=sign*points(h,a), v=sign*points(a,h);
    pts[x]+=u; pts[y]+=v; h2h[x][y]+=u; h2h[y][x]+=v;
    goals[x]+=sign*h; goals[y]+=sign*a; diff[x]+=sign*outcome; diff[y]-=sign*outcome;
    wins[x]+=sign*h; wins[y]+=sign*a; losses[x]+=sign*a; losses[y]+=sign*h;
  }
  // Rychlé vyřazení nejistých pozic, typicky už po několika průchodech.
  for(const i of active) for(const sign of [1,-1]) {
    const sample=pending.map(([x,y])=>sign*((x===i)-(y===i)));
    pending.forEach(([x,y],k)=>apply(x,y,sample[k],1));
    inspect();
    if(!candidates.size) return result;
    pending.forEach(([x,y],k)=>apply(x,y,sample[k],-1));
  }
  function visit(k) {
    if(k===pending.length) return inspect();
    const [x,y]=pending[k];
    for(const value of [0,1,-1]) {
      apply(x,y,value,1); visit(k+1); apply(x,y,value,-1);
      if(!candidates.size) break;
    }
  }
  visit(0);
  for(const [i,k] of candidates) result[k]=rows[i].id;
  return result;
}

// Neznámý soupeř a volný los mají odlišný význam i v dalších kolech.
function setPair(m,h,a) {
  if(!m) return;
  if(m.home!==(h||null) || m.away!==(a||null)) m.result=null;
  m.home=h||null; m.away=a||null;
  m.homeVacant=h===false; m.awayVacant=a===false;
}
function advance(d) {
  const get=id=>d.matches.find(m=>m.id===id);
  function next(m,loser) {
    if(!m) return null;
    if(bye(m) && loser) return false;
    if(!resolved(m)) return null;
    const w=winner(m);
    if(!w) return bye(m) ? false : null;
    return loser ? (w===m.home?m.away:m.home) : w;
  }
  for(const [id,x,y,loser] of [['S1','Q1','Q2'],['S2','Q3','Q4'],['B','S1','S2',true],['F','S1','S2']]) {
    setPair(get(id),next(get(x),loser),next(get(y),loser));
  }
}
function fillBracket(d) {
  const a=certainSeeds(d,'A'),b=certainSeeds(d,'B');
  for(const [id,h,v] of [['Q1',a[0],b[3]],['Q2',b[1],a[2]],['Q3',b[0],a[3]],['Q4',a[1],b[2]]]) {
    setPair(d.matches.find(m=>m.id===id),h,v);
  }
  advance(d);
}
function projectBracket(d) {
  if(d.locked || playoffStarted(d) || !d.matches.length) return d;
  const copy={...d,matches:d.matches.map(m=>isGroup(m)?m:{...m})};
  fillBracket(copy);
  return copy;
}
function clearSeeding(d) {
  if(playoffStarted(d)) throw Error('Play-off už začalo. Nasazení nelze měnit.');
  d.locked=false;
  delete d.tieOrder;
  for(const m of d.matches) if(!isGroup(m)) setPair(m,null,null);
}
function setWithdrawal(d,id,out) {
  if(!d.teams.some(t=>t.id===id)) throw Error('Neznámý tým.');
  clearSeeding(d);
  const ids=new Set(d.withdrawn||[]);
  if(out) ids.add(id); else ids.delete(id);
  d.withdrawn=[...ids];
}
function seed(d,decisions=[]) {
  if(d.locked || playoffStarted(d)) throw Error('Nasazení už je potvrzené.');
  if(!groupsFinished(d)) throw Error('Nejdřív dokonči obě skupiny.');
  if(!['Q1','Q2','Q3','Q4','S1','S2','B','F'].every(id=>d.matches.some(m=>m.id===id)))
    throw Error('V rozpisu chybí zápasy play-off.');
  const ties=['A','B'].flatMap(g=>unresolved(d,g));
  const order={A:[],B:[]};
  ties.forEach(({g,ids},k)=>{
    const choice=decisions[k];
    if(!Array.isArray(choice) || choice.length!==ids.length || !ids.every(id=>choice.includes(id)))
      throw Error('Při úplné shodě vyber každý tým právě jednou.');
    order[g].push(...choice);
  });
  if(ties.length) d.tieOrder=order;
  fillBracket(d);
  d.locked=true;
}

// V2.2 – bez uložené sestavy se používá původní pravidlo celé soupisky.
function playedIn(entry, id) {
  return !!entry && (!Array.isArray(entry.lineup) || entry.keeper === id || entry.lineup.includes(id));
}

function shootoutSide(m) {
  if (!scoreInfo(m)?.sn) return null;
  return m.result.sh > m.result.sa ? 'home' : 'away';
}

// U starších zápisů střelec chybí. Jméno z aktuální soupisky dohledáme jen
// u nastoupivších hráčů vítěze a pouze při platném výsledku nájezdů.
function shootoutPlayer(m, teams) {
  const id = m?.result?.shootoutScorer;
  if (!id) return null;
  const side = shootoutSide(m);
  if (!side || !playedIn(m.result[side], id)) return null;
  const team = teams.find(t => t.id === m[side]);
  return team?.players.find(p => p.id === id) || null;
}

function statistics(d) {
  const people = d.teams.flatMap(t => t.players.map(p =>
    ({...p, team:t.name, teamId:t.id, played:0, z:0, g:0, ga:0})));
  for (const m of d.matches) {
    if (!m.result) continue;
    const scorer = shootoutPlayer(m, d.teams);
    for (const [side,opp] of [['home','a'],['away','h']]) {
      const entry = m.result[side];
      for (const p of people) {
        if (p.teamId !== m[side] || !playedIn(entry,p.id)) continue;
        p.played++;
        p.g += Number(entry.goals?.[p.id]) || 0;
        if (scorer && p.id === scorer.id && p.teamId === winner(m)) p.g++;
        if (p.id === entry.keeper) {
          p.z++;
          p.ga += Number(m.result[opp]) || 0;
        }
      }
    }
  }
  return people;
}
// Počítáme jen zápasy v brance, bez rozhodujícího nájezdu.
function goalieAverage(p) {
  return p.z > 0 ? (p.ga/p.z).toFixed(2).replace('.',',') : '–';
}

// Sdílená podoba soupisky pro veřejný přehled i správu hráčů.
function rosterCards(d,editable=false,links={},only=null) {
  const stats=statistics(d);
  const keeperInfo=p=>p.position==='G' || p.z>0
    ? ` <span class="keeper-tag">Brankář</span>
      <small class="roster-keeper"><span title="Průměr obdržených gólů na odchytaný zápas">Průměr <b>${goalieAverage(p)}</b></span>
        <span>Odchytáno <b>${p.z}</b></span></small>`
    : '';
  return '<div class="rosters">'+d.teams.filter(t=>!only||t.id===only).map(t=>{
    const players=stats.filter(p=>p.teamId===t.id).sort((a,b)=>{
      const jersey=p=>p.number==null || p.number==='' ? Infinity : Number(p.number);
      return jersey(a)-jersey(b) || a.name.localeCompare(b.name,'cs');
    });
    const body=players.map(p=>`<tr>
      <td><span class="kit-no">${p.number==null || p.number===''?'–':esc(p.number)}</span></td>
      <td>${links.player?links.player(p):esc(p.name)}${keeperInfo(p)}
        ${editable?`<div class="roster-tools"><button data-edit="${esc(p.id)}">Upravit</button>
          <button data-delete="${esc(p.id)}">Odstranit</button></div>`:''}</td>
      <td>${p.played}</td><td><strong>${p.g}</strong></td></tr>`).join('');
    return `<section class="roster"><div class="roster-title">
      <div><small>Skupina ${esc(t.group)}${withdrawn(d,t.id)?' · Odstoupil z play-off':''}</small>
      <h3>${links.team?links.team(t.id):esc(t.name)}</h3></div><b title="Počet hráčů">${players.length} <span>na soupisce</span></b></div>
      ${body?`<table aria-label="Soupiska týmu ${esc(t.name)}"><thead><tr>
        <th>Č.</th><th>Jméno</th><th>Zápasy</th><th>Góly</th></tr></thead><tbody>${body}</tbody></table>`:
        '<p class="roster-empty">Soupiska zatím není vyplněná.</p>'}
      </section>`;
  }).join('')+'</div>';
}


// V2.6. Odvozené údaje patří vždy do jediného turnaje.
function orderedGames(d) {
  const time = m => Number.isFinite(Date.parse(m.time)) ? Date.parse(m.time) : Infinity;
  return [...d.matches].sort((a,b)=>time(a)-time(b));
}
function previousLineups(d,match) {
  const out={};
  if(match.result) return out;
  const games=orderedGames(d), index=games.findIndex(m=>m.id===match.id);
  if(index<1) return out;
  for(const side of ['home','away']) {
    const t=d.teams.find(t=>t.id===match[side]);
    if(!t) continue;
    for(let i=index-1;i>=0;i--) {
      const m=games[i];
      if(!m.result || (m.home!==t.id && m.away!==t.id)) continue;
      const source=m.result[m.home===t.id?'home':'away'];
      if(source) {
        const lineup=t.players.filter(p=>playedIn(source,p.id)).map(p=>p.id);
        const keeper=t.players.find(p=>p.id===source.keeper && p.position==='G')?.id;
        if(lineup.length) out[side]={lineup,keeper:keeper||'',goals:{}};
      }
      break;
    }
  }
  return out;
}

function teamRecord(d,id) {
  const t={id,z:0,v:0,r:0,p:0,gf:0,ga:0};
  for(const m of d.matches) {
    if(!m.result || (m.home!==id && m.away!==id)) continue;
    const home=m.home===id, s=scoreInfo(m), gf=home?s.h:s.a, ga=home?s.a:s.h;
    t.z++; t.v+=+(gf>ga); t.r+=+(gf===ga); t.p+=+(gf<ga);
    t.gf+=gf; t.ga+=ga;
  }
  return t;
}
function playerGames(d,p) {
  const rows=[];
  for(const m of orderedGames(d)) {
    if(!m.result || ![m.home,m.away].includes(p.teamId)) continue;
    const home=m.home===p.teamId, entry=m.result[home?'home':'away'];
    if(!playedIn(entry,p.id)) continue;
    const sn=winner(m)===p.teamId && shootoutPlayer(m,d.teams)?.id===p.id;
    rows.push({m,opponent:home?m.away:m.home,sn,goals:(Number(entry.goals?.[p.id])||0)+Number(sn),
      conceded:entry.keeper===p.id?(home?m.result.a:m.result.h):null});
  }
  return rows;
}
function isPlayable(d,m) {
  return !!(m && m.home && m.away && !m.result && !bye(m) && (isGroup(m)||d.locked));
}
function setLive(d,mode) {
  if(!mode) {delete d.live;return;}
  if(mode==='pause') {d.live={pause:true};return;}
  const m=d.matches.find(m=>m.id===mode);
  if(!isPlayable(d,m)) throw Error('Tento zápas nelze označit jako rozehraný.');
  d.live={id:m.id,home:m.home,away:m.away};
}
function liveStatus(d,now=Date.now()) {
  const games=orderedGames(d).filter(m=>!m.result && !bye(m));
  const paused=!!d.live?.pause;
  const manual=games.find(m=>isPlayable(d,m) && d.live?.id===m.id &&
    d.live.home===m.home && d.live.away===m.away);
  const timed=m=>{
    const start=Date.parse(m.time);
    return isPlayable(d,m) && start<=now && now<start+Number(m.duration)*60000;
  };
  const current=paused?null:(manual || games.find(timed) || null);
  // Během řádné přestávky nepředstavujeme předchozí zápas bez zápisu jako následující.
  const queue=current ? games.slice(games.indexOf(current)+1) : paused ? games :
    games.filter(m=>!Number.isFinite(Date.parse(m.time)) || Date.parse(m.time)>=now);
  const next=queue.slice(0,2);
  return {current,next,paused:paused&&!!games.length,manual:!!manual};
}
const pragueClock = new Intl.DateTimeFormat('cs-CZ',{timeZone:'Europe/Prague',hour:'2-digit',minute:'2-digit'});
const gameTime=m=>Number.isFinite(Date.parse(m.time))?pragueClock.format(new Date(m.time)):'–';
function eventComplete(d) {
  return !!(d.locked && winner(d.matches.find(m=>m.id==='F')) &&
    d.matches.some(m=>m.id==='B') && d.matches.every(m=>resolved(m) &&
      (isGroup(m) || !m.result || !!winner(m))));
}
function loser(m) {
  const id=winner(m);
  return id && m.result ? (id===m.home?m.away:m.home) : null;
}
function mvpOptions(d) {
  return statistics(d).filter(p=>p.played>0)
    .sort((a,b)=>a.team.localeCompare(b.team,'cs')||a.name.localeCompare(b.name,'cs'));
}
function setBestPlayer(d,id) {
  if(!id) {delete d.bestPlayer;return;}
  if(!mvpOptions(d).some(p=>p.id===id)) throw Error('Vyber hráče, který v tomto turnaji nastoupil.');
  d.bestPlayer=id;
}
function cleanEventState(d) {
  if(d.live?.id && !liveStatus(d).manual) delete d.live;
  if(d.live?.pause && !d.matches.some(m=>!resolved(m))) delete d.live;
  if(d.bestPlayer && !mvpOptions(d).some(p=>p.id===d.bestPlayer)) delete d.bestPlayer;
}
// Umístění odvodíme z výsledků. Skupinová pravidla a nasazení zůstávají beze změny.
function finalPlaces(d) {
  if(!eventComplete(d)) return null;
  const get=id=>d.matches.find(m=>m.id===id);
  const placed=[], seen=new Set(), byId=new Map(d.teams.map(t=>[t.id,t]));
  const groupRows=['A','B'].flatMap(g=>standings(d,g));
  const stats=new Map(groupRows.map(r=>[r.id,r]));
  // Porovnání týmů z různých skupin pro 5.–8. místo a zvlášť pro nepostupující.
  const compare=(a,b)=>b.b-a.b || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf;
  function addRound(ids) {
    const rows=[...new Set(ids)].filter(id=>id && !seen.has(id) && !withdrawn(d,id) && stats.has(id))
      .map(id=>stats.get(id)).sort((a,b)=>compare(a,b) || byId.get(a.id).name.localeCompare(byId.get(b.id).name,'cs'));
    for(let i=0;i<rows.length;) {
      let j=i+1;
      while(j<rows.length && !compare(rows[i],rows[j])) j++;
      const start=placed.length+1, end=placed.length+j-i;
      for(const row of rows.slice(i,j)) {
        seen.add(row.id);
        placed.push({...row,start,end,label:start+'.'});
      }
      i=j;
    }
  }
  for(const key of ['F','B']) {
    addRound([winner(get(key))]);
    addRound([loser(get(key))]);
  }
  addRound(['Q1','Q2','Q3','Q4'].map(id=>loser(get(id))));
  addRound(groupRows.map(t=>t.id));
  for(const t of d.teams) if(withdrawn(d,t.id)) placed.push({id:t.id,label:'–',out:true});
  return placed;
}
function eventAwards(d) {
  if(!eventComplete(d)) return null;
  const players=statistics(d);
  return {
    scorer:leaderboard(players).filter(p=>p.rank===1 && p.g>0),
    keeper:leaderboard(players,true).filter(p=>p.rank===1),
    mvp:players.filter(p=>p.played && p.id===d.bestPlayer)
  };
}


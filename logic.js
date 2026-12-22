const isGroup=m=>m.id!=='B'&&['A','B'].includes(m.phase);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const blank=()=>({edition:11,year:2026,teams:[],matches:[],locked:false});
function standings(d,g){const ts=d.teams.filter(t=>t.group===g);function stats(ids){const s=Object.fromEntries(ids.map(id=>[id,{id,z:0,v:0,r:0,p:0,gf:0,ga:0,b:0}]));for(const m of d.matches.filter(m=>isGroup(m)&&m.phase===g&&m.result)){if(!s[m.home]||!s[m.away])continue;for(const [id,x,y] of [[m.home,m.result.h,m.result.a],[m.away,m.result.a,m.result.h]]){const t=s[id];t.z++;t.gf+=x;t.ga+=y;t.v+=+(x>y);t.r+=+(x===y);t.p+=+(x<y);t.b+=x>y?3:x===y?1:0;}}return s;}const s=stats(ts.map(t=>t.id));return Object.values(s).sort((a,b)=>{if(a.b!==b.b)return b.b-a.b;const mini=stats(Object.values(s).filter(t=>t.b===a.b).map(t=>t.id));return mini[b.id].b-mini[a.id].b||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.id.localeCompare(b.id);});}
function generate(d,start,groupMin,playMin,pause,finalMin=playMin){if(d.matches.some(m=>m.result))throw Error('Rozpis nelze přegenerovat po zahájení.');const groups=['A','B'].map(g=>d.teams.filter(t=>t.group===g).map(t=>t.id));if(d.teams.length<8||d.teams.length>12||Math.abs(groups[0].length-groups[1].length)>1)throw Error('Rozděl 8–12 týmů rovnoměrně.');const queues=groups.map((ids,i)=>{const a=[...ids];if(a.length%2)a.push(null);const out=[];for(let r=0;r<a.length-1;r++){for(let j=0;j<a.length/2;j++)if(a[j]&&a[a.length-1-j])out.push({phase:['A','B'][i],home:a[j],away:a[a.length-1-j]});a.splice(1,0,a.pop());}return out;});let time=new Date(start);if(!Number.isFinite(+time))throw Error('Neplatný začátek.');const out=[];function add(m,min){out.push({...m,id:m.id||crypto.randomUUID(),time:time.toISOString(),result:null,duration:min,breakAfter:pause});time=new Date(+time+(min+pause)*60000);}while(queues.some(q=>q.length)){for(const q of queues)if(q.length){const last=out.slice(-3);const rank=m=>last.reduce((v,x,i)=>v+([x.home,x.away].some(id=>id===m.home||id===m.away)?(i+1)**2:0),0);let best=0;for(let i=1;i<q.length;i++)if(rank(q[i])<rank(q[best]))best=i;add(q.splice(best,1)[0],groupMin);}}for(const id of ['Q1','Q2','Q3','Q4','S1','S2','B','F'])add({id,phase:id,home:null,away:null},id==='F'?finalMin:playMin);d.matches=out;d.locked=false;}
function seed(d){if(!d.matches.some(m=>m.phase==='A')||d.matches.filter(m=>isGroup(m)).some(m=>!m.result))throw Error('Nejdříve dokonči skupiny.');const a=standings(d,'A'),b=standings(d,'B');for(const rows of [a,b])for(let i=1;i<rows.length;i++){const x=rows[i-1],y=rows[i];if(x.b===y.b&&x.gf-x.ga===y.gf-y.ga&&x.gf===y.gf){const tied=rows.filter(t=>t.b===x.b).map(t=>t.id);const pts=id=>d.matches.filter(m=>m.result&&tied.includes(m.home)&&tied.includes(m.away)&&[m.home,m.away].includes(id)&&isGroup(m)).reduce((n,m)=>{const r=m.result;return n+(r.h===r.a?1:(m.home===id?r.h>r.a:r.a>r.h)?3:0)},0);if(pts(x.id)===pts(y.id))throw Error('Nerozhodná tabulka: nutné rozhodnutí pořadatele (ruční nasazení).');}}[['Q1',a[0],b[3]],['Q2',b[1],a[2]],['Q3',b[0],a[3]],['Q4',a[1],b[2]]].forEach(([id,h,v])=>Object.assign(d.matches.find(m=>m.id===id),{home:h.id,away:v.id}));d.locked=true;}
function winner(m){if(!m?.result)return null;const r=m.result;return (r.h===r.a?r.sh>r.sa:r.h>r.a)?m.home:m.away;}
function advance(d){const get=id=>d.matches.find(m=>m.id===id);const lose=m=>winner(m)?(winner(m)===m.home?m.away:m.home):null;for(const [id,x,y,l] of [['S1','Q1','Q2'],['S2','Q3','Q4'],['B','S1','S2',true],['F','S1','S2']]){const m=get(id);if(!m)continue;const h=(l?lose:winner)(get(x)),a=(l?lose:winner)(get(y));if(m.home!==h||m.away!==a){m.result=null;m.home=h;m.away=a;}}}

// V2.2 – bez uložené sestavy se používá původní pravidlo celé soupisky.
function playedIn(entry, id) {
  return !!entry && (!Array.isArray(entry.lineup) || entry.keeper === id || entry.lineup.includes(id));
}

function statistics(d) {
  const people = d.teams.flatMap(t => t.players.map(p =>
    ({...p, team:t.name, teamId:t.id, played:0, z:0, g:0, ga:0})));
  for (const m of d.matches) {
    if (!m.result) continue;
    for (const [side,opp] of [['home','a'],['away','h']]) {
      const entry = m.result[side];
      for (const p of people) {
        if (p.teamId !== m[side] || !playedIn(entry,p.id)) continue;
        p.played++;
        p.g += Number(entry.goals?.[p.id]) || 0;
        if (p.id === entry.keeper) {
          p.z++;
          p.ga += Number(m.result[opp]) || 0;
        }
      }
    }
  }
  return people;
}

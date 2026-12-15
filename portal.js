const portalKey='sku-portal-v2';
const defaults=[{id:'christmas-2026',title:'11. ročník Vánočního turnaje ve Skuhrově',date:'2026-12-30',time:'08:00',theme:'winter',edition:11,status:'planned'},{id:'summer-2027',title:'8. ročník Letního turnaje ve Skuhrově',date:'2027-06-19',time:'',theme:'summer',edition:8,status:'planned'}];
let events=[];
const catalog=()=>events;
const eventId=new URLSearchParams(location.search).get('id')||defaults[0].id;
let eventInfo;
const eventDate=e=>e.date.split('-').reverse().join('. ')+(e.time?' · '+e.time:' · čas bude upřesněn');
const eventBlank=e=>({edition:e.edition,year:+e.date.slice(0,4),teams:[],matches:[],locked:false});
const legacy=()=>eventId==='christmas-2026';
const eventTable=()=>legacy()?'turnaj':'turnaje_v2';
const eventRow=()=>legacy()?1:eventId;
async function loadCatalog(){const {data,error}=await db.from('turnaje_v2').select('id,meta,data');if(error)throw error;events=data.map(r=>({...r.meta,id:r.id,teamsCount:r.data?.teams?.length||0}));const old=await db.from('turnaj').select('data').eq('id',1).single();if(old.error)throw old.error;const x=events.find(e=>e.id===defaults[0].id);if(x)x.teamsCount=old.data.data.teams.length;eventInfo=events.find(e=>e.id===eventId);}
async function requireAdmin(){const {data:{session}}=await db.auth.getSession();return session?.user.id===ADMIN_ID;}
async function boot(fn){try{await loadCatalog();await fn();}catch(e){const el=document.getElementById('status')||document.querySelector('main');el.textContent='Načtení selhalo: '+e.message;}}

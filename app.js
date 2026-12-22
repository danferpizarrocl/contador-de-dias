'use strict';
const $=s=>document.querySelector(s), app=$('#app');
const NAME=document.title;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5;
const iso=d=>d.toISOString().slice(0,10);
const D=s=>new Date(s+'T00:00:00Z');
const today=()=>{const n=new Date();return iso(new Date(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())))};
const diff=(a,b)=>Math.round((D(b)-D(a))/DAY);
const add=(s,n)=>iso(new Date(+D(s)+n*DAY));
const fd=s=>s.split('-').reverse().join('-');
const num=(x,d=0)=>x.toLocaleString('es-CL',{maximumFractionDigits:d});
const $$=x=>'$'+num(Math.round(x));
const dias=n=>num(n)+(n==1?' día':' días');
const P='fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ic=p=>`<svg width="22" height="22" viewBox="0 0 24 24" ${P} aria-hidden="true">${p}</svg>`;
const I={pie:ic('<path d="M21 12a9 9 0 1 1-9-9v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>'),bag:ic('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'),back:ic('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
cloud:ic('<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/>'),
calc:ic('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 13h2M14 13h2M8 17h2M14 17h2"/>'),
cal:ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
his:ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
tag:ic('<path d="M3 12V3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1"/>'),
home:ic('<path d="M3 11l9-8 9 8M5 10v11h14V10"/>'),
tr:ic('<path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/>'),
star:ic('<path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z"/>'),
sun:ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>'),
moon:ic('<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>'),
img:ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
edit:ic('<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>'),
del:ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>')};
const CATS=['Alimentación','Supermercado','Casa','Personal','Otros'];
const UNITS={kg:{d:'kilo',sub:'g',f:1000},g:{d:'gramo',sub:'g',f:1,k:.001,base:'kg'},L:{d:'litro',sub:'ml',f:1000},ml:{d:'mililitro',sub:'ml',f:1,k:.001,base:'L'},un:{d:'unidad',sub:'un',f:1}};
const REP={no:'Sin recordatorio',sem:'Semanal',mes:'Mensual',ano:'Anual'};

// ---- almacenamiento (IndexedDB)
let db, items=[];
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function open(){const r=indexedDB.open('contador-de-dias',1);r.onupgradeneeded=()=>r.result.createObjectStore('c',{keyPath:'id'});db=await req(r);items=await req(db.transaction('c').objectStore('c').getAll())}
function write(fn){return new Promise((ok,no)=>{const t=db.transaction('c','readwrite');fn(t.objectStore('c'));t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)})}
let later=false;
function pend(){try{return +localStorage.getItem('contador-cambios')||0}catch{return 0}}
function setPend(n){try{localStorage.setItem('contador-cambios',n)}catch{}}
function backupUI(){const n=pend();if(!n)return;
 app.querySelector('[aria-label=Respaldo]').insertAdjacentHTML('beforeend','<span class="dot"></span>');
 if(!later)app.insertAdjacentHTML('beforeend',`<div class="av" role="status"><b>Tienes ${n==1?'1 cambio':n+' cambios'} sin respaldar</b><div>Exporta para asegurar tus contadores y sus fotos.</div><p><button data-a="later">Después</button><button class="go" data-a="export">Exportar ahora</button></p></div>`)}
function okMsg(t){const e=document.createElement('div');e.className='okm';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2500)}
async function save(it){try{await write(s=>s.put(it))}catch(e){alert('No se pudo guardar: '+e);throw e}const i=items.findIndex(x=>x.id==it.id);if(i<0)items.push(it);else items[i]=it;setPend(pend()+1)}

// ---- cálculos
function cyc(c){const end=c.end||today(),total=Math.max(0,diff(c.start,end));return{...c,total,away:0,home:total,fuera:outDays(c)}} // 'away' ya no se usa; 'fuera' solo se anota (rangos en c.out)
function outAll(c){const seen=new Set(),last=c.end?add(c.end,-1):null;for(const r of c.out||[]){const a=r.a<c.start?c.start:r.a,b=last&&r.b>last?last:r.b;for(let d=a;d<=b;d=add(d,1))seen.add(d)}return seen.size}
function outDays(c){const last=add(c.end||today(),-1),seen=new Set();for(const r of c.out||[]){const a=r.a<c.start?c.start:r.a,b=r.b>last?last:r.b;for(let d=a;d<=b;d=add(d,1))seen.add(d)}return seen.size}
const fueraTxt=k=>k.fuera>0?`, ${num(k.fuera)} de ellos fuera de casa`:'';
const BU=u=>UNITS[u]?.base||u,K=u=>UNITS[u]?.k||1,qb=c=>c.qty*K(c.unit),UB=c=>UNITS[BU(c.unit)]||UNITS.kg; // gramos se convierten a kilos
const rate=c=>c.qty>0&&c.home>0?c.home/qb(c):null; // días en casa por unidad base
function parts(it){const all=it.cycles.map(cyc);return{done:all.filter(c=>c.end),cur:all[all.length-1]}}
function sameQ(a,b){return a.qty>0&&b.qty>0&&BU(a.unit)==BU(b.unit)}
function target(prev,c){return prev.home}
function capsule(it){if(it.type!='cmp')return'';const{done,cur}=parts(it);if(cur.end||!done.length||cur.start>today())return'';
 const l=done[done.length-1].home-cur.home;if(l>10)return'';
 return l>0?`<span class="cap r">−${dias(l)}</span>`:l==0?'<span class="cap y">= igual</span>':`<span class="cap g">+${dias(-l)}</span>`}
function runText(it){const{done,cur}=parts(it);if(cur.end||!done.length)return'';const prev=done[done.length-1],t=target(prev,cur),l=t-cur.home;
 if(l>5)return`Faltan ${dias(l)} para igualar el anterior (${t})`;
 if(l>0)return`Estás próximo a igualar el anterior (${t})`;
 if(l==0)return`Igualaste el anterior (${t})`;
 return`Superaste el anterior por ${dias(-l)}`}
function verdict(a,b){ // a anterior, b último terminado
 const x=a.home?b.home/a.home:1;
 let k=x>1.05?'good':x<.95?'bad':'same', t, s;
 if(k=='same')t='Te rindió prácticamente igual que el anterior';else t=`Te rindió ${k=='good'?'más':'menos'} que el anterior`;
 s=`Te duró ${dias(b.home)}${fueraTxt(b)}, antes ${dias(a.home)}.`;
 let extra='';
 if(a.price>0&&b.price>0){const d=b.price-a.price;
  if(k=='good'&&d>0){t='Te rindió más, pero pagaste más';extra=b.home?` Por día te salió ${$$(b.price/b.home)}.`:''}
  else if(d>0)extra=` Pagaste ${$$(d)} más en total.`;else if(d<0)extra=` Pagaste ${$$(-d)} menos en total.`}
 if(sameQ(a,b)&&a.price>0&&b.price>0){const d=Math.round(b.price/qb(b)-a.price/qb(a)),u=UB(b);extra+=d>0?` Pagaste ${$$(d)} más por ${u.d}.`:d<0?` Ahorraste ${$$(-d)} por ${u.d}.`:''}
 return{t,s:s+extra,color:{good:'#4c9a2a',bad:'#f44336',same:'#8d8d8d'}[k]}}
function nextDate(it){const t=today(),s=it.date;if(s>=t||it.rep=='no')return s;
 if(it.rep=='sem')return add(s,Math.ceil(diff(s,t)/7)*7);
 const [y,m,d]=s.split('-').map(Number),step=it.rep=='mes'?1:12;
 for(let i=step;;i+=step){const last=new Date(Date.UTC(y,m-1+i+1,0)).getUTCDate(),c=iso(new Date(Date.UTC(y,m-1+i,Math.min(d,last))));if(c>=t)return c}}
function view(it){if(it.type=='cmp'){const{cur}=parts(it);return{up:cur.start>today(),n:cur.start>today()?diff(today(),cur.start):cur.total,sub:''}}
 const t=today();if(it.rep!='no'||it.date>t){const nd=nextDate(it);return{up:true,n:diff(t,nd),sub:fd(nd)}}
 return{up:false,n:diff(it.date,t),sub:''}}
function ymd(a,b){let [y,m,d]=a.split('-').map(Number);const [Y,M,Dd]=b.split('-').map(Number);let months=(Y-y)*12+M-m;
 const at=k=>{const last=new Date(Date.UTC(y,m-1+k+1,0)).getUTCDate();return iso(new Date(Date.UTC(y,m-1+k,Math.min(d,last))))};
 if(at(months)>b)months--;const r=diff(at(months),b),yy=Math.floor(months/12),mm=months%12,o=[];
 if(yy)o.push(yy+(yy==1?' año':' años'));if(mm)o.push(mm+(mm==1?' mes':' meses'));if(r||!o.length)o.push(dias(r));return o.join(', ')}
const zmOf=it=>Math.min(300,Math.max(100,+it?.zm||100));
const HEX=/^#[0-9a-f]{6}$/i,clampN=(v,lo,hi,d)=>Number.isFinite(+v)&&v!==''&&v!==null&&v!==undefined?Math.min(hi,Math.max(lo,+v)):d;
const tcOf=it=>HEX.test(it?.tc)?it.tc:'#ffffff',tlOf=it=>clampN(it?.tl,-50,50,0),dmOf=it=>clampN(it?.dm,0,80,40);
function adj(hex,l){let [r,g,b]=[1,3,5].map(i=>parseInt(hex.substr(i,2),16)/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0,L=(mx+mn)/2;
 if(mx!=mn){const d=mx-mn;s=L>.5?d/(2-mx-mn):d/(mx+mn);h=mx==r?(g-b)/d+(g<b?6:0):mx==g?(b-r)/d+2:(r-g)/d+4;h/=6}
 L=Math.min(1,Math.max(0,L+l/100));const f=(p,q,t)=>{t<0&&(t+=1);t>1&&(t-=1);return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};
 let o;if(!s)o=[L,L,L];else{const q=L<.5?L*(1+s):L+s-L*s,p=2*L-q;o=[f(p,q,h+1/3),f(p,q,h),f(p,q,h-1/3)]}
 return'#'+o.map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
const tcFinal=it=>adj(tcOf(it),tlOf(it));
const tx=it=>{const c=tcFinal(it),lum=(.299*parseInt(c.substr(1,2),16)+.587*parseInt(c.substr(3,2),16)+.114*parseInt(c.substr(5,2),16))/255;
 return`--tc:${c};--ts:0 1px 8px ${lum>.55?'#000c':'#fffc'};--dm:${dmOf(it)/100}`};
const bg=it=>it.photo?`--bi:url(${it.photo});--px:${it.px??50}%;--py:${it.py??50}%;--z:${zmOf(it)/100}`:'';
const SZ={h:230,sn:19,sd:38,ss:13};
const HS={p:150,m:230,g:320};let TAM='m';try{const v=localStorage.getItem('contador-tam');if(v in HS)TAM=v}catch{}
const LS={n:{p:15,m:19,g:26},d:{p:30,m:38,g:50},s:{p:11,m:13,g:17}};let LT={n:'m',d:'m',s:'m'};try{const v=JSON.parse(localStorage.getItem('contador-letras')||'{}');for(const k in LT)if(v[k] in LS[k])LT[k]=v[k]}catch{}
const szOf=it=>({h:HS[TAM],sn:LS.n[LT.n],sd:LS.d[LT.d],ss:LS.s[LT.s]});
const TLV=[-40,-20,0,20,40],DMV=[0,20,40,65],near=(v,a)=>a.reduce((b,x)=>Math.abs(x-v)<Math.abs(b-v)?x:b);
const seg=(a,items,extra='')=>`<div style="display:flex;gap:6px;margin-top:6px">${items.map(([v,t,on])=>`<button class="opt ${on?'on':''}" style="flex:1;margin:0;padding:10px 2px;text-align:center;font-size:12px;min-width:0" data-a="${a}" ${extra} data-v="${v}"><b>${t}</b></button>`).join('')}</div>`;
const cardIn=(it,z,n,sub,up)=>`${it.name&&!it.hn?`<div class="m" style="font-size:${z.sn}px">${esc(it.name)}</div>`:''}<div class="n" style="font-size:${z.sd}px">${n}</div>${sub?`${it.name&&!it.hn?'<i></i>':''}<div class="s" style="font-size:${z.ss}px">${esc(sub)}</div>`:''}`;
const card=(it,tagName='button')=>{const v=view(it),z=szOf(it);return`<${tagName} class="c" style="${esc(bg(it))};${tx(it)};min-height:${z.h}px" data-id="${esc(it.id)}">${cardIn(it,z,v.up?(v.n?'Faltan '+dias(v.n):'Es hoy'):dias(v.n),v.sub)}${capsule(it)}</${tagName}>`};
const sec=(i,t,b)=>`<div class="k"><div class="h">${i}${t}</div><div class="p">${b}</div></div>`;

// ---- navegación
let tab='ant', cat='Todos';
const go=h=>{location.hash=h};
const head=(t,right='')=>`<div class="top"><button class="ib" data-a="back" aria-label="Volver">${I.back}</button><div class="ti">${esc(t)}</div>${right}</div>`;
function render(){const [p,id]=location.hash.slice(1).split('/'),it=items.find(x=>x.id==id);
 if(p=='nuevo')return form();
 if(p=='editar'&&it)return form(it);
 if(p=='ver'&&it)return it.type=='cmp'?detailCmp(it):detailRun(it);
 if(p=='cerrar'&&it)return closeForm(it);
 if(p=='anterior'&&it)return prevForm(it);
 if(p=='terminar'&&it)return endForm(it);
 if(p=='nuevociclo'&&it)return newCycForm(it);
 if(p=='ciclo'&&it)return cycForm(it,+location.hash.split('/')[2]);
 if(p=='herramientas')return tools();
 homeView()}
const diasDe=x=>x.type=='cmp'?x.cycles.reduce((a,c)=>a+Math.max(0,cyc(c).total),0):(()=>{const v=view(x);return v.up?0:Math.max(0,v.n)})();
function gastoGraf(){
 const dd=diasDe;
 const L=items.map(x=>({x,v:dd(x)})).filter(o=>o.v>0).sort((a,b)=>b.v-a.v),tot=L.reduce((a,o)=>a+o.v,0);
 if(!L.length)return`<div class="k"><div class="h">${I.pie}Días por contador</div><p class="mut">Aún no hay contadores con días. Cuando tengan días, aparecen aquí.</p></div>`;
 const COL=['#e8a33d','#4f8fe6','#58b368','#d9534f','#9b6fd1','#2bb3b3','#c9c27a','#e0709a'],R=78,r=38,cx=100,cy=100;
 let a0=-Math.PI/2,defs='',sl='';
 L.forEach((o,i)=>{const a=o.v/tot*Math.PI*2,a1=a0+a,fill=o.x.photo?`url(#gp${i})`:COL[i%COL.length];
  if(o.x.photo)defs+=`<pattern id="gp${i}" patternUnits="userSpaceOnUse" x="${cx-R}" y="${cy-R}" width="${R*2}" height="${R*2}"><image href="${o.x.photo}" width="${R*2}" height="${R*2}" preserveAspectRatio="xMidYMid slice"/></pattern>`;
  if(L.length==1)sl+=`<circle cx="${cx}" cy="${cy}" r="${(R+r)/2}" fill="none" stroke="${fill}" stroke-width="${R-r}"/>`;
  else{const P=(q,t)=>[cx+q*Math.cos(t),cy+q*Math.sin(t)],[x0,y0]=P(R,a0),[x1,y1]=P(R,a1),[x2,y2]=P(r,a1),[x3,y3]=P(r,a0),big=a>Math.PI?1:0;
   sl+=`<path d="M${x0},${y0} A${R},${R} 0 ${big} 1 ${x1},${y1} L${x2},${y2} A${r},${r} 0 ${big} 0 ${x3},${y3} Z" fill="${fill}" stroke="var(--card)" stroke-width="3"/>`}
  a0=a1});
 const th=(o,i)=>o.x.photo?`<img src="${o.x.photo}" alt="" style="width:38px;height:38px;border-radius:10px;object-fit:cover;flex:none">`:`<span style="width:38px;height:38px;border-radius:10px;flex:none;background:${COL[i%COL.length]}"></span>`;
 const leg=L.map((o,i)=>`<button type="button" data-id="${o.x.id}" class="gl">${th(o,i)}<span class="gn">${o.x.name?esc(o.x.name):'Sin nombre'}</span><b>${dias(o.v)}</b><span class="mut gp">${Math.round(o.v/tot*100)}%</span></button>`).join('');
 return`<div class="k"><div class="h">${I.pie}Días por contador</div><p class="mut" style="margin:0 0 8px;font-size:13px">Cuántos días lleva cada contador, sumando todos sus ciclos. Cada trozo lleva la imagen del contador.</p>
<div style="display:flex;justify-content:center"><svg viewBox="0 0 200 200" width="240" role="img" aria-label="Días por contador"><defs>${defs}</defs>${sl}</svg></div>${leg}</div>${lineaGraf(L)}`}
function lineaGraf(L){
 const COL=['#e8a33d','#4f8fe6','#58b368','#d9534f','#9b6fd1','#2bb3b3','#c9c27a','#e0709a'],mx=Math.max(...L.map(o=>o.v)),st=mx>200?100:mx>60?20:10,top=Math.ceil(mx/st)*st,X0=44,GAP=58,W=X0+L.length*GAP,T=34,B=170,H=B+14,Y=v=>B-(B-T)*v/top;
 let defs='',g='',pts=[];
 for(let t=0;t<=top;t+=top/4){g+=`<line x1="${X0-8}" x2="${W}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${X0-12}" y="${Y(t)+4}" text-anchor="end" font-size="11" fill="var(--mut)">${Math.round(t)}</text>`}
 L.forEach((o,i)=>{const x=X0+GAP/2+i*GAP+(-4),y=Y(o.v);pts.push(x+','+y);
  if(o.x.photo)defs+=`<clipPath id="lc${i}"><circle cx="${x}" cy="${y}" r="15"/></clipPath>`});
 const dots=L.map((o,i)=>{const x=X0+GAP/2+i*GAP-4,y=Y(o.v),f=o.x.photo?`<image href="${o.x.photo}" x="${x-15}" y="${y-15}" width="30" height="30" preserveAspectRatio="xMidYMid slice" clip-path="url(#lc${i})"/>`:`<circle cx="${x}" cy="${y}" r="15" fill="${COL[i%COL.length]}"/>`;
  return`<a href="#ver/${esc(String(o.x.id))}" style="cursor:pointer">${f}<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="var(--tx)" stroke-width="2"/><text x="${x}" y="${y-21}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--tx)">${o.v}</text></a>`}).join('');
 return`<div class="k"><div class="h">${I.pie}Días por contador en línea</div><p class="mut" style="margin:0 0 8px;font-size:13px">Todos los contadores a la vez, del que más días lleva al que menos. Toca uno para abrirlo.</p>
<div style="overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Días por contador en línea"><defs>${defs}</defs>${g}<polyline points="${pts.join(' ')}" fill="none" stroke="var(--btn)" stroke-width="2.5" stroke-linejoin="round"/>${dots}</svg></div></div>`}
function homeView(){const l=document.documentElement.dataset.t=='l';
 const list=items.map(it=>({it,v:view(it)})).filter(x=>(tab=='pro')==x.v.up&&(cat=='Todos'||x.it.cat==cat)).sort((a,b)=>tab=='pro'?a.v.n-b.v.n:b.v.n-a.v.n);
 app.innerHTML=`<div class="top"><img src="icon-192.png" alt=""><div class="ti">${esc(NAME)}<small>Versión ${APP_VERSION}</small></div>
 <button class="ib" data-a="outall" aria-label="Días fuera">${I.bag}</button><button class="ib" data-a="theme" aria-label="Cambiar tema">${l?I.moon:I.sun}</button><button class="ib" data-a="tools" aria-label="Respaldo">${I.cloud}</button><button class="ib" data-a="tools" aria-label="Calculadora">${I.calc}</button></div>
 <div class="tabs"><button data-tab="ant" class="${tab=='ant'?'on':''}">ANTERIORES</button><button data-tab="pro" class="${tab=='pro'?'on':''}">PRÓXIMOS</button><button data-tab="gra" class="${tab=='gra'?'on':''}">GRÁFICOS</button></div>
 ${tab=='gra'?gastoGraf():`<div class="chips">${['Todos',...CATS].map(c=>`<button data-cat="${c}" class="${c==cat?'on':''}">${c}</button>`).join('')}</div>
 ${list.map(x=>card(x.it)).join('')||'<p class="p mut" style="text-align:center;padding:50px 30px">No hay contadores aquí.<br>Toca + para crear uno.</p>'}
 <button class="fab" data-a="new" aria-label="Nuevo contador">+</button>`}`;
 backupUI()}

let F,NXT=false;
function form(it){NXT=false;F={id:it?.id,type:it?.type||'cmp',photo:it?.photo||'',px:it?.px??50,py:it?.py??50,zm:zmOf(it),tc:tcOf(it),tl:tlOf(it),dm:dmOf(it),sz:szOf(it)};
 const c=it?.cycles?.[it.cycles.length-1]||{};
 app.innerHTML=head(it?'Editar contador':'Nuevo contador')+`
 <div class="k"><div class="h">${I.tr}¿Qué quieres hacer?</div>
  <button class="opt" data-type="cmp"><b>Comparar con el anterior</b><small>Algo que se acaba y vuelves a empezar. Ej: avena, gas, arroz</small></button>
  <button class="opt" data-type="run"><b>Solo avanzar</b><small>Ver cuántos días llevas o faltan. Ej: skin, un hábito, un cumpleaños</small></button></div>
 <div class="pvw"><div class="c" id="prev" style="margin:0;width:100%"></div></div>
 <div class="k"><div class="h">${I.img}Imagen</div>
  <div class="row"><button data-a="gal">Galería</button><button data-a="cam">Cámara</button><button data-a="rot">Girar</button><button data-a="nophoto">Quitar</button></div>
  <div class="p mut" style="margin-top:10px">Mueve la foto arrastrándola con el dedo. Para acercar, pellizca con dos dedos o usa − y +.</div>
  <div class="row"><button data-a="zmm" aria-label="Alejar">−</button><button data-a="zmp" aria-label="Acercar">+</button></div>
  <label>Color de las letras</label>
  <div class="row sw">${['#ffffff','#000000','#ffeb3b','#ff5252','#69f0ae','#40c4ff','#ff9800'].map(c=>`<button data-a="tcol" data-c="${c}" style="background:${c};min-width:40px;flex:0 0 40px" aria-label="Color ${c}"></button>`).join('')}<input type="color" id="tcp" value="${F.tc}" style="width:46px;height:46px;padding:2px;margin:0;flex:0 0 46px" aria-label="Elegir otro color"></div>
  <label>Letras: más oscuras / más claras</label>${seg('tl',[[-40,'Muy oscuras'],[-20,'Oscuras'],[0,'Normal'],[20,'Claras'],[40,'Muy claras']])}
  <label>Oscurecer la foto de fondo</label>${seg('dm',[[0,'Nada'],[20,'Poco'],[40,'Medio'],[65,'Mucho']])}</div>
 <div class="k"><div class="h">${I.edit}Datos</div>
  <label>Nombre (opcional)<input id="name" value="${esc(it?.name||'')}" placeholder="Ej: Avena"></label>
  <label class="ck"><input type="checkbox" id="hn" ${it?.hn?'checked':''}>Ocultar el nombre en la tarjeta</label>
  <label><span id="ldate"></span><input type="date" id="date" value="${esc((it?.type=='cmp'?c.start:it?.date)||today())}"></label>
  <label>Categoría<select id="cat">${CATS.map(x=>`<option ${x==(it?.cat||CATS[0])?'selected':''}>${x}</option>`).join('')}</select></label>
  <label>Descripción (opcional)<textarea id="desc" rows="2">${esc(it?.desc||'')}</textarea></label>
  <label id="lrep">Repetición<select id="rep">${Object.entries(REP).map(([k,v])=>`<option value="${k}" ${k==(it?.rep||'no')?'selected':''}>${v}</option>`).join('')}</select></label>
  <div id="cmpf"><label>Cantidad (opcional)<input id="qty" type="number" inputmode="decimal" min="0" step="any" value="${c.qty||''}" placeholder="Ej: 2"></label>
  <label>Unidad<select id="unit">${Object.entries({kg:'Kilos',g:'Gramos',L:'Litros',ml:'Mililitros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==(c.unit||'kg')?'selected':''}>${v}</option>`).join('')}</select></label>
  <label>Precio total en pesos (opcional)<input id="price" type="number" inputmode="numeric" min="0" value="${c.price||''}" placeholder="Ej: 2400"></label>
  <label class="ck"><input type="checkbox" id="deal" ${c.deal?'checked':''}>Lo encontré en oferta</label>
  ${it?'':`<label class="ck"><input type="checkbox" id="done">Este ciclo ya terminó</label>
  <div id="donef" hidden><label>Fecha de término<input type="date" id="fend" max="${today()}"></label>
  <label>Inicio del siguiente (opcional)<input type="date" id="fnxt"></label>
  <p class="p mut" style="font-size:13px;margin-top:8px">Si lo dejas vacío, el siguiente parte el día que terminó este.</p>
  <p class="p" style="margin-top:14px"><b>El siguiente ciclo</b></p>
  <label>Cantidad (opcional)<input id="nq" type="number" inputmode="decimal" min="0" step="any" value="${c.qty||''}"></label>
  <label>Unidad<select id="nu">${Object.entries({kg:'Kilos',g:'Gramos',L:'Litros',ml:'Mililitros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==(c.unit||'kg')?'selected':''}>${v}</option>`).join('')}</select></label>
  <label>Precio total en pesos (opcional)<input id="np" type="number" inputmode="numeric" min="0" value="${c.price||''}"></label>
  <label class="ck"><input type="checkbox" id="ndeal">Lo encontré en oferta</label></div>`}</div>
 </div><button class="b" data-a="save">Guardar</button>`;
 paintForm()}
function paintForm(){document.querySelectorAll('[data-type]').forEach(b=>b.classList.toggle('on',b.dataset.type==F.type));
 $('#cmpf').hidden=F.type!='cmp';if($('#donef'))$('#donef').hidden=!$('#done').checked;$('#lrep').hidden=F.type!='run';$('#ldate').textContent=F.type=='cmp'?'Fecha de inicio':'Fecha';
 const w=document.querySelector('.pvw');if(w){const tb=document.querySelector('.top')?.offsetHeight||56;w.style.top=tb+'px';w.dataset.tb=tb;stick()}
 const p=$('#prev'),z=F.sz;p.style.cssText='margin:0;width:100%;min-height:'+z.h+'px;'+bg(F)+';'+tx(F);p.style.touchAction=F.photo?'none':'';document.querySelectorAll('[data-a=tl]').forEach(b=>b.classList.toggle('on',+b.dataset.v==near(F.tl,TLV)));document.querySelectorAll('[data-a=dm]').forEach(b=>b.classList.toggle('on',+b.dataset.v==near(F.dm,DMV)));p.innerHTML=cardIn({name:$('#name')?.value.trim()},z,'66 días','Texto de ejemplo')}
async function saveForm(){const name=$('#name').value.trim(),date=$('#date').value;
 if(!date)return alert('Elige una fecha.');
 const old=items.find(x=>x.id==F.id),it=old?structuredClone(old):{id:crypto.randomUUID(),cycles:[]};
 Object.assign(it,{name,hn:$('#hn').checked,sz:{...F.sz},type:F.type,photo:F.photo,px:F.px,py:F.py,zm:F.zm,tc:F.tc,tl:F.tl,dm:F.dm,cat:$('#cat').value,desc:$('#desc').value.trim()});
 if(F.type=='cmp'){const d={start:date,qty:+$('#qty').value||0,unit:$('#unit').value,price:+$('#price').value||0,deal:$('#deal').checked},prev=it.cycles[it.cycles.length-2];
  const lc=it.cycles[it.cycles.length-1];if(lc?.end&&date>lc.end)return alert('La fecha de inicio no puede ser posterior al término de este ciclo ('+fd(lc.end)+').');
  if(prev&&date<prev.end)return alert('La fecha de inicio no puede ser anterior al término del ciclo pasado ('+fd(prev.end)+').');
  const fin=!old&&$('#done')?.checked;
  if(fin){const e=$('#fend').value,nx=$('#fnxt').value||e;
   if(!e)return alert('Elige la fecha de término.');
   if(e<date||e>today())return alert('La fecha de término debe estar entre el '+fd(date)+' y hoy.');
   if(nx<e)return alert('El siguiente no puede partir antes de que termine este ciclo.');
   it.cycles.push({...d,end:e,away:[]},{start:nx,qty:+$('#nq').value||0,unit:$('#nu').value,price:+$('#np').value||0,deal:$('#ndeal').checked,away:[]})}
  else if(it.cycles.length)Object.assign(it.cycles[it.cycles.length-1],d);else it.cycles.push({...d,away:[]});
  it.date=it.date||date;it.rep='no'}
 else{it.date=date;it.rep=$('#rep').value}
 it.tries=it.tries||[];
 await save(it);history.replaceState(null,'','#');go('ver/'+it.id);render()}
function readPhoto(file){if(!file)return;const u=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{const k=Math.min(1,1100/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=im.width*k;cv.height=im.height*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);F.photo=cv.toDataURL('image/jpeg',.8);URL.revokeObjectURL(u);paintForm()};
 im.onerror=()=>alert('No se pudo leer esa imagen.');im.src=u}

const actions=it=>`<button class="ib" data-a="edit" aria-label="Editar">${I.edit}</button><button class="ib" data-a="del" aria-label="Eliminar">${I.del}</button>`;
function curAnalysis(prev,cur){const t=target(prev,cur),l=t-cur.home;
 let g=`Llevas <b>${dias(cur.total)}</b>${fueraTxt(cur)}.<br>El anterior duró <b>${dias(prev.home)}</b>.<br>`;
 g+=l>0?`Te faltan <b>${dias(l)}</b> para igualarlo. Al ritmo normal lo igualarías el <b>${fd(add(cur.start,t+cur.away))}</b>.`:l==0?'Hoy lo igualas.':`Ya lo superaste por <b>${dias(-l)}</b>.`;
 if(cur.price>0&&prev.price>0){const d=cur.price-prev.price;
  g+=`<br><br>Precio total: <b>${$$(cur.price)}</b> (antes ${$$(prev.price)}). ${d==0?'Igual que el anterior.':`Te sale <b>${$$(Math.abs(d))} ${d>0?'más caro':'más barato'}</b>.`}`;
  if(sameQ(prev,cur)){const ux=UB(cur),a=cur.price/qb(cur),b=prev.price/qb(prev),e=Math.round(a-b);
   g+=`<br>Precio por ${ux.d}: <b>${$$(a)}</b> (antes ${$$(b)}). ${e==0?'Igual que el anterior.':`Te sale <b>${$$(Math.abs(e))} ${e>0?'más caro':'más barato'} por ${ux.d}</b>.`}`}}
 if(cur.deal)g+='<br>Este ciclo lo compraste en oferta: no es el precio habitual.';
 if(prev.deal)g+='<br>El anterior lo compraste en oferta, así que la comparación de precio puede salir más cara de lo normal.';
 if(cur.price&&t)g+=`<br>Si dura lo que dura la meta, te saldría <b>${$$(cur.price/t)} al día</b>.`;
 const c=l>0?'#8d8d8d':'#4c9a2a';
 return sec(I.tr,'Análisis del ciclo actual',g)+`<div class="k v" style="--vc:${c}"><b class="t">${l>0?'Por ahora: todavía no lo iguala':'Por ahora: ya lo igualó o lo superó'}</b><div class="p">Es provisional: cambia mientras el ciclo avanza. El análisis completo sale cuando termines este ciclo.</div></div>`}
const SUP=it=>it.cat=='Supermercado',PP=it=>{const y=it.cycles[it.cycles.length-2];return y?.price>0?y.price:0};
function openOutAll(){const L=items.filter(x=>x.type=='cmp'&&x.cycles.length);
 let R=null,P=null,V=today().slice(0,7),paso=1;const K=new Set(L.map(x=>x.id)),pad=n=>String(n).padStart(2,'0'),t=today();
 const ov=document.createElement('div');ov.className='ov';document.body.appendChild(ov);const close=()=>ov.remove();
 const rtxt=()=>R?`Del <b>${fd(R.a)}</b> al <b>${fd(R.b)}</b> · <b>${dias(diff(R.a,R.b)+1)}</b>`:'';
 const paint=()=>{
  if(paso==1){const[y,m]=V.split('-').map(Number),first=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7,nd=new Date(Date.UTC(y,m,0)).getUTCDate();
   let cells='<i></i>'.repeat(first);
   for(let d=1;d<=nd;d++){const s=`${y}-${pad(m)}-${pad(d)}`,on=s==P||(R&&s>=R.a&&s<=R.b);cells+=`<button type="button" data-d="${s}" class="cd${on?' on':''}${s==t?' hoy':''}">${d}</button>`}
   const mes=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][m-1]+' '+y;
   ov.innerHTML=`<div class="dg"><div class="dt">¿Cuándo estuviste fuera?</div><div class="mut ds">Paso 1 de 2 · ${P?'Ahora toca el <b>último día</b>.':'Toca el <b>primer día</b> y luego el último.'}</div>
<div class="cn"><button type="button" class="b g" data-mv="-1">‹</button><b>${mes[0].toUpperCase()+mes.slice(1)}</b><button type="button" class="b g" data-mv="1">›</button></div>
<div class="cg cw"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div><div class="cg">${cells}</div>
<div class="tt">${R?rtxt():'<span class="mut">Aún no eliges fechas.</span>'}</div>
<div class="row"><button type="button" data-no="1">Cancelar</button><button type="button" class="sv" data-next="1"${R?'':' disabled style="opacity:.45"'}>Siguiente</button></div></div>`}
  else if(paso==2){ov.innerHTML=`<div class="dg"><div class="dt">¿A cuáles lo aplico?</div><div class="mut ds">Paso 2 de 2 · ${rtxt()}.<br>Solo contadores de comparación (los de solo avanzar no salen).</div>
<div>${L.length?L.map(x=>`<button type="button" class="dk${K.has(x.id)?' on':''}" data-k="${x.id}"><i>${K.has(x.id)?'✓':''}</i>${x.photo?`<img src="${x.photo}" alt="">`:'<span class="ph"></span>'}<span>${x.name?esc(x.name):'Sin nombre'}<small>${esc(x.cat||'')}${x.cycles[x.cycles.length-1].end?' · ciclo terminado':''}</small></span></button>`).join(''):'<span class="mut">No hay contadores de comparación con ciclo en curso.</span>'}</div>
<div class="row"><button type="button" data-back="1">Atrás</button><button type="button" class="sv" data-ok="1"${K.size?'':' disabled style="opacity:.45"'}>Aplicar a ${K.size}</button></div></div>`}
  else ov.innerHTML=`<div class="dg"><div class="dt">Listo</div><div class="ds">Días fuera (${fd(R.a)} → ${fd(R.b)}) anotados en <b>${K.size}</b> ${K.size==1?'contador':'contadores'}.</div><div class="row"><button type="button" class="sv" data-fin="1">Cerrar</button></div></div>`};
 ov.onclick=async e=>{if(e.target==ov&&paso<3)return close();const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.d){const s=b.dataset.d;if(!P){P=s;R=null}else{R=s<P?{a:s,b:P}:{a:P,b:s};P=null}return paint()}
  if(b.dataset.mv){const[y,m]=V.split('-').map(Number);V=new Date(Date.UTC(y,m-1+ +b.dataset.mv,1)).toISOString().slice(0,7);return paint()}
  if(b.dataset.no)return close();
  if(b.dataset.next){paso=2;return paint()}
  if(b.dataset.back){paso=1;return paint()}
  if(b.dataset.k){const k=b.dataset.k;K.has(k)?K.delete(k):K.add(k);return paint()}
  if(b.dataset.ok){for(const id of K){const n=structuredClone(items.find(x=>x.id==id)),c=n.cycles[n.cycles.length-1];c.out=c.out||[];if(!c.out.some(r=>r.a==R.a&&r.b==R.b))c.out.push({a:R.a,b:R.b});await save(n)}paso=3;return paint()}
  if(b.dataset.fin){close();render()}};
 paint()}
function openOut(it){const cur=it.cycles[it.cycles.length-1];if(!cur||cur.end)return;
 let R=(cur.out||[]).map(r=>({a:r.a,b:r.b})),P=null,V=(cur.start>today()?cur.start:today()).slice(0,7);
 const ov=document.createElement('div');ov.className='ov';document.body.appendChild(ov);
 const close=()=>{ov.remove();document.querySelector('[data-a=out]')?.classList.remove('on')},pad=n=>String(n).padStart(2,'0'),t=today();
 const paint=()=>{const[y,m]=V.split('-').map(Number),first=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7,nd=new Date(Date.UTC(y,m,0)).getUTCDate();
  let cells='<i></i>'.repeat(first);
  for(let d=1;d<=nd;d++){const s=`${y}-${pad(m)}-${pad(d)}`,on=s==P||R.some(r=>s>=r.a&&s<=r.b);cells+=`<button type="button" data-d="${s}" class="cd${on?' on':''}${s==t?' hoy':''}">${d}</button>`}
  const mes=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][m-1]+' '+y,n=outDays({start:cur.start,out:R});
  ov.innerHTML=`<div class="dg"><div class="dt">Días fuera</div><div class="mut ds">${P?'Ahora toca el <b>último día</b>.':'Toca el <b>primer día</b> y luego el último. Solo se anota, no cambia los cálculos.'}</div>
<div class="cn"><button type="button" class="b g" data-mv="-1">‹</button><b>${mes[0].toUpperCase()+mes.slice(1)}</b><button type="button" class="b g" data-mv="1">›</button></div>
<div class="cg cw"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div><div class="cg">${cells}</div>
<div class="rl">${R.length?R.map((r,i)=>`<div class="ab"><span>${fd(r.a)} → ${fd(r.b)} · ${dias(diff(r.a,r.b)+1)}</span><button type="button" class="ib" data-x="${i}" aria-label="Quitar">✕</button></div>`).join(''):'<span class="mut">Aún no hay fechas.</span>'}</div>
<div class="tt">Fuera hasta hoy: <b>${dias(n)}</b></div>
<div class="row"><button type="button" data-no="1">Cancelar</button><button type="button" class="sv" data-ok="1">Guardar</button></div></div>`};
 ov.onclick=async e=>{if(e.target==ov)return close();const b=e.target.closest('button');if(!b)return;
  if(b.dataset.d){const s=b.dataset.d;if(!P)P=s;else{R.push(s<P?{a:s,b:P}:{a:P,b:s});P=null}return paint()}
  if(b.dataset.x){R.splice(+b.dataset.x,1);return paint()}
  if(b.dataset.mv){const[y,m]=V.split('-').map(Number),z=new Date(Date.UTC(y,m-1+ +b.dataset.mv,1));V=z.toISOString().slice(0,7);return paint()}
  if(b.dataset.no)return close();
  if(b.dataset.ok){const n=structuredClone(it);n.cycles[n.cycles.length-1].out=R;await save(n);close();render()}};
 paint()}
function detailCmp(it){const{done,cur}=parts(it),fin=!!cur.end;let h=head(it.name,actions(it))+card(it,'div');
 if(it.desc)h+=sec(I.cal,'Descripción',esc(it.desc));
 const u=UNITS[cur.unit]||UNITS.kg;
 h+=fin?sec(I.his,'Terminado',`Partió el <b>${fd(cur.start)}</b><br>Terminó el <b>${fd(cur.end)}</b><br>Duró <b>${dias(cur.total)}</b>`):sec(I.his,'Ciclo actual',`Partió el <b>${fd(cur.start)}</b><br>Llevas <b>${dias(cur.total)}</b>${fueraTxt(cur)}${cur.qty?`<br>Cantidad: <b>${num(cur.qty,2)} ${cur.unit=='un'?'unidades':cur.unit}</b>`:''}${cur.price?`<br>${SUP(it)&&PP(it)?'Total pagado':'Precio'}: <b>${$$(cur.price)}</b>${SUP(it)&&PP(it)?` (anterior ${$$(PP(it))})`:''}${cur.deal?' <span class="tag">En oferta</span>':''}`:''}`+`</div><button class="b g" data-a="out">Días fuera${cur.fuera>0?': '+num(cur.fuera):''}</button><div>`);
 const b=done[done.length-1],a=done[done.length-2];
 if(b&&!fin&&cur.start<=today())h+=curAnalysis(b,cur);
 if(!b)h+=sec(I.tr,'Análisis','Aún no hay con qué comparar. El análisis aparece cuando termines este ciclo.');
 else if(!a)h+=sec(I.tr,'Análisis',(fin?'Tienes un solo ciclo terminado. La comparación aparece cuando empieces y termines otro.':'Ya tienes un ciclo terminado. La comparación completa aparece cuando termines el actual.'));
 else{const v=verdict(a,b);h+=`<div class="k v" style="--vc:${v.color}"><b class="t">${v.t}</b><div class="p">${esc(v.s)}</div></div>`}
 if(b){const L=(n,f)=>`${n}: ${f(b)}`+(a?`<br>Anterior: ${f(a)}`:'');
  h+=sec(I.calc,'Cuánto duró',L('Último',c=>`<b>${dias(c.total)}</b>${c.qty?` (${num(c.qty,2)} ${c.unit})`:''}${c.fuera>0?` · ${num(c.fuera)} fuera de casa`:''}`));
  if(SUP(it)){const n=it.cycles.length,x=it.cycles[n-1],y=it.cycles[n-2];if(x?.price>0&&y?.price>0){const d=x.price-y.price,pc=Math.abs(d/y.price*100);h+=sec(I.calc,'Total de la compra',`Último: <b>${$$(x.price)}</b>${x.deal?' <span class="tag">En oferta</span>':''}<br>Anterior: <b>${$$(y.price)}</b>${y.deal?' <span class="tag">En oferta</span>':''}<br>`+(d==0?'Igual que el anterior.':`Diferencia: <b>${d>0?'+':'-'}${$$(Math.abs(d))}</b> (${num(pc,1)}% ${d>0?'más':'menos'})`))}}
  if(b.price)h+=sec(I.tag,'Precio',(b.deal||a?.deal?'<span class="mut">Un ciclo en oferta no refleja el precio habitual.</span><br>':'')+L('Último',c=>c.price?`<b>${$$(c.price)}</b>${c.qty>0?` · <b>${$$(c.price/qb(c))} por ${UB(c).d}</b>`:''}${c.deal?' <span class="tag">En oferta</span>':''}`:'sin precio'));
  const pr=done.filter(c=>c.price>0&&c.home>0);
  if(pr.length){const day=pr.reduce((s,c)=>s+c.price,0)/pr.reduce((s,c)=>s+c.home,0),span=diff(done[0].start,today());
   let g=`Al día: <b>${$$(day)}</b><br>`;
   const bought=(from,to)=>it.cycles.filter(c=>c.price>0&&c.start>from&&c.start<=to).reduce((s,c)=>s+c.price,0),t=today(),y1=add(t,-365);
   if(span>=365){const y=bought(y1,t);g+=`Al mes: <b>${$$(y/12)}</b><br>Este último año gastaste <b>${$$(y)}</b>`;
    if(span>=730){const p=bought(add(t,-730),y1);if(p>0){const q=Math.round((y/p-1)*100);g+=`<br>${q==0?'Lo mismo que':Math.abs(q)+'% '+(q>0?'más':'menos')+' que'} el año pasado (${$$(p)})`}}
   }else g+=`Al mes: <b>${$$(day*30)}</b> <span class="mut">estimado</span><br>Al año: <b>${$$(day*365)}</b> <span class="mut">estimado</span>`;
   h+=sec(I.tr,'Gasto a este ritmo',g)}
  {const fm={};[...done,...(fin?[]:[cur])].filter(c=>c.price>0&&c.qty>0&&BU(c.unit)==BU(b.unit)).forEach(c=>fm[qb(c)]=c.price/qb(c));
   const fs=Object.entries(fm).sort((x,y)=>x[1]-y[1]),f=q=>`El de <b>${num(+q,3)} ${BU(b.unit)}</b>`;
   if(fs.length>1)h+=sec(I.star,'Qué formato te conviene',fs[0][1]==fs[fs.length-1][1]?'Todos te salen igual por '+UB(b).d+'.':`${f(fs[0][0])} es el más barato por ${UB(b).d} (${$$(fs[0][1])}).`+fs.slice(1).filter(x=>x[1]>fs[0][1]).map(x=>`<br>${f(x[0])} te sale ${$$(x[1]-fs[0][1])} más caro por ${UB(b).d}.`).join(''))}
  if(!fin){const bh=b.home-b.fuera>0?b.home-b.fuera:b.home,fut=outAll(cur),can=sameQ(b,cur)&&bh>0,dly=can?qb(b)/bh:0,bu=BU(b.unit),ux=UB(b),ds=can?Math.max(1,Math.round(qb(cur)/dly)):bh,end=add(cur.start,ds+fut),rest=diff(today(),end);
   let t='';
   if(can){const sm=bu!='un'&&dly<1,v=sm?dly*ux.f:dly;t+=b.fuera>0?`Consumes ≈ <b>${num(v,v<10?1:0)} ${sm?ux.sub:bu} al día en casa</b> (ciclo anterior: ${num(b.qty,2)} ${b.unit} en ${dias(bh)} en casa, ${num(b.fuera)} fuera).<br>`:`Consumes ≈ <b>${num(v,v<10?1:0)} ${sm?ux.sub:bu} al día</b> (ciclo anterior: ${num(b.qty,2)} ${b.unit} en ${dias(b.home)}).<br>`}
   const pre=can?(b.fuera>0?'Según tu consumo en casa':'Según tu consumo'):'Al ritmo del ciclo anterior',sf=fut>0?`, contando ${dias(fut)} fuera`:'';
   t+=end<today()?`${pre}, ya debería haberse acabado (el <b>${fd(end)}</b>${sf}). Te conviene comprar ya.`:`${pre}, te duraría hasta el <b>${fd(end)}</b> (${rest==0?'hoy':rest==1?'mañana':'en '+dias(rest)})${sf}.`;
  h+=sec(I.cal,'Cuándo comprar de nuevo',t)}
  if(done.length<3)h+=sec(I.star,'Tu récord',`Aparece cuando tengas 3 ciclos terminados. Llevas ${done.length}.`);
  else{const val=c=>c.home,s=done.map((c,i)=>({c,i})).sort((x,y)=>val(y.c)-val(x.c)),d=x=>`ciclo ${x.i+1} (${dias(x.c.home)})`;
   h+=sec(I.star,'Tu récord',`El que más te rindió: <b>${d(s[0])}</b><br>El que menos: <b>${d(s[s.length-1])}</b>`)}
  const all=fin?done:[...done,cur],mx=Math.max(1,...all.map(c=>c.total));
  h+=`<div class="k"><div class="h">${I.tr}Cuánto te ha durado</div><div class="bars">${all.map((c,i)=>({c,i})).reverse().map(({c,i})=>`<div><span>${c.total} d</span><u class="${c.end?'':'a'}" style="height:${Math.max(3,c.total/mx*135)}px"></u><span class="mut">${c.end?'Ciclo '+(i+1):'Actual'}</span></div>`).join('')}</div></div>`}
 h+=`<div class="k"><div class="h">${I.his}Historial de ciclos</div>${it.cycles.map((c,i)=>({c,i})).reverse().map(({c,i})=>{const k=cyc(c);return`<div class="ab"><span>Ciclo ${i+1}: ${fd(c.start)} → ${c.end?fd(c.end):'en curso'} · ${dias(k.total)}${c.deal?' <span class="tag">En oferta</span>':''}</span>${c.end?`<button class="ib" data-a="ecyc" data-i="${i}" aria-label="Editar ciclo ${i+1}">${I.edit}</button>`:''}</div>`}).join('')}</div>`;
 h+=`<button class="b g" data-a="prevc">Agregar un ciclo anterior</button>
  ${fin?'<button class="b" data-a="newcyc">Empezar otro ciclo</button>':'<button class="b g" data-a="endat">Terminar en una fecha</button><button class="b" data-a="close">Se acabó / Empezar otro</button>'}`;
 app.innerHTML=h}
function cycForm(it,i){const c=it.cycles[i];if(!c||!c.end)return go('ver/'+it.id);
 app.innerHTML=head('Editar ciclo '+(i+1)+': '+it.name)+`<div class="k"><div class="h">${I.cal}Fechas</div><label>Fecha de inicio<input type="date" id="estart" value="${c.start}" max="${today()}"></label>
 <label>Fecha de término<input type="date" id="eend" value="${c.end}" max="${today()}"></label></div>
 <div class="k"><div class="h">${I.tag}Datos</div><label>Cantidad (opcional)<input id="eqty" type="number" inputmode="decimal" min="0" step="any" value="${c.qty||''}"></label>
 <label>Unidad<select id="eunit">${Object.entries({kg:'Kilos',g:'Gramos',L:'Litros',ml:'Mililitros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==c.unit?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>Precio total en pesos (opcional)<input id="eprice" type="number" inputmode="numeric" min="0" value="${c.price||''}"></label>
 <label class="ck"><input type="checkbox" id="edeal" ${c.deal?'checked':''}>Lo encontré en oferta</label></div>
 <button class="b" data-a="doecyc" data-i="${i}">Guardar cambios</button>${it.cycles.length>1?`<div class="k"><div class="h">${I.del}Eliminar</div><div class="p mut">Quita solo este ciclo. Los demás se renumeran y el análisis se recalcula.</div><button class="b g" style="color:#ff5252" data-a="delcyc" data-i="${i}">Eliminar este ciclo</button></div>`:''}`}
async function doDelCyc(it,i){const c=it.cycles[i];if(!c||!c.end||it.cycles.length<2)return;
 if(!confirm(`¿Eliminar el ciclo ${i+1} de "${it.name}" (${fd(c.start)} → ${fd(c.end)})? No se puede deshacer.`))return;
 const n=structuredClone(it);n.cycles.splice(i,1);await save(n);history.back()}
async function doEditCyc(it,i){const s=$('#estart').value,e=$('#eend').value,n=structuredClone(it),c=n.cycles[i],oldEnd=c.end,nx=n.cycles[i+1];
 if(!s||!e)return alert('Completa las dos fechas.');
 if(e<s||e>today())return alert('La fecha de término debe estar entre el '+fd(s)+' y hoy.');
 if(nx&&e!=oldEnd&&nx.start==oldEnd&&confirm('El ciclo siguiente partía el '+fd(oldEnd)+'. ¿Muevo también su inicio al '+fd(e)+'?\n\nAceptar: parte el '+fd(e)+'.\nCancelar: queda el '+fd(oldEnd)+'.')){
  if(nx.end&&e>nx.end)return alert('El ciclo siguiente terminó el '+fd(nx.end)+', no puede partir después. No se guardó.');nx.start=e}
 const x=n.cycles.find((y,j)=>j!=i&&s<(y.end||'9999-12-31')&&e>y.start);
 if(x)return alert('Esas fechas se cruzan con otro ciclo ('+fd(x.start)+(x.end?' al '+fd(x.end):' en adelante')+'). No se guardó.');
 Object.assign(c,{start:s,end:e,qty:+$('#eqty').value||0,unit:$('#eunit').value,price:+$('#eprice').value||0,deal:$('#edeal').checked});
 await save(n);history.back()}
function prevForm(it){
 app.innerHTML=head('Ciclo anterior: '+it.name)+`<div class="k"><div class="h">${I.cal}Fechas</div><label>Fecha de inicio<input type="date" id="pstart" max="${today()}"></label>
 <label>Fecha de término<input type="date" id="pend" max="${today()}"></label></div>
 <div class="k"><div class="h">${I.tag}Datos</div><label>Cantidad (opcional)<input id="pqty" type="number" inputmode="decimal" min="0" step="any"></label>
 <label>Unidad<select id="punit">${Object.entries({kg:'Kilos',g:'Gramos',L:'Litros',ml:'Mililitros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==(it.cycles[it.cycles.length-1].unit||'kg')?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>Precio total en pesos (opcional)<input id="pprice" type="number" inputmode="numeric" min="0"></label>
 <label class="ck"><input type="checkbox" id="pdeal">Lo encontré en oferta</label></div>
 <button class="b" data-a="doprev">Guardar ciclo anterior</button>`}
async function doPrev(it){const s=$('#pstart').value,e=$('#pend').value,n=structuredClone(it);
 if(!s||!e)return alert('Completa las dos fechas.');
 if(e<s||e>today())return alert('La fecha de término debe estar entre el '+fd(s)+' y hoy.');
 const x=n.cycles.find(c=>s<(c.end||'9999-12-31')&&e>c.start);
 if(x)return alert('Esas fechas se cruzan con otro ciclo ('+fd(x.start)+(x.end?' al '+fd(x.end):' en adelante')+'). No se guardó.');
 const c={start:s,end:e,qty:+$('#pqty').value||0,unit:$('#punit').value,price:+$('#pprice').value||0,deal:$('#pdeal').checked,away:[]};
 let i=n.cycles.findIndex(y=>y.start>=e);if(i<0)i=n.cycles[n.cycles.length-1].end?n.cycles.length:n.cycles.length-1;
 n.cycles.splice(i,0,c);await save(n);history.back()}
function endForm(it){const c=it.cycles[it.cycles.length-1];
 app.innerHTML=head('Terminar: '+it.name)+`<div class="k"><div class="h">${I.cal}Terminar este ciclo</div><label>¿Qué día terminó?<input type="date" id="tend" value="${today()}" min="${c.start}" max="${today()}"></label>
 <p class="p mut" style="font-size:13px;margin-top:8px">No se abre un ciclo nuevo. Después puedes tocar "Empezar otro ciclo".</p></div>
 <button class="b" data-a="doend">Terminar ciclo</button>`}
async function doEnd(it){const e=$('#tend').value,n=structuredClone(it),c=n.cycles[n.cycles.length-1];
 if(!e)return alert('Elige la fecha.');
 if(c.end||e<c.start||e>today())return alert('La fecha de término debe estar entre el '+fd(c.start)+' y hoy.');
 c.end=e;await save(n);history.back()}
function newCycForm(it){const c=it.cycles[it.cycles.length-1];if(!c.end)return go('ver/'+it.id);
 app.innerHTML=head('Empezar otro: '+it.name)+`<div class="k"><div class="h">${I.tag}El nuevo</div><label>Fecha de inicio<input type="date" id="ns" value="${today()}" min="${c.end}"></label>
 <label>Cantidad (opcional)<input id="nq" type="number" inputmode="decimal" min="0" step="any" value="${c.qty||''}"></label>
 <label>Unidad<select id="nu">${Object.entries({kg:'Kilos',g:'Gramos',L:'Litros',ml:'Mililitros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==c.unit?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>Precio total en pesos (opcional)<input id="np" type="number" inputmode="numeric" min="0" value="${c.price||''}"></label>
 <label class="ck"><input type="checkbox" id="nd">Lo encontré en oferta</label></div>
 <button class="b" data-a="donew">Empezar ciclo</button>`}
async function doNew(it){const s=$('#ns').value,n=structuredClone(it),c=n.cycles[n.cycles.length-1];
 if(!s)return alert('Elige la fecha de inicio.');
 if(!c.end||s<c.end)return alert('El nuevo no puede partir antes de que terminara el anterior ('+fd(c.end)+').');
 n.cycles.push({start:s,qty:+$('#nq').value||0,unit:$('#nu').value,price:+$('#np').value||0,deal:$('#nd').checked,away:[]});await save(n);history.back()}
function closeForm(it){const c=it.cycles[it.cycles.length-1];
 app.innerHTML=head('Se acabó: '+it.name)+`<div class="k"><div class="h">${I.cal}Cerrar este ciclo</div><label>¿Qué día se acabó?<input type="date" id="end" value="${today()}" min="${c.start}" max="${today()}" disabled></label>
 <label class="ck"><input type="checkbox" id="chg">Cambiar fechas</label></div>
 <div class="k"><div class="h">${I.tag}El nuevo</div><label>Fecha de inicio<input type="date" id="nstart" value="${today()}" disabled></label>
 <label>Cantidad (opcional)<input id="nqty" type="number" inputmode="decimal" min="0" step="any" value="${c.qty||''}"></label>
 <label>Unidad<select id="nunit">${Object.entries({kg:'Kilos',g:'Gramos',L:'Litros',ml:'Mililitros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==c.unit?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>Precio total en pesos (opcional)<input id="nprice" type="number" inputmode="numeric" min="0" value="${c.price||''}"></label>
 <label class="ck"><input type="checkbox" id="ndeal">Lo encontré en oferta</label></div>
 <button class="b" data-a="doclose">Guardar y empezar otro</button>`}
async function doClose(it){const e=$('#end').value,s=$('#nstart').value,n=structuredClone(it),c=n.cycles[n.cycles.length-1];
 if(!e||!s)return alert('Completa las fechas.');
 if(e<c.start||e>today())return alert('La fecha de término debe estar entre el '+fd(c.start)+' y hoy.');
 if(s<e)return alert('El nuevo no puede partir antes de que se acabe el anterior.');
 c.end=e;n.cycles.push({start:s,qty:+$('#nqty').value||0,unit:$('#nunit').value,price:+$('#nprice').value||0,deal:$('#ndeal').checked,away:[]});
 await save(n);history.back()}
function detailRun(it){const v=view(it);let h=head(it.name,actions(it))+card(it,'div');
 if(it.desc)h+=sec(I.cal,'Descripción',esc(it.desc));
 if(v.up){const nd=nextDate(it);h+=sec(I.cal,'Fecha',`<b>${fd(nd)}</b><br>Repetición: ${REP[it.rep]}`)}
 else{h+=sec(I.his,'Cuánto llevas',`<b>${ymd(it.date,today())}</b><br>${num(Math.floor(v.n/7))} semanas completas<br>Desde el ${fd(it.date)}`);
  const goal=[7,30,60,90,120,150,180,270,365].find(x=>x>v.n)||(Math.floor(v.n/365)+1)*365,gd=add(it.date,goal);
  h+=sec(I.star,'Próxima meta',`Llegas a <b>${dias(goal)}</b> el <b>${fd(gd)}</b>.<br>Te faltan ${dias(goal-v.n)}.`);
  const t=it.tries||[],best=t.length?Math.max(...t.map(x=>diff(x.start,x.end))):null;
  h+=sec(I.tr,'Tus intentos',best===null?'Esta es tu <b>primera racha</b> y por ahora es tu récord. Si la cortas, aquí verás cuánto duró cada intento.':t.map((x,i)=>`Intento ${i+1}: <b>${dias(diff(x.start,x.end))}</b>`).join('<br>')+`<br>Actual: <b>${dias(v.n)}</b><br><br>`+(v.n>best?`Superaste tu mejor racha por ${dias(v.n-best)}.`:v.n==best?'Igualaste tu mejor racha.':`Tu mejor racha es de ${dias(best)}. Te faltan ${dias(best-v.n)} para igualarla.`));
  h+='<button class="b g" data-a="cut">Se cortó / Empezar de nuevo</button>'}
 app.innerHTML=h}
function tools(){const t=today();
 app.innerHTML=head('Herramientas')+`<div class="k"><div class="h">${I.img}Tamaño de las tarjetas</div><div class="p mut">Se aplica a todas las tarjetas a la vez.</div>${[['p','Pequeña'],['m','Mediana'],['g','Grande']].map(([k,n])=>`<button class="opt ${k==TAM?'on':''}" data-a="tam" data-v="${k}"><b>${n}</b><small>${HS[k]} px de alto</small></button>`).join('')}</div><div class="k"><div class="h">${I.img}Tamaño de las letras</div><div class="p mut">Se aplica a todos los contadores a la vez.</div>${[['n','Nombre'],['d','Días'],['s','Texto de abajo']].map(([k,n])=>`<div style="margin-top:12px"><b>${n}</b>${seg('ltam',[['p','Pequeño',LT[k]=='p'],['m','Mediano',LT[k]=='m'],['g','Grande',LT[k]=='g']],`data-k="${k}"`)}</div>`).join('')}</div><div class="k"><div class="h">${I.calc}Días entre dos fechas</div><label>Desde<input type="date" id="d1" value="${t}"></label><label>Hasta<input type="date" id="d2" value="${t}"></label><div id="r1" style="text-align:center;font-size:36px;padding-top:12px"></div></div>
 <div class="k"><div class="h">${I.cal}Fecha en X días</div><label>Sumar días a hoy<input type="number" id="dx" value="30"></label><div id="r2" style="text-align:center;font-size:28px;padding-top:12px"></div></div>
 <div class="k"><div class="h">${I.cloud}Respaldo</div><div class="p mut">Incluye contadores, fotos e historial.</div><button class="b" data-a="export">Exportar respaldo</button><button class="b g" data-a="import">Importar respaldo</button></div>`;
 calcTools()}
function calcTools(){const a=$('#d1').value,b=$('#d2').value,x=parseInt($('#dx').value);$('#r1').textContent=a&&b?dias(Math.abs(diff(a,b))):'';$('#r2').textContent=Math.abs(x)<1e5?fd(add(today(),x)):''}
function exportar(){const u=URL.createObjectURL(new Blob([JSON.stringify({app:'contador-de-dias',version:APP_VERSION,tam:TAM,letras:LT,items})],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='respaldo-contador-de-dias-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);setPend(0);okMsg('✓ Respaldo exportado');render()}
const okDate=s=>typeof s=='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(D(s));
function valid(x){return x&&typeof x.id=='string'&&typeof x.name=='string'&&(x.photo===''||/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.photo))
 &&(x.type=='run'?okDate(x.date)&&x.rep in REP&&(x.tries||[]).every(t=>okDate(t.start)&&okDate(t.end)):x.type=='cmp'&&Array.isArray(x.cycles)&&x.cycles.length&&x.cycles.every(c=>okDate(c.start)&&(!c.end||okDate(c.end))&&c.unit in UNITS&&(c.away||[]).every(w=>Number.isFinite(w.days)&&typeof w.kind=='string')))}
async function importar(f){if(!f)return;let d;try{d=JSON.parse(await f.text())}catch{return alert('Ese archivo no es un respaldo válido.')}
 if(d?.app!='contador-de-dias'||!Array.isArray(d.items)||!d.items.every(valid))return alert('Ese archivo no es un respaldo válido.');
 if(items.length&&!confirm(`Esto reemplaza tus ${items.length} contadores actuales por los ${d.items.length} del respaldo. ¿Continuar?`))return;
 const clean=d.items.map(x=>({...x,hn:!!x.hn,sz:szOf(x),zm:zmOf(x),tc:tcOf(x),tl:tlOf(x),dm:dmOf(x),px:+x.px||50,py:+x.py||50,cycles:(x.cycles||[]).map(c=>({...c,qty:+c.qty||0,price:+c.price||0,deal:!!c.deal,out:(Array.isArray(c.out)?c.out:[]).filter(r=>r&&okDate(r.a)&&okDate(r.b)&&r.a<=r.b).map(r=>({a:r.a,b:r.b})),away:(c.away||[]).map(w=>({days:w.days,kind:esc(w.kind)}))}))}));
 try{await write(s=>{s.clear();clean.forEach(x=>s.put(x))})}catch(e){return alert('No se pudo importar: '+e)}
 if(d.tam in HS){TAM=d.tam;try{localStorage.setItem('contador-tam',TAM)}catch{}}if(d.letras&&typeof d.letras=='object'){for(const k in LT)if(d.letras[k] in LS[k])LT[k]=d.letras[k];try{localStorage.setItem('contador-letras',JSON.stringify(LT))}catch{}}items=clean;setPend(0);alert('Respaldo importado.');history.back()}

document.addEventListener('click',async e=>{const el=e.target.closest('[data-a],[data-id],[data-tab],[data-cat],[data-type]');if(!el)return;
 const d=el.dataset,it=items.find(x=>x.id==location.hash.split('/')[1]);
 if(d.id){if(el.tagName=='BUTTON')go('ver/'+d.id);return}
 if(d.tab){tab=d.tab;return render()}
 if(d.cat){cat=d.cat;return render()}
 if(d.type){F.type=d.type;return paintForm()}
 switch(d.a){
  case'back':return history.length>1?history.back():go('');
  case'new':return go('nuevo');
  case'tools':return go('herramientas');
  case'theme':{const t=document.documentElement.dataset.t=='l'?'d':'l';document.documentElement.dataset.t=t;try{localStorage.setItem('contador-tema',t)}catch{}return render()}
  case'gal':return $('#fGal').click();
  case'cam':return $('#fCam').click();
  case'rot':{if(!F.photo)return;const im=new Image();im.onload=()=>{const cv=document.createElement('canvas');cv.width=im.height;cv.height=im.width;const c=cv.getContext('2d');c.translate(cv.width,0);c.rotate(Math.PI/2);c.drawImage(im,0,0);F.photo=cv.toDataURL('image/jpeg',.85);F.px=F.py=50;$('#px').value=50;$('#py').value=50;paintForm()};im.src=F.photo;return}
  case'tcol':F.tc=d.c;$('#tcp').value=d.c;paintForm();return;
  case'zmm':case'zmp':F.zm=Math.min(300,Math.max(100,F.zm+(d.a=='zmp'?10:-10)));return paintForm();
  case'tl':case'dm':F[d.a]=+d.v;return paintForm();
  case'ltam':LT[d.k]=d.v;try{localStorage.setItem('contador-letras',JSON.stringify(LT))}catch{}return render();
  case'tam':TAM=d.v;try{localStorage.setItem('contador-tam',TAM)}catch{}return render();
  case'nophoto':F.photo='';return paintForm();
  case'save':return saveForm();
  case'outall':return openOutAll();
  case'out':e.target.closest('[data-a=out]')?.classList.add('on');return openOut(it);
  case'edit':return go('editar/'+it.id);
  case'del':if(confirm(`¿Eliminar "${it.name}" con todo su historial? No se puede deshacer.`)){await write(s=>s.delete(it.id));items=items.filter(x=>x.id!=it.id);setPend(pend()+1);go('')}return;
  case'close':if(parts(it).cur.start>today())return alert('Este ciclo todavía no parte.');return go('cerrar/'+it.id);
  case'doclose':return doClose(it);
  case'prevc':return go('anterior/'+it.id);
  case'doprev':return doPrev(it);
  case'endat':if(parts(it).cur.start>today())return alert('Este ciclo todavía no parte.');return go('terminar/'+it.id);
  case'doend':return doEnd(it);
  case'newcyc':return go('nuevociclo/'+it.id);
  case'donew':return doNew(it);
  case'ecyc':return go('ciclo/'+it.id+'/'+d.i);
  case'delcyc':return doDelCyc(it,+d.i);
  case'doecyc':return doEditCyc(it,+d.i);
  case'cut':if(confirm('¿Se cortó la racha? Se guarda este intento y el contador parte de cero hoy.')){const c=structuredClone(it);(c.tries=c.tries||[]).push({start:c.date,end:today()});c.date=today();await save(c);render()}return;
  case'later':later=true;return render();
  case'export':return exportar();
  case'import':return $('#fImp').click();}
});
function stick(){const w=document.querySelector('.pvw');if(!w)return;w.classList.toggle('s',w.getBoundingClientRect().top<=(+w.dataset.tb||56)+1)}
addEventListener('scroll',stick,{passive:true});
document.addEventListener('change',e=>{const t=e.target;if(t.id=='unit'&&!NXT&&$('#nu'))$('#nu').value=t.value;if(t.id=='nu')NXT=true;
 if(t.id=='done'&&t.checked&&!NXT&&$('#nu')){$('#nq').value=$('#qty').value;$('#nu').value=$('#unit').value;$('#np').value=$('#price').value}
 if(t.id=='done')paintForm();if(t.id=='chg'){$('#end').disabled=!t.checked;$('#nstart').disabled=!t.checked}});
document.addEventListener('input',e=>{const t=e.target;if(t.id=='nq'||t.id=='np')NXT=true;if((t.id=='qty'||t.id=='price')&&!NXT&&$('#nq')){$('#nq').value=$('#qty').value;$('#np').value=$('#price').value}if(t.id=='px'||t.id=='py'){F[t.id]=+t.value;paintForm()}if(t.id=='zm'){F.zm=+t.value;paintForm()}if(t.id=='tcp'){F.tc=t.value;paintForm()}if(t.id=='tl'||t.id=='dm'){F[t.id]=+t.value;paintForm()}if(t.dataset.sz){F.sz[t.dataset.sz]=+t.value;paintForm()}if(t.id=='name'&&F)paintForm();if(['d1','d2','dx'].includes(t.id))calcTools()});
let DR=null,PZ=null;const PT=new Map();
document.addEventListener('pointerdown',e=>{const p=e.target.closest('#prev');if(!p||!F?.photo)return;PT.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(PT.size==2){const[a,b]=[...PT.values()];PZ={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:F.zm};DR=null}
 else if(PT.size==1)DR={x:e.clientX,y:e.clientY,px:F.px,py:F.py,w:p.clientWidth,h:p.clientHeight}});
document.addEventListener('pointermove',e=>{if(!PT.has(e.pointerId))return;PT.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(PZ&&PT.size==2){const[a,b]=[...PT.values()];F.zm=Math.round(Math.min(300,Math.max(100,PZ.z*Math.hypot(a.x-b.x,a.y-b.y)/PZ.d)));paintForm();return}
 if(!DR)return;const cl=v=>Math.round(Math.min(100,Math.max(0,v)));
 F.px=cl(DR.px-(e.clientX-DR.x)/DR.w*100);F.py=cl(DR.py-(e.clientY-DR.y)/DR.h*100);
 const p=$('#prev');p.style.setProperty('--px',F.px+'%');p.style.setProperty('--py',F.py+'%')});
for(const k of['pointerup','pointercancel'])document.addEventListener(k,e=>{PT.delete(e.pointerId);if(PT.size<2)PZ=null;DR=null});
for(const id of['fGal','fCam'])$('#'+id).onchange=e=>{readPhoto(e.target.files[0]);e.target.value=''};
$('#fImp').onchange=e=>{importar(e.target.files[0]);e.target.value=''};
addEventListener('hashchange',()=>{render();scrollTo(0,0)});
try{document.documentElement.dataset.t=localStorage.getItem('contador-tema')||'d'}catch{}
open().then(render,e=>{app.textContent='No se pudo abrir el almacenamiento: '+e});
navigator.storage?.persist?.();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');

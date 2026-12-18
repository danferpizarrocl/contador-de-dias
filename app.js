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
const I={back:ic('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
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
const CATS=['Alimentación','Casa','Personal','Otros'];
const UNITS={kg:{d:'kilo',sub:'g',f:1000},L:{d:'litro',sub:'ml',f:1000},un:{d:'unidad',sub:'un',f:1}};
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
function cyc(c){const end=c.end||today(),total=Math.max(0,diff(c.start,end)),away=Math.min(total,(c.away||[]).reduce((a,x)=>a+x.days,0));return{...c,total,away,home:total-away}}
const rate=c=>c.qty>0&&c.home>0?c.home/c.qty:null; // días en casa por unidad
function parts(it){const all=it.cycles.map(cyc);return{done:all.filter(c=>c.end),cur:all[all.length-1]}}
function sameQ(a,b){return a.qty>0&&b.qty>0&&it_u(a,b)}
const it_u=(a,b)=>a.unit==b.unit;
function target(prev,c){return sameQ(prev,c)&&rate(prev)?Math.round(rate(prev)*c.qty):prev.home}
function runText(it){const{done,cur}=parts(it);if(cur.end||!done.length)return'';const prev=done[done.length-1],t=target(prev,cur),l=t-cur.home;
 if(l>5)return`Faltan ${dias(l)} para igualar el anterior (${t})`;
 if(l>0)return`Estás próximo a igualar el anterior (${t})`;
 if(l==0)return`Igualaste el anterior (${t})`;
 return`Superaste el anterior por ${dias(-l)}`}
function verdict(a,b){ // a anterior, b último terminado
 const u=UNITS[b.unit]||UNITS.kg, r=sameQ(a,b)&&rate(a)&&rate(b);
 const x=r?rate(b)/rate(a):(a.home?b.home/a.home:1);
 let k=x>1.05?'good':x<.95?'bad':'same', t, s;
 if(k=='same')t='Te rindió prácticamente igual que el anterior';else t=`Te rindió ${k=='good'?'más':'menos'} que el anterior`;
 s=r?`1 ${u.d} te duró ${num(rate(b),1)} días, antes ${num(rate(a),1)}.`:`Te duró ${dias(b.home)}, antes ${dias(a.home)}.`;
 let extra='';
 if(sameQ(a,b)&&a.price>0&&b.price>0){const d=Math.round(b.price/b.qty-a.price/a.qty);
  if(k=='good'&&d>0){t='Te rindió más, pero pagaste más por '+u.d;extra=b.home?` Por día te salió ${$$(b.price/b.home)}.`:''}
  else if(d>0)extra=` Pagaste ${$$(d)} más por ${u.d}.`;else if(d<0)extra=` Ahorraste ${$$(-d)} por ${u.d}.`}
 return{t,s:s+extra,color:{good:'#4c9a2a',bad:'#f44336',same:'#8d8d8d'}[k]}}
function nextDate(it){const t=today(),s=it.date;if(s>=t||it.rep=='no')return s;
 if(it.rep=='sem')return add(s,Math.ceil(diff(s,t)/7)*7);
 const [y,m,d]=s.split('-').map(Number),step=it.rep=='mes'?1:12;
 for(let i=step;;i+=step){const last=new Date(Date.UTC(y,m-1+i+1,0)).getUTCDate(),c=iso(new Date(Date.UTC(y,m-1+i,Math.min(d,last))));if(c>=t)return c}}
function view(it){if(it.type=='cmp'){const{cur}=parts(it);return{up:cur.start>today(),n:cur.start>today()?diff(today(),cur.start):cur.total,sub:runText(it)}}
 const t=today();if(it.rep!='no'||it.date>t){const nd=nextDate(it);return{up:true,n:diff(t,nd),sub:fd(nd)}}
 return{up:false,n:diff(it.date,t),sub:''}}
function ymd(a,b){let [y,m,d]=a.split('-').map(Number);const [Y,M,Dd]=b.split('-').map(Number);let months=(Y-y)*12+M-m;
 const at=k=>{const last=new Date(Date.UTC(y,m-1+k+1,0)).getUTCDate();return iso(new Date(Date.UTC(y,m-1+k,Math.min(d,last))))};
 if(at(months)>b)months--;const r=diff(at(months),b),yy=Math.floor(months/12),mm=months%12,o=[];
 if(yy)o.push(yy+(yy==1?' año':' años'));if(mm)o.push(mm+(mm==1?' mes':' meses'));if(r||!o.length)o.push(dias(r));return o.join(', ')}
const bg=it=>it.photo?`background-image:linear-gradient(#0006,#0006),url(${it.photo});background-position:${it.px??50}% ${it.py??50}%`:'';
const SZ={h:230,sn:19,sd:38,ss:13};
const szOf=it=>{const o={...SZ};for(const k in SZ){const n=+it?.sz?.[k];if(n>0&&n<1000)o[k]=n}return o};
const cardIn=(it,z,n,sub,up)=>`${it.name?`<div class="m" style="font-size:${z.sn}px">${esc(it.name)}</div>`:''}<div class="n" style="font-size:${z.sd}px">${n}</div>${sub?`${it.name?'<i></i>':''}<div class="s" style="font-size:${z.ss}px">${esc(sub)}</div>`:''}`;
const card=(it,tagName='button')=>{const v=view(it),z=szOf(it);return`<${tagName} class="c" style="${esc(bg(it))};min-height:${z.h}px" data-id="${esc(it.id)}">${cardIn(it,z,v.up?(v.n?'Faltan '+dias(v.n):'Es hoy'):dias(v.n),v.sub)}</${tagName}>`};
const sec=(i,t,b)=>`<div class="k"><div class="h">${i}${t}</div><div class="p">${b}</div></div>`;
const gcal=(title,date)=>`<a class="b g" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${date.replace(/-/g,'')}/${add(date,1).replace(/-/g,'')}">Agregar a Google Calendar</a>`;

// ---- navegación
let tab='ant', cat='Todos';
const go=h=>{location.hash=h};
const head=(t,right='')=>`<div class="top"><button class="ib" data-a="back" aria-label="Volver">${I.back}</button><div class="ti">${esc(t)}</div>${right}</div>`;
function render(){const [p,id]=location.hash.slice(1).split('/'),it=items.find(x=>x.id==id);
 if(p=='nuevo')return form();
 if(p=='editar'&&it)return form(it);
 if(p=='ver'&&it)return it.type=='cmp'?detailCmp(it):detailRun(it);
 if(p=='cerrar'&&it)return closeForm(it);
 if(p=='herramientas')return tools();
 homeView()}
function homeView(){const l=document.documentElement.dataset.t=='l';
 const list=items.map(it=>({it,v:view(it)})).filter(x=>(tab=='pro')==x.v.up&&(cat=='Todos'||x.it.cat==cat)).sort((a,b)=>tab=='pro'?a.v.n-b.v.n:b.v.n-a.v.n);
 app.innerHTML=`<div class="top"><img src="icon-192.png" alt=""><div class="ti">${esc(NAME)}<small>Versión ${APP_VERSION}</small></div>
 <button class="ib" data-a="theme" aria-label="Cambiar tema">${l?I.moon:I.sun}</button><button class="ib" data-a="tools" aria-label="Respaldo">${I.cloud}</button><button class="ib" data-a="tools" aria-label="Calculadora">${I.calc}</button></div>
 <div class="tabs"><button data-tab="ant" class="${tab=='ant'?'on':''}">ANTERIORES</button><button data-tab="pro" class="${tab=='pro'?'on':''}">PRÓXIMOS</button></div>
 <div class="chips">${['Todos',...CATS].map(c=>`<button data-cat="${c}" class="${c==cat?'on':''}">${c}</button>`).join('')}</div>
 ${list.map(x=>card(x.it)).join('')||'<p class="p mut" style="text-align:center;padding:50px 30px">No hay contadores aquí.<br>Toca + para crear uno.</p>'}
 <button class="fab" data-a="new" aria-label="Nuevo contador">+</button>`;
 backupUI()}

let F;
function form(it){F={id:it?.id,type:it?.type||'cmp',photo:it?.photo||'',px:it?.px??50,py:it?.py??50,sz:szOf(it)};
 const c=it?.cycles?.[it.cycles.length-1]||{};
 app.innerHTML=head(it?'Editar contador':'Nuevo contador')+`
 <div class="k"><div class="h">${I.tr}¿Qué quieres hacer?</div>
  <button class="opt" data-type="cmp"><b>Comparar con el anterior</b><small>Algo que se acaba y vuelves a empezar. Ej: avena, gas, arroz</small></button>
  <button class="opt" data-type="run"><b>Solo avanzar</b><small>Ver cuántos días llevas o faltan. Ej: skin, un hábito, un cumpleaños</small></button></div>
 <div class="k"><div class="h">${I.img}Imagen</div><div class="c" id="prev" style="margin:0;width:100%"></div>
  <div class="row"><button data-a="gal">Galería</button><button data-a="cam">Cámara</button><button data-a="nophoto">Quitar</button></div>
  <button class="b" data-a="bsopen" style="margin:10px 0 0;width:100%">Buscar imagen</button>
  <button class="b g" data-a="google" style="margin:10px 0 0;width:100%">Buscar en Google</button>
  <label>Encuadre horizontal<input type="range" id="px" value="${F.px}"></label><label>Encuadre vertical<input type="range" id="py" value="${F.py}"></label>
  <label>Alto de la tarjeta<input type="range" data-sz="h" min="150" max="400" value="${F.sz.h}"></label>
  <label>Tamaño del nombre<input type="range" data-sz="sn" min="12" max="44" value="${F.sz.sn}"></label>
  <label>Tamaño de los días<input type="range" data-sz="sd" min="20" max="80" value="${F.sz.sd}"></label>
  <label>Tamaño del texto de abajo<input type="range" data-sz="ss" min="10" max="30" value="${F.sz.ss}"></label></div>
 <div class="k"><div class="h">${I.edit}Datos</div>
  <label>Nombre (opcional)<input id="name" value="${esc(it?.name||'')}" placeholder="Ej: Avena"></label>
  <label><span id="ldate"></span><input type="date" id="date" value="${esc((it?.type=='cmp'?c.start:it?.date)||today())}"></label>
  <label>Categoría<select id="cat">${CATS.map(x=>`<option ${x==(it?.cat||CATS[0])?'selected':''}>${x}</option>`).join('')}</select></label>
  <label>Descripción (opcional)<textarea id="desc" rows="2">${esc(it?.desc||'')}</textarea></label>
  <label id="lrep">Repetición<select id="rep">${Object.entries(REP).map(([k,v])=>`<option value="${k}" ${k==(it?.rep||'no')?'selected':''}>${v}</option>`).join('')}</select></label>
  <div id="cmpf"><label>Cantidad (opcional)<input id="qty" type="number" inputmode="decimal" min="0" step="any" value="${c.qty||''}" placeholder="Ej: 2"></label>
  <label>Unidad<select id="unit">${Object.entries({kg:'Kilos',L:'Litros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==(c.unit||'kg')?'selected':''}>${v}</option>`).join('')}</select></label>
  <label>Precio total en pesos (opcional)<input id="price" type="number" inputmode="numeric" min="0" value="${c.price||''}" placeholder="Ej: 2400"></label></div>
 </div><button class="b" data-a="save">Guardar</button>`;
 paintForm()}
function paintForm(){document.querySelectorAll('[data-type]').forEach(b=>b.classList.toggle('on',b.dataset.type==F.type));
 $('#cmpf').hidden=F.type!='cmp';$('#lrep').hidden=F.type!='run';$('#ldate').textContent=F.type=='cmp'?'Fecha de inicio':'Fecha';
 const p=$('#prev'),z=F.sz;p.style.cssText='margin:0;width:100%;min-height:'+z.h+'px;'+bg(F);p.innerHTML=cardIn({name:$('#name')?.value.trim()},z,'66 días','Texto de ejemplo')}
async function saveForm(){const name=$('#name').value.trim(),date=$('#date').value;
 if(!date)return alert('Elige una fecha.');
 const old=items.find(x=>x.id==F.id),it=old?structuredClone(old):{id:crypto.randomUUID(),cycles:[]};
 Object.assign(it,{name,sz:{...F.sz},type:F.type,photo:F.photo,px:F.px,py:F.py,cat:$('#cat').value,desc:$('#desc').value.trim()});
 if(F.type=='cmp'){const d={start:date,qty:+$('#qty').value||0,unit:$('#unit').value,price:+$('#price').value||0},prev=it.cycles[it.cycles.length-2];
  if(prev&&date<prev.end)return alert('La fecha de inicio no puede ser anterior al término del ciclo pasado ('+fd(prev.end)+').');
  if(it.cycles.length)Object.assign(it.cycles[it.cycles.length-1],d);else it.cycles.push({...d,away:[]});
  it.date=it.date||date;it.rep='no'}
 else{it.date=date;it.rep=$('#rep').value}
 it.tries=it.tries||[];
 await save(it);history.replaceState(null,'','#');go('ver/'+it.id);render()}
let BR=[];
const jget=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return r.json()};
async function bsSearch(q){const g=$('#bsg'),m=$('#bsm');BR=[];g.innerHTML='';m.textContent='Buscando…';
 const [ov,wk]=await Promise.allSettled([
  jget('https://api.openverse.org/v1/images/?page_size=20&q='+encodeURIComponent(q)).then(d=>(d.results||[]).map(x=>({th:x.thumbnail||x.url,full:x.url,src:'Openverse'}))),
  jget('https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=20&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*&gsrsearch='+encodeURIComponent(q)).then(d=>Object.values(d.query?.pages||{}).map(p=>p.imageinfo?.[0]).filter(i=>i&&/\.(jpe?g|png|webp)$/i.test(i.url)).map(i=>({th:i.thumburl||i.url,full:i.url,src:'Wikimedia'})))]);
 if(ov.status=='rejected'&&wk.status=='rejected')return m.textContent='No se pudo buscar. Revisa tu conexión.';
 const a=ov.value||[],b=wk.value||[];BR=[];for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])BR.push(a[i]);if(b[i])BR.push(b[i])}
 m.textContent=BR.length?'Toca una imagen para verla.':'Sin resultados. Prueba con otra palabra.';
 g.innerHTML=BR.map((x,i)=>`<button data-a="bsel" data-i="${i}" aria-label="Imagen ${i+1}"><img src="${esc(x.th)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></button>`).join('')}
function bsOpen(){const o=document.createElement('div');o.id='bs';
 o.innerHTML=`<div class="top"><button class="ib" data-a="bsclose" aria-label="Cerrar">${I.back||'←'}</button><div class="ti">Buscar imagen</div></div>
 <div class="k"><label>¿Qué buscas?<input id="bq" value="${esc($('#name').value.trim())}" placeholder="Ej: avena"></label><button class="b" data-a="bsgo" style="margin:12px 0 0;width:100%">Buscar</button><p class="p mut" id="bsm" style="margin-top:10px;font-size:13px"></p></div>
 <div id="bsg"></div><div id="bsv" hidden></div>`;document.body.appendChild(o);document.body.style.overflow='hidden';
 if($('#bq').value)bsSearch($('#bq').value.trim())}
function bsClose(){$('#bs')?.remove();document.body.style.overflow=''}
async function bsPick(i){const x=BR[i],m=$('#bsm');m.textContent='Guardando imagen…';
 for(const u of [x.th,x.full]){try{const r=await fetch(u);if(!r.ok)continue;const bl=await r.blob();if(!/^image\//.test(bl.type))continue;await new Promise((ok,no)=>{const im=new Image(),url=URL.createObjectURL(bl);im.onload=()=>{const k=Math.min(1,1100/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=im.width*k;cv.height=im.height*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);F.photo=cv.toDataURL('image/jpeg',.8);URL.revokeObjectURL(url);ok()};im.onerror=no;im.src=url});paintForm();return bsClose()}catch{}}
 $('#bsv').hidden=true;$('#bsg').hidden=false;m.textContent='No se pudo guardar esa imagen. Prueba con otra.'}
function readPhoto(file){if(!file)return;const u=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{const k=Math.min(1,1100/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=im.width*k;cv.height=im.height*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);F.photo=cv.toDataURL('image/jpeg',.8);URL.revokeObjectURL(u);paintForm()};
 im.onerror=()=>alert('No se pudo leer esa imagen.');im.src=u}

const actions=it=>`<button class="ib" data-a="edit" aria-label="Editar">${I.edit}</button><button class="ib" data-a="del" aria-label="Eliminar">${I.del}</button>`;
function detailCmp(it){const{done,cur}=parts(it);let h=head(it.name,actions(it))+card(it,'div');
 if(it.desc)h+=sec(I.cal,'Descripción',esc(it.desc));
 const u=UNITS[cur.unit]||UNITS.kg;
 h+=sec(I.his,'Ciclo actual',`Partió el <b>${fd(cur.start)}</b><br>Llevas <b>${dias(cur.total)}</b>${cur.away?`, ${cur.home} en casa`:''}${cur.qty?`<br>Cantidad: <b>${num(cur.qty,2)} ${cur.unit=='un'?'unidades':cur.unit}</b>`:''}${cur.price?`<br>Precio: <b>${$$(cur.price)}</b>`:''}`);
 const b=done[done.length-1],a=done[done.length-2];
 if(!b)h+=sec(I.tr,'Análisis','Aún no hay con qué comparar. El análisis aparece cuando termines este ciclo.');
 else if(!a)h+=sec(I.tr,'Análisis','Ya tienes un ciclo terminado. La comparación completa aparece cuando termines el actual.');
 else{const v=verdict(a,b);h+=`<div class="k v" style="--vc:${v.color}"><b class="t">${v.t}</b><div class="p">${esc(v.s)}</div></div>`}
 if(b){const L=(n,f)=>(a?`Anterior: ${f(a)}<br>`:'')+`${n}: ${f(b)}`;
  h+=sec(I.calc,'Cuánto duró',L('Último',c=>`<b>${dias(c.total)}</b>${c.away?`, ${c.home} en casa`:''}${c.qty?` (${num(c.qty,2)} ${c.unit})`:''}`));
  if(rate(b))h+=sec(I.his,'Consumo',L('Último',c=>{const x=UNITS[c.unit];return rate(c)?`<b>${num(c.qty*x.f/c.home,x.f==1?2:0)} ${x.sub} al día</b> · 1 ${x.d} = ${num(rate(c),1)} días`:'sin cantidad'}));
  if(b.price&&b.qty)h+=sec(I.tag,'Precio',L('Último',c=>c.price&&c.qty?`${$$(c.price)} · <b>${$$(c.price/c.qty)} por ${UNITS[c.unit].d}</b>`:'sin precio'));
  const pr=done.filter(c=>c.price>0&&c.home>0);
  if(pr.length){const day=pr.reduce((s,c)=>s+c.price,0)/pr.reduce((s,c)=>s+c.home,0),span=diff(done[0].start,today());
   let g=`Al día en casa: <b>${$$(day)}</b><br>`;
   const bought=(from,to)=>it.cycles.filter(c=>c.price>0&&c.start>from&&c.start<=to).reduce((s,c)=>s+c.price,0),t=today(),y1=add(t,-365);
   if(span>=365){const y=bought(y1,t);g+=`Al mes: <b>${$$(y/12)}</b><br>Este último año gastaste <b>${$$(y)}</b>`;
    if(span>=730){const p=bought(add(t,-730),y1);if(p>0){const q=Math.round((y/p-1)*100);g+=`<br>${q==0?'Lo mismo que':Math.abs(q)+'% '+(q>0?'más':'menos')+' que'} el año pasado (${$$(p)})`}}
   }else g+=`Al mes: <b>${$$(day*30)}</b> <span class="mut">estimado</span><br>Al año: <b>${$$(day*365)}</b> <span class="mut">estimado</span>`;
   h+=sec(I.tr,'Gasto a este ritmo',g)}
  const fm={};done.filter(c=>c.price>0&&c.qty>0&&c.unit==b.unit).forEach(c=>fm[c.qty]=c.price/c.qty);
  const fs=Object.entries(fm).sort((x,y)=>x[1]-y[1]);
  if(fs.length>1)h+=sec(I.star,'Qué formato te conviene',fs[0][1]==fs[1][1]?'Los dos te salen igual.':`<b>El de ${num(+fs[0][0],2)} ${b.unit}</b>: te sale ${$$(fs[1][1]-fs[0][1])} menos por ${UNITS[b.unit].d}.`);
  const tg=target(b,cur),end=add(cur.start,tg+cur.away);
  h+=sec(I.cal,'Cuándo comprar de nuevo',(end<today()?`Según el ciclo anterior, este ya debería estar por acabarse (fecha estimada: <b>${fd(end)}</b>).`:`Al ritmo del ciclo anterior, te duraría hasta el <b>${fd(end)}</b>.`)+' Cada día fuera corre la fecha.'+`</div>${gcal('Comprar '+it.name,end<today()?today():end)}<div>`);
  if(done.length<3)h+=sec(I.star,'Tu récord',`Aparece cuando tengas 3 ciclos terminados. Llevas ${done.length}.`);
  else{const byR=done.every(c=>rate(c)&&c.unit==b.unit),val=c=>byR?rate(c):c.home,s=done.map((c,i)=>({c,i})).sort((x,y)=>val(y.c)-val(x.c)),d=x=>`ciclo ${x.i+1} (${byR?num(val(x.c),1)+' días por '+UNITS[b.unit].d:dias(x.c.home)})`;
   h+=sec(I.star,'Tu récord',`El que más te rindió: <b>${d(s[0])}</b><br>El que menos: <b>${d(s[s.length-1])}</b>`)}
  const all=[...done,cur],mx=Math.max(1,...all.map(c=>c.total));
  h+=`<div class="k"><div class="h">${I.tr}Cuánto te ha durado</div><div class="bars">${all.map((c,i)=>`<div><span>${c.total} d</span><u class="${c.end?'':'a'}" style="height:${Math.max(3,c.total/mx*135)}px"></u><span class="mut">${c.end?'Ciclo '+(i+1):'Actual'}</span></div>`).join('')}</div></div>`}
 const aw=(c,ci)=>(it.cycles[ci].away||[]).map((x,j)=>`<div class="ab"><span>${x.kind} · ${dias(x.days)}</span><button class="ib" data-unaway="${ci}/${j}" aria-label="Quitar">${I.del}</button></div>`).join('');
 const n=it.cycles.length;
 h+=`<div class="k"><div class="h">${I.home}¿Estuviste fuera?</div>
  <label>Motivo<select id="akind"><option>Estuve de turno</option><option>No estuve en casa</option></select></label>
  <label>En qué ciclo<select id="acyc">${it.cycles.map((c,i)=>`<option value="${i}" ${i==n-1?'selected':''}>${c.end?'Ciclo '+(i+1)+' ('+fd(c.start)+')':'Actual'}</option>`).reverse().join('')}</select></label>
  <div class="row">${[7,14,28].map(x=>`<button data-away="${x}">+ ${x} días</button>`).join('')}<button data-away="0">Otro</button></div>
  ${it.cycles.map((c,i)=>(c.away||[]).length?`<label>${c.end?'Ciclo '+(i+1):'Actual'}</label>`+aw(c,i):'').join('')}
  <p class="p mut" style="margin-top:10px;font-size:13px">Se descuentan del consumo. Márcalos solo si nadie más lo usó mientras no estabas.</p></div>
  <button class="b" data-a="close">Se acabó / Empezar otro</button>`;
 app.innerHTML=h}
function closeForm(it){const c=it.cycles[it.cycles.length-1];
 app.innerHTML=head('Se acabó: '+it.name)+`<div class="k"><div class="h">${I.cal}Cerrar este ciclo</div><label>¿Qué día se acabó?<input type="date" id="end" value="${today()}" min="${c.start}" max="${today()}"></label></div>
 <div class="k"><div class="h">${I.tag}El nuevo</div><label>Fecha de inicio<input type="date" id="nstart" value="${today()}"></label>
 <label>Cantidad (opcional)<input id="nqty" type="number" inputmode="decimal" min="0" step="any" value="${c.qty||''}"></label>
 <label>Unidad<select id="nunit">${Object.entries({kg:'Kilos',L:'Litros',un:'Unidades'}).map(([k,v])=>`<option value="${k}" ${k==c.unit?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>Precio total en pesos (opcional)<input id="nprice" type="number" inputmode="numeric" min="0" value="${c.price||''}"></label></div>
 <button class="b" data-a="doclose">Guardar y empezar otro</button>`}
async function doClose(it){const e=$('#end').value,s=$('#nstart').value,n=structuredClone(it),c=n.cycles[n.cycles.length-1];
 if(!e||!s)return alert('Completa las fechas.');
 if(e<c.start||e>today())return alert('La fecha de término debe estar entre el '+fd(c.start)+' y hoy.');
 if(s<e)return alert('El nuevo no puede partir antes de que se acabe el anterior.');
 c.end=e;n.cycles.push({start:s,qty:+$('#nqty').value||0,unit:$('#nunit').value,price:+$('#nprice').value||0,away:[]});
 await save(n);history.back()}
function detailRun(it){const v=view(it);let h=head(it.name,actions(it))+card(it,'div');
 if(it.desc)h+=sec(I.cal,'Descripción',esc(it.desc));
 if(v.up){const nd=nextDate(it);h+=sec(I.cal,'Fecha',`<b>${fd(nd)}</b><br>Repetición: ${REP[it.rep]}</div>${gcal(it.name,nd)}<div>`)}
 else{h+=sec(I.his,'Cuánto llevas',`<b>${ymd(it.date,today())}</b><br>${num(Math.floor(v.n/7))} semanas completas<br>Desde el ${fd(it.date)}`);
  const goal=[7,30,60,90,120,150,180,270,365].find(x=>x>v.n)||(Math.floor(v.n/365)+1)*365,gd=add(it.date,goal);
  h+=sec(I.star,'Próxima meta',`Llegas a <b>${dias(goal)}</b> el <b>${fd(gd)}</b>.<br>Te faltan ${dias(goal-v.n)}.</div>${gcal(it.name+': '+goal+' días',gd)}<div>`);
  const t=it.tries||[],best=t.length?Math.max(...t.map(x=>diff(x.start,x.end))):null;
  h+=sec(I.tr,'Tus intentos',best===null?'Esta es tu <b>primera racha</b> y por ahora es tu récord. Si la cortas, aquí verás cuánto duró cada intento.':t.map((x,i)=>`Intento ${i+1}: <b>${dias(diff(x.start,x.end))}</b>`).join('<br>')+`<br>Actual: <b>${dias(v.n)}</b><br><br>`+(v.n>best?`Superaste tu mejor racha por ${dias(v.n-best)}.`:v.n==best?'Igualaste tu mejor racha.':`Tu mejor racha es de ${dias(best)}. Te faltan ${dias(best-v.n)} para igualarla.`));
  h+='<button class="b g" data-a="cut">Se cortó / Empezar de nuevo</button>'}
 app.innerHTML=h}
function tools(){const t=today();
 app.innerHTML=head('Herramientas')+`<div class="k"><div class="h">${I.calc}Días entre dos fechas</div><label>Desde<input type="date" id="d1" value="${t}"></label><label>Hasta<input type="date" id="d2" value="${t}"></label><div id="r1" style="text-align:center;font-size:36px;padding-top:12px"></div></div>
 <div class="k"><div class="h">${I.cal}Fecha en X días</div><label>Sumar días a hoy<input type="number" id="dx" value="30"></label><div id="r2" style="text-align:center;font-size:28px;padding-top:12px"></div></div>
 <div class="k"><div class="h">${I.cloud}Respaldo</div><div class="p mut">Incluye contadores, fotos e historial.</div><button class="b" data-a="export">Exportar respaldo</button><button class="b g" data-a="import">Importar respaldo</button></div>`;
 calcTools()}
function calcTools(){const a=$('#d1').value,b=$('#d2').value,x=parseInt($('#dx').value);$('#r1').textContent=a&&b?dias(Math.abs(diff(a,b))):'';$('#r2').textContent=Math.abs(x)<1e5?fd(add(today(),x)):''}
function exportar(){const u=URL.createObjectURL(new Blob([JSON.stringify({app:'contador-de-dias',version:APP_VERSION,items})],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='respaldo-contador-de-dias-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);setPend(0);okMsg('✓ Respaldo exportado');render()}
const okDate=s=>typeof s=='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(D(s));
function valid(x){return x&&typeof x.id=='string'&&typeof x.name=='string'&&(x.photo===''||/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.photo))
 &&(x.type=='run'?okDate(x.date)&&x.rep in REP&&(x.tries||[]).every(t=>okDate(t.start)&&okDate(t.end)):x.type=='cmp'&&Array.isArray(x.cycles)&&x.cycles.length&&x.cycles.every(c=>okDate(c.start)&&(!c.end||okDate(c.end))&&c.unit in UNITS&&(c.away||[]).every(w=>Number.isFinite(w.days)&&typeof w.kind=='string')))}
async function importar(f){if(!f)return;let d;try{d=JSON.parse(await f.text())}catch{return alert('Ese archivo no es un respaldo válido.')}
 if(d?.app!='contador-de-dias'||!Array.isArray(d.items)||!d.items.every(valid))return alert('Ese archivo no es un respaldo válido.');
 if(items.length&&!confirm(`Esto reemplaza tus ${items.length} contadores actuales por los ${d.items.length} del respaldo. ¿Continuar?`))return;
 const clean=d.items.map(x=>({...x,sz:szOf(x),px:+x.px||50,py:+x.py||50,cycles:(x.cycles||[]).map(c=>({...c,qty:+c.qty||0,price:+c.price||0,away:(c.away||[]).map(w=>({days:w.days,kind:esc(w.kind)}))}))}));
 try{await write(s=>{s.clear();clean.forEach(x=>s.put(x))})}catch(e){return alert('No se pudo importar: '+e)}
 items=clean;setPend(0);alert('Respaldo importado.');history.back()}

document.addEventListener('click',async e=>{const el=e.target.closest('[data-a],[data-id],[data-tab],[data-cat],[data-type],[data-away],[data-unaway]');if(!el)return;
 const d=el.dataset,it=items.find(x=>x.id==location.hash.split('/')[1]);
 if(d.id){if(el.tagName=='BUTTON')go('ver/'+d.id);return}
 if(d.tab){tab=d.tab;return render()}
 if(d.cat){cat=d.cat;return render()}
 if(d.type){F.type=d.type;return paintForm()}
 if(d.away!==undefined){let n=+d.away||parseInt(prompt('¿Cuántos días estuviste fuera?'));if(!(n>0))return;
  const c=structuredClone(it),cy=c.cycles[+$('#acyc').value],k=cyc(cy);if(k.away+n>k.total)return alert(`Ese ciclo lleva ${dias(k.total)} y ya tiene ${k.away} marcados fuera. No puedes descontar más días de los que duró.`);
  (cy.away=cy.away||[]).push({kind:$('#akind').value,days:n});await save(c);return render()}
 if(d.unaway){if(!confirm('¿Quitar estos días fuera?'))return;const c=structuredClone(it),[i,j]=d.unaway.split('/');c.cycles[i].away.splice(j,1);await save(c);return render()}
 switch(d.a){
  case'back':return history.length>1?history.back():go('');
  case'new':return go('nuevo');
  case'tools':return go('herramientas');
  case'theme':{const t=document.documentElement.dataset.t=='l'?'d':'l';document.documentElement.dataset.t=t;try{localStorage.setItem('contador-tema',t)}catch{}return render()}
  case'gal':return $('#fGal').click();
  case'cam':return $('#fCam').click();
  case'google':window.open('https://www.google.com/search?tbm=isch&q='+encodeURIComponent($('#name').value.trim()),'_blank','noopener');return;
  case'bsopen':return bsOpen();
  case'bsclose':return bsClose();
  case'bsgo':{const q=$('#bq').value.trim();if(q)bsSearch(q);return}
  case'bsel':{const x=BR[+d.i],v=$('#bsv');$('#bsg').hidden=true;v.hidden=false;v.innerHTML=`<div class="k"><img src="${esc(x.th)}" alt="" style="width:100%;border-radius:10px;display:block"><p class="p mut" style="font-size:12px;margin-top:8px">Fuente: ${x.src}</p><button class="b" data-a="bspick" data-i="${d.i}" style="margin:12px 0 0;width:100%">Elegir esta</button><button class="b g" data-a="bsback" style="margin:10px 0 0;width:100%">Volver a los resultados</button></div>`;return}
  case'bsback':$('#bsv').hidden=true;$('#bsg').hidden=false;return;
  case'bspick':return bsPick(+d.i);
  case'nophoto':F.photo='';return paintForm();
  case'save':return saveForm();
  case'edit':return go('editar/'+it.id);
  case'del':if(confirm(`¿Eliminar "${it.name}" con todo su historial? No se puede deshacer.`)){await write(s=>s.delete(it.id));items=items.filter(x=>x.id!=it.id);setPend(pend()+1);go('')}return;
  case'close':if(parts(it).cur.start>today())return alert('Este ciclo todavía no parte.');return go('cerrar/'+it.id);
  case'doclose':return doClose(it);
  case'cut':if(confirm('¿Se cortó la racha? Se guarda este intento y el contador parte de cero hoy.')){const c=structuredClone(it);(c.tries=c.tries||[]).push({start:c.date,end:today()});c.date=today();await save(c);render()}return;
  case'later':later=true;return render();
  case'export':return exportar();
  case'import':return $('#fImp').click();}
});
document.addEventListener('input',e=>{const t=e.target;if(t.id=='px'||t.id=='py'){F[t.id]=+t.value;paintForm()}if(t.dataset.sz){F.sz[t.dataset.sz]=+t.value;paintForm()}if(t.id=='name'&&F)paintForm();if(['d1','d2','dx'].includes(t.id))calcTools()});
addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.id=='bq'){const q=e.target.value.trim();if(q)bsSearch(q)}});
for(const id of['fGal','fCam'])$('#'+id).onchange=e=>{readPhoto(e.target.files[0]);e.target.value=''};
$('#fImp').onchange=e=>{importar(e.target.files[0]);e.target.value=''};
addEventListener('hashchange',()=>{render();scrollTo(0,0)});
try{document.documentElement.dataset.t=localStorage.getItem('contador-tema')||'d'}catch{}
open().then(render,e=>{app.textContent='No se pudo abrir el almacenamiento: '+e});
navigator.storage?.persist?.();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');

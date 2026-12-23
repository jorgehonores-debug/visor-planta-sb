'use strict';
const $=id=>document.getElementById(id), key='sb-terr-2312-v21', token=key+'-llave', local=location.protocol==='file:', db={};
const text=(id,t)=>$(id).textContent=t, show=(id,b)=>$(id).hidden=!b;
const el=(tag,cls='',t='')=>{let e=document.createElement(tag);e.className=cls;e.textContent=t;return e};
const option=(s,v,t)=>s.add(new Option(t,v)), norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const date=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,19).replace('T',' ');
const fmt=v=>Number(v).toLocaleString('es-CL',{maximumFractionDigits:3});
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let data,rows,groups,eq,cur='01',done=false,scale=1.85,mem=false,stored='';
const colors=['#3D6012','#094A67','#953D1B','#603C75'],states=['Pendiente','Medido','Revisar','No accesible','No existe'];
function warn(t){text('warning',t);show('warning',!!t)}
function persist(){
 try{
  if((localStorage.getItem(key)||'')!==stored){warn('Hay otra pestaña con cambios. Descarga un respaldo y vuelve a abrir antes de combinar.');text('saved','Conflicto de pestañas');mem=true;return}
  stored=JSON.stringify(db);localStorage.setItem(key,stored);mem=false;text('saved','✓ Guardado local')
 }catch{mem=true;text('saved','Solo en memoria');warn('No hay almacenamiento local. Descarga un respaldo antes de salir.')}
}
const valid=v=>/^\d{1,8}([.,]\d{1,3})?$/.test(v)&&Number(v.replace(',','.'))>0;
const num=v=>Number(v.replace(',','.'));
const get=k=>db[k]||['','','','',''];
const status=k=>get(k)[1]||'Pendiente';
const closed=k=>['Medido','No existe'].includes(status(k));
const calc=()=>['01A','05A'].every(k=>status(k)==='Medido'&&valid(get(k)[0]))?Math.round((num(get('01A')[0])+num(get('05A')[0]))*1000)/1000:null;
function filter(r){
 const f=$('filter').value;
 return (f==='Todas'||f===r[4])&&(!$('pending').checked||(!closed(r[0])&&r[4]!=='Documentada'&&!(r[4]==='Calculable'&&calc())))
}
function progress(){
 let f=rows.filter(r=>r[4]==='Terreno'),n=f.filter(r=>status(r[0])==='Medido').length,m=f.filter(r=>!closed(r[0])).length;
 text('count',n+' de '+f.length+' medidas');text('remaining',m+' pendientes en terreno');$('progress').style.width=100*n/f.length+'%';
 text('summary',n+' medidas de campo y '+eq.filter(r=>get('eq-'+r[0]).slice(0,4).some(Boolean)).length+' equipos anotados.');
 if($('calc'))text('calc',calc()?'Suma calculada · '+fmt(calc())+' mm':'Se completará al medir 01A y 05A.')
}
function label(parent,title,kind,ph,val,oninput){
 let l=el('label','',title),input=el(kind);input.value=val;input.placeholder=ph;input.maxLength=kind==='textarea'?1500:180;input.oninput=()=>oninput(input.value);l.append(input);parent.append(l);return input
}
function measurement([k,n,desc,h,cl,src,why,nom]){
 let box=el('article','box'),bar=el('div','row'),pill=el('span','id',k),a=[...get(k)];
 pill.style.background=colors[k.charCodeAt(2)-65];bar.append(pill,el('div','field',desc));box.append(bar);
 if(cl==='Calculable'){let c=el('div','ok');c.id='calc';box.append(c);return box}
 if(cl!=='Terreno'){
  let t=cl+(nom!=null?' · '+fmt(nom)+' mm':'');
  box.append(el('div',cl==='Documentada'?'ok':'notice',t),el('p','sub',why),el('p','sub',src))
 }
 let entry=el('div','entry'),v=el('div','value'),input=el('input'),s=el('select'),err=el('p','error');
 input.placeholder='mm';input.inputMode='decimal';input.autocomplete='off';input.maxLength=12;input.value=a[0];input.setAttribute('aria-label',k+' milímetros');input.id='mm'+k;
 s.setAttribute('aria-label','Estado '+k);states.forEach(t=>option(s,t,t));s.value=a[1]||states[0];
 v.append(input,el('span','','mm'));entry.append(v,s);box.append(entry,err);
 let details=el('details'),summary=el('summary','','Nota, foto y fuente');details.append(summary);box.append(details);
 function sync(change){
  const val=input.value.trim(),bad=val&&!valid(val);
  if(change==='value')s.value=bad?'Revisar':val?'Medido':'Pendiente';
  if(change==='status'&&val&&['No existe','No accesible','Pendiente'].includes(s.value)){
   if(confirm('¿Quitar el valor escrito de '+k+' para cambiar de estado?'))input.value='';else s.value=a[1]||'Pendiente'
  }
  if(change==='status'&&s.value==='Medido'&&!valid(input.value.trim())){s.value='Revisar';input.focus()}
  let wrong=input.value.trim()&&!valid(input.value.trim());
  err.textContent=wrong?'Usa milímetros positivos, sin miles, con hasta 3 decimales.':'';
  input.setAttribute('aria-invalid',String(!!wrong));box.classList.toggle('done',s.value==='Medido');
  summary.textContent=(a[2]||a[3]?'● ':'')+'Nota, foto y fuente';
  if(change){
   a[0]=input.value.trim();a[1]=s.value;a[4]=date();db[k]=a;persist();progress()
  }
 }
 input.oninput=()=>sync('value');s.onchange=()=>sync('status');
 label(details,'Observaciones','textarea','Ej. Brida distinta a la del plano',a[2],x=>{a[2]=x;sync('note')});
 label(details,'Nombre o número de foto','input','Ej. IMG_0241',a[3],x=>{a[3]=x;sync('note')});
 if(cl==='Terreno')details.append(el('p','sub',why+' · '+src));
 if(cl==='Documentada'){let override=el('details');override.append(el('summary','','Anotar diferencia con el plano'),entry,err);box.insertBefore(override,details);override.open=!!a[0]}
 sync();return box
}
function draw(step=0){
 let keys=Object.keys(groups).sort().filter(k=>groups[k].some(filter)),idx=keys.indexOf(cur);
 if(step){let a=keys.filter(k=>step>0?k>cur:k<cur);cur=step>0?(a[0]||keys[0]):(a[a.length-1]||keys[keys.length-1])}
 else if(idx<0)cur=keys[0];
 $('sheet').replaceChildren();
 for(let k of keys){let g=groups[k];option($('sheet'),k,k+' · '+g[0][1])}
 $('fields').replaceChildren();show('advance',!!cur);show('zoom',!!cur);show('legend',!!cur);
 for(let id of ['prev','next','sheet'])$(id).disabled=!cur;
 if(!cur){text('ref','');text('title','Sin pendientes en este filtro');text('hint','Desmarca Pendientes o elige otro grupo.');progress();return}
 $('sheet').value=cur;let arr=groups[cur],r=arr[0];text('title',r[1]);text('ref','LÁMINA '+cur+' / 28');text('hint',r[3]);
 $('preview').src='data:image/jpeg;base64,'+data.pics[cur];$('preview').alt=r[1]+' · '+arr.map(a=>a[0]).join(', ');
 for(let v of arr.filter(filter))$('fields').append(measurement(v));progress()
}
function go(n){draw(n);window.scrollTo(0,0)}
function equip(){
 let box=$('eqdata');box.replaceChildren();let r=eq.find(r=>r[0]===$('eq').value);if(!r){box.append(el('p','','Sin coincidencias. Prueba otro término.'));return}
 const id='eq-'+r[0],a=[...get(id)],left=el('div','box'),right=el('div','box');
 left.append(el('div','sub',r[1]+'   /   '+r[0]),el('h2','',r[2]),el('p','',r[3]),el('p','sub',r[4]),el('p','links',r[5]),el('p','notice',r[7]),el('p','sub',r[6]),el('p','',r[8]));
 right.append(el('h2','','Placa en terreno'));
 ['Marca','Modelo exacto','Serie o TAG','Foto y observaciones'].forEach((t,i)=>label(right,t,i===3?'textarea':'input','',a[i],v=>{a[i]=v;a[4]=date();db[id]=a;persist();progress()}));
 box.className='grid';box.append(left,right)
}
function search(){
 let term=norm($('search').value.trim());$('eq').replaceChildren();
 for(let r of eq)if(norm(r.slice(0,5).join(' ')).includes(term))option($('eq'),r[0],r[0]+' · '+r[2]);
 equip()
}
function save(name,blob){
 let a=el('a');a.href=URL.createObjectURL(blob);a.download=name+'_'+date().replace(/[ :]/g,'-');let ext=name==='Mediciones'?'xlsx':'json';a.download+='.'+ext;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function backup(){save('Respaldo_SB',new Blob([JSON.stringify({schema:key,when:date(),values:db},null,2)],{type:'application/json'}))}
async function restore(){
 let file=$('file').files[0];if(!file)return;
 try{
  if(file.size>5000000)throw Error();
  let x=JSON.parse(await file.text()),allowed=new Set(rows.filter(r=>r[4]!=='Calculable').map(r=>r[0]).concat(eq.map(r=>'eq-'+r[0])));
  if(x.schema!==key||!x.values||typeof x.values!=='object'||Array.isArray(x.values))throw Error();
  let records=Object.entries(x.values),conflicts=0;
  for(let [id,v] of records){
   if(!allowed.has(id)||!Array.isArray(v)||v.length!==5||!v.every(s=>typeof s==='string'&&s.length<2000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)))throw Error();
   if(!id.startsWith('eq-')&&(!states.includes(v[1])||(v[1]==='Medido'&&!valid(v[0]))))throw Error();
   if(db[id]&&JSON.stringify(v)!==JSON.stringify(db[id]))conflicts++
  }
  if(!confirm('Importar '+records.length+' registros. Se reemplazarán '+conflicts+' registros diferentes del teléfono. Los otros se conservan. ¿Continuar?'))return;
  Object.assign(db,x.values);persist();draw();equip();text('result','Respaldo incorporado. '+records.length+' registros.')
 }catch{text('result','El archivo no es un respaldo válido de este cuaderno. No se importaron datos.')}
 finally{$('file').value=''}
}
function excel(){
 const bad=rows.find(r=>get(r[0])[0]&&!valid(get(r[0])[0]));
 if(bad){alert('Corrige la medida '+bad[0]+' antes de exportar. El respaldo JSON sí conserva borradores.');$('mTab').click();$('filter').value='Todas';$('pending').checked=false;cur=bad[0].slice(0,2);draw();$('mm'+bad[0]).focus();return}
 $('excel').disabled=true;text('excel','Preparando…');
 setTimeout(()=>{try{
  let z=fflate.unzipSync(bytes(data.book));
  function write(sheet,fields,items){
   let path='xl/worksheets/sheet'+sheet+'.xml',xml=new DOMParser().parseFromString(fflate.strFromU8(z[path]),'application/xml'),ns=xml.documentElement.namespaceURI;
   if(xml.querySelector('parsererror'))throw Error('XML');
   items.forEach((vals,i)=>{if(!vals)return;vals.forEach((val,j)=>{
    if(val===''||val===null)return;
    let c=xml.querySelector('c[r="'+fields[j]+(i+5)+'"]');if(!c)throw Error('Celda '+fields[j]+(i+5));
    c.replaceChildren();let numeric=typeof val==='number';c.setAttribute('t',numeric?'n':'inlineStr');
    let node=xml.createElementNS(ns,numeric?'v':'is');
    if(numeric)node.textContent=String(val);else{let t=xml.createElementNS(ns,'t');t.textContent=String(val);node.append(t)}c.append(node)
   })});z[path]=fflate.strToU8(new XMLSerializer().serializeToString(xml))
  }
  write(2,'DEFGH',rows.map(([k])=>{if(k==='05C'&&calc())return [calc(),'Calculado','Suma de 01A y 05A','',date()];let a=db[k];return a?[a[0]?num(a[0]):'',...a.slice(1)]:null}));
  write(4,'KLMN',eq.map(([k])=>db['eq-'+k]?.slice(0,4)));
  save('Mediciones',new Blob([fflate.zipSync(z,{level:1})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
 }catch(e){alert('No se pudo preparar Excel. Guarda el respaldo JSON. '+e.message)}
 finally{$('excel').disabled=false;text('excel','↓ Excel completo')}},50)
}
function start(d){
 data=d;rows=d.rows;eq=d.eq;groups={};
 for(let r of rows)(groups[r[0].slice(0,2)]??=[]).push(r);
 try{stored=localStorage.getItem(key)||'';Object.assign(db,JSON.parse(stored||'{}'));persist()}catch{mem=true;warn('Almacenamiento no disponible. Descarga respaldos antes de salir.')}
 for(let f of ['Terreno','Placa o plano','Opcional','Documentada','Calculable','Todas'])option($('filter'),f,f+' · '+rows.filter(r=>r[4]===f||f==='Todas').length)
 $('filter').onchange=$('pending').onchange=()=>draw();$('sheet').onchange=()=>{cur=$('sheet').value;go(0)};
 $('prev').onclick=()=>go(-1);$('next').onclick=$('advance').onclick=()=>go(1);
 $('zoom').onclick=()=>{$('large').src=$('preview').src;text('caption','Lámina '+cur);scale=1.85;$('large').style.width='185%';$('photo').showModal();$('paper').scrollTo(0,0)};
 $('less').onclick=()=>{$('large').style.width=100*(scale=Math.max(1,scale-.45))+'%'};$('more').onclick=()=>{$('large').style.width=100*(scale=Math.min(4,scale+.45))+'%'};
 document.querySelectorAll('.close').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
 $('search').oninput=search;$('eq').onchange=equip;
 function tab(m){show('measure',m);show('equipment',!m);$('mTab').classList.toggle('active',m);$('eTab').classList.toggle('active',!m);if(m)draw();window.scrollTo(0,0)}
 $('mTab').onclick=()=>tab(true);$('eTab').onclick=()=>tab(false);
 $('backup').onclick=()=>{progress();$('tools').showModal()};$('saveJSON').onclick=$('export').onclick=backup;$('upload').onclick=()=>$('file').click();$('file').onchange=restore;
 $('excel').onclick=excel;show('lock',!local);
 $('lock').onclick=()=>{if(confirm('Descarga el respaldo antes de continuar. Esta acción borra los datos locales de este cuaderno y obliga a usar de nuevo el QR. ¿Continuar?')){localStorage.removeItem(token);localStorage.removeItem(key);location.reload()}};
 show('locked',false);show('tabs',true);show('foot',true);search();tab(true);
 window.onbeforeunload=e=>{if(mem){e.preventDefault();e.returnValue=''}};
}
function network(t){text('network',t);text('netnote',t+'. El QR de acceso es privado. Conserva un respaldo JSON.')}
async function access(raw){
 let code=raw.trim().split('#').pop();
 if(!code){text('welcome','Abre tu acceso privado');show('unlock',true);return}
 try{
  const k=await crypto.subtle.importKey('raw',bytes(code.replace(/-/g,'+').replace(/_/g,'/')),{name:'AES-GCM'},false,['decrypt']);
  let res=await fetch('cuaderno.bin');if(!res.ok)throw Error();
  const a=new Uint8Array(await res.arrayBuffer()),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12)},k,a.slice(12));
  const d=JSON.parse(new TextDecoder().decode(plain));
  try{localStorage.setItem(token,code)}catch{}
  start(d);network('En línea');
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>network('Listo sin señal')).catch(()=>network('Descarga el HTML para salir sin señal'))
 }catch{show('unlock',true);text('welcome','Falta abrir el cuaderno');text('explain','Conéctate y vuelve a escanear el QR privado, o pega el enlace completo.')}
}
if(local&&window.paquete){start(window.paquete);network('Copia sin conexión')}
else{
 let code=location.hash.slice(1);if(code)history.replaceState(null,'',location.pathname);
 try{code=code||localStorage.getItem(token)||''}catch{}
 $('enter').onclick=()=>access($('pass').value);access(code)
}

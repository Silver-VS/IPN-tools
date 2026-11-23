/* Render y controles propios de Desempeño; el motor académico permanece compartido. */
const FORMA_COLOR={Ordinario:'--ipn-ok',Extraordinario:'--ipn-aviso',ETS:'--ch-alert',Recurse:'--rel-pre',Equivalencia:'--ipn-tenue',Revalidación:'--n4',Dictamen:'--n6','No identificada':'--ipn-linea'};
const LIB_PLOT=[['../assets/vendor/d3-7.9.0.min.js','sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i'],
  ['../assets/vendor/plot-0.6.17.min.js','sha384-JUpn2GgRr0gxU0xOBd8D8P634jhRCwobtG8G2MMEkX1RnGJ7/FJNnuukpfT+H2w1']];
let PLOT_P=null;
const cargarPlot=()=>window.Plot?Promise.resolve():PLOT_P||(PLOT_P=LIB_PLOT.reduce((p,[src,sri])=>p.then(()=>new Promise((ok,no)=>{
  const s=document.createElement('script');s.src=src;s.integrity=sri;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{
    PLOT_P=null;
    console.error('SATE: biblioteca de gráficas no disponible',{unidad:UNIDAD,ruta:location.hash,archivo:src,integridad:sri});
    s.remove();no(new Error(SATE.texto('sate.desempeno.error_graficas')));
  };document.head.appendChild(s)})),Promise.resolve()));

let ST_RENDER=0;
let RITMO_ESCENARIO='ritmo',RITMO_CARGA=null;
let RGE_CITAS=null,RGE_CITAS_PROMESA=null;
const trayectoriaAbierta=(id,inicial=false)=>store.get('trayectoria.seccion.'+id,id==='kardex'||!MQ_PHONE.matches&&inicial);
const KX_FILTRO={};
const kardexFiltro=()=>({periodo:'*',estado:'*',...store.get('trayectoria.kardex.'+S.car,{}),...KX_FILTRO[S.car]});
const kardexPeriodoActual=periodos=>{
  const idx=perIdx(ALUMNO.periodo_actual||DATA.calendario?.periodo);
  return periodos.find(p=>idx!=null&&perIdx(p)===idx)||periodos.at(-1)||'*';
};
const kardexFueraOrdinario=(r,intentos)=>intentos>=2||/^(EXT|ETS|REC)$/.test(r.codigo);
const kardexMostrarReinicio=periodo=>periodo!=='*';
const filasKardex=()=>{
  const c=cur(), A=ALUMNO;
  return [...(A.acreditadas||[]).filter(r=>r&&notaValida(r[1])!=null).map(r=>({...r,acreditada:true})),
    ...(A.kardex_reprobadas||[]).filter(r=>r&&Number.isFinite(+r[1])&&+r[1]>=0&&+r[1]<6).map(r=>({...r,acreditada:false}))]
    .map(r=>({clave:r[0],cal:+r[1],periodo:r[2]||'',codigo:r[3]||'',nombre:pretty(c[r[0]]?.[0]||ALUMNO.materias?.[r[0]]?.[0]||r[0]),cr:ALUMNO.creditos_materias?.[r[0]]??c[r[0]]?.[1]??null,acreditada:r.acreditada,adeudo:!r.acreditada&&!(A.acreditadas||[]).some(a=>a[0]===r[0])}))
    .sort((a,b)=>(perIdx(b.periodo)??-1)-(perIdx(a.periodo)??-1)||a.clave.localeCompare(b.clave,'es'));
};
function renderKardexLista(){
  const rows=filasKardex(), periodos=[...new Set(rows.map(r=>r.periodo).filter(Boolean))].sort((a,b)=>(perIdx(a)??-1)-(perIdx(b)??-1));let filtro=kardexFiltro();
  const guardado=store.get('trayectoria.kardex.'+S.car,{});
  if(filtro.periodo!=='*'&&!periodos.includes(filtro.periodo)||guardado.periodo==null&&!KX_FILTRO[S.car])filtro={...filtro,periodo:kardexPeriodoActual(periodos)};
  KX_FILTRO[S.car]=filtro;
  const aprobadas=(ALUMNO.acreditadas||[]).map(r=>notaValida(r?.[1])).filter(v=>v!=null), media=aprobadas.length?aprobadas.reduce((a,b)=>a+b,0)/aprobadas.length:null;
  const tx=(k,v)=>esc(SATE.texto('sate.trayectoria.kardex_'+k,v)), veces=k=>Math.max(rows.filter(r=>r.clave===k).length,...(ALUMNO.reprobadas_periodo||[]).filter(r=>r[0]===k).map(r=>+r[2]||1));
  const visibles=rows.filter(r=>(filtro.periodo==='*'||r.periodo===filtro.periodo)&&(filtro.estado==='*'||filtro.estado==='acreditadas'&&r.acreditada||filtro.estado==='reprobadas'&&!r.acreditada||filtro.estado==='multi'&&kardexFueraOrdinario(r,veces(r.clave))||filtro.estado==='eqv'&&/^(EQV|REV|DIC)$/.test(r.codigo))).sort((a,b)=>Number(b.adeudo)-Number(a.adeudo));
  const chip=r=>`<span class="kx-nota kx-g${r.cal>=9?'9':r.cal>=8?'8':r.cal>=6?'6':'5'}" title="${esc(r.clave+' · '+r.nombre+' · '+(FORMAS[r.codigo]||r.codigo))}">${r.cal}${({EXT:'E',ETS:'T',REC:'R',EQV:'Q',REV:'Q',DIC:'Q'})[r.codigo]?`<sub>${({EXT:'E',ETS:'T',REC:'R',EQV:'Q',REV:'Q',DIC:'Q'})[r.codigo]}</sub>`:''}</span>`;
  const medias=periodos.map(p=>{const rs=rows.filter(r=>r.periodo===p);return rs.reduce((s,r)=>s+r.cal,0)/rs.length});
  const strip=$('#kx-periodos');strip.innerHTML=periodos.map((p,i)=>{const rs=rows.filter(r=>r.periodo===p), delta=i?medias[i]-medias[i-1]:0, cr=rs.every(r=>r.cr!=null)?fmtCr(rs.reduce((s,r)=>s+(r.acreditada?+r.cr:0),0)):'—';return `<button type="button" class="chip kx-periodo" data-kx-periodo="${esc(p)}" aria-pressed="${filtro.periodo===p}"><span class="kx-periodo-cab"><b>${esc(p)}</b><strong>${medias[i].toFixed(2)} <small class="${delta<0?'kx-baja':'kx-sube'}">${i?delta>0?'▲':delta<0?'▼':'=':''}</small></strong></span><span class="kx-fichas">${rs.map(chip).join('')}</span><span class="kx-periodo-pie">${tx('unidades',{n:rs.length})}<span>${cr} ${tx('cr')}</span></span></button>`}).join('');
  centrarKardex();
  $('#kx-filtros').innerHTML=[['*','todos'],['reprobadas','riesgo'],['multi','multi'],['eqv','eqv']].map(([v,k])=>`<button type="button" class="chip" data-kx-estado="${v}" aria-pressed="${filtro.estado===v}"${v==='multi'?` title="${tx('multi_ayuda')}"`:''}>${tx(k)}</button>`).join('');
  $('#kx-todos').setAttribute('aria-pressed',String(filtro.periodo==='*'));
  $('#kx-todos').hidden=!kardexMostrarReinicio(filtro.periodo);
  $('#kx-cuenta').textContent=SATE.texto('sate.trayectoria.kardex_cuenta',{n:visibles.length,m:rows.length});
  $('#kx-prom-oficial').textContent=ALUMNO.promedio==null?'—':(+ALUMNO.promedio).toFixed(2);
  $('#kx-prom-acreditadas').textContent=media==null?'—':media.toFixed(2);
  const proy=promOficialSim(), proyEl=$('#kx-prom-proyeccion');proyEl.textContent=proy?`${proy.exacto?'':'≈ '}${proy.despues.toFixed(2)}`:'';proyEl.parentElement.parentElement.hidden=!proy;
  let grupo=null;
  $('#kx-lista').innerHTML=visibles.length?visibles.map(r=>{const g=r.adeudo?tx('adeudos'):esc(r.periodo)||'—', cab=g!==grupo?`<tr class="kx-grupo"><th colspan="6">${g}</th></tr>`:'';grupo=g;return `${cab}<tr${r.adeudo?' class="kx-adeudo"':''}><td data-label="${tx('ua')}"><b>${esc(r.clave)}</b> · ${esc(r.nombre)}${r.adeudo?` <strong class="kx-marca">${tx('adeudo')}</strong>`:''}</td><td data-label="${tx('periodo')}">${esc(r.periodo)||'—'}</td><td data-label="${tx('nota')}">${chip(r)}</td><td data-label="${tx('forma')}">${esc(FORMAS[r.codigo]||r.codigo)||'—'}</td><td data-label="${tx('veces')}">${veces(r.clave)}</td><td data-label="${tx('creditos')}">${r.cr==null?'—':fmtCr(r.cr)}</td></tr>`}).join(''):`<tr><td colspan="6">${tx('vacio')}</td></tr>`;
}
// Centra el periodo elegido; con el kárdex plegado la tira no mide nada, así que se repite al abrirlo.
function centrarKardex(){
  const strip=$('#kx-periodos'), sel=strip?.querySelector('[aria-pressed="true"]');
  if(!sel||!strip.clientWidth||typeof strip.scrollTo!=='function')return;
  strip.scrollTo({left:Math.max(0,sel.offsetLeft-(strip.clientWidth-sel.offsetWidth)/2),behavior:'instant'});
}
function kardexCurso(){
  const tx=k=>esc(SATE.texto('sate.trayectoria.kardex_'+k)), A=ALUMNO;
  const claves=[...new Set(A.en_curso??(A.horario_inscrito||[]).map(h=>h[1]))];
  const filas=claves.map(k=>{const h=(A.horario_inscrito||[]).find(h=>h[1]===k), cr=A.creditos_materias?.[k]??cur()[k]?.[1], dato=c=>h?.[c]??(c==='grupo'?h?.[0]:null);return {ua:`<span class="kx-curso-materia"><b>${esc(k)}</b> ${esc(pretty(cur()[k]?.[0]||h?.[2]||k))}</span>`,grupo:dato('grupo'),creditos:cr==null?'':fmtCr(cr),p1:dato('p1'),p2:dato('p2'),p3:dato('p3'),final:dato('final')}});
  const cols=['ua','grupo','creditos','p1','p2','p3','final'].filter(c=>c==='ua'||filas.some(f=>f[c]!=null&&String(f[c]).trim()!==''));
  const celda=(c,f)=>`<td${c==='ua'?' class="kx-curso-ua"':''} data-label="${tx(c)}">${c==='ua'?f[c]:esc(f[c]??'')}</td>`;
  if(cols.every(c=>c==='ua'||c==='creditos'))return `<ul class="kx-curso-lista">${filas.map(f=>`<li>${f.ua}${f.creditos?`<span>${esc(f.creditos)} cr</span>`:''}</li>`).join('')||`<li>${tx('sin_curso')}</li>`}</ul>`;
  return `<table class="kx-tabla kx-curso"><thead><tr>${cols.map(k=>`<th scope="col">${tx(k)}</th>`).join('')}</tr></thead><tbody>${filas.map(f=>`<tr>${cols.map(c=>celda(c,f)).join('')}</tr>`).join('')||`<tr><td colspan="${cols.length}">${tx('sin_curso')}</td></tr>`}</tbody></table>`;
}
function prepararSeccion(el,id,dibujar){
  el.open=trayectoriaAbierta(id,id==='kardex'||id==='escenario'||id==='simulacion');
  let dibujada=false,turno=0;
  const abrir=()=>{if(!el.open||dibujada)return;dibujada=true;const actual=++turno;return Promise.resolve(dibujar?.(()=>el.open&&actual===turno)).catch(e=>{
    if(actual===turno)dibujada=false;console.error('SATE: fallo al abrir sección',{unidad:UNIDAD,carrera:S.car,seccion:id,error:e.message});
  })};
  // El primer toggle también se emite al montar: solo guardar cambios del usuario.
  let anterior=el.open;
  el.addEventListener('toggle',()=>{if(anterior!==el.open){anterior=el.open;store.set('trayectoria.seccion.'+id,el.open)}if(!el.open){dibujada=false;turno++}return abrir()});
  return abrir();
}
function metaResumen(D,H,incluyeActual){
  const M=metaCreditos(D,H,incluyeActual);
  if(!M.valida)return '<p class="muted">Escribe un número entero de periodos (1 o más).</p>';
  if(M.pendientes==null)return '<p class="muted">No se puede calcular: los créditos que te faltan no son consistentes. Actualiza tus datos del SAES.</p>';
  if(M.pendientes===0)return '<p><b>Ya completaste los créditos del plan.</b> Consulta con Gestión Escolar los demás requisitos para concluir tus estudios.</p>';
  // regla: lo que has aprobado por periodo, lo que necesitas y tu máximo autorizado
  const tope=Math.max(M.necesarios,D.ritmo||0,M.autorizada||0)*1.15||1, x=v=>(v/tope*100).toFixed(1)+'%';
  // «necesitas» arriba; «tu ritmo» y «máximo» abajo. En un mismo lado, si dos marcas quedan cerca (o junto al borde
  // derecho), la etiqueta de la izquierda se escribe hacia la izquierda de su línea para no encimarse.
  const pos=v=>v/tope*100, ab=[[D.ritmo||null,'ritmo','tu ritmo'],[M.autorizada,'max','máximo']].filter(m=>m[0]!=null).sort((p,q)=>p[0]-q[0]);
  // abajo: si las dos marcas están cerca, sus etiquetas van a lados opuestos; si el borde derecho no lo permite,
  // la de la izquierda baja a un segundo renglón
  const lugar=ab.map(([v])=>({izq:pos(v)>82,fila2:false}));
  if(ab.length===2&&pos(ab[1][0])-pos(ab[0][0])<16){lugar[0].izq=true;if(pos(ab[1][0])>82){lugar[1].izq=true;lugar[0].fila2=true}}
  const marca=(v,cls,t,lado,aIzq)=>v==null?'':`<span class="mt-m ${cls} ${lado}${aIzq?' izq':''}" style="left:${x(v)}"><span><b>${fmtCr(v)}</b> ${t}</span></span>`;
  const estado=M.autorizada==null?'No se conoce tu carga máxima autorizada para compararla.':M.supera?`Rebasa tu carga máxima autorizada (${fmtCr(M.autorizada)} cr).`:'Cabe en tu carga máxima autorizada; revisa también la seriación y que haya grupos.';
  // equivalencia aproximada en materias: promedio de créditos de las materias del plan que te faltan
  let porMat=null;try{const c=cur(),hechas=new Set(tr().done),cr=Object.keys(c).filter(k=>!hechas.has(k)&&!isElec(k)&&c[k][1]>0).map(k=>c[k][1]);if(cr.length)porMat=cr.reduce((a,b)=>a+b,0)/cr.length}catch(e){}
  const nMat=porMat?Math.max(1,Math.round(M.necesarios/porMat)):null;
  return `<p class="mt-h"><b>${fmtCr(M.necesarios)} créditos por periodo</b> ${ayudaCreditos()}${nMat?` <span class="mt-mat">≈ ${nMat} ${nMat===1?'materia':'materias'} por periodo ${info(`Aproximado con el promedio de créditos de las materias que te faltan (${porMat.toFixed(1)} créditos por materia).`)}</span>`:''}${M.fin!=null?` · de ${perName(M.inicio)} a ${perName(M.fin)}`:''}</p>
    <div class="mt-regla${M.supera?' supera':''}" aria-hidden="true"><i class="mt-zona" style="width:${M.autorizada!=null?x(M.autorizada):'100%'}"></i>
      ${marca(M.necesarios,'nec','necesitas','arriba',pos(M.necesarios)>82)}${ab.map(([v,c,t],j)=>marca(v,c,t,lugar[j].fila2?'abajo fila2':'abajo',lugar[j].izq)).join('')}</div>
    <p class="mt-e${M.supera?' warn':''}">${estado}${M.bajoMin?' Es menos que la carga mínima; requiere autorización.':''} ${info('Promedio de créditos que necesitas aprobar por periodo, no una lista exacta de materias. Tu carga autorizada puede cambiar cada periodo; los periodos se estiman con tu cita de reinscripción y tu kárdex.')}</p>`;
}

function datosRitmo(D,A){
  const historicos=D.porPer.filter(p=>!p.sim&&(D.actual==null||p.per<D.actual)).map(p=>({cr:p.cr,sim:false}));
  const calculo=SateUI.calcularRitmo(historicos,D.falta,A.avance?.cursados,A.carga?.duracion_max);
  const autorizada=SAES.autorizada(A), duracion=A.carga?.duracion_max, cursados=A.avance?.cursados;
  const disponibles=duracion!=null&&cursados!=null&&Number.isFinite(+duracion)&&Number.isFinite(+cursados)?+duracion-(+cursados):null;
  const minimo=D.falta>0&&disponibles>0?D.falta/disponibles:null;
  const maximo=Number.isFinite(autorizada)&&autorizada>0?autorizada:null;
  const pasoDato=v=>{const parte=Math.round(Math.abs(v%1)*100)/100;if(!parte)return 1;if(Math.abs(parte-.5)<.001)return .5;if(Math.abs(parte-.25)<.001||Math.abs(parte-.75)<.001)return .25;const s=String(v);return 10**-Math.min(s.includes('.')?s.length-s.indexOf('.')-1:0,3)};
  const paso=Math.min(...[minimo,maximo].filter(v=>v!=null).map(pasoDato));
  const rango=minimo!=null&&maximo!=null&&minimo<=maximo?{min:minimo,max:maximo,step:paso}:null;
  const claves=A.en_curso??(A.horario_inscrito||[]).map(h=>h[1]);
  const creditosCurso=claves.length&&claves.every(k=>cur()[k]?.[1]!=null)?claves.reduce((s,k)=>s+(+cur()[k][1]),0):null;
  return {...calculo,historicos,rango,disponibles,creditosCurso};
}
function htmlCitasRitmo(citas){
  const tx=k=>esc(SATE.texto('sate.trayectoria.ritmo.'+k));
  return [citas?.a48?`<p><a href="#/${UNIDAD}/guia/reglamentos/rge/art-48">${tx('guia48')}</a><q data-oficial="rge">${esc(citas.a48)}</q></p>`:'',citas?.a52?`<p><a href="#/${UNIDAD}/guia/reglamentos/rge/art-52">${tx('guia52')}</a><q data-oficial="rge">${esc(citas.a52)}</q></p>`:''].join('')||tx('citas_cargando');
}
async function citasRitmo(){
  try{
    const doc=await SATE.json('datos/reglamentos/rge.json'),a48=doc.articulos.find(a=>a.n==='48'),a52=doc.articulos.find(a=>a.n==='52');
    return {a48:a48?.fracciones?.find(f=>f.fr==='I')?.texto||'',a52:a52?.texto?.split(/(?<=\.)\s/)[0]||''};
  }catch(e){console.error('SATE: no se pudieron cargar las citas del RGE',{unidad:UNIDAD,ruta:location.hash,error:e.message});return {a48:'',a52:''}}
}
function htmlTuRitmo(D,A,citas,datos,esc,fmtCr){
  const tx=(k,v)=>esc(SATE.texto('sate.trayectoria.ritmo.'+k,v));
  const escenario=RITMO_ESCENARIO, falta=D.falta, meta=D.meta, actual=datos.creditosCurso;
  const ritmo=datos.ritmo, nBase=datos.nper;
  const escenarios={ritmo:{n:nBase,per:D.fin,ritmo,pendientes:falta,rebasa:datos.rebasa,explica:ritmo==null?tx('esc_ritmo_sin_dato'):tx('esc_ritmo',{n:datos.ritmoN,ritmo:fmtCr(ritmo),falta:falta==null?tx('sin_dato'):fmtCr(falta)})},
    aprueba:{n:null,per:null,ritmo:null,pendientes:null,explica:tx('esc_aprueba_sin_dato')},
    mantiene:{n:null,per:null,ritmo:null,pendientes:falta,explica:tx('esc_mantiene_sin_dato')},
    control:{n:null,per:null,ritmo:RITMO_CARGA,pendientes:falta,explica:tx('esc_control_sin_dato')}};
  if(escenario==='aprueba'&&Number.isFinite(+falta)&&actual!=null&&datos.historicos.length){
    const pendientes=Math.max(0,falta-actual),hist=[...datos.historicos.slice(-2),{cr:actual,sim:false}],r=SateUI.calcularRitmo(hist,pendientes,A.avance?.cursados,A.carga?.duracion_max);
    escenarios.aprueba={...r,per:r.nper===0?D.actual:meta+r.nper,ritmo:r.ritmo,pendientes,explica:tx('esc_aprueba',{creditos:fmtCr(actual),faltan:fmtCr(pendientes),ritmo:r.ritmo==null?'—':fmtCr(r.ritmo),n:r.nper??'—'})};
  }
  const cargaConstante=actual;
  if(escenario==='mantiene'&&Number.isFinite(+falta)&&cargaConstante>0){const r=SateUI.calcularRitmo([{cr:cargaConstante}],falta,A.avance?.cursados,A.carga?.duracion_max);escenarios.mantiene={...r,per:meta+r.nper-1,ritmo:cargaConstante,pendientes:falta,explica:tx('esc_mantiene',{creditos:fmtCr(cargaConstante),faltan:fmtCr(falta),n:r.nper})}}
  if(escenario==='control'&&Number.isFinite(+falta)&&RITMO_CARGA>0){const r=SateUI.calcularRitmo([{cr:RITMO_CARGA}],falta,A.avance?.cursados,A.carga?.duracion_max);escenarios.control={...r,per:meta+r.nper-1,ritmo:RITMO_CARGA,pendientes:falta,explica:tx('esc_control',{creditos:fmtCr(RITMO_CARGA),faltan:fmtCr(falta),n:r.nper})}}
  const s=escenarios[escenario]||escenarios.ritmo,n=s.n,per=s.per;
  const horizonte=Math.max(1,Math.min(40,Math.max(n??0,datos.disponibles??0)));
  const linea=Array.from({length:horizonte},(_,i)=>`<li class="ritmo-marca${n!=null&&i+1===n?' ritmo-fin':''}${datos.disponibles!=null&&i+1===datos.disponibles?' ritmo-limite':''}"><span>${i+1}</span></li>`).join('');
  const current=escenario==='control'?RITMO_CARGA:escenario==='mantiene'?cargaConstante:null;
  const helpRange=datos.rango?tx('rango_disponible',{min:fmtCr(datos.rango.min),max:fmtCr(datos.rango.max),paso:fmtCr(datos.rango.step)}):tx('rango_sin_dato');
  const progreso=D.total>0&&D.obt!=null?Math.max(0,Math.min(100,D.obt/D.total*100)):null;
  return `<section class="ritmo" aria-labelledby="ritmo-titulo"><header class="ritmo-cabecera"><h3 id="ritmo-titulo">${tx('titulo')}</h3><p>${tx('bajada')}</p></header>
    ${progreso!=null?`<div class="ritmo-creditos"><p>${tx('creditos_avance',{obtenidos:fmtCr(D.obt),total:fmtCr(D.total),faltan:D.falta==null?'—':fmtCr(D.falta)})}</p><div class="ritmo-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progreso.toFixed(1)}" aria-label="${tx('creditos_aria',{porcentaje:Math.round(progreso)})}"><i style="width:${progreso.toFixed(1)}%"></i></div></div>`:''}
    <div class="ritmo-resumen"><div><span>${tx('fecha')}</span><strong>${per!=null?esc(perName(per)):tx('fecha_sin_dato')}</strong><small>${n!=null?tx('periodos',{n}):tx('periodos_sin_dato')}</small></div><div><span>${tx('promedio')}</span><strong>${ritmo!=null?`${fmtCr(ritmo)} ${tx('creditos_por_periodo')}`:tx('ritmo_sin_dato')}</strong><small>${tx('promedio_n',{n:datos.ritmoN})}</small></div></div>
    <div class="ritmo-linea" role="img" aria-label="${tx('linea_aria',{n:horizonte})}"><ol>${linea}</ol><p>${datos.disponibles!=null?tx('limite',{n:datos.disponibles}):tx('limite_sin_dato')}</p></div>
    <section class="ritmo-escenarios" aria-labelledby="ritmo-escenarios-titulo"><h4 id="ritmo-escenarios-titulo">${tx('escenarios')}</h4><div class="ritmo-opciones" role="group" aria-label="${tx('escenarios')}">${[['ritmo','op_ritmo'],['aprueba','op_aprueba'],['mantiene','op_mantiene']].map(([id,k])=>`<button type="button" class="btn" data-ritmo-escenario="${id}" aria-pressed="${escenario===id}">${tx(k)}</button>`).join('')}</div><div class="ritmo-explicacion" id="ritmo-explicacion" aria-live="polite"><p>${s.explica}</p>${s.n!=null?`<p>${tx('resultado',{n:s.n,periodo:per!=null?perName(per):tx('fecha_sin_dato'),ritmo:fmtCr(s.ritmo??0)})}</p>`:''}${s.rebasa?`<p class="ritmo-aviso">${tx('plazo_rebasado')}</p>`:''}</div></section>
    <details class="sate-desp ritmo-ayuda"><summary>${tx('control_titulo')}</summary><div class="sate-desp__cuerpo"><p>${helpRange}</p>${datos.rango?`<label for="ritmo-carga">${tx('control_etiqueta')}</label><div class="ritmo-control"><input id="ritmo-carga" type="range" min="${datos.rango.min}" max="${datos.rango.max}" step="${datos.rango.step}" value="${current??Math.min(datos.rango.max,Math.max(datos.rango.min,datos.rango.min))}"><output id="ritmo-carga-valor">${current!=null?fmtCr(current):fmtCr(datos.rango.min)} ${tx('creditos_por_periodo')}</output></div>`:''}<p>${tx('control_ayuda')}</p></div></details>
    <details class="sate-desp ritmo-ayuda"><summary>${tx('orientacion')}</summary><div class="sate-desp__cuerpo"><p>${tx('orientacion_texto')} <a href="#/${UNIDAD}/mapa">${tx('mapa')}</a></p><p>${tx('plazo_texto')} <a href="#/${UNIDAD}/guia/reglamentos/rge/art-52">${tx('guia52')}</a></p><div class="ritmo-citas" id="ritmo-citas">${htmlCitasRitmo(citas)}</div></div></details>
    <details class="sate-desp ritmo-ayuda"><summary>${tx('significado')}</summary><div class="sate-desp__cuerpo"><p>${tx('significado_texto',{n:datos.ritmoN})}</p></div></details></section>`;
}

const pmEst=x=>x==null?'':x<=6?'cualquier calificación aprobatoria te alcanza':x>10?'no alcanzable':`<b>${x.toFixed(2)}</b>`;
const pmEscala=x=>x==null||x>10||x<6?'':`<span class="k-regla pm-regla" aria-hidden="true"><i style="left:${(x-6)/4*100}%"></i><em>6</em><em>10</em></span>`;

function pmEstado(M){const comb=pmCombinacion(M), v=Object.values(comb);if(!v.length)return '';
  const prom=v.reduce((a,b)=>a+b,0)/v.length, fin=(M.n*M.actual+prom*v.length)/(M.n+v.length), ok=M.periodo!=null&&prom>=M.periodo-1e-9;
  return `<span class="pm-estado ${ok?'ok':'no'}">${ok?'✓':'✗'} Tu combinación promedia <b>${prom.toFixed(2)}</b>${ok?' y alcanza tu meta':M.periodo<=10?` · te faltan ${(M.periodo-prom).toFixed(2)} puntos de promedio`:''}</span><span class="muted">Promedio sin reprobadas al terminar el periodo: ${fin.toFixed(2)}</span>`}
function promMetaHtml(M){
  const est=pmEst, escala=pmEscala;
  if(!M.n)return '<p class="muted">Aún no hay materias acreditadas para calcular.</p>';
  let per='<p class="muted">No tienes materias inscritas registradas.</p>';
  if(M.k){const c=cur(), comb=pmCombinacion(M);
    per=`<div class="pm-fila"><div><span class="pm-t">Este periodo</span><span>${M.periodo>10?`No alcanzable este periodo: aun con 10 en tus ${M.k} materias inscritas llegarías a ${M.max.toFixed(2)}.`:`Necesitas promediar ${est(M.periodo)} en tus ${M.k} ${M.k===1?'materia inscrita':'materias inscritas'} para alcanzar ${(+store.get('promMeta.'+S.car,0)||0)?'tu meta':'esta meta'}.`}</span></div>${escala(M.periodo)}</div>`+
      (M.periodo<=10?`<p class="pm-sub">Prueba otras combinaciones: puedes subir unas y bajar otras mientras el promedio alcance lo necesario.</p>
      <div class="pm-mats">${tr().enCurso.map(k=>`<label class="pm-mat"><span>${esc(pretty(c[k][0]))}</span><select data-pmcal="${esc(k)}" aria-label="Calificación de ${esc(pretty(c[k][0]))}">${[10,9,8,7,6].map(n=>`<option${comb[k]===n?' selected':''}>${n}</option>`).join('')}</select></label>`).join('')}</div>
      <div class="pm-res" id="pm-estado" aria-live="polite">${pmEstado(M)}</div>
      <div class="pm-acc"><button class="btn" type="button" id="prom-sim">Usar en la simulación</button><button class="link" type="button" id="pm-reset">Repartir de nuevo</button></div>`:'')}
  const car=M.R?`<div class="pm-fila"><div><span class="pm-t">Al terminar la carrera</span><span>Necesitas promediar ${est(M.carrera)} en las ${M.R} materias obligatorias que te faltan.</span></div>${escala(M.carrera)}</div>`:'';
  return per+car;
}

function metaPanel(D){
  const cfg=store.get('meta.'+S.car,{periodos:4,actual:true}), incluye=D.simulado?false:cfg.actual!==false;
  return `<section class="meta-panel" aria-labelledby="meta-h"><h3 id="meta-h">¿En cuántos periodos quieres terminar? ${simTag('meta')}</h3>
    <div class="meta-controls"><label for="meta-periodos">Periodos <input id="meta-periodos" type="number" min="1" step="1" value="${esc(String(cfg.periodos??4))}" aria-describedby="meta-result"></label>
    <label><input id="meta-actual" type="checkbox"${incluye?' checked':''}${D.simulado?' disabled':''}> Contar el periodo actual</label>${D.simulado?info('Los créditos incluyen tu simulación de fin de semestre; la meta empieza después de ese periodo.'):''}</div>
    <div id="meta-result" aria-live="polite">${metaResumen(D,cfg.periodos??4,incluye)}</div></section>`;
}
function montarGrafica(host,fig){
  host.replaceChildren(fig);
  const svg=fig.matches('svg')?fig:fig.querySelector('svg');if(!svg)return;
  const nativa=svg.getScreenCTM.bind(svg);let avisado=false;
  // Firefox puede omitir el zoom CSS de los ancestros en getScreenCTM. D3 usa su inversa para el cursor.
  // Estos SVG de Plot conservan xMidYMid meet; sus límites visibles incluyen zoom, resize y scroll.
  svg.getScreenCTM=()=>{
    const r=svg.getBoundingClientRect(),v=svg.viewBox.baseVal,m=nativa();
    if(!r.width||!r.height||!v.width||!v.height)return m;
    const k=Math.min(r.width/v.width,r.height/v.height);
    const x=r.left+(r.width-v.width*k)/2-v.x*k,y=r.top+(r.height-v.height*k)/2-v.y*k;
    if(m&&Math.abs(m.a-k)<.01&&Math.abs(m.d-k)<.01&&Math.abs(m.e-x)<.1&&Math.abs(m.f-y)<.1)return m;
    if(!avisado){console.debug('Gráfica: corregida matriz del cursor por escala CSS',{grafica:host.id,escala:k,ancho:r.width,alto:r.height});avisado=true}
    return new DOMMatrix([k,0,0,k,x,y]);
  };
}
function promMetaPanel(D){
  const T=store.get('promMeta.'+S.car,null), v=T??(D.media!=null?Math.min(10,Math.ceil((D.media+.3)*10)/10):8.5), M=promMeta(D,v);
  return `<section class="meta-panel pm" aria-labelledby="pm-h"><h3 id="pm-h">¿Qué promedio quieres alcanzar? ${simTag('pm')}${info('Se calcula con tu promedio sin reprobadas (tus materias acreditadas). El promedio oficial del SAES también cuenta calificaciones reprobadas, así que para subirlo puede hacer falta un poco más.')}</h3>
    <div class="meta-controls"><label for="prom-meta">Promedio meta <input id="prom-meta" type="number" min="6" max="10" step="0.1" value="${v}"></label>
    <span class="muted">Hoy: ${M.actual!=null?M.actual.toFixed(2):'—'} (${M.n} materias)</span></div>
    <div id="pm-res">${promMetaHtml(M)}</div></section>`;
}
// leyenda visual de una gráfica: [tipo, color, texto]; tipos: linea, punteada, guion, area, barra, punto, anillo, vertical, vertical-p
function ley(items){return SateUI.leyendaGrafica(items,esc)}
function renderAnalisis(D){
  const el=$('#kanal');if(!el)return;
  const X=analisis(), f2=v=>v==null?'—':(+v).toFixed(2);
  const cuid=X.cuidar.length?`<ul class="an-list">${X.cuidar.map(r=>`<li><b>${esc(X.nm(r.k))}</b><small>${esc(r.motivos.join('. '))}.</small></li>`).join('')}</ul>`:
    '<p class="muted">Sin requisitos pendientes.</p>';
  const lin=X.lineas.length?`<section><h4>Promedio por línea de especialización</h4><p class="an-sub">Tus materias aprobadas de cada línea.</p><ul class="an-bars">${X.lineas.map(l=>`<li><span>${esc(l.nombre)}${l.sim?' · simulado':''}</span><b>${f2(l.prom)}</b><small>${l.n} de ${l.total} materias · ${esc(l.claves.map(X.nm).join(', '))}</small></li>`).join('')}</ul></section>`:'';
  const ruta=X.ciclo?'<p class="muted">No se puede mostrar la cadena: el mapa tiene requisitos circulares.</p>':X.cadena.length?
    `<p class="an-sub">${X.cadena.length} materias seguidas: cada una abre la siguiente, así que se cursan en periodos distintos.</p><ol class="an-chain">${X.cadena.map(k=>`<li>${esc(X.nm(k))}</li>`).join('')}</ol>`:
    '<p class="muted">No tienes cadenas de materias seriadas pendientes.</p>';
  el.innerHTML=`<h3 class="an-h">Observaciones para planear ${simTag('obs')}</h3><div class="an-grid">
    <section><h4>Tus materias elegidas y reprobadas</h4><p class="an-sub">Lo que les falta y lo que desbloquean.</p>${cuid}</section>
    ${lin}<section><h4>Cadena de seriación más larga</h4>${ruta}</section>
    </div>`;
}

function renderSimulacion(){
  const c=cur();
    const ec=tr().enCurso, pr=tr().pendRep;$('#est-sim').hidden=!ec.length&&!pr.length;
    const calSel=(k,attr,v,esc_=[10,9,8,7,6])=>`<select data-${attr}="${esc(k)}" aria-label="${esc(SATE.texto('sate.desempeno.calificacion'))}"${SIM.on?'':' disabled'}>${esc_.map(n=>`<option${+v===n?' selected':''}>${n}</option>`).join('')}</select>`;
    $('#est-sim').innerHTML=ec.length||pr.length?`<label class="tgl" title="${esc(SATE.texto('sate.desempeno.sim_aviso'))}"><input type="checkbox" id="sim-on"${SIM.on?' checked':''}><span class="tgl-ui" aria-hidden="true"></span><span>${esc(SATE.texto('sate.desempeno.simular'))}</span></label>`+(SIM.on&&(Object.keys(SIM.res).length||Object.keys(SIM.rec).length||Object.keys(SIMBLK).length)?`<button type="button" class="link sim-reset" id="sim-reset" title="${esc(SATE.texto('sate.desempeno.reiniciar_ayuda'))}">${esc(SATE.texto('sate.desempeno.reiniciar'))}</button>`:'')+
      `<span class="sim-hint">${SIM.on?SATE.texto('sate.desempeno.sim_efecto'):SATE.texto('sate.desempeno.sim_ayuda')}</span>`+
      `<div class="simrows${SIM.on?'':' off'}">`+
      ec.map(k=>{const r=SIM.res[k]||{},ok=r.ok!==false;return `<div class="simrow"><span class="sim-n">${esc(pretty(c[k][0]))}<small>${tr().encEqv?.includes(k)?SATE.texto('sate.desempeno.en_curso_eqv'):SATE.texto('sate.desempeno.en_curso')}</small></span>`+
        `<div class="seg sm" role="group"><button type="button" data-simok="${esc(k)}" aria-pressed="${ok}"${SIM.on?'':' disabled'}>${esc(SATE.texto('sate.desempeno.aprobada'))}</button><button type="button" data-simko="${esc(k)}" aria-pressed="${!ok}"${SIM.on?'':' disabled'}>${esc(SATE.texto('sate.desempeno.reprobada'))}</button></div>`+
        (ok?calSel(k,'simcal',r.cal??8):calSel(k,'simcalr',r.calR??5,[5,4,3,2,1,0])+`<span class="sim-x">${esc(SATE.texto('sate.desempeno.recursar'))}</span>`)+`</div>`}).join('')+
      pr.map(k=>{const r=SIM.rec[k]||{};return `<div class="simrow"><span class="sim-n">${esc(pretty(c[k][0]))}<small class="bad">${esc(SATE.texto('sate.desempeno.reprobada'))}</small></span>`+
        `<select data-simrec="${esc(k)}" aria-label="${esc(SATE.texto('sate.desempeno.como_acredita'))}"${SIM.on?'':' disabled'}><option value="">${esc(SATE.texto('sate.desempeno.pendiente'))}</option>${['ETS','REC','EXT'].map(f=>`<option value="${f}"${r.forma===f?' selected':''}>${esc(SATE.texto('sate.desempeno.acreditada_por',{forma:FORMAS[f].toLowerCase()}))}</option>`).join('')}</select>`+
        (r.forma?calSel(k,'simreccal',r.cal??7):'')+`</div>`}).join('')+`</div>`:'';

}
async function renderStatsVista(){
  const revision=++ST_RENDER;
  const box=$('#kstats');
  if(!isPersonal()||SATE.actual?.pestana!=='trayectoria')return;
  const D=statsDatos(), A=ALUMNO;
  const citas=RGE_CITAS||{};
  const datos=datosRitmo(D,A);
  if(datos.rango)RITMO_CARGA=Math.min(datos.rango.max,Math.max(datos.rango.min,RITMO_CARGA??datos.rango.min));
  const Dde=blk=>usaSim(blk)===SIM.on?D:conSim(usaSim(blk),statsDatos), Dc=Dde('camino'), Dk=Dde('kardex'), Da=Dde('areas');
  
  const f2=v=>v==null||!isFinite(v)?'—':(+v).toFixed(2), sg=v=>v==null?'':(v>=0?'+':'')+v.toFixed(2);
  const plazo=plazoReferencia(A), dur=plazo.dur, cursados=A.avance?.cursados, limite0=plazo.max&&cursados!=null&&D.actual!=null?1:null, totalPer=D.nper!=null&&cursados!=null?D.fin!=null&&D.actual!=null?cursados+D.fin-D.actual:cursados:null;
  // Conserva el nodo y sus eventos al reconstruir las gráficas.
  const focoSim=$('#desempeno-simulacion').contains(document.activeElement)?document.activeElement:null;
  const focoRitmo=document.activeElement?.id==='ritmo-carga';
  $('#sate-trayectoria').appendChild($('#desempeno-simulacion'));
  box.innerHTML=`${D.avisos.length?`<p class="st-note">${D.avisos.map(esc).join(' ')}</p>`:''}${SateUI.indicadoresTrayectoria(D,{esc,fmtCr,info,SATE})}<div id="ritmo-contenedor">${htmlTuRitmo(D,A,citas,datos,esc,fmtCr)}</div>
    <header class="kx-cabecera"><h3>${esc(SATE.texto('sate.trayectoria.kardex_calificaciones'))}</h3><div class="kpis kx-promedios">${[['oficial','prom_oficial'],['acreditadas','prom_acreditadas'],['proyeccion','prom_proyeccion']].map(([id,key])=>`<div class="kpi"><span>${esc(SATE.texto('sate.trayectoria.kardex_'+key))}</span><div class="kpi-v"><b id="kx-prom-${id}"></b></div></div>`).join('')}</div></header>
    <section class="trayectoria-kardex-curso" aria-labelledby="kx-curso-titulo"><h3 id="kx-curso-titulo">${esc(SATE.texto('sate.trayectoria.kardex_curso'))}</h3>${kardexCurso()}</section>
    <details class="trayectoria-plegable" id="trayectoria-kardex"><summary>${esc(SATE.texto('sate.trayectoria.kardex'))}</summary><div class="kx-bloque">
      <div class="kx-periodos-marco"><div class="kx-periodos-nav"><button type="button" class="chip" data-kx-mover="-1" aria-label="${esc(SATE.texto('sate.trayectoria.kardex_periodo_anterior'))}">‹</button><button type="button" class="chip" data-kx-mover="1" aria-label="${esc(SATE.texto('sate.trayectoria.kardex_periodo_siguiente'))}">›</button><button type="button" id="kx-todos" class="kx-reinicio" data-kx-periodo="*" hidden>${esc(SATE.texto('sate.trayectoria.kardex_periodos_todos'))}</button></div><div id="kx-periodos" class="kx-periodos" role="group" aria-label="${esc(SATE.texto('sate.trayectoria.kardex_periodo'))}" tabindex="0"></div></div>
      <p class="kx-leyenda">${esc(SATE.texto('sate.trayectoria.kardex_leyenda'))}</p>
      <div class="kx-controles"><div class="kx-estados"><span>${esc(SATE.texto('sate.trayectoria.kardex_mostrar'))}</span><div id="kx-filtros" role="group" aria-label="${esc(SATE.texto('sate.trayectoria.kardex_estado'))}"></div></div><span id="kx-cuenta" role="status" aria-live="polite"></span></div>
      <table class="kx-tabla"><thead><tr>${['ua','periodo','nota','forma','veces','creditos'].map(k=>`<th scope="col">${esc(SATE.texto('sate.trayectoria.kardex_'+k))}</th>`).join('')}</tr></thead><tbody id="kx-lista"></tbody></table>
    </div></details>
    <div class="charts"><figure class="ch-wide"><figcaption><h3>Tu camino en la carrera ${simTag('camino')}</h3>${ley([['cuadro','var(--ipn-acento)','Acreditado'],['rayado','var(--ipn-acento)',Dc.simulado?'Simulado':'En curso'],['cuadro','var(--ipn-linea)','Te falta'],['marca','var(--ipn-acento)','Estimado a tu ritmo'],...(totalPer!=null&&plazo.max&&totalPer>plazo.max?[['anillo','var(--ch-alert)','Rebasa el plazo']]:[])])}</figcaption><div id="ch-camino"></div></figure></div>
    <div id="trayectoria-sim-slot"></div>
    <details class="trayectoria-plegable" id="trayectoria-escenario"><summary id="trayectoria-escenario-titulo">${esc(SATE.texto('sate.trayectoria.y_si'))}<small>${esc(SATE.texto('sate.trayectoria.y_si_resumen'))}</small></summary><div>
      ${conSim(usaSim('pm'),()=>promMetaPanel(statsDatos()))}
      ${conSim(usaSim('meta'),()=>metaPanel(statsDatos()))}
    </div></details>
    <details class="trayectoria-plegable" id="trayectoria-areas"><summary>${esc(SATE.texto('sate.trayectoria.areas'))}<small id="trayectoria-areas-resumen"></small></summary><div class="charts">
      <figure class="ch-wide trayectoria-afinidades"><figcaption>${simTag('areas')}<span>${esc(SATE.texto('sate.trayectoria.areas_media',{promedio:f2(Da.media)}))}</span></figcaption><div id="ch-cat" aria-hidden="true"></div><details class="trayectoria-areas-detalle"><summary>${esc(SATE.texto('sate.trayectoria.areas_detalle'))}</summary><p id="trayectoria-areas-lectura"></p><div id="trayectoria-areas-datos"></div></details></figure>
    </div></details>
    <details class="trayectoria-plegable" id="trayectoria-observaciones"><summary>${esc(SATE.texto('sate.trayectoria.observaciones'))}</summary><div class="kanal" id="kanal"></div></details>
    ${D.rows.some(r=>r.eqv)?`<p class="st-note">${D.rows.filter(r=>r.eqv).length} ${D.rows.filter(r=>r.eqv).length===1?'materia reconocida':'materias reconocidas'} por equivalencia, revalidación o dictamen (${D.crEqv==null?'créditos incompletos':fmtCr(D.crEqv)+' créditos'}) ${info('Equivalencia: materia de otra carrera o plan del IPN (por ejemplo, cambio de carrera). Revalidación: materia cursada en otra institución, incluida la movilidad académica nacional o internacional. Dictamen: reconocimiento por resolución académica. Todas cuentan en tus promedios, áreas y créditos; como el SAES las registra al reconocerlas y no en el periodo en que se cursaron, no entran en el promedio por periodo ni en tu ritmo de créditos.')}</p>`:''}`;
  $('#trayectoria-sim-slot').appendChild($('#desempeno-simulacion'));
  if(focoRitmo)$('#ritmo-carga')?.focus({preventScroll:true});
  if(!RGE_CITAS_PROMESA){RGE_CITAS_PROMESA=citasRitmo().then(c=>{RGE_CITAS=c;if(SATE.actual?.pestana==='trayectoria'&&$('#ritmo-citas'))$('#ritmo-citas').innerHTML=htmlCitasRitmo(c)});}
  montarAyudasCreditos();
  if(focoSim)focoSim.focus();
  prepararSeccion($('#trayectoria-escenario'),'escenario');
  prepararSeccion($('#trayectoria-observaciones'),'observaciones',()=>conSim(usaSim('obs'),()=>renderAnalisis(statsDatos())));
  const cs=getComputedStyle(document.documentElement), tok=n=>cs.getPropertyValue(n).trim();
  const base=el=>({width:$(el).clientWidth,style:{background:'transparent',color:tok('--ipn-texto'),fontSize:'var(--ipn-tamano-xs)',fontFamily:'inherit'},marginLeft:40,marginBottom:32});
  const put=(id,fig)=>montarGrafica($(id),fig);
  const tickPer=d=>perName(d);
  // 1) camino en la carrera: regla del plan completo con lo acreditado, lo que está en curso y la estimación por periodo
  $('#ch-camino').innerHTML=SateUI.caminoTrayectoria(Dc,A,plazo,totalPer,{esc,fmtCr,perName,proyeccionCreditos,
    ec:Dc.simulado?0:[...new Set(tr().enCurso)].reduce((t,k)=>t+(cur()[k]?.[1]||0),0),info},$('#ch-camino').clientWidth);
  montarAyudasCreditos();
  // 2) kárdex por periodo: cada materia es un cuadro con su calificación; encabezado con promedio y créditos
  renderKardexLista();prepararSeccion($('#trayectoria-kardex'),'kardex',()=>new Promise(r=>requestAnimationFrame(()=>{centrarKardex();r()})));
  // Dos materias evitan presentar una sola calificación como una afinidad consolidada.
  const grupos=new Map();for(const r of Da.rows){if(!grupos.has(r.cat))grupos.set(r.cat,[]);grupos.get(r.cat).push(r)}
  const porArea=[...grupos].map(([cat,v])=>({cat,media:v.reduce((a,r)=>a+r.cal,0)/v.length,n:v.length,
    cr:v.every(r=>r.cr!=null)?v.reduce((a,r)=>a+r.cr,0):null})).sort((a,b)=>b.media-a.media||a.cat.localeCompare(b.cat,'es'));
  const mejores=porArea.filter(d=>d.n>=2).slice(0,2), tx=(k,v)=>SATE.texto('sate.trayectoria.areas_'+k,v);
  const lectura=mejores.length?tx(mejores.length===2?'mejores':'mejor',{primera:`${mejores[0].cat} (${mejores[0].media.toFixed(1)})`,segunda:mejores[1]?`${mejores[1].cat} (${mejores[1].media.toFixed(1)})`:''}):tx(porArea.length?'muestra':'vacio');
  $('#trayectoria-areas-resumen').textContent=mejores.length?tx('resumen',{area:mejores[0].cat,promedio:mejores[0].media.toFixed(1)}):'';
  $('#trayectoria-areas-lectura').textContent=lectura;
  return prepararSeccion($('#trayectoria-areas'),'areas',async(abierta)=>{
  const vigente=()=>revision===ST_RENDER&&SATE.actual?.pestana==='trayectoria'&&abierta();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); // Medir después de abrir el details.
  if(!vigente())return;
  // La lista conserva todos los nombres y datos, incluso si la biblioteca no carga.
  $('#trayectoria-areas-datos').innerHTML=porArea.length?`<ol class="trayectoria-areas-ranking">${porArea.map(d=>`<li${d.n===1?' class="area-muestra"':''}><b>${esc(d.cat)}${d.n===1?' '+esc(tx('una')):''}</b><span>${esc(tx('datos',{promedio:f2(d.media),creditos:d.cr==null?tx('creditos_desconocidos'):fmtCr(d.cr)+' cr',materias:SATE.texto('sate.desempeno.materias',{n:d.n})}))}</span></li>`).join('')}</ol>`:'';
  if(!porArea.length)return;
  try{await cargarPlot()}catch(e){if(vigente())$('#ch-cat').innerHTML=`<p class="muted">${esc(e.message)}</p>`;throw e}
  if(!vigente())return;
  const P=window.Plot;
  const col=d=>tok(mejores.includes(d)?'--ipn-acento':'--ipn-tenue');
  put('#ch-cat',P.plot({...base('#ch-cat'),height:Math.max(190,porArea.length*32+70),marginTop:30,marginBottom:32,marginLeft:$('#ch-cat').clientWidth<480?118:160,marginRight:20,
    x:{label:null,domain:[6,10],ticks:[6,7,8,9,10]},y:{label:null,domain:porArea.map(d=>d.cat),padding:0,tickSize:0,tickFormat:d=>d.length>18?d.slice(0,17)+'…':d},
    marks:[P.ruleY(porArea,{y:'cat',x1:6,x2:10,stroke:tok('--ipn-linea')}),
      P.ruleX(Da.media==null?[]:[Da.media],{stroke:tok('--ipn-tenue'),strokeOpacity:.4,strokeWidth:1}),
      P.dot(porArea,{x:'media',y:'cat',fill:col,fillOpacity:d=>d.n===1?.6:1,r:4.5})]}));
  });
}


const cambiarMeta=e=>{
  if(!['meta-periodos','meta-actual'].includes(e.target.id))return;
  const cfg={periodos:$('#meta-periodos').value,actual:$('#meta-actual').checked};
  store.set('meta.'+S.car,cfg);
  const D=statsDatos();$('#meta-result').innerHTML=metaResumen(D,cfg.periodos,D.simulado?false:cfg.actual);
  $('#meta-periodos').setAttribute('aria-invalid',String(!metaCreditos(D,cfg.periodos,cfg.actual).valida));
};
$('#kstats').addEventListener('input',cambiarMeta);
$('#kstats').addEventListener('input',e=>{if(e.target.id!=='ritmo-carga')return;RITMO_CARGA=+e.target.value;RITMO_ESCENARIO='control';$('#ritmo-carga-valor').textContent=fmtCr(RITMO_CARGA)+' '+SATE.texto('sate.trayectoria.ritmo.creditos_por_periodo')});
$('#kstats').addEventListener('change',e=>{if(e.target.id==='ritmo-carga')renderStats()});
$('#kstats').addEventListener('click',e=>{const b=e.target.closest('[data-ritmo-escenario]');if(!b)return;RITMO_ESCENARIO=b.dataset.ritmoEscenario;renderStats()});
$('#kstats').addEventListener('click',e=>{
  const mover=e.target.closest('[data-kx-mover]');if(mover){const lista=$('#kx-periodos'),items=[...lista.querySelectorAll('.kx-periodo')],idx=items.findIndex(x=>x.getAttribute('aria-pressed')==='true'),next=items[Math.max(0,Math.min(items.length-1,idx+(+mover.dataset.kxMover)))];next?.click();return}
  const boton=e.target.closest('[data-kx-periodo],[data-kx-estado]');if(!boton)return;
  const campo=boton.dataset.kxPeriodo!=null?'periodo':'estado', valor=boton.dataset.kxPeriodo??boton.dataset.kxEstado;
  const cfg={...kardexFiltro(),[campo]:valor};KX_FILTRO[S.car]=cfg;store.set('trayectoria.kardex.'+S.car,cfg);renderKardexLista();
  // La tira se reconstruye al filtrar: conservar el foco en el botón elegido.
  document.querySelector(`[data-kx-${campo}="${CSS.escape(valor)}"]`)?.focus();
});
$('#kstats').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key)||!e.target.closest('#kx-periodos'))return;e.preventDefault();const items=[...$('#kx-periodos').querySelectorAll('.kx-periodo')],idx=items.indexOf(e.target.closest('.kx-periodo')),next=items[Math.max(0,Math.min(items.length-1,idx+(e.key==='ArrowRight'?1:-1)))];if(!next)return;next.click();$('#kx-periodos').querySelector(`[data-kx-periodo="${CSS.escape(next.dataset.kxPeriodo)}"]`)?.focus()});
$('#kstats').addEventListener('input',e=>{if(e.target.id!=='prom-meta')return;const v=+e.target.value;if(!(v>=6&&v<=10))return;
  store.set('promMeta.'+S.car,v);store.set('pmCal.'+S.car,{});const D=statsDatos(),M=promMeta(D,v);
  $('#pm-res').innerHTML=promMetaHtml(M)});
// combinación por materia: actualiza solo el indicador; «Usar en la simulación» la lleva al simulador
$('#kstats').addEventListener('change',e=>{const k=e.target.dataset?.pmcal;if(!k)return;
  const g=store.get('pmCal.'+S.car,{});g[k]=+e.target.value;store.set('pmCal.'+S.car,g);
  const v=store.get('promMeta.'+S.car,null)??+$('#prom-meta').value;$('#pm-estado').innerHTML=pmEstado(promMeta(statsDatos(),v))});
$('#kstats').addEventListener('click',e=>{
  if(e.target.id==='pm-reset'){store.set('pmCal.'+S.car,{});renderStats();return}
  if(e.target.id!=='prom-sim')return;
  const v=store.get('promMeta.'+S.car,null)??+$('#prom-meta').value, comb=pmCombinacion(promMeta(statsDatos(),v));
  Object.entries(comb).forEach(([k,cal])=>{SIM.res[k]={ok:true,cal}});
  SIM.on=true;simTodos();simSave()});
// las gráficas toman los colores del tema al dibujarse: se redibujan si cambia el tema (sistema o botón)
{const redibuja=()=>{if(!$('#kstats')?.hidden)renderStats()};
  try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',redibuja)}catch(e){}
  new MutationObserver(redibuja).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})}
// Al repintar, el interruptor se queda en el mismo lugar de la pantalla (sin saltos).
$('#est-sim').addEventListener('change',e=>{if(e.target.id!=='sim-on')return;const y0=e.target.getBoundingClientRect().top;SIM.on=e.target.checked;simTodos();simSave();
  const fija=()=>{const n=$('#sim-on');if(n&&n.getClientRects().length)window.scrollBy({top:n.getBoundingClientRect().top-y0,behavior:'instant'})};
  const t0=performance.now(),cuadro=()=>{fija();if(performance.now()-t0<1500)requestAnimationFrame(cuadro)};fija();requestAnimationFrame(cuadro);$('#sim-on')?.focus({preventScroll:true})});
$('#est-sim').addEventListener('click',e=>{if(e.target.closest('#sim-reset')){SIM.res={};SIM.rec={};SIM.on=true;simTodos();simSave();return}
  const b=e.target.closest('[data-simok],[data-simko]');if(!b||b.disabled)return;
  const k=b.dataset.simok||b.dataset.simko;SIM.res[k]={...(SIM.res[k]||{}),ok:!!b.dataset.simok};simSave()});
$('#est-sim').addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(d.simcal){SIM.res[d.simcal]={...(SIM.res[d.simcal]||{ok:true}),cal:+t.value};simSave()}
  else if(d.simcalr){SIM.res[d.simcalr]={...(SIM.res[d.simcalr]||{ok:false}),calR:+t.value};simSave()}
  else if(d.simrec!==undefined){if(t.value)SIM.rec[d.simrec]={...(SIM.rec[d.simrec]||{}),forma:t.value};else delete SIM.rec[d.simrec];simSave()}
  else if(d.simreccal){SIM.rec[d.simreccal]={...(SIM.rec[d.simreccal]||{}),cal:+t.value};simSave()}});

SATE.pestana('trayectoria',{
  montar(){
    prepararSeccion($('#desempeno-simulacion'),'simulacion');
    $('#desempeno-titulo').textContent=SATE.texto('sate.pestana.trayectoria.titulo');
    $('#desempeno-sim-titulo').textContent=SATE.texto('sate.desempeno.sim_titulo');
    $('#desempeno-lector').textContent=SATE.texto('sate.desempeno.lector');
    $('#desempeno-lector').addEventListener('click',()=>SAES.open());
    $('#desempeno-explorar').textContent=SATE.texto('sate.trayectoria.explorar');
    $('#desempeno-explorar').addEventListener('click',()=>SATE.ir('mapa'));
  },
  mostrar(){
    SATE.presente?.mostrar();
    const personal=isPersonal();
    $('#desempeno-lector').textContent=SATE.texto('sate.encabezado.'+(ALUMNO&&!ALUMNO.demo?'actualizar':'cargar'));
    $('#desempeno-vacio').hidden=personal;
    $('#desempeno-vacio-texto').textContent=SATE.texto('sate.trayectoria.sin_datos');
    $('#desempeno-simulacion').hidden=!personal;
    $('#kstats').hidden=!personal;
    const abrir=SATE.simAbrir;SATE.simAbrir=false;
    if(abrir)$('#desempeno-simulacion').open=true;
    if(abrir&&!personal)$('#desempeno-lector').focus();
    if(!personal){++ST_RENDER;return}
    renderSimulacion();
    const pendiente=renderStatsVista().catch(SATE.error);
    if(abrir)$('#desempeno-sim-titulo').focus();
    return pendiente;
  },
  ocultar(){++ST_RENDER;SateUI.cerrarModal()}
});

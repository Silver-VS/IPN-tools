// R47-SATE2: interacciones y capturas locales con Playwright sin perfil persistente.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const require=createRequire('D:/Documents/Development/UPIITA_DEV/ipn-folio-wt/r25-folio-aulac/package.json');
const {chromium}=require('playwright');
const out='web/dist/qa-r47';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const base='http://127.0.0.1:8080/web/dist/sate/index.html',informe=[];
try{
  for(const width of [1366,375])for(const theme of ['light','dark']){
    const context=await browser.newContext({viewport:{width,height:900},colorScheme:theme});
    await context.addInitScript(()=>sessionStorage.setItem('ipnt.demo','upiita'));
    const page=await context.newPage(),errores=[];page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errores.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errores.push(m.text())});
    await page.goto(base+'#/upiita/horarios');
    await page.locator('#f-dia button').first().waitFor({state:'attached'});
    await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelector('#filters').classList.add('open')});
    const dias=page.locator('#f-dia');
    assert.deepEqual(await dias.locator('button').allTextContents(),['Todos','Lun','Mar','Mié','Jue','Vie']);
    await dias.locator('[data-dia="0"]').click();await dias.locator('[data-dia="2"]').click();
    assert.equal(await dias.locator('[aria-pressed=true]').count(),2);
    await dias.locator('[data-dia="*"]').click();
    assert.equal(await dias.locator('[aria-pressed=true]').count(),1);
    assert.equal(await dias.locator('[data-dia="*"]').getAttribute('aria-pressed'),'true');
    const medidas=await page.evaluate(()=>['#f-nivel button','#f-dia button','#f-turno button','[data-per]'].map(s=>[s,...Array.from(document.querySelectorAll(s)).filter(n=>n.getBoundingClientRect().height).map(n=>n.getBoundingClientRect().height)]));
    const alturas=medidas.flatMap(([, ...v])=>v);
    assert.ok(Math.max(...alturas)-Math.min(...alturas)<1,JSON.stringify(medidas));
    await page.locator('#filters').scrollIntoViewIfNeeded();
    await page.screenshot({path:`${out}/horarios-${width}-${theme}.png`,fullPage:true});
    const oferta=await page.locator('[data-per][aria-pressed=true]').textContent();
    const calendario=await page.evaluate(()=>({hoy:new Date().toISOString(),oferta:estadoPeriodoOferta(S.per),fechas:window.SATE_CONFIG.calendarioBase.periodos}));
    await page.goto(base+'#/upiita/trayectoria');
    await page.locator('.ritmo-fecha strong').waitFor();
    const inicio=await page.locator('.ritmo-tira').textContent();
    assert.match(inicio,/\d{2}\/[12] · término estimado/);
    const font=await page.locator('.ritmo-fecha strong').evaluate(n=>getComputedStyle(n).fontSize);
    assert.equal(font,'32px');
    const fechas=await page.locator('.cm-fut .cm-m').evaluateAll(ns=>ns.filter(n=>n.textContent).map(n=>{const r=n.getBoundingClientRect();return {texto:n.textContent,x:r.x,fin:r.right}}));
    for(let i=1;i<fechas.length;i++)assert.ok(fechas[i].x>=fechas[i-1].fin,JSON.stringify(fechas));
    const ultima=page.locator('.cm-fut .cm-m').last();
    assert.match(await ultima.textContent(),/\d{2}\/[12]/);
    await page.locator('section.ritmo').scrollIntoViewIfNeeded();
    await page.screenshot({path:`${out}/ritmo-${width}-${theme}.png`,fullPage:true});
    // DEMO no informa plazo máximo: completar solo el perfil ficticio en memoria para probar el control.
    await page.evaluate(()=>{ALUMNO.carga.duracion_max=12;pintarRitmo()});
    await page.locator('#ritmo-control summary').click();
    const input=page.locator('#ritmo-carga'),antes=await page.locator('#ritmo-carga-valor').textContent();
    await input.evaluate(n=>{globalThis.rangoR47=n;n.value=n.value===n.max?n.min:n.max;n.dispatchEvent(new Event('input',{bubbles:true}))});
    const despues=await page.locator('#ritmo-carga-valor').textContent();
    assert.notEqual(despues,antes);assert.match(despues,/créditos · término \d{2}\/[12]/);
    assert.equal(await input.evaluate(n=>n===globalThis.rangoR47),true,'Arrastrar conserva el mismo control');
    // La sección debe caber entre las barras fijas al recortarla, también a 375 px.
    await page.setViewportSize({width,height:1600});
    await page.locator('section.ritmo').evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    await page.locator('section.ritmo').screenshot({path:`${out}/control-${width}-${theme}.png`});
    await page.locator('.ritmo-control').evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    await page.locator('.ritmo-control').screenshot({path:`${out}/valor-${width}-${theme}.png`});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    assert.deepEqual(errores,[]);
    informe.push({width,theme,medidas,font,oferta,calendario,inicio,antes,despues,fechas,errores});
    // Conservar solo un perfil ficticio para comprobar el cambio de carrera fuera de DEMO.
    if(width===1366&&theme==='light'){
      const perfil=await page.evaluate(()=>ALUMNO);
      const otro=await browser.newContext({viewport:{width,height:900}}),p=await otro.newPage();
      await otro.addInitScript(perfil=>localStorage.setItem('saes.alumno',JSON.stringify(perfil)),perfil);
      await p.goto(base+'#/upiita/horarios');await p.locator('#f-carrera').waitFor();
      await p.waitForFunction(()=>typeof S!=='undefined'&&typeof isPersonal==='function');
      const carrera=await p.locator('#f-carrera option').evaluateAll(ns=>ns.find(n=>!n.selected).value);
      await p.locator('#f-carrera').selectOption(carrera);
      await p.waitForFunction(()=>!isPersonal());
      assert.equal(await p.locator('.sate-materia-decision:visible,.sate-aviso-materia:visible').count(),0);
      await otro.close();
    }
    await context.close();
  }
  for(const unidad of ['upiita','escom'])for(const demo of [false,true]){
    const context=await browser.newContext({viewport:{width:375,height:900}}),page=await context.newPage(),errores=[];
    if(demo)await context.addInitScript(u=>sessionStorage.setItem('ipnt.demo',u),unidad);
    page.on('pageerror',e=>errores.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errores.push(m.text())});
    await page.goto(base+'#/'+unidad+'/horarios');
    await page.locator('#f-dia button').first().waitFor({state:'attached'});
    await page.evaluate(()=>document.querySelector('#filters').classList.add('open'));
    await page.locator('#f-dia [data-dia="*"]').click();
    await page.goto(base+'#/'+unidad+'/trayectoria');
    await page.locator(demo?'.ritmo-fecha strong':'#desempeno-lector').waitFor();
    assert.deepEqual(errores,[],JSON.stringify({unidad,demo,errores}));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await context.close();
  }
  writeFileSync(out+'/informe.json',JSON.stringify(informe,null,2));
  console.log('R47: 8 capturas, Día/Todos, alturas, término final, deslizador input, cambio de carrera y consola sin errores.',JSON.stringify(informe.map(({width,theme,oferta,font})=>({width,theme,oferta,font}))));
}finally{await browser.close()}

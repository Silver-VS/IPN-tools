import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'file:///D:/Documents/Development/UPIITA_DEV/ipn-folio-wt/r25-folio-aulac/node_modules/playwright/index.mjs';

const port=Number(process.argv[2]);
assert.ok(port>0,'Indica el puerto local del servidor');
const perfil=JSON.parse(readFileSync('data/perfiles-prueba/regular-mecatronica.json','utf8'));
const out='r37-ritmo-capturas';mkdirSync(out,{recursive:true});
const errores=[];
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
  page.on('pageerror',e=>errores.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errores.push(m.text())});
  await page.addInitScript(p=>localStorage.setItem('saes.alumno',JSON.stringify(p)),perfil);
  await page.goto(`http://127.0.0.1:${port}/dist/sate/index.html#/upiita/trayectoria`,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#ritmo-titulo');
  await page.waitForFunction(()=>document.querySelectorAll('.ritmo-citas q[data-oficial="rge"]').length===2,{timeout:15000});
  assert.equal(await page.locator('#ritmo-titulo').count(),1,'Tu ritmo se integra una sola vez');
  assert.equal(await page.locator('.ritmo-creditos').count(),0,'La barra de créditos vive solo en Tu camino');
  assert.ok(await page.locator('.charts figure.ch-wide #ritmo-contenedor').count(),'Tu ritmo comparte el bloque de Tu camino');
  assert.doesNotMatch(await page.locator('#ritmo-explicacion').innerText(),/periodo estimado/i,'El escenario no repite la fecha mostrada en Tu camino');
  assert.match(await page.locator('.ritmo-linea').innerText(),/\d+ periodos a partir del siguiente.*máximo.*periodo estimado/s);
  assert.equal(await page.locator('.ritmo-marca').first().innerText(),'27/1','La línea inicia en el siguiente periodo y coincide con la fecha de egreso');
  assert.equal(await page.locator('#trayectoria-escenario-titulo').innerText().then(t=>t.startsWith('Escenarios de avance')),true,'Se conserva el simulador Escenarios de avance');
  assert.match(await page.locator('#ritmo-titulo').innerText(),/Tu ritmo/);
  assert.doesNotMatch(await page.locator('#kstats').innerText(),/dato de ejemplo|perfil de muestra/i);
  assert.ok(await page.locator('#ritmo-carga').count(),'El rango usa los datos de carga del Lector');
  await page.locator('.ritmo-ayuda summary').first().click();
  assert.match(await page.locator('.ritmo[aria-labelledby="ritmo-titulo"]').innerText(),/23\.5.*80.*0\.5/s,'El mínimo, máximo y paso se calculan con el perfil sintético');
  for(const w of [1440,1024,800,375,320]){
    await page.setViewportSize({width:w,height:w<600?1000:950});
    for(const [tema,etiqueta] of [['light','claro'],['dark','oscuro']]){
      await page.evaluate(t=>{document.documentElement.setAttribute('data-theme',t);sessionStorage.setItem('theme',t)},tema);
      await page.waitForTimeout(100);
      const medidas=await page.evaluate(()=>({ancho:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,seccion:document.querySelector('.ritmo[aria-labelledby="ritmo-titulo"]').getBoundingClientRect(),labels:[...document.querySelectorAll('.mt-m>span')].map(e=>e.getBoundingClientRect()),texto:document.querySelector('.mt-e').getBoundingClientRect()}));
      assert.ok(medidas.scroll<=medidas.ancho+1,`Desborde horizontal a ${w} ${etiqueta}: ${medidas.scroll}/${medidas.ancho}`);
      assert.ok(medidas.seccion.width<=medidas.ancho,`Sección cortada a ${w} ${etiqueta}`);
      assert.ok(medidas.labels.every(r=>r.bottom<=medidas.texto.top||r.top>=medidas.texto.bottom),`La etiqueta de carga no invade la explicación a ${w} ${etiqueta}`);
      await page.screenshot({path:`${out}/ritmo-${w}-${etiqueta}.png`,fullPage:true});
    }
  }
  await page.locator('.kpi-enlace[data-ritmo-ancla]').click();
  await page.waitForTimeout(100);
  const ancla=await page.evaluate(()=>({top:document.querySelector('#ritmo-titulo').getBoundingClientRect().top,barra:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sate-barra-alto'))||0}));
  assert.ok(ancla.top>=ancla.barra-1,`El título queda debajo de la barra fija: ${ancla.top}/${ancla.barra}`);
  await page.setViewportSize({width:375,height:900});
  await page.locator('[data-ritmo-escenario="aprueba"]').click();
  assert.match(await page.locator('#ritmo-explicacion').innerText(),/Se supone que acreditas/);
  await page.locator('[data-ritmo-escenario="mantiene"]').click();
  assert.match(await page.locator('#ritmo-explicacion').innerText(),/mantienes/);
  await page.locator('.ritmo-ayuda summary').first().click();
  await page.locator('#ritmo-carga').scrollIntoViewIfNeeded();
  await page.locator('#ritmo-carga').evaluate(el=>{el.value='40';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
  assert.match(await page.locator('#ritmo-explicacion').innerText(),/40 créditos por periodo/);
  const vacia=await browser.newPage({viewport:{width:375,height:850}});
  vacia.on('pageerror',e=>errores.push(e.message));
  await vacia.goto(`http://127.0.0.1:${port}/dist/sate/index.html#/upiita/trayectoria`,{waitUntil:'domcontentloaded'});
  await vacia.waitForSelector('#desempeno-vacio:not([hidden])');
  assert.match(await vacia.locator('#desempeno-vacio').innerText(),/SAES/,'Sin perfil se ofrece cargar/importar los datos');
  await vacia.close();
  assert.deepEqual(errores,[],'Sin errores de consola');
  console.log('Playwright: perfil sintético, escenarios, ancla, carga, 5 anchos × 2 temas, 10 capturas; sin errores de consola.');
}finally{await browser.close()}

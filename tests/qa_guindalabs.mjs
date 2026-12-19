import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';

const require = createRequire('D:/Documents/Development/UPIITA_DEV/ipn-folio-wt/r25-folio-aulac/package.json');
const {chromium} = require('playwright');
const base = process.env.GUINDALABS_URL || 'http://127.0.0.1:8080/guindalabs/';
const out = path.resolve('capturas-portada');
await mkdir(out, {recursive:true});
const browser = await chromium.launch({headless:true});
try {
  for (const viewport of [{width:1440,height:900,label:'1440x900'},{width:375,height:812,label:'375x812'}]) {
    for (const theme of ['light','dark']) {
      const page = await browser.newPage({viewport:{width:viewport.width,height:viewport.height},colorScheme:theme});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      const response=await page.goto(base,{waitUntil:'networkidle'});
      assert.equal(response.status(),200);
      assert.equal(await page.locator('h1').innerText(),'Herramientas para planear tu trayectoria, escribir tus reportes y aprender haciendo, sin instalar nada');
      assert.equal(await page.locator('.producto').count(),3);
      assert.equal(await page.locator('#estudios a').count(),4);
      assert.deepEqual(await page.locator('#estudios a b').allTextContents(),['Laboratorios','Estudio LaTeX','Estudio Octave','Clases']);
      assert.equal(await page.locator('#estudios a img').count(),4);
      assert.equal(await page.locator('.producto .miniatura strong').count(),0,'sin estado duplicado bajo el diorama');
      assert.equal(await page.locator('.producto img').evaluateAll(xs=>xs.every(x=>x.complete&&x.naturalWidth>0)),true,'dioramas disponibles');
      const links=await page.locator('a[href]').evaluateAll(xs=>xs.map(a=>a.href));
      assert.ok(links.includes('http://127.0.0.1:8080/prueba/aula-c/'));
      assert.ok(links.includes('http://127.0.0.1:8080/prueba/aula-c/folio-doc/'));
      for(const ruta of ['lab/','folio/','clases/opamps/','octave-web/']) assert.ok(links.includes(`http://127.0.0.1:8080/prueba/aula-c/${ruta}`),ruta);
      if(viewport.width===1440) {
        const title=await page.locator('h1').evaluate(el=>({height:el.getBoundingClientRect().height,lineHeight:parseFloat(getComputedStyle(el).lineHeight)}));
        assert.ok(title.height/title.lineHeight<=3.1,'el título debe caber en tres renglones');
        for(const selector of ['#sate-links a','#estudios a']) {
          const widths=await page.locator(selector).evaluateAll(xs=>xs.map(x=>Math.round(x.getBoundingClientRect().width)));
          assert.equal(new Set(widths).size,1,`${selector}: anchos iguales`);
        }
      }
      for(const href of links.filter(h=>new URL(h).origin===new URL(base).origin&&!h.includes('/prueba/aula-c/'))) {
        // El servidor local sirve el contenido de /prueba/ desde su raíz.
        const localHref=href.replace('/prueba/','/');
        const res=await page.request.get(localHref);
        assert.ok(res.status()<400,`${href} -> ${res.status()}`);
      }
      await page.evaluate(t=>{document.documentElement.dataset.theme=t},theme);
      await page.screenshot({path:path.join(out,`${viewport.label}-${theme}.png`),fullPage:true});
      assert.deepEqual(errors,[],`${viewport.label} ${theme}: errores de consola`);
      await page.close();
      console.log(`OK ${viewport.label} ${theme}`);
    }
  }
} finally { await browser.close(); }

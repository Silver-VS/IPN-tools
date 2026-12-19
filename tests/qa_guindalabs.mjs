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
      assert.equal(await page.locator('#estudios a').count(),3);
      assert.equal(await page.locator('.producto img').evaluateAll(xs=>xs.every(x=>x.complete&&x.naturalWidth>0)),true,'dioramas disponibles');
      const links=await page.locator('a[href]').evaluateAll(xs=>xs.map(a=>a.href));
      assert.ok(links.includes('http://127.0.0.1:8080/prueba/aula-c/'));
      assert.ok(links.includes('http://127.0.0.1:8080/prueba/aula-c/folio/'));
      for(const ruta of ['clases/opamps/','lecciones/','octave-web/']) assert.ok(links.includes(`http://127.0.0.1:8080/prueba/aula-c/${ruta}`),ruta);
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

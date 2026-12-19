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
  for (const viewport of [{width:1440,height:900,label:'1440x900'},{width:1024,height:768,label:'1024x768'},{width:768,height:1024,label:'768x1024'},{width:375,height:812,label:'375x812'}]) {
    for (const theme of ['light','dark']) {
      const page = await browser.newPage({viewport:{width:viewport.width,height:viewport.height},colorScheme:theme});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      const response=await page.goto(base,{waitUntil:'networkidle'});
      assert.equal(response.status(),200);
      assert.equal(await page.locator('h1').innerText(),'Herramientas para planear tu trayectoria, escribir tus reportes y aprender haciendo, sin instalar nada');
      assert.equal(await page.locator('.producto').count(),3);
      assert.equal(await page.locator('.producto .estado').count(),0,'solo los productos en preparación llevan estado');
      assert.equal(await page.locator('.hero p').count(),0,'el titular queda sin subtítulo redundante');
      assert.equal(await page.locator('#sate-links a').count(),3);
      assert.equal(await page.locator('#estudios a').count(),4);
      assert.deepEqual(await page.locator('#estudios a b').allTextContents(),['Laboratorios','Estudio LaTeX','Estudio Octave','Clases']);
      assert.equal(await page.locator('#estudios a img').count(),4);
      assert.equal(await page.locator('.vista-real img').count(),3,'capturas reales en los tres productos');
      await page.waitForFunction(()=>[...document.querySelectorAll('.vista-real img')].every(x=>x.complete&&x.naturalWidth>0));
      assert.equal(await page.locator('header nav a[href="#institucion"]').count(),1,'institución con el mismo estilo del menú');
      assert.equal(await page.locator('header nav a[href="#aula"]').evaluate(el=>getComputedStyle(el).whiteSpace),'nowrap','AULA-C no se parte');
      assert.equal(await page.locator('header nav a[href="#institucion"]').evaluate(el=>getComputedStyle(el).whiteSpace),'nowrap','Para la institución no se parte');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'sin desbordamiento horizontal de página');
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
      if(viewport.width>=900) assert.equal(await page.locator('#estudios a').evaluateAll(xs=>new Set(xs.map(x=>Math.round(x.getBoundingClientRect().top))).size),1,'AULA-C ocupa una fila de cuatro tarjetas');
      if(viewport.width===768) assert.equal(await page.locator('#estudios a').evaluateAll(xs=>new Set(xs.map(x=>Math.round(x.getBoundingClientRect().top))).size),2,'AULA-C se acomoda en dos filas de dos');
      for(const href of links.filter(h=>new URL(h).origin===new URL(base).origin&&!h.includes('/prueba/aula-c/'))) {
        // El servidor local sirve el contenido de /prueba/ desde su raíz.
        const localHref=href.replace('/prueba/','/');
        const res=await page.request.get(localHref);
        assert.ok(res.status()<400,`${href} -> ${res.status()}`);
      }
      await page.evaluate(t=>{document.documentElement.dataset.theme=t},theme);
      assert.equal(await page.locator('#tema').getAttribute('aria-label'),`Cambiar a tema ${theme==='light'?'oscuro':'claro'}`);
      assert.equal(await page.locator('#tema').getAttribute('aria-pressed'),String(theme==='dark'));
      await page.locator('#tema').click();
      assert.equal(await page.locator('#tema').getAttribute('aria-pressed'),String(theme!=='dark'),'el interruptor cambia de tema');
      await page.locator('#tema').click();
      const gap=await page.evaluate(()=>Math.round(document.documentElement.scrollHeight-document.querySelector('footer').getBoundingClientRect().bottom));
      assert.ok(gap<=1,`sin hueco después del pie: ${gap}px`);
      await page.screenshot({path:path.join(out,`${viewport.label}-${theme}.png`),fullPage:true});
      assert.deepEqual(errors,[],`${viewport.label} ${theme}: errores de consola`);
      await page.close();
      console.log(`OK ${viewport.label} ${theme}`);
    }
  }
} finally { await browser.close(); }

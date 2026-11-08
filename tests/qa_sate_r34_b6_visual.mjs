import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
const require=createRequire('D:/Documents/Development/UPIITA_DEV/ipn-folio-wt/r25-folio-aulac/package.json');
const {chromium}=require('playwright');
const out='web/dist/qa-r34-b6';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  for(const width of [1440,1280,1024,768,600,375]){
    const page=await browser.newPage({viewport:{width,height:width<=639?1400:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto('http://127.0.0.1:8161/dist/sate/index.html#/upiita/horarios');
    await page.waitForFunction(()=>typeof renderOffer==='function');
    await page.evaluate(()=>{IPNT.persistencia(false);document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.fonts.ready});
    const m=await page.evaluate(()=>{
      const box=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,display:getComputedStyle(e).display}};
      const rows=box('.filter-rows'),search=box('.filter-search'),options=box('.filter-options');
      return {rows,search,options,scrollWidth:document.documentElement.scrollWidth,innerWidth,button:box('.ftoggle'),items:[...document.querySelectorAll('.filter-options>*')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom}})};
    });
    assert.ok(m.scrollWidth<=width+1,`${width}px: desbordamiento horizontal`);
    assert.ok(m.search.y>=m.rows.bottom,`${width}px: búsqueda debajo de controles`);
    for(const r of m.items)if(r.width&&r.height)assert.ok(r.x>=m.options.x-1&&r.right<=m.options.right+1&&r.y>=m.options.y-1&&r.bottom<=m.options.bottom+1,`${width}px: control fuera de cuadrícula`);
    if(width<=720){
      assert.notEqual(m.button.display,'none');
      await page.locator('#b-filt').click();
      assert.equal(await page.locator('#b-filt').getAttribute('aria-expanded'),'true');
      assert.ok(await page.locator('#f-turno').isVisible(),`${width}px: filtros expandidos`);
    }
    if([1440,768,375].includes(width))await page.screenshot({path:`${out}/horarios-${width}.png`});
    assert.deepEqual(errors,[],`${width}px: errores de consola`);
    console.log(width,JSON.stringify(m));
    await page.close();
  }
}finally{await browser.close()}

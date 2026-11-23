import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const componentes=readFileSync('web/sate/componentes.js','utf8');
const inicio=componentes.indexOf('function calcularRitmo(');
const fin=componentes.indexOf('\nfunction indicadoresTrayectoria',inicio);
assert.ok(inicio>=0&&fin>inicio,'Se encuentra el cálculo de ritmo de producción');
const contexto=vm.createContext({});
vm.runInContext(componentes.slice(inicio,fin)+'\nglobalThis.calcularRitmo=calcularRitmo;',contexto);
const calcular=contexto.calcularRitmo;

let r=calcular([],100,2,12);
assert.equal(r.ritmo,null,'Sin periodos no se inventa un promedio');
assert.equal(r.nper,null,'Sin periodos no se proyecta fecha');
r=calcular([{cr:null}],100,2,12);
assert.equal(r.ritmo,null,'Un periodo sin dato no se cuenta como cero');

r=calcular([{cr:20}],100,2,12);
assert.equal(r.ritmo,20,'Un periodo es el promedio disponible');
assert.equal(r.nper,5,'100 créditos a 20 por periodo requieren cinco periodos');

r=calcular([{cr:0}],100,2,12);
assert.equal(r.ritmo,0,'El ritmo cero se conserva como dato');
assert.equal(r.nper,null,'El ritmo cero no produce una fecha finita');
assert.equal(calcular([{cr:0}],100,2,null).rebasa,false,'Sin plazo no se afirma que se rebasa');

r=calcular([{cr:10}],100,10,12);
assert.equal(r.nper,10);
assert.equal(r.rebasa,true,'La proyección excede la duración máxima disponible');

const reglamento=JSON.parse(readFileSync('data/reglamentos/rge.json','utf8'));
const art48=reglamento.articulos.find(a=>a.n==='48');
const art52=reglamento.articulos.find(a=>a.n==='52');
const cita48=art48.fracciones.find(f=>f.fr==='I').texto;
const cita52=art52.texto.split(/(?<=\.)\s/)[0];
assert.ok(cita48.includes('Optar por acreditarlas mediante evaluación a título de suficiencia'));
assert.ok(cita52.includes('dividir el total de los créditos faltantes'));
const desempeno=readFileSync('web/sate/desempeno.js','utf8');
assert.match(desempeno,/find\(a=>a\.n==='48'\)/);
assert.match(desempeno,/find\(a=>a\.n==='52'\)/);
assert.match(desempeno,/find\(f=>f\.fr==='I'\)/);
console.log('Ritmo: 4 casos de cálculo y citas RGE 48/52 verificadas contra data/reglamentos/rge.json');

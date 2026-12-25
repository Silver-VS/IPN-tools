// Tu ritmo: escenarios de egreso y citas del RGE, en memoria y sin navegador.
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

// 54 = 27/1 en curso. El periodo en curso es el primero que se cuenta.
let e=calcular({falta:100,meta:54,ritmo:null});
assert.equal(e.ritmo,null,'Sin historial no se proyecta fecha');
assert.equal(e.mantiene,null);assert.equal(e.aprueba,null);
assert.equal(calcular({falta:100,meta:54,ritmo:0}).ritmo,null,'El ritmo cero no produce una fecha');
assert.equal(calcular({falta:0,meta:54,ritmo:40}).ritmo,null,'Sin créditos pendientes no hay proyección');

e=calcular({falta:211.5,meta:54,ritmo:40,historicos:[41,40.5,38.5],enCurso:43.5,carga:60,limite:63});
assert.deepEqual([e.ritmo.n,e.ritmo.fin],[6,59],'Misma fecha que la barra de créditos: meta + n − 1');
assert.equal(e.aprueba.restan,168);
assert.equal(e.aprueba.n,1+e.aprueba.mas,'La carga actual ocupa el primer periodo');
assert.equal(e.aprueba.fin,54+e.aprueba.mas);
assert.deepEqual([e.mantiene.n,e.mantiene.fin],[5,58]);
assert.deepEqual([e.control.n,e.control.fin],[4,57]);

// Límite inclusivo: terminar en el último periodo del plazo no lo rebasa; uno después, sí.
assert.equal(calcular({falta:100,meta:54,ritmo:20,limite:58}).ritmo.rebasa,false);
assert.equal(calcular({falta:101,meta:54,ritmo:20,limite:58}).ritmo.rebasa,true);
assert.equal(calcular({falta:500,meta:54,ritmo:20}).ritmo.rebasa,false,'Sin plazo no se afirma que se rebasa');
// La carga actual cubre todo lo pendiente.
e=calcular({falta:15,meta:54,ritmo:40,historicos:[40],enCurso:15});
assert.deepEqual([e.aprueba.n,e.aprueba.mas,e.aprueba.fin],[1,0,54]);
assert.equal(calcular({falta:0.3,meta:54,ritmo:0.1}).ritmo.n,3,'Los decimales no agregan un periodo');

const reglamento=JSON.parse(readFileSync('data/reglamentos/rge.json','utf8'));
const cita48=reglamento.articulos.find(a=>a.n==='48').fracciones.find(f=>f.fr==='I').texto;
const cita52=reglamento.articulos.find(a=>a.n==='52').texto.split(/(?<=\.)\s/)[0];
assert.ok(cita48.includes('Optar por acreditarlas mediante evaluación a título de suficiencia'));
assert.ok(cita52.includes('dividir el total de los créditos faltantes'));
console.log('Ritmo: escenarios, límite inclusivo y citas RGE 48/52 verificados contra data/reglamentos/rge.json');

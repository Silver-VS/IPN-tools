"""Regresiones de SATE encontradas en la revisión visual (2026-10-22)."""
import pathlib
import re
import json
import tomllib
import unittest

RAIZ = pathlib.Path(__file__).resolve().parents[1]


class TestBajaTemporal(unittest.TestCase):
    @staticmethod
    def atribucion_sin_aclarar(texto):
        return (re.search(r'art(?:ículo|\.)\s*55|\brge\b', texto, re.I)
                and 'no tienen que ser seguidos' in texto.lower()
                and not (re.search(r'el reglamento no (?:lo )?establece', texto, re.I)
                         and 'confírmalo en Gestión Escolar' in texto))

    def test_detector_rechaza_atribuciones_en_ambos_ordenes(self):
        for texto in ['Artículo 55: no tienen que ser seguidos.',
                      'No tienen que ser seguidos, según el RGE.']:
            self.assertTrue(self.atribucion_sin_aclarar(texto))
            self.assertFalse(self.atribucion_sin_aclarar(
                texto + ' El reglamento no lo establece, confírmalo en Gestión Escolar.'))

    def test_textos_separan_practica_y_articulo_55(self):
        def textos(valor):
            if isinstance(valor, str):
                yield valor
            elif isinstance(valor, dict):
                for hijo in valor.values():
                    yield from textos(hijo)
            elif isinstance(valor, list):
                for hijo in valor:
                    yield from textos(hijo)

        fuentes = list((RAIZ / 'contenido').rglob('*.toml'))
        fuentes += list((RAIZ / 'data/guia').rglob('*.json'))
        fuentes += [p for p in (RAIZ / 'web/sate').rglob('*')
                    if p.suffix in {'.js', '.html'}]
        for archivo in fuentes:
            contenido = archivo.read_text(encoding='utf-8')
            valor = (tomllib.loads(contenido) if archivo.suffix == '.toml' else
                     json.loads(contenido) if archivo.suffix == '.json' else contenido)
            for texto in textos(valor):
                self.assertFalse(self.atribucion_sin_aclarar(texto),
                                 f'{archivo.relative_to(RAIZ)}: {texto}')


class TestSelectorCalendario(unittest.TestCase):
    def test_sin_selector_generico_cal(self):
        for js in (RAIZ / 'web/sate').glob('*.js'):
            texto = js.read_text(encoding='utf-8')
            self.assertIsNone(re.search(r"querySelectorAll\(\s*['\"]\.cal['\"]\s*\)", texto), js.name)


    def test_sate_actual_es_objeto(self):
        # SATE.actual es {unidad, pestana, …}: compararlo con una cadena nunca es verdadero
        for js in (RAIZ / 'web/sate').glob('*.js'):
            texto = js.read_text(encoding='utf-8')
            self.assertIsNone(re.search(r"SATE\.actual\s*===?\s*['\"]", texto), js.name)


    def test_barra_flotante_usa_pestanas_de_sate(self):
        # En SATE las pestañas (.sate-pestanas) se crean después del encabezado y fuera de él
        js = (RAIZ / 'web/sate/encabezado.js').read_text(encoding='utf-8')
        self.assertIn('.sate-pestanas', js)
        self.assertIn('MutationObserver', js)
        self.assertNotIn('<script>', (RAIZ / 'tools/encabezado.py').read_text(encoding='utf-8'))


if __name__ == '__main__':
    unittest.main()

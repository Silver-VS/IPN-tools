# R37-RITMO2
- «Tu ritmo» quedó integrado bajo «Tu camino en la carrera»: conserva una sola barra de créditos y una sola fecha de egreso; el KPI enlaza al bloque.
- La línea muestra periodos académicos, el conteo hasta el egreso y las marcas de egreso y máximo SAES. El título respeta la barra fija y las etiquetas de carga dejan espacio para su explicación.
- Comprobado: suite completa, 255 pruebas y 1093 subpruebas; Playwright con perfil ficticio, cinco anchos y ambos temas, sin desbordes, solapamientos ni errores de consola.
- Capturas renovadas en `r37-ritmo-capturas/ritmo-{1440,1024,800,375,320}-{claro,oscuro}.png`.
- Sin commit ni push.

# R37-RITMO
- Integré «Tu ritmo» en Trayectoria/Desempeño, debajo de los indicadores; conservé los demás cálculos.
- La fecha y línea de tiempo usan el promedio de hasta tres periodos históricos; escenarios explicados en bloques desplegables.
- El rango de carga se deriva de créditos pendientes, duración máxima y carga autorizada del Lector; sin límites SAES no aparece un control inventado.
- Las citas literales se cargan desde `data/reglamentos/rge.json`; la prueba verifica los artículos 48 y 52.
- Pruebas existentes: 1056 recolectadas antes; 1057 después. Suite final: 255 aprobadas, 802 omitidas, 1093 subpruebas.
- Nuevas pruebas: sin periodos, un periodo, ritmo cero, plazo rebasado; QA de citas y perfil sin datos.
- Playwright: perfil sintético; claro/oscuro; 1440, 1024, 914, 800, 375 y 320 px; sin desborde ni errores de consola.
- Capturas: `r37-ritmo-capturas/ritmo-{1440,375}-{claro,oscuro}.png`. Servidores detenidos por PID 68356 y 34660.
- El shell rechazó limpiar `.pytest-temp*`; quedan como artefactos locales de prueba.
- Pendiente: revisión del dueño. Sin commit ni push.

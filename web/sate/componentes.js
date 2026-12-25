/* Componentes comunes de SATE (sin dependencias). Uso: SateUI.usarTextos(t); SateUI.chips([...]), etc.
   Los textos van por clave (contenido/textos/es.toml). Candidatos a subir a ipn-comun/componentes. */
(function (raiz) {
  'use strict';
  var traducir = function (k, v) { return typeof raiz.t === 'function' ? raiz.t(k, v) : k; };
  var guardar = null, leer = null;
  var MOVIL = '(max-width:639px)';
  var contador = 0;

  function usarTextos(fn) { traducir = fn; }
  /* Almacén del desplegable: por omisión IPNT.set si existe, o localStorage. */
  function usarAlmacen(o) { guardar = o.guardar; leer = o.leer; }
  function almGuardar(k, v) {
    if (guardar) return guardar(k, v);
    try { if (raiz.IPNT && raiz.IPNT.set) raiz.IPNT.set(k, v); else (window.IPNT?.almacen||localStorage).setItem(k, v); } catch (e) {}
  }
  function almLeer(k) {
    if (leer) return leer(k);
    try { return (window.IPNT?.almacen||localStorage).getItem(k); } catch (e) { return null; }
  }

  function el(tag, attrs, hijos) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'texto') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    (hijos || []).forEach(function (h) { if (h != null) n.appendChild(typeof h === 'string' ? document.createTextNode(h) : h); });
    return n;
  }
  function esMovil() { return !!(raiz.matchMedia && (raiz.matchMedia(MOVIL).matches || raiz.matchMedia('(hover:none)').matches)); }
  function id(p) { return 'sate-' + p + '-' + (++contador); }
  var ESTADOS = { ok: '✓', aviso: '!', error: '✕', info: 'i' };
  function estado(e) { return ESTADOS[e] ? e : 'info'; }

  /* ---------- Modal ---------- */
  var ventanas = [], secuencia = Date.now(), historialPendiente = 0, empujes = [];
  function superior() { return ventanas[ventanas.length - 1]; }
  function actualizarVentanas() {
    ventanas.forEach(function (v, i) {
      var arriba = i === ventanas.length - 1;
      v.elemento.inert = !arriba;
      if (arriba) v.elemento.setAttribute('aria-modal', 'true'); else v.elemento.removeAttribute('aria-modal');
      v.volver.hidden = !i && !v.regreso;
      v.volver.textContent = i ? '‹ ' + ventanas[i - 1].titulo : v.regreso || '';
      v.todo.hidden = ventanas.length < 3;
      v.navegacion.hidden = !i && !v.cierre && !v.regreso;
    });
    document.documentElement.classList.toggle('sate-sin-scroll', !!ventanas.length);
  }
  function registrarHistoria(v) {
    if (!raiz.history?.pushState) return;
    var escribir = function () {
      if (!ventanas.includes(v)) return;
      raiz.history.pushState(Object.assign({}, raiz.history.state, { sateVentana: v.id }), '', raiz.location.href);
    };
    if (historialPendiente) empujes.push(escribir); else escribir();
  }
  function retrocederHistoria(n) {
    if (!n || !raiz.history?.back) return;
    historialPendiente += n;
    if (historialPendiente === n) raiz.history.back();
  }
  if (raiz.addEventListener) raiz.addEventListener('popstate', function (e) {
    if (historialPendiente) {
      if (--historialPendiente) raiz.history.back();
      else empujes.splice(0).forEach(function (fn) { fn(); });
      return;
    }
    var destino = ventanas.findIndex(function (v) { return v.id === e.state?.sateVentana; });
    var saltos = 0;
    while (ventanas.length > destino + 1) { saltos += superior().pasos - 1; quitarVentana(superior()); }
    // Los niveles descartados por el límite ya no tienen una ventana que restaurar.
    if (destino < 0 && e.state?.sateVentana && saltos) retrocederHistoria(saltos);
  });
  function quitarVentana(v) {
    var i = ventanas.indexOf(v);
    if (i < 0) return;
    var eraSuperior = v === superior();
    ventanas.splice(i, 1);
    v.elemento.inert = false;
    v.elemento.removeAttribute('aria-modal');
    if (v.elemento.open) {
      if (typeof v.elemento.close === 'function') v.elemento.close(); else v.elemento.removeAttribute('open');
    }
    actualizarVentanas();
    if (eraSuperior) {
      if (v.origen?.isConnected && !v.origen.closest('[inert]')) v.origen.focus({preventScroll:true});
      else if (superior()) superior().elemento.focus({preventScroll:true});
    }
    if (v.alCerrar) {
      try { v.alCerrar(); }
      catch (e) { console.error('SATE: cierre de ventana fallido', {nivel:v.id, profundidad:ventanas.length, ruta:raiz.location?.hash, mensaje:e.message, pila:e.stack}); }
    }
    if (v.propia) v.elemento.remove(); else v.navegacion.remove();
  }
  function cerrarVentana(elemento) {
    var v = superior();
    if (!v || elemento && v.elemento !== elemento) return;
    quitarVentana(v);
    retrocederHistoria(v.pasos);
  }
  function cerrarTodo() {
    var n = ventanas.reduce(function (n, v) { return n + v.pasos; }, 0);
    while (ventanas.length) quitarVentana(superior());
    retrocederHistoria(n);
  }
  /* Adopta también diálogos de sección sin reconstruir su contenido ni sus eventos. */
  function abrirVentana(d, op) {
    op = op || {};
    if (ventanas.some(function (v) { return v.elemento === d; })) return;
    var titulo = d.querySelector('h2'), v = {elemento:d, id:++secuencia, pasos:1, titulo:op.titulo || titulo?.textContent || d.getAttribute('aria-label'), origen:op.origen || document.activeElement, alCerrar:op.alCerrar, propia:op.propia};
    v.regreso = op.volver;
    v.volver = el('button', {type:'button', class:'sate-btn sate-modal__volver'});
    v.todo = el('button', {type:'button', class:'sate-enlace', texto:traducir('componentes.cerrar_todo')});
    v.navegacion = el('nav', {class:'sate-modal__navegacion', 'aria-label':traducir('componentes.ventanas')}, [v.volver, v.todo]);
    if (op.cierre) {
      v.cierre = el('button', {type:'button', class:'sate-modal__x', 'aria-label':traducir('componentes.cerrar'), texto:'✕'});
      v.cierre.addEventListener('click', function () { cerrarVentana(d); });
      v.navegacion.appendChild(v.cierre);
    }
    var contenedor = op.navegacion || d;
    contenedor.insertBefore(v.navegacion, contenedor.firstChild);
    v.volver.addEventListener('click', function () { cerrarVentana(d); });
    v.todo.addEventListener('click', cerrarTodo);
    d.setAttribute('tabindex', '-1');
    d.classList.add('sate-ventana');
    // Los manejadores se instalan una vez en diálogos persistentes.
    if (!d.dataset.pilaVentanas) {
      d.dataset.pilaVentanas = 'true';
      d.addEventListener('click', function (e) {
        var enlace = e.target.closest?.('a[href]'), href = enlace?.getAttribute('href');
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || enlace?.target === '_blank' || !href?.startsWith('#/') || !raiz.location) return;
        // La ruta se visita después de consumir las entradas de las ventanas. Así el
        // Atrás pendiente no deshace la navegación predeterminada del enlace.
        e.preventDefault(); e.stopImmediatePropagation?.();
        cerrarTodo();
        var visitar = function () { raiz.location.hash = href; };
        if (historialPendiente) empujes.push(visitar); else visitar();
      }, true);
      d.addEventListener('cancel', function (e) { e.preventDefault(); e.stopImmediatePropagation?.(); cerrarVentana(d); }, true);
      d.addEventListener('keydown', function (e) {
        if (superior()?.elemento !== d) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation?.(); cerrarVentana(d); return; }
        if (e.key !== 'Tab') return;
        var f = Array.from(d.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')).filter(function (x) { return !x.disabled && !x.closest('[hidden],[inert]') && x.offsetParent !== null; });
        var a = f[0], z = f[f.length - 1];
        if (!a) { e.preventDefault(); d.focus(); }
        else if (e.shiftKey && (document.activeElement === a || document.activeElement === d)) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && (document.activeElement === z || document.activeElement === d)) { e.preventDefault(); a.focus(); }
      }, true);
      d.addEventListener('click', function (e) {
        if (e.target !== d) return;
        var r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cerrarVentana(d);
      });
      d.addEventListener('close', function () {
        // close es asíncrono: una reapertura no debe consumir el nuevo nivel.
        if (d.open) return;
        var i = ventanas.findIndex(function (v) { return v.elemento === d; });
        if (i < 0) return;
        if (ventanas[i] === superior()) cerrarVentana(d);
        else {
          ventanas[i + 1].pasos += ventanas[i].pasos;
          ventanas[i + 1].origen = ventanas[i].origen;
          quitarVentana(ventanas[i]);
        }
      });
    }
    ventanas.push(v);
    if (ventanas.length > 5) {
      var vieja = ventanas[0];
      ventanas[1].origen = vieja.origen;
      ventanas[1].pasos += vieja.pasos;
      quitarVentana(vieja);
    }
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    actualizarVentanas(); registrarHistoria(v);
    // El nombre accesible se anuncia al entrar; enfocar el título no altera el scroll del cuerpo.
    if (titulo) { titulo.setAttribute('tabindex', '-1'); titulo.focus({preventScroll:true}); }
    else d.focus({preventScroll:true});
    return {elemento:d, cerrar:function () { cerrarVentana(d); }};
  }
  function crearDialogo() {
    var tituloId = id('modal-titulo');
    var d = el('dialog', { class: 'sate-modal', 'aria-labelledby': tituloId }, [
      el('div', { class: 'sate-modal__cab' }, [
        el('h2', { id: tituloId, class: 'sate-modal__titulo' }),
        el('button', { type: 'button', class: 'sate-modal__x', 'aria-label': traducir('componentes.cerrar'), texto: '✕' })
      ]),
      el('div', { class: 'sate-modal__cuerpo' }),
      el('div', { class: 'sate-modal__pie' })
    ]);
    d.querySelector('.sate-modal__x').addEventListener('click', function () { cerrarVentana(d); });
    document.body.appendChild(d);
    return d;
  }
  /* modal(titulo, contenido, {acciones:[{texto, primaria, cierra, onclick}], pequeno, alCerrar})
     contenido: texto (cadena), Node o función que devuelve Node. Devuelve {cerrar, elemento}. */
  function modal(titulo, contenido, op) {
    op = op || {};
    var dlg = crearDialogo();
    dlg.querySelector('.sate-modal__titulo').textContent = titulo;
    dlg.querySelector('.sate-modal__x').setAttribute('aria-label', traducir('componentes.cerrar'));
    dlg.classList.toggle('sate-modal--pequeno', !!op.pequeno);
    dlg.classList.toggle('sate-modal--amplio', !!op.amplio);
    dlg.classList.toggle('sate-modal--lectura', !!op.lectura);
    dlg.classList.toggle('sate-modal--flotante', !!op.flotante);
    var cuerpo = dlg.querySelector('.sate-modal__cuerpo');
    cuerpo.textContent = '';
    var c = typeof contenido === 'function' ? contenido() : contenido;
    if (c != null) cuerpo.appendChild(typeof c === 'string' ? el('p', { texto: c }) : c);
    var pie = dlg.querySelector('.sate-modal__pie');
    pie.textContent = '';
    pie.hidden = !(op.acciones && op.acciones.length);
    (op.acciones || []).forEach(function (a) {
      var b = el('button', { type: 'button', class: 'sate-btn' + (a.primaria ? ' sate-btn--primario' : ''), texto: a.texto });
      b.addEventListener('click', function () {
        var v = superior();
        if (a.cierra === false || v?.elemento !== dlg) { if (a.onclick) a.onclick(); return; }
        // Una acción puede cambiar la ruta. Espera al historial antes de ejecutarla;
        // su resultado precede a alCerrar (la confirmación de PDF resuelve una promesa).
        var fin = v.alCerrar;
        v.alCerrar = null;
        cerrarVentana(dlg);
        var ejecutar = function () {
          try { if (a.onclick) a.onclick(); }
          finally { if (fin) fin(); }
        };
        if (historialPendiente) empujes.push(ejecutar); else ejecutar();
      });
      pie.appendChild(b);
    });
    return abrirVentana(dlg, {titulo:titulo, origen:op.origen, alCerrar:op.alCerrar, volver:op.volver, propia:true});
  }
  function cerrar() {
    cerrarVentana();
  }

  /* ---------- Chips de estado ---------- */
  /* chips([{id, estado, texto, abre}], contenedor?) ; abre: función o {titulo, contenido, acciones}. Máx. 5. */
  function chips(lista, donde) {
    if (lista.length > 5 && raiz.console) console.warn('chips: máximo 5 (se muestran los primeros 5)');
    var fila = donde || el('div');
    fila.textContent = '';
    fila.className = 'sate-chips';
    fila.setAttribute('role', 'list');
    lista.slice(0, 5).forEach(function (c) {
      var e = estado(c.estado);
      var hijos = [
        el('span', { class: 'sate-chip__marca', 'aria-hidden': 'true', texto: ESTADOS[e] }),
        el('span', { class: 'sate-sr', texto: traducir('componentes.estado.' + e) + ': ' }),
        el('span', { class: 'sate-chip__texto', texto: c.texto })
      ];
      var attrs = { class: 'sate-chip', 'data-estado': e, 'data-id': c.id };
      var n;
      if (c.abre) {
        attrs.type = 'button'; attrs['aria-haspopup'] = 'dialog';
        n = el('button', attrs, hijos);
        n.addEventListener('click', function () {
          if (typeof c.abre === 'function') c.abre(n);
          else modal(c.abre.titulo || c.texto, c.abre.contenido, { acciones: c.abre.acciones });
        });
      } else n = el('span', attrs, hijos);
      fila.appendChild(el('span', { role: 'listitem', class: 'sate-chips__item' }, [n]));
    });
    return fila;
  }

  /* Una sola línea; el nombre accesible conserva el proceso y la fecha sin truncar. */
  function recorteCalendario(eventos) {
    if (!eventos.length) return null;
    var e = eventos[0], enCurso = e.desde <= raiz.SATE.calendario.hoy(), fecha = new Date((enCurso ? e.hasta : e.desde) + 'T00:00:00').toLocaleDateString('es-MX', {day:'numeric', month:'long', year:'numeric'});
    var texto = traducir(enCurso ? 'sate.calendario.recorte_ahora' : 'sate.calendario.recorte', {proceso:e.titulo, fecha:fecha});
    var b = el('button', {type:'button', class:'sate-recorte-calendario', 'aria-label':traducir('sate.calendario.recorte_abrir', {proceso:e.titulo, fecha:fecha}), title:texto}, [
      el('span', {class:'sate-recorte-calendario__texto', texto:texto})
    ]);
    if (eventos.length > 1) b.appendChild(el('span', {class:'sate-recorte-calendario__mas', texto:traducir('sate.calendario.recorte_mas')}));
    b.addEventListener('click', function () { raiz.SATE.calendario.abrirProceso(e); });
    return b;
  }

  /* ---------- Tarjeta de aviso ---------- */
  /* R2-PER: HTML compartido para las vistas que construyen renglones de materias. */
  function avisoMateria(o) {
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    return `<aside class="sate-aviso-materia" data-materia="${esc(o.clave)}" aria-label="${esc(o.nombre)}">
      <p class="sate-aviso-materia__cab"><strong>${esc(o.nombre)}</strong><span>${esc(o.estado)}</span></p>
      <p class="sate-aviso-materia__motivo">${esc(o.motivo)}</p>
      ${o.eleccion?`<p class="sate-aviso-materia__eleccion" role="status">${esc(o.eleccion)}</p>`:''}
      <div class="sate-chips">${o.acciones.map(a=>`<button type="button" class="sate-chip sate-chip--reemplazo" data-estado="${a.elegida?'ok':'aviso'}" data-desfase="${esc(o.clave)}" data-opcion="${esc(a.opcion)}" aria-pressed="${!!a.elegida}">${esc(a.texto)}</button>`).join('')}</div>
    </aside>`;
  }
  /* aviso({estado, titulo, cuerpo, accion:{texto, onclick|href}, descartable}) */
  function aviso(o) {
    var e = estado(o.estado);
    var n = el('div', { class: 'sate-aviso', 'data-estado': e }, [
      el('span', { class: 'sate-sr', texto: traducir('componentes.estado.' + e) + ': ' }),
      el('p', { class: 'sate-aviso__titulo', texto: o.titulo })
    ]);
    if (o.cuerpo) n.appendChild(el('p', { class: 'sate-aviso__cuerpo', texto: o.cuerpo }));
    if (o.accion) {
      var a = o.accion.href ? el('a', { class: 'sate-enlace', href: o.accion.href, texto: o.accion.texto })
        : el('button', { type: 'button', class: 'sate-enlace', texto: o.accion.texto });
      if (o.accion.onclick) a.addEventListener('click', o.accion.onclick);
      n.appendChild(a);
    }
    if (o.descartable) {
      var x = el('button', { type: 'button', class: 'sate-aviso__x', 'aria-label': traducir('componentes.descartar'), texto: '✕' });
      x.addEventListener('click', function () { n.remove(); if (o.alDescartar) o.alDescartar(); });
      n.appendChild(x);
    }
    return n;
  }
  /* avisos([...]) : rejilla lado a lado (1 columna en teléfono) */
  function avisos(lista) {
    return el('div', { class: 'sate-avisos' }, lista.map(aviso));
  }

  /* ---------- Ayuda ⓘ ---------- */
  var globoAbierto = null;
  function cerrarGlobo(foco) { if (globoAbierto) globoAbierto(foco); }
  /* ayuda(clave, vars?) → elemento. Escritorio: globo (hover, foco, clic). Teléfono/táctil: modal pequeño. */
  function ayuda(clave, vars, definicion) {
    vars = Object.fromEntries(Object.entries(vars || {}).map(([k,v]) => [k,String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))]));
    var env = el('span', { class: 'sate-ayuda' });
    var b = el('button', { type: 'button', class: 'sate-ayuda__btn', 'aria-label': traducir('componentes.ayuda.boton'), texto: 'ⓘ' });
    if (definicion) {
      env.classList.add('sate-ayuda--termino');
      b.textContent = definicion.texto;
      b.setAttribute('aria-label', definicion.texto);
      b.classList.add('sate-termino');
    }
    var gid = id('globo');
    var g = el('span', { class: 'sate-globo', role: 'tooltip', id: gid, hidden: true });
    env.appendChild(b); env.appendChild(g);
    var fijo = false, devolviendoFoco = false, t = null;
    function colocar() {
      var r = b.getBoundingClientRect(), w = Math.min(320, raiz.innerWidth - 16);
      g.style.width = w + 'px';
      w = g.getBoundingClientRect().width;
      var x = r.left;
      if (x + w > raiz.innerWidth - 8) x = r.right - w;
      x = Math.max(8, Math.min(x, raiz.innerWidth - w - 8));
      g.style.left = x + 'px';
      var alto = g.offsetHeight;
      var y = r.bottom + 6;
      if (y + alto > raiz.innerHeight - 8) y = r.top - 6 - alto;
      g.style.top = Math.max(8, Math.min(y, raiz.innerHeight - alto - 8)) + 'px';
    }
    function mostrar() {
      if (!g.hidden) return;
      cerrarGlobo();
      if (definicion) g.textContent = definicion.definicion;
      else g.innerHTML = traducir(clave, vars);
      // Las coordenadas pertenecen al viewport, fuera de ancestros transformados o recortados.
      (b.closest('dialog[open]') || document.documentElement).appendChild(g);
      g.hidden = false; b.setAttribute('aria-describedby', gid);
      colocar();
      globoAbierto = ocultar;
    }
    function ocultar(foco) { clearTimeout(t); g.hidden = true; fijo = false; b.removeAttribute('aria-describedby'); env.appendChild(g); if (globoAbierto === ocultar) globoAbierto = null; if (foco) { devolviendoFoco = true; b.focus(); devolviendoFoco = false; } }
    function programar() { clearTimeout(t); t = setTimeout(function () { if (!fijo && !env.contains(document.activeElement) && !g.contains(document.activeElement)) ocultar(); }, 160); }
    env.addEventListener('mouseenter', function () { if (!esMovil()) { clearTimeout(t); t = setTimeout(mostrar, 120); } });
    env.addEventListener('mouseleave', function () { if (!esMovil()) programar(); });
    env.addEventListener('focusin', function () { if (!esMovil() && !devolviendoFoco) { clearTimeout(t); mostrar(); } });
    env.addEventListener('focusout', function () { programar(); });
    g.addEventListener('mouseenter', function () { clearTimeout(t); });
    g.addEventListener('mouseleave', programar);
    g.addEventListener('focusin', function () { clearTimeout(t); });
    g.addEventListener('focusout', programar);
    env.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !g.hidden) { e.stopPropagation(); ocultar(true); } });
    b.addEventListener('click', function () {
      if (esMovil()) { modal(definicion ? definicion.titulo : traducir('componentes.ayuda.titulo'), function () { return definicion ? el('p', { texto: definicion.definicion }) : el('p', { html: traducir(clave, vars) }); }, { pequeno: true }); return; }
      if (g.hidden) { mostrar(); fijo = true; } else if (fijo) ocultar(); else fijo = true;
    });
    return env;
  }
  document.addEventListener('click', function (e) { if (globoAbierto && !(e.target.closest && e.target.closest('.sate-ayuda,.sate-globo'))) cerrarGlobo(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && globoAbierto) { e.stopPropagation(); cerrarGlobo(true); } });
  raiz.addEventListener('scroll', function () { cerrarGlobo(); }, true);
  raiz.addEventListener('resize', function () { cerrarGlobo(); });

  /* ---------- Desplegable recordado ---------- */
  /* desplegable({clave, titulo, contenido, ayuda:'clave', abierto}) ; el estado se guarda en ipnt.ui.desp.<clave> */
  function desplegable(o) {
    var k = 'ipnt.ui.desp.' + o.clave;
    var g = almLeer(k);
    var d = el('details', { class: 'sate-desp' });
    var s = el('summary', {}, [el('span', { texto: o.titulo })]);
    d.appendChild(s);
    if (o.ayuda) s.appendChild(ayuda(o.ayuda));
    var c = typeof o.contenido === 'function' ? o.contenido() : o.contenido;
    d.appendChild(el('div', { class: 'sate-desp__cuerpo' }, [typeof c === 'string' ? el('p', { texto: c }) : c]));
    d.open = g === '1' ? true : g === '0' ? false : !!o.abierto;
    d.addEventListener('toggle', function () { almGuardar(k, d.open ? '1' : '0'); });
    return d;
  }

  /* ---------- Navegación y consulta comunes (Guía, Ventanilla, Programas) ---------- */
  /* volver(destino, href, {clase}) → «← Volver a <destino>» como botón de navegación (enlace con aspecto de botón). */
  function volver(destino, href, op) {
    return el('a', { class: 'sate-volver' + (op && op.clase ? ' ' + op.clase : ''), href: href }, [
      el('span', { 'aria-hidden': 'true', texto: '←' }),
      el('span', { texto: traducir('componentes.volver_a', { destino: destino }) })]);
  }
  /* migas([{texto, href}]) → <nav>; el último elemento es la página actual. En teléfono queda solo «← Volver a <padre>». */
  function migas(items) {
    var nav = el('nav', { class: 'sate-migas', 'aria-label': traducir('componentes.migas') });
    var ol = el('ol');
    items.forEach(function (it, i) {
      var ultimo = i === items.length - 1;
      ol.appendChild(el('li', {}, [ultimo || !it.href ? el('span', { texto: it.texto, 'aria-current': ultimo ? 'page' : null }) : el('a', { href: it.href, texto: it.texto })]));
    });
    nav.appendChild(ol);
    var padre = items.slice(0, -1).filter(function (x) { return x.href; }).pop();
    if (padre) nav.appendChild(volver(padre.texto, padre.href, { clase: 'sate-migas__volver' }));
    return nav;
  }
  /* tarjetaNav({href, titulo, detalle, icono, externo, compacta}) → enlace con aspecto de tarjeta; externo abre en pestaña nueva. */
  function tarjetaNav(o) {
    var a = el('a', { class: 'sate-tarjeta-nav' + (o.compacta ? ' sate-tarjeta-nav--compacta' : ''), href: o.href });
    if (o.externo) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer'); }
    if (o.icono) a.appendChild(el('span', { class: 'sate-tarjeta-nav__icono', 'aria-hidden': 'true', texto: o.icono }));
    a.appendChild(el('span', { class: 'sate-tarjeta-nav__texto' }, [
      el('span', { class: 'sate-tarjeta-nav__titulo', texto: o.titulo }),
      o.detalle ? el('span', { class: 'sate-tarjeta-nav__detalle', texto: o.detalle }) : null,
      o.externo ? el('span', { class: 'sate-sr', texto: traducir('componentes.pestana_nueva') }) : null]));
    a.appendChild(el('span', { class: 'sate-tarjeta-nav__flecha', 'aria-hidden': 'true', texto: o.externo ? '↗' : '›' }));
    return a;
  }
  /* buscador({etiqueta, marcador, valor, alCambiar(valor), alEnviar(valor)}) → {raiz, entrada, fijar(valor)}. */
  function buscador(o) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 20 20'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round');
    var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', '9'); c.setAttribute('cy', '9'); c.setAttribute('r', '6');
    var l = document.createElementNS(NS, 'path'); l.setAttribute('d', 'M14 14l4 4');
    svg.appendChild(c); svg.appendChild(l);
    var entrada = el('input', { type: 'search', autocomplete: 'off', spellcheck: 'false', 'aria-label': o.etiqueta, placeholder: o.marcador || null, id: o.id || null });
    var borrar = el('button', { type: 'button', class: 'sate-buscador__borrar', 'aria-label': traducir('componentes.buscar_borrar'), texto: '×', hidden: true });
    var raizB = el('div', { class: 'sate-buscador', role: 'search' }, [svg, entrada, borrar]);
    function cambio() { borrar.hidden = !entrada.value; if (o.alCambiar) o.alCambiar(entrada.value); }
    function fijar(v) { entrada.value = v || ''; borrar.hidden = !entrada.value; }
    entrada.addEventListener('input', cambio);
    entrada.addEventListener('keydown', function (e) { if (e.key === 'Enter' && o.alEnviar) { e.preventDefault(); o.alEnviar(entrada.value); } });
    borrar.addEventListener('click', function () { fijar(''); if (o.alCambiar) o.alCambiar(''); entrada.focus(); });
    fijar(o.valor);
    return { raiz: raizB, entrada: entrada, fijar: fijar };
  }
  /* segmentado({etiqueta, opciones:[{id, texto, corto?}], valor, alCambiar(id)}) → {raiz, fijar(id)}: control de una sola elección. */
  function segmentado(o) {
    var botones = {};
    var raizS = el('div', { class: 'sate-segmentado', role: 'group', 'aria-label': o.etiqueta });
    function fijar(id) { Object.keys(botones).forEach(function (k) { botones[k].setAttribute('aria-pressed', k === id ? 'true' : 'false'); }); }
    o.opciones.forEach(function (op) {
      var b = op.corto ? el('button', { type: 'button', 'data-id': op.id }, [el('span', { class: 'sate-segmentado__largo', texto: op.texto }), el('span', { class: 'sate-segmentado__corto', 'aria-hidden': 'true', texto: op.corto })]) : el('button', { type: 'button', 'data-id': op.id, texto: op.texto });
      b.addEventListener('click', function () { fijar(op.id); if (o.alCambiar) o.alCambiar(op.id); });
      botones[op.id] = b; raizS.appendChild(b);
    });
    fijar(o.valor);
    return { raiz: raizS, fijar: fijar };
  }
  /* pregunta({id, titulo, cuerpo:Node|función, abierta, alAbrir}) → <details> cuyo cuerpo se crea al abrir por primera vez. */
  function pregunta(o) {
    var d = el('details', { class: 'sate-pregunta', id: o.id || null });
    d.appendChild(el('summary', { texto: o.titulo }));
    var hecho = false;
    function llenar() {
      if (hecho) return; hecho = true;
      var c = typeof o.cuerpo === 'function' ? o.cuerpo() : o.cuerpo;
      d.appendChild(el('div', { class: 'sate-pregunta__cuerpo' }, [c]));
    }
    d.addEventListener('toggle', function () { if (d.open) { llenar(); if (o.alAbrir) o.alAbrir(d); } });
    if (o.abierta) { d.open = true; llenar(); }
    return d;
  }
  /* revelar(nodo) → lleva el resultado a la vista (desplazamiento suave; sin movimiento si el sistema lo pide) y lo resalta. */
  function revelar(nodo) {
    if (!nodo || !nodo.getBoundingClientRect) return;
    var reducido = !!(raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion:reduce)').matches);
    var r = nodo.getBoundingClientRect(), alto = raiz.innerHeight || document.documentElement.clientHeight;
    if (r.top < 0 || r.bottom > alto) nodo.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'center' });
    nodo.classList.remove('sate-resalte');
    void nodo.offsetWidth;
    nodo.classList.add('sate-resalte');
    raiz.setTimeout(function () { nodo.classList.remove('sate-resalte'); }, 1600);
  }

  /* ---------- Pestañas ---------- */
  /* pestanas({items:[{id, texto, panel:Element|id}], activa, etiqueta, segmentado, alCambiar}) → tablist con .seleccionar(id) */
  function iconoPestana(ident) {
    var trazos = {
      guia: '<path d="M12 5C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/>',
      mas: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
      trayectoria: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
      tramites: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16m-8 0v9"/>',
      mapa: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/>',
      horarios: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-14 4h3m4 0h3"/>'
    };
    if (!trazos[ident]) return null;
    return el('span', {class:'sate-pestana__icono', 'aria-hidden':'true', html:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">'+trazos[ident]+'</svg>'});
  }
  function contenidoPestana(b, it) {
    var icono = iconoPestana(it.icono || it.id);
    if (icono) b.appendChild(icono);
    b.appendChild(el('span', {class:'sate-pestana__texto', texto:it.texto}));
    if (it.corto) {
      b.appendChild(el('span', {class:'sate-pestana__texto sate-pestana__texto--corto', texto:it.corto}));
      b.setAttribute('aria-label', it.texto);
    }
    if (it.titulo) b.setAttribute('aria-label', it.titulo);
  }
  function pestanas(o) {
    var lista = el('div', { class: 'sate-pestanas' + (o.segmentado ? ' sate-pestanas--seg' : ''), role: 'tablist', 'aria-label': o.etiqueta || null });
    var base = id('tab'), botones = [];
    function panelDe(it) { return typeof it.panel === 'string' ? document.getElementById(it.panel) : it.panel; }
    function seleccionar(ident, foco) {
      o.items.forEach(function (it, i) {
        var sel = it.id === ident, p = panelDe(it);
        botones[i].setAttribute('aria-selected', String(sel));
        botones[i].tabIndex = sel || it.href ? 0 : -1;
        if (p) p.hidden = !sel;
        if (sel && foco) botones[i].focus();
      });
      if (o.alCambiar) o.alCambiar(ident);
    }
    o.items.forEach(function (it, i) {
      var b = el(it.href ? 'a' : 'button', { type: it.href ? null : 'button', href:it.href || null, role: 'tab', class: 'sate-pestana', id: base + '-' + it.id, 'data-id': it.id });
      contenidoPestana(b, it);
      if (i && it.grupo != null && it.grupo !== o.items[i-1].grupo) b.className += ' sate-grupo-inicio';
      var p = panelDe(it);
      if (p) {
        if (!p.id) p.id = base + '-p-' + it.id;
        b.setAttribute('aria-controls', p.id);
        p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id);
      }
      if (!it.href) b.addEventListener('click', function () { seleccionar(it.id, false); });
      b.addEventListener('keydown', function (e) {
        var n = o.items.length, j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % n;
        else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = n - 1;
        if (j === null) return;
        e.preventDefault();
        if (o.items[j].href) botones[j].focus(); else seleccionar(o.items[j].id, true);
      });
      botones.push(b); lista.appendChild(b);
    });
    lista.seleccionar = function (ident) { seleccionar(ident, false); };
    seleccionar(o.activa || o.items[0].id, false);
    return lista;
  }

  /* ---------- Barra inferior (teléfono o pestañas sin espacio) ---------- */
  /* barraInferior({items:[{id, texto, titulo}], activa, alElegir}) → <nav> */
  function barraInferior(o) {
    var restantes = o.items.filter(function (it) { return !['trayectoria','mapa','horarios','tramites'].includes(it.id); });
    var principales = ['trayectoria','mapa','horarios','tramites'].map(function (id) { return o.items.find(function (it) { return it.id === id; }); }).filter(Boolean);
    var items = restantes.length ? principales.concat([{id:'mas', texto:traducir('sate.guia.mas')}]) : principales;
    var nav = el('nav', { class: 'sate-barra', 'aria-label': traducir('componentes.barra.etiqueta') });
    var bs = items.map(function (it, i) {
      var b = el('button', { type: 'button', class: 'sate-barra__btn', 'data-id': it.id });
      contenidoPestana(b, it);
      if (it.id === 'mas') { b.setAttribute('aria-haspopup','dialog'); b.setAttribute('aria-expanded','false'); }
      b.addEventListener('click', function () {
        if (it.id !== 'mas') { marcar(it.id); if (o.alElegir) o.alElegir(it.id); return; }
        var lista = el('div', {class:'sate-mas-lista'});
        restantes.forEach(function (item) {
          var a = el(item.href ? 'a' : 'button', {type:item.href ? null : 'button', href:item.href || null, class:'sate-btn', 'data-id':item.id});
          contenidoPestana(a, Object.assign({}, item, {texto:item.titulo || item.texto}));
          if (nav.activa === item.id) a.setAttribute('aria-current','page');
          if (!item.href) a.addEventListener('click', function () { cerrar(); marcar(item.id); if (o.alElegir) o.alElegir(item.id); });
          lista.appendChild(a);
        });
        b.focus();
        var m = modal(traducir('sate.guia.mas'), lista, {alCerrar:function () { b.setAttribute('aria-expanded','false'); m.elemento.classList.remove('sate-modal--mas'); }});
        m.elemento.classList.add('sate-modal--mas'); b.setAttribute('aria-expanded','true');
      });
      nav.appendChild(b); return b;
    });
    function marcar(ident) { nav.activa = ident; bs.forEach(function (b) { if (b.dataset.id === ident || b.dataset.id === 'mas' && restantes.some(function (it) { return it.id === ident; })) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
    nav.marcar = marcar;
    marcar(o.activa || o.items[0].id);
    return nav;
  }

function rowBands(L){
  if(L._bands) return L._bands;
  const cs=L.rows.map(()=>[]);
  L.boxes.forEach(b=>{const cy=b[1]+b[3]/2;let j=0;L.rows.forEach((r,i)=>{if(Math.abs(r[1]-cy)<Math.abs(L.rows[j][1]-cy))j=i});cs[j].push(cy)});
  // Los mapas por áreas tienen filas exactas; solo se ajustan los centros de los PDF.
  const ys=L.rows.map(([n,y],i)=>{const v=cs[i].sort((a,b)=>a-b);return v.length&&!L.propuesto&&!L.filas_exactas?v[Math.floor(v.length/2)]:y});
  return L._bands=L.rows.map(([n],i)=>{const y=ys[i];
    const a=i?(ys[i-1]+y)/2:Math.max(0,y-(ys[1]!=null?(ys[1]-y)/2:L.pitch/2));
    const b=i<ys.length-1?(y+ys[i+1])/2:Math.min(L.h,y+(i?(y-ys[i-1])/2:L.pitch/2));
    return [n,y,a,b]});
}
function minimapaCurricular(ctx,L,FILL,op={}){
  const {isPersonal,cur,slotFill,isElec,statusOf,esc,SATE}=ctx;
  if(!isPersonal())return null;
  if(!L){
    const niveles=[...new Set(Object.values(cur()).map(v=>v[2]))].sort((a,b)=>a-b),boxes=[];
    let cols=1;
    niveles.forEach((n,i)=>{const keys=Object.keys(cur()).filter(k=>cur()[k][2]===n);cols=Math.max(cols,keys.length);keys.forEach((k,j)=>boxes.push([j*50,i*50,40,40,k]))});
    L={w:cols*50,h:Math.max(1,niveles.length)*50,boxes,edges:[],rows:niveles.map((n,i)=>[n,i*50+20]),pitch:50,filas_exactas:true};
  }
  FILL=FILL||slotFill(L,new Set());
  const {nPend=0,FOCO=null}=op,bands=rowBands(L);
  const colores={done:'var(--ipn-ok)',curso:'var(--sate-realce)',pend:'var(--ipn-tenue)',fail:'var(--ipn-reprobada)',late:'var(--ipn-desfasada)'};
  const cnt={done:0,curso:0,pend:0,fail:0,late:0};
  const estado=st=>st==='done'?'done':st.startsWith('curso')?'curso':st.startsWith('late')?'late':st.includes('fail')?'fail':'pend';
  let svg=`<svg viewBox="0 0 ${L.w} ${L.h}" aria-hidden="true" focusable="false">`;
  bands.forEach(([n,y,a,b],i)=>{
    if(i%2===0)svg+=`<rect x="0" y="${a}" width="${L.w}" height="${b-a}" fill="var(--ipn-hundido)"/>`;
    if(i===nPend&&nPend){const fx=FOCO?FOCO.x0:1,fw=FOCO?FOCO.x1-FOCO.x0:L.w-2;svg+=`<rect x="${fx}" y="${a}" width="${fw}" height="${L.h-a-1}" fill="none" stroke="var(--ipn-acento)" stroke-width="4" stroke-dasharray="14 8" rx="8"/>`}
  });
  L.edges.forEach(([s,d,pp])=>{const pts=[];for(let i=0;i<pp.length;i+=2)pts.push(pp[i]+','+pp[i+1]);svg+=`<polyline points="${pts.join(' ')}" fill="none" stroke="var(--ipn-tenue)" stroke-opacity=".35" stroke-width="3"/>`});
  L.boxes.forEach(([x,y,w,h,k,slot],i)=>{
    const kk=k||FILL.get(i)?.k,cx=x+w/2,cy=y+h/2,r=Math.min(w,h)*.3;
    if(!kk){if(/^optativa/i.test(slot)){svg+=`<circle data-estado="pend" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colores.pend}" stroke-width="4" stroke-dasharray="6 5"/>`;cnt.pend++}return}
    if(isElec(kk))return;
    const st=estado(statusOf(kk));cnt[st]++;
    svg+=`<circle data-estado="${st}" cx="${cx}" cy="${cy}" r="${r}" fill="${colores[st]}"/>`;
  });
  svg+='</svg>';
  // El número se separa después de traducir para conservar los plurales del catálogo.
  const pastilla=st=>{
    const texto=SATE.texto('sate.minimapa.'+st,{n:cnt[st]}),numero=String(cnt[st]);
    const conteo=texto.startsWith(numero)?`<b class="mm-numero">${esc(numero)}</b> ${esc(texto.slice(numero.length).trim())}`:esc(texto);
    return `<span><i style="background:${colores[st]}"></i>${conteo}</span>`;
  };
  const leyenda=[['done','curso','pend'],['fail','late']].map(fila=>fila.filter(st=>st in cnt)).filter(f=>f.length)
    .map(f=>`<div class="mm-fila">${f.map(pastilla).join('')}</div>`).join('');
  return {svg,leyenda,cnt};
}
/* Clase de resaltado de una caja del mapa (única fuente: la usan el dibujo y el resaltado sin redibujar). */
function resalteCaja(hot,k,mapHover,reqHover){
  if(!hot)return '';
  if(!hot.has(k))return ' dim';
  return k===mapHover?(reqHover?' hpre':' hot'):hot.pre?.has(k)?' hpre':hot.post?.has(k)?' hpost':'';
}
function cajaConsulta(ctx,k,x,y,w,h,sc,sem){
    const b=el('button',{type:'button',class:'box sate-mapa-caja','data-clave':k,'data-nivel':sem,'aria-haspopup':'dialog','aria-pressed':'false'});
    b.setAttribute('title',k+' · '+ctx.nombre(k));
    b.setAttribute('aria-label',k+' · '+ctx.nombre(k));
    b.appendChild(el('span',{texto:ctx.nombre(k),'data-oficial':ctx.documento}));
    Object.assign(b.style,{left:x*sc+'px',top:y*sc+'px',width:w*sc+'px',height:h*sc+'px'});
    return b;
}
function cajaMateria(ctx,k,x,y,w,h,sc,want,off,hot,sem,req){
  if(ctx.consulta)return cajaConsulta(ctx,k,x,y,w,h,sc,sem);
  const {cur,statusOf,planAsignado,isElec,MARK,S,fmtCr,porNiveles,esc,SATE,PLAN_DOS_PERIODOS,planEtiqueta}=ctx;
  const [n,cr,niv]=cur()[k]||[k,0,1];
  const st=statusOf(k), paso=planAsignado(k);
  if(ctx.soloLectura){
    const tip=k+' · '+n+' · '+ctx.etiqueta(k);
  /* escala del mapa */
    return `<div class="box ${st}" data-estado="${st}" style="--nv:var(--sate-realce);left:${x*sc}px;top:${y*sc}px;width:${w*sc}px;height:${h*sc}px;font-size:${Math.max(5.5,(n.length>34?9:10.5)*sc)}px" title="${esc(tip)}" aria-label="${esc(tip)}">${esc(n)}</div>`;
  }
  const el=isElec(k);
  const cls=`box ${st}${el?' elec':''}${MARK.avail.has(k)?' avail':''}${MARK.sug.has(k)?' sug':''}${paso!=null?' want plan-'+(paso+1)+(PLAN_DOS_PERIODOS&&paso!==S.planPaso?' plan-otra':''):req&&req.has(k)?' req':''}${resalteCaja(hot,k,S.mapHover,S.reqHover)}${off.has(k)||el?'':' offered-no'}`;
  const tip=`${k} · ${n} · ${ctx.textoCreditos?ctx.textoCreditos(k,cr,true):fmtCr(cr)+' créditos'} · nivel ${niv}${sem&&!porNiveles()?` · semestre propuesto ${sem}`:''}${el?' · consulta su acreditación con Gestión Escolar':off.has(k)?'':' · sin grupos este periodo'}${st.startsWith('late fail')?' · '+SATE.texto('sate.planeacion.desfase_aviso'):st.startsWith('fail')?' · reprobada: por recursar':st==='curso'?' · en curso':st.startsWith('late')?' · atrasada según el semestre propuesto':st.includes('far')?' · más de un año adelante de tu semestre de referencia: aún no puedes inscribirla':st.includes('lock')?' · le faltan requisitos':MARK.avail.has(k)?' · puedes cursarla el siguiente periodo':''}${MARK.sug.has(k)?' · sugerida para tu carga':''}${req&&req.has(k)?' · conviene cursarla antes que una materia elegida':''}`;
  /* escala del mapa */
  return `<div class="${cls}" data-box="${esc(k)}" role="button" tabindex="0" aria-pressed="${paso===S.planPaso}" aria-label="${esc(tip+(paso==null?'':' · '+SATE.texto('sate.planeacion.periodo_elegido',{marca:paso+1,periodo:planEtiqueta(paso)})))}" style="--nv:var(--n${niv});left:${x*sc}px;top:${y*sc}px;width:${w*sc}px;height:${h*sc}px;font-size:${Math.max(5.5,(n.length>34?9:10.5)*sc)}px" title="${esc(tip)}">${esc(n)}${paso==null||!PLAN_DOS_PERIODOS?'':`<span class="plan-marca" aria-hidden="true">${paso===0&&S.planPaso===1?'en ':''}${esc(planEtiqueta(paso))}</span>`}</div>`;
}
// La cadena se comparte con el Mapa de SATE para conservar la misma seriación transitiva.
function cadenaMapa(mapHover,reqHover,pre){
  if(mapHover&&reqHover){
    const hot=new Set([mapHover,...reqHover]);hot.pre=new Set([mapHover]);hot.post=new Set(reqHover);return hot;
  }
  if(!mapHover)return null;
  const hot=new Set([mapHover]);
  const post={};Object.entries(pre).forEach(([b,as])=>as.forEach(a=>(post[a]=post[a]||[]).push(b)));
  const walk=(k,g)=>{(g[k]||[]).forEach(x=>{if(!hot.has(x)){hot.add(x);walk(x,g)}})};
  walk(mapHover,pre);hot.pre=new Set([...hot].filter(x=>x!==mapHover));
  const antes=new Set(hot);walk(mapHover,post);hot.post=new Set([...hot].filter(x=>!antes.has(x)));
  return hot;
}
function puntosMapa(p,Y=y=>y){
  const pts=[];for(let i=0;i<p.length;i+=2)pts.push([p[i],Y(p[i+1])]);return pts;
}
function mapaConsulta(L,materias,op){
  const raiz=el('div',{class:'sate-mapa-consulta',role:'region',tabindex:'-1','aria-label':op.etiqueta});
  const lienzo=el('div',{class:'sate-mapa-lienzo'}), ns='http://www.w3.org/2000/svg';
  // Como el Mapa, se ajusta al ancho; 5.5 px es su mínimo para nombres largos (9 px).
  const sc=1;
  Object.assign(lienzo.style,{width:L.w*sc+'px',height:L.h*sc+'px'});
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox',`0 0 ${L.w} ${L.h}`);svg.setAttribute('aria-hidden','true');
  const punta='sate-mapa-punta-'+(++contador),defs=document.createElementNS(ns,'defs'),marker=document.createElementNS(ns,'marker');
  for(const [k,v] of Object.entries({id:punta,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'}))marker.setAttribute(k,v);
  const triangulo=document.createElementNS(ns,'path');triangulo.setAttribute('d','M0 0L10 5L0 10z');triangulo.setAttribute('fill','var(--ipn-tenue)');
  marker.appendChild(triangulo);defs.appendChild(marker);svg.appendChild(defs);
  rowBands(L).forEach(([n,y,a,b],i)=>{
    const r=document.createElementNS(ns,'rect');
    for(const [k,v] of Object.entries({x:0,y:a,width:L.w,height:b-a,class:i%2?'sate-mapa-banda par':'sate-mapa-banda'}))r.setAttribute(k,v);
    svg.appendChild(r);
    const txt=el('span',{class:'sate-mapa-nivel',texto:op.nivel(n)});
    txt.style.top=a*sc+'px';lienzo.appendChild(txt);
  });
  const aristas=[];
  L.edges.forEach(([a,b,p])=>{
    const ka=L.boxes[a][4],kb=L.boxes[b][4];if(!materias[ka]||!materias[kb])return;
    const linea=document.createElementNS(ns,'polyline');linea.setAttribute('points',puntosMapa(p).map(q=>q.join(',')).join(' '));
    linea.setAttribute('class','sate-mapa-arista');linea.setAttribute('marker-end',`url(#${punta})`);svg.appendChild(linea);aristas.push({linea,a:ka,b:kb});
  });
  lienzo.appendChild(svg);
  const cajas=new Map();let elegida=null;
  L.boxes.forEach(([x,y,w,h,k,slot,n])=>{
    if(!k&&slot){
      const hueco=el('span',{class:'sate-mapa-hueco',texto:slot});
      Object.assign(hueco.style,{left:x*sc+'px',top:y*sc+'px',width:w*sc+'px',height:h*sc+'px'});
      lienzo.appendChild(hueco);return;
    }
    if(!materias[k])return;
    const b=cajaMateria({consulta:true,nombre:k=>materias[k].n,documento:op.documento},k,x,y,w,h,sc,null,null,null,n??materias[k].v);
    cajas.set(k,b);lienzo.appendChild(b);
    b.addEventListener('click',()=>{if(elegida===k)op.abrir(k,b);else seleccionar(k)});
    b.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();op.abrir(k,b);return}
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();const fila=[...cajas.values()].filter(c=>c.dataset.nivel===b.dataset.nivel);
      const paso=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
      fila[(fila.indexOf(b)+paso+fila.length)%fila.length].focus();
    });
  });
  function seleccionar(k){
    elegida=k;
    const hot=cadenaMapa(k,null,Object.fromEntries(Object.entries(materias).map(([clave,m])=>[clave,m.r||[]])));
    cajas.forEach((b,clave)=>{b.className='box sate-mapa-caja'+resalteCaja(hot,clave,k,null);b.setAttribute('aria-pressed',String(clave===k))});
    aristas.forEach(({linea,a,b})=>linea.setAttribute('class','sate-mapa-arista'+(!hot?'':hot.has(a)&&hot.has(b)?' hot':' dim')));
  }
  raiz.addEventListener('click',e=>{if(!e.target.closest('[data-clave]'))seleccionar(null)});
  raiz.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();seleccionar(null)}});
  raiz.appendChild(lienzo);
  function ajustar(){
    if(!raiz.clientWidth)return;
    const escala=Math.max(5.5/9,Math.min(1.1,raiz.clientWidth/L.w));
    Object.assign(lienzo.style,{width:L.w*escala+'px',height:L.h*escala+'px'});
    const colocar=(n,x,y,w,h)=>Object.assign(n.style,{left:x*escala+'px',top:y*escala+'px',width:w*escala+'px',height:h*escala+'px'});
    L.boxes.forEach(([x,y,w,h,k,slot])=>{
      const b=cajas.get(k);
      if(b){colocar(b,x,y,w,h);b.style.fontSize=Math.max(5.5,(materias[k].n.length>34?9:10.5)*escala)+'px'}
    });
    lienzo.querySelectorAll('.sate-mapa-hueco').forEach((n,i)=>{
      const [x,y,w,h]=L.boxes.filter(b=>!b[4]&&b[5])[i];colocar(n,x,y,w,h);
      n.style.fontSize=Math.max(5.5,9*escala)+'px';
    });
    lienzo.querySelectorAll('.sate-mapa-nivel').forEach((n,i)=>{n.style.top=rowBands(L)[i][2]*escala+'px'});
    raiz.dispatchEvent(new Event('scroll'));
  }
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(ajustar).observe(raiz);
  if(typeof requestAnimationFrame!=='undefined')requestAnimationFrame(ajustar);
  return raiz;
}
function lanes(items){
  const out=[];
  for(let d=0;d<7;d++){
    const bs=items.filter(b=>b.d===d).sort((a,b)=>a.a-b.a||b.b-a.b);
    let group=[],end=-1;
    const flush=()=>{const le=[];group.forEach(b=>{let i=le.findIndex(e=>e<=b.a);if(i<0){i=le.length;le.push(0)}le[i]=b.b;b.lane=i});group.forEach(b=>{b.n=le.length;b.clash=le.length>1&&!b.ghost});out.push(...group);group=[]};
    bs.forEach(b=>{if(b.a>=end&&group.length)flush();group.push(b);end=Math.max(end,b.b)});
    if(group.length)flush();
  }
  return out;
}
function cuadriculaHorario(all,op){
  const {S,slots,START,BLOCK,SLOT,SLOTPX,$,DAYS,hm,esc,txH,hue,keyOf,name,profs,roomAt,ghost,soloLectura=false,insignia}=op;
  // Las actividades de solo horas no ocupan celdas ni amplían el rango visible.
  all=all.filter(c=>!c.own||!c.oculto);
  const maxDay=Math.max(4,...all.flatMap(c=>slots(c).map(b=>b[0])));
  const days=S.weekend?7:maxDay+1;
  const horas=all.flatMap(c=>slots(c)), minimo=5*BLOCK;
  const first=horas.length?Math.min(...horas.map(b=>b[1])):START;
  const last=horas.length?Math.max(...horas.map(b=>b[2])):START+minimo;
  // El alto mínimo se ajusta al tramo permitido por la jornada y las clases más tempranas o tardías.
  const inicio=Math.min(START,first),fin=Math.max(22*60,last);
  const span=horas.length?Math.min(fin-inicio,Math.max(minimo,Math.ceil((last-first+2*BLOCK)/BLOCK)*BLOCK)):minimo;
  let lo=horas.length?Math.floor((first+last-span)/2/SLOT)*SLOT:START;
  if(horas.length){lo=Math.max(inicio,Math.min(fin-span,lo));if(lo+span<last)lo=last-span;if(lo>first-BLOCK)lo=first-BLOCK;lo=Math.max(inicio,Math.min(fin-span,lo))}
  const end=lo+span, h=span/SLOT*SLOTPX;
  const cal=$('#cal');cal.style.setProperty('--days',days);cal.style.setProperty('--slot',SLOTPX+'px');
  let html='<div class="dh"></div>'+DAYS.slice(0,days).map(d=>`<div class="dh">${d}</div>`).join('');
  html+=`<div class="hours" style="height:${h}px">`;
  for(let m=lo;m<end;m+=BLOCK) html+=`<div style="top:${(m-lo)/SLOT*SLOTPX}px">${hm(m)}</div>`;
  html+='</div>';
  const items=lanes(all.flatMap(c=>slots(c).map(([d,a,b])=>({c,d,a,b,ghost:c===ghost}))));
  // Una columna conserva espacio para la insignia incluso cuando hay grupos traslapados.
  const solapes=Math.max(1,...items.map(b=>b.n));
  const anchoCarril=Array(solapes).fill('var(--ipn-horario-columna)').join(' + ');
  cal.style.setProperty('--ipn-horario-solapes',solapes);
  cal.style.setProperty('--ipn-horario-columna-min',`calc(${anchoCarril})`);
  for(let d=0;d<days;d++){
    html+=`<div class="day" style="height:${h}px">`;
    if(!soloLectura)for(let m=lo;m<end;m+=BLOCK){const on=S.gap&&S.gap.d===d&&S.gap.a===m;
      html+=`<button type="button" class="gapcell${on?' on':''}" data-gap="${d}|${m}" style="top:${(m-lo)/SLOT*SLOTPX}px;height:${BLOCK/SLOT*SLOTPX}px" title="${esc(txH('buscar_hueco',{dia:DAYS[d],horas:hm(m)+'–'+hm(m+BLOCK)}))}" aria-label="${esc(txH('buscar_hueco',{dia:DAYS[d],horas:hm(m)}))}"></button>`}
    items.filter(b=>b.d===d).forEach(b=>{
      const top=(b.a-lo)/SLOT*SLOTPX, ht=(b.b-b.a)/SLOT*SLOTPX-2, w=100/b.n, pos=`top:${top}px;height:${ht}px;left:calc(${b.lane*w}% + 2px);width:calc(${w}% - 4px)`;
      if(b.c.own) html+=`<div class="blk own${b.clash?' clash':''}"${b.c.tipo?` data-tipo="${esc(b.c.tipo)}"`:""}${!soloLectura&&b.c.i!=null?` data-own="${b.c.i}" tabindex="0" role="button" aria-label="${esc(txH('semana_abrir_bloque',{nombre:b.c.n}))}"`:''} style="${pos}" title="${esc(b.c.n)} · ${hm(b.a)}–${hm(b.b)}"><b>${esc(b.c.n)}</b><span class="t">${hm(b.a)}</span></div>`;
      else {const cupo=insignia?insignia(b.c):'';
        html+=`<div class="blk${b.clash?' clash':''}${b.ghost?' ghost':''}${cupo?' blk-cupo':''}" style="--h:${hue(b.c)};${pos}"${soloLectura?'':` data-k="${esc(keyOf(b.c))}"`} title="${esc(b.c[3])} · ${esc(name(b.c))} · ${esc(profs(b.c))} · ${hm(b.a)}–${hm(b.b)}${roomAt(b.c,b.d,b.a)?' · '+esc(roomAt(b.c,b.d,b.a)):''}">${cupo}<span class="horario-contenido"><b>${esc(name(b.c))}</b><span class="t">${esc(b.c[3])} · ${hm(b.a)}${roomAt(b.c,b.d,b.a)?' · '+esc(roomAt(b.c,b.d,b.a)):''}</span></span></div>`;
      }
    });
    html+='</div>';
  }
  cal.innerHTML=html;
  if(cal.dataset){
    const rango=lo+'|'+end,anterior=cal.dataset.horarioRango;cal.dataset.horarioRango=rango;
    // La transición solo afecta la opacidad; las celdas mantienen las coordenadas de sus horas.
    if(anterior&&anterior!==rango&&raiz.matchMedia?.('(prefers-reduced-motion:no-preference)').matches)
      cal.animate?.([{opacity:.65},{opacity:1}],{duration:180,easing:'ease-out'});
  }
  return items;
}

// Escenarios de egreso. Todos parten de `meta`, el primer periodo cuyos créditos aún no están en el kárdex (el actual si sigue
// en curso), y comparten `ritmo`, `falta` y `fin` con la barra de créditos para no dar dos fechas distintas.
function calcularRitmo({falta,meta,ritmo,historicos=[],enCurso=null,carga=null,limite=null}){
  const dato=v=>v!=null&&Number.isFinite(+v), listo=dato(falta)&&falta>0&&dato(meta);
  const cerrar=(n,extra)=>({n,fin:meta+n-1,rebasa:dato(limite)&&meta+n-1>limite,...extra});
  const directo=c=>listo&&c>0?cerrar(Math.ceil(falta/c-1e-9),{creditos:+c}):null;
  let aprueba=null;
  if(listo&&enCurso>0){
    const restan=Math.max(0,falta-enCurso), base=[...historicos.slice(-2),enCurso], prom=base.reduce((a,b)=>a+b,0)/base.length;
    const mas=Math.max(0,Math.ceil(restan/prom-1e-9));
    aprueba=cerrar(1+mas,{creditos:prom,restan,mas});
  }
  return {ritmo:directo(ritmo),aprueba,mantiene:directo(enCurso),control:directo(carga)};
}
function indicadoresTrayectoria(D,{esc,fmtCr,info,SATE}){
  const f2=v=>v==null||!isFinite(v)?'—':(+v).toFixed(2);
  const kpi=(lbl,val,viz,sub='',ayuda='',cls='')=>`<div class="kpi"><span>${lbl}${ayuda?' '+info(ayuda):''}</span><div class="kpi-v"><b class="${cls}">${val}</b>${viz||''}</div>${sub?`<small>${sub}</small>`:''}</div>`;
  // promedio: regla 6–10 con tu marca
  const regla=v=>v==null?'':`<span class="k-regla" aria-hidden="true"><i style="left:${Math.max(0,Math.min(100,(v-6)/4*100))}%"></i><em>6</em><em>10</em></span>`;
  // calificaciones: mini histograma 6–10
  const cuenta=[6,7,8,9,10].map(g=>D.rows.filter(r=>Math.round(r.cal)===g).length), cmax=Math.max(1,...cuenta), moda=[6,7,8,9,10].filter((g,j)=>cuenta[j]===Math.max(...cuenta)).sort((x,y)=>Math.abs(x-(D.mediana??8))-Math.abs(y-(D.mediana??8)))[0];   // en empate, la más cercana a la mediana
  const hist=`<span class="k-hist" aria-hidden="true">${cuenta.map((n,j)=>`<i class="g${j+6}" style="height:${Math.max(2,n/cmax*100)}%" title="${n} con ${j+6}"></i>`).join('')}</span>`;
  // ordinario: anillo de porcentaje
  const pct=D.ord!=null?Math.round(D.ord*100):null, Rr=15, Cc=2*Math.PI*Rr;
  const anillo=pct==null?'':`<svg class="k-anillo" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="${Rr}" fill="none" stroke="var(--ipn-linea)" stroke-width="6"/><circle cx="20" cy="20" r="${Rr}" fill="none" stroke="var(--ipn-ok)" stroke-width="6" stroke-dasharray="${(pct/100*Cc).toFixed(1)} ${Cc.toFixed(1)}" transform="rotate(-90 20 20)"/></svg>`;
  const otras=[['EXT','extraordinario','extraordinarios'],['ETS','ETS','ETS'],['REC','recursada','recursadas']].map(([c,u,v])=>{const n=D.rows.filter(r=>r.codigo===c).length;return [n,n===1?u:v]}).filter(([n])=>n);
  // créditos por periodo: mini barras de los últimos periodos
  const ult=D.porPer.filter(d=>d.cr!=null&&!d.sim).slice(-6), crmax=Math.max(1,...ult.map(d=>d.cr));
  const barras=ult.length?`<span class="k-bars" aria-hidden="true">${ult.map(d=>`<i style="height:${Math.max(4,d.cr/crmax*100)}%" title="${esc(d.lbl)}: ${fmtCr(d.cr)} créditos"></i>`).join('')}</span>`:'';
  const dTxt=D.delta!=null&&Math.abs(D.delta)>=.01?`<em class="${D.delta>0?'up':'down'}">${D.delta>0?'▲':'▼'} ${Math.abs(D.delta).toFixed(2)}</em> frente al periodo anterior`:SATE.texto('sate.desempeno.materias',{n:D.rows.length});
  return `<div class="kpis">
      ${kpi(D.rows.some(r=>r.sim)?'Promedio sin reprobadas · simulado':'Promedio sin reprobadas',f2(D.media),regla(D.media),dTxt,`Promedio de tus ${D.rows.length} materias acreditadas (incluye equivalencias y revalidaciones). A diferencia del promedio oficial, no cuenta reprobadas ni no acreditadas: las que debes se acreditarán con calificación aprobatoria.`)}
      ${kpi('Tus calificaciones',moda!=null&&D.rows.length?String(moda):'—',hist,moda!=null&&D.rows.length?`la más frecuente · mediana ${f2(D.mediana)}`:'',`Cuántas materias aprobaste con cada calificación, de 6 a 10. Desviación estándar: ${f2(D.sd)} (entre más baja, más parejas).`)}
      ${kpi('En ordinario',pct!=null?pct+' %':'—',anillo,otras.length?otras.map(([n,l])=>`<span class="k-chip">${n} ${l}</span>`).join(' '):'sin extraordinarios',`Materias aprobadas en ordinario entre ${D.formasN} aprobadas en ordinario, extraordinario, ETS o recurse${D.formasExcluidas?`; no cuenta ${D.formasExcluidas} por equivalencia u otra vía`:''}.`)}
      ${kpi('<a class="kpi-enlace" href="#ritmo-titulo" data-ritmo-ancla>Créditos por periodo</a> <span data-ayuda-creditos="escala"></span>',D.ritmo?fmtCr(D.ritmo):'—',barras,D.ritmo?`promedio de ${D.ritmoN} periodos`:'',`Créditos aprobados en promedio en tus últimos ${D.ritmoN} periodos${D.ritmoNota?'; '+D.ritmoNota:''}.`)}
    </div>`;
}
function fichasKardex(t,sub,rs,esc){
    const col=()=>`<div class="kx-col"><div class="kx-h"><b>${esc(t)}</b><small>${sub}</small></div><div class="kx-cs">${rs.slice().sort((a,b)=>b.cal-a.cal).map(r=>{
      const l={EXT:'E',ETS:'T',REC:'R'}[r.codigo]||'';
      return `<span class="kx-c g${Math.round(r.cal)}${r.sim?' sim':''}" title="${esc(r.nombre)} · ${r.cal} · ${esc(r.forma)}${r.sim?' · simulada':''}">${r.cal}${l?`<i>${l}</i>`:''}</span>`}).join('')}</div></div>`;
  return col();
}
function caminoTrayectoria(Dc,A,plazo,totalPer,{esc,fmtCr,perName,proyeccionCreditos,ec,info,...op},ancho){
  const host={clientWidth:ancho,innerHTML:""}, tot=Dc.total;
    if(!(tot>0)||Dc.obt==null){host.innerHTML='<p class="muted">Faltan los créditos del plan para dibujar tu camino.</p>'}else{
      const hecho=Math.min(tot,Dc.obt-(Dc.simCr||0)), sim=Math.min(tot-hecho,Dc.simCr||0), curso=Math.min(tot-hecho-sim,ec);
      const pc=v=>(v/tot*100).toFixed(2)+'%';
      const proy=proyeccionCreditos(Dc).slice(1), cursados=A.avance?.cursados;
      const inicio=Dc.actual!=null&&cursados!=null?Dc.actual-cursados+1:null, limite=plazo.max&&inicio!=null?inicio+plazo.max-1:null;
      const W=host.clientWidth||600;let ult=-1e9;
      // Reservar el espacio del extremo evita perder la fecha final entre marcas próximas.
      const marcas=(lst,cls)=>lst.map((d,i)=>{const x=d.acum/tot*W, cercaDelFin=cls==='fut'&&i<lst.length-1&&(lst.at(-1).acum-d.acum)/tot*W<46, ver=x-ult>=46&&!cercaDelFin;if(ver)ult=x;
        const pp=d.acum/tot*100;
        return `<span class="cm-m ${cls}${limite!=null&&d.per>limite?' fuera':''}${pp>94?' der':pp<6?' izq':''}" style="left:${pc(d.acum)}" title="${esc(perName(d.per))}: ${fmtCr(d.acum)} créditos${cls==='fut'?' (estimado)':''}">${ver?esc(perName(d.per)):''}</span>`}).join('');
      ult=-1e9;const pasado=marcas(Dc.curva.filter(d=>!d.sim),'pas');ult=-1e9;const futuro=marcas(proy,'fut');
      const fin=Dc.falta===0?'Créditos completos':op.sinFecha?'':Dc.fin!=null?`Terminarías en <b>${esc(perName(Dc.fin))}</b>${totalPer?` (unos ${totalPer} periodos en total)`:''}`:'';
      host.innerHTML=`<p class="cm-h"><span class="cm-n"><b>${fmtCr(Dc.obt)}</b> de ${fmtCr(tot)} créditos <span data-ayuda-creditos="escala"></span> · ${Math.round(Dc.obt/tot*100)} %${Dc.falta?` · te faltan ${fmtCr(Dc.falta)}`:''}</span><span>${fin}</span></p>`+
        `<div class="cm-past">${pasado}</div><div class="cm-track"><i class="hecho" style="width:${pc(hecho)}"></i><i class="rayado" style="width:${pc(sim+curso)}"></i></div><div class="cm-fut">${futuro}</div>`+
        (limite!=null&&totalPer>plazo.max?`<p class="cm-alerta">A tu ritmo rebasarías el plazo de referencia de ${plazo.max} periodos (${esc(perName(limite))}).</p>`:'')+
        (plazo.max?`<p class="cm-ref">Plazo de referencia: ${plazo.max} periodos ${info(plazo.calculado?`${fmtCr(A.carga.total)} créditos del plan ÷ ${fmtCr(A.carga.min)} de carga mínima. El SAES indica una duración de ${A.carga.duracion??'—'} y un máximo de ${A.carga.duracion_max??'—'} periodos; confirma tu plazo con Gestión Escolar.`:'Plazo máximo indicado por el SAES.')}</p>`:'')}
  return host.innerHTML;
}

function leyendaGrafica(items,esc){
  const m=(t,c)=>({linea:`<path d="M1 7H21" stroke="${c}" stroke-width="2.4"/><circle cx="11" cy="7" r="2.6" fill="${c}"/>`,
    punteada:`<path d="M1 7H21" stroke="${c}" stroke-width="2" stroke-dasharray="4 3"/><circle cx="11" cy="7" r="2.8" fill="var(--ipn-fondo)" stroke="${c}" stroke-width="1.5"/>`,
    guion:`<path d="M1 7H21" stroke="${c}" stroke-width="1.6" stroke-dasharray="2 3"/>`,
    area:`<rect x="1" y="2" width="20" height="10" rx="2" fill="${c}" fill-opacity=".2"/>`,
    numero:`<text x="11" y="11" text-anchor="middle" font-size="10" font-weight="700" fill="${c}">8.5</text>`,
    rayado:`<rect x="1" y="2" width="20" height="10" rx="2" fill="${c}" fill-opacity=".35"/><path d="M4 12L10 2M10 12L16 2M16 12L21 4" stroke="${c}" stroke-width="1.5"/>`,
    marca:`<path d="M11 1V13" stroke="${c}" stroke-width="2"/>`,
    grado:`<rect x="0" y="2" width="4" height="10" fill="var(--g6)"/><rect x="4.5" y="2" width="4" height="10" fill="var(--g7)"/><rect x="9" y="2" width="4" height="10" fill="var(--g8)"/><rect x="13.5" y="2" width="4" height="10" fill="var(--g9)"/><rect x="18" y="2" width="4" height="10" fill="var(--g10)"/>`,
    letra:`<text x="11" y="11" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ipn-texto)">${c}</text>`,
    simulada:`<rect x="4" y="1.5" width="14" height="11" rx="2" fill="none" stroke="${c}" stroke-dasharray="2 2"/>`,
    cuadro:`<rect x="5" y="2" width="12" height="10" rx="2" fill="${c}"/>`,
    rango:`<path d="M11 2V12" stroke="${c}" stroke-opacity=".35" stroke-width="7" stroke-linecap="round"/>`,
    barra:`<rect x="4" y="3" width="6" height="10" fill="${c}" fill-opacity=".75"/><rect x="12" y="6" width="6" height="7" fill="${c}" fill-opacity=".75"/>`,
    punto:`<circle cx="11" cy="7" r="4" fill="${c}" fill-opacity=".8"/>`,
    anillo:`<circle cx="11" cy="7" r="4" fill="var(--ipn-fondo)" stroke="${c}" stroke-width="1.8"/>`,
    vertical:`<path d="M11 1V13" stroke="${c}" stroke-width="2"/>`,
    'vertical-p':`<path d="M11 1V13" stroke="${c}" stroke-width="1.6" stroke-dasharray="3 2"/>`}[t]);
  return `<span class="ley">${items.map(([t,c,x])=>`<span><svg viewBox="0 0 22 14" width="22" height="14" aria-hidden="true" fill="none">${m(t,c)}</svg>${esc(x)}</span>`).join('')}</span>`;
}

  raiz.SateUI = { avisoMateria, definicion: (texto, titulo, definicion) => ayuda('', {}, {texto, titulo, definicion}), leyendaGrafica, indicadoresTrayectoria, calcularRitmo, fichasKardex, caminoTrayectoria, bandasMapa:rowBands, minimapaCurricular, cajaMateria, resalteCaja, cuadriculaHorario, usarTextos: usarTextos, usarAlmacen: usarAlmacen, chips: chips, recorteCalendario: recorteCalendario, aviso: aviso, avisos: avisos, modal: modal, cerrarModal: cerrar,
    abrirVentana: abrirVentana, cerrarVentana: cerrarVentana, cerrarVentanas: cerrarTodo,
    ayuda: ayuda, desplegable: desplegable, pestanas: pestanas, iconoPestana: iconoPestana, barraInferior: barraInferior,
    volver: volver, migas: migas, tarjetaNav: tarjetaNav, buscador: buscador, segmentado: segmentado, pregunta: pregunta, revelar: revelar };
  raiz.SateUI.mapaConsulta = mapaConsulta;
  raiz.SateUI.cadenaMapa = cadenaMapa;
  raiz.SateUI.puntosMapa = puntosMapa;
  // Solo se aplica a una transcripción: nunca al contenedor que mezcla orientación y fuentes.
  raiz.SateUI.oficial = function (nodo, documento) {
    if (!nodo || !documento) return nodo;
    const origen = nodo.getAttribute('data-oficial') || documento;
    nodo.setAttribute('data-oficial', origen);
    for (const hijo of nodo.children || []) raiz.SateUI.oficial(hijo, origen);
    return nodo;
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* Preferencia independiente del perfil: no vuelve a preguntar al actualizar el SAES. */
(function (raiz) {
  // La misma estructura mantiene las reglas responsivas del lector de reglamentos.
  raiz.SateUI.lector = function (indice, texto, riel) {
    const rejilla = document.createElement('div');
    rejilla.className = 'rgl';
    for (const nodo of [indice, texto, riel]) rejilla.appendChild(nodo);
    return rejilla;
  };
  raiz.SateUI.lectorEncabezados = function colocar(contenedor, tope) {
    for (const grupo of contenedor.children) {
      if (!grupo.classList.contains('rgl-seccion')) continue;
      const cabecera = grupo.firstChild;
      cabecera.style.top = tope + 'px';
      colocar(grupo, tope + (cabecera.offsetHeight || 48));
    }
  };
  raiz.SateUI.lectorVisible = function (secciones) {
    let visible = null;
    for (const [id, seccion] of secciones) {
      if (seccion.getBoundingClientRect().top > (parseFloat(seccion.style.scrollMarginTop) || 180)) break;
      visible = id;
    }
    return visible;
  };
})(typeof window !== 'undefined' ? window : globalThis);

(function(raiz){
  const clave='ipnt.recorrido.decision';
  raiz.SateUI.recorridoOfrecer=leer=>leer(clave)==null;
  raiz.SateUI.recorridoDecidir=(guardar,acepta)=>guardar(clave,acepta?'si':'ahora_no');
  raiz.SateUI.recorridoTarjeta=function(salir){
    const d=document.createElement('dialog');d.className='sate-recorrido';d.setAttribute('aria-labelledby','sate-recorrido-titulo');
    const marco=document.createElement('div');marco.className='sate-recorrido__marco';marco.setAttribute('aria-hidden','true');
    const tarjeta=document.createElement('section');tarjeta.className='sate-recorrido__tarjeta';
    const titulo=document.createElement('h2');titulo.id='sate-recorrido-titulo';
    const texto=document.createElement('p');texto.id='sate-recorrido-texto';texto.setAttribute('aria-live','polite');texto.setAttribute('aria-atomic','true');d.setAttribute('aria-describedby',texto.id);
    // Fuera del body para no heredar el zoom de la interfaz en coordenadas del viewport.
    const acciones=document.createElement('div');acciones.className='sate-recorrido__acciones';tarjeta.append(titulo,texto,acciones);d.append(marco,tarjeta);document.documentElement.appendChild(d);
    d.addEventListener('cancel',e=>{e.preventDefault();salir()});
    return {elemento:d,tarjeta,titulo,texto,acciones,marco};
  };
})(typeof window !== 'undefined' ? window : globalThis);

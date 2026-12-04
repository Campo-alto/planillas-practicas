/* ============================= STATE ============================= */
window.addEventListener('error', function(e){
  console.error('Error no controlado:', e.error || e.message);
});
window.addEventListener('unhandledrejection', function(e){
  console.error('Promesa rechazada sin controlar:', e.reason);
});


/* ============================= SIGNATURE PAD =============================
   Cuadro de firma. Funciona con mouse, trackpad, dedo (celular/tableta) y lápiz: usa «eventos de puntero» con captura, de modo que el trazo no se corta
   si el dedo o el mouse sale un momento del recuadro. Si el recuadro estaba oculto (pestaña o ventana cerrada) cuando se preparó, se activa
   solo cuando se vuelve visible; y si cambia de tamaño (girar el celular, ampliar la ventana) se ajusta conservando la firma ya hecha.
   Mantiene las funciones de siempre: initSigPad, clearSig, sigDataUrl y updateSigStatus. */
const SIG_ALTO = 130;
function initSigPad(id, dataUrl, readOnly){
  const canvas = document.getElementById(id);
  if(!canvas) return;
  // Espera a que el navegador termine de acomodar el layout (importante cuando el canvas vive dentro de una tabla o de una ventana)
  requestAnimationFrame(()=>{
    requestAnimationFrame(()=>{
      setupSigPad(canvas, id, dataUrl, readOnly);
    });
  });
}
function setupSigPad(canvas, id, dataUrl, readOnly){
  if(!canvas.isConnected) return;                          // ya no está en pantalla (se volvió a dibujar la página)
  const prev = sigPads[id];
  if(prev && prev.canvas === canvas && prev.abort){ prev.abort.abort(); }   // quita oyentes anteriores de este mismo recuadro
  const ratio = window.devicePixelRatio || 1;
  let rect = canvas.getBoundingClientRect();
  if(rect.width < 10){
    // Todavía oculto o sin medidas: se activa solo cuando aparezca (sin reintentos infinitos)
    if(typeof ResizeObserver === 'function'){
      const ro = new ResizeObserver(()=>{ if(canvas.getBoundingClientRect().width >= 10){ ro.disconnect(); setupSigPad(canvas, id, dataUrl, readOnly); } });
      ro.observe(canvas);
    } else setTimeout(()=>setupSigPad(canvas, id, dataUrl, readOnly), 250);
    return;
  }
  const ctl = new AbortController(), sg = { signal: ctl.signal };
  const ctx = canvas.getContext('2d');
  const state_ = {drawing:false, empty:true, lastX:0, lastY:0, ancho:rect.width};
  sigPads[id] = {canvas, ctx, s: state_, abort: ctl};
  canvas.style.touchAction = 'none';
  canvas.style.userSelect = 'none'; canvas.style.webkitUserSelect = 'none';
  canvas.style.opacity = readOnly ? '0.6' : '1';
  canvas.style.cursor = readOnly ? 'not-allowed' : 'crosshair';

  function preparar(ancho, imagen){
    canvas.width = Math.round(ancho * ratio);
    canvas.height = Math.round(SIG_ALTO * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B3D3D';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if(imagen) ctx.drawImage(imagen, 0, 0, ancho, SIG_ALTO);
    state_.ancho = ancho;
  }
  preparar(rect.width, null);

  function pos(e){
    const r = canvas.getBoundingClientRect();
    return {x: (e.clientX - r.left) * (state_.ancho / (r.width || state_.ancho)), y: (e.clientY - r.top) * (SIG_ALTO / (r.height || SIG_ALTO))};
  }
  // Si el recuadro cambió de ancho desde que se preparó, se re-mide conservando lo firmado
  function ajustar(){
    const w = canvas.getBoundingClientRect().width;
    if(w >= 10 && Math.abs(w - state_.ancho) > 2){
      const copia = state_.empty ? null : (()=>{ const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; })();
      preparar(w, copia);
    }
  }
  function start(e){
    if(readOnly) return;
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); ajustar();
    try{ canvas.setPointerCapture(e.pointerId); }catch(_){}
    const p = pos(e); state_.drawing = true; state_.lastX = p.x; state_.lastY = p.y;
    // un toque sin arrastrar deja un punto
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.01, p.y + 0.01); ctx.stroke(); state_.empty = false; updateSigStatus(id);
  }
  function move(e){
    if(readOnly || !state_.drawing) return;
    e.preventDefault();
    const lista = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    (lista.length ? lista : [e]).forEach(ev=>{
      const p = pos(ev);
      ctx.beginPath(); ctx.moveTo(state_.lastX, state_.lastY); ctx.lineTo(p.x, p.y); ctx.stroke();
      state_.lastX = p.x; state_.lastY = p.y;
    });
    state_.empty = false;
    updateSigStatus(id);
  }
  function end(e){ state_.drawing = false; try{ canvas.releasePointerCapture(e.pointerId); }catch(_){} }
  if(window.PointerEvent){
    canvas.addEventListener('pointerdown', start, sg);
    canvas.addEventListener('pointermove', move, sg);
    canvas.addEventListener('pointerup', end, sg);
    canvas.addEventListener('pointercancel', end, sg);
  } else {   // navegadores muy antiguos
    const t = e => (e.touches && e.touches[0]) ? {clientX:e.touches[0].clientX, clientY:e.touches[0].clientY, preventDefault:()=>e.preventDefault(), button:0, pointerType:'touch'} : e;
    canvas.addEventListener('mousedown', e=>start(e), sg); canvas.addEventListener('mousemove', e=>move(e), sg);
    canvas.addEventListener('mouseup', e=>end(e), sg); canvas.addEventListener('mouseleave', e=>end(e), sg);
    canvas.addEventListener('touchstart', e=>start(t(e)), Object.assign({passive:false}, sg)); canvas.addEventListener('touchmove', e=>move(t(e)), Object.assign({passive:false}, sg));
    canvas.addEventListener('touchend', e=>end(e), sg);
  }
  canvas.addEventListener('contextmenu', e=>e.preventDefault(), sg);

  if(dataUrl){
    const img = new Image();
    img.onload = ()=>{ ctx.drawImage(img, 0, 0, state_.ancho, SIG_ALTO); state_.empty = false; updateSigStatus(id); };
    img.src = dataUrl;
  } else {
    updateSigStatus(id);
  }
}
function clearSig(id){
  const p = sigPads[id]; if(!p) return;
  p.ctx.clearRect(0,0,p.canvas.width,p.canvas.height);
  p.s.empty = true;
  updateSigStatus(id);
}
function updateSigStatus(id){
  const el = document.getElementById(id+'-status');
  if(!el) return;
  const p = sigPads[id];
  if(p && !p.s.empty){ el.textContent = 'Firmado'; el.classList.add('ok'); }
  else { el.textContent = 'Sin firmar'; el.classList.remove('ok'); }
}
function sigDataUrl(id){
  const p = sigPads[id];
  if(!p || p.s.empty) return null;
  return p.canvas.toDataURL('image/png');
}

/* Red de seguridad: si alguien toca un recuadro de firma que NO está activo (la página lo volvió a dibujar después de prepararlo, o la
   preparación no alcanzó a correr), se activa en ese mismo instante y el trazo se registra con normalidad. Los recuadros de solo lectura
   (visita bloqueada, práctica finalizada) no se tocan: ya están registrados como bloqueados o con los eventos desactivados. */
(function(){
  if(window.__sigRed) return; window.__sigRed = true;
  document.addEventListener('pointerdown', function(e){
    const c = e.target && e.target.closest ? e.target.closest('canvas.sigpad') : null;
    if(!c || !c.id) return;
    const p = sigPads[c.id];
    if(p && p.canvas === c && p.abort && !p.abort.signal.aborted) return;   // ya está activo
    if(c.disabled || getComputedStyle(c).pointerEvents === 'none') return;
    setupSigPad(c, c.id, null, false);                                       // activa ahora; el evento en curso ya lo recibe
  }, true);
})();

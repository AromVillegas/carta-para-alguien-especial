(() => {
  /* =====================================================
     ✏️ CONFIGURACIÓN (cambia estos dos datos)
     ===================================================== */
  // Nombre de la canción que aparece en "Sonando ahora"
  const CANCION = 'Canción para Sam';

  // Tu número de WhatsApp con código de país, sin + ni espacios.
  // Ejemplo (Perú): '51987654321'. Si lo dejas vacío, los botones de WhatsApp no aparecen.
  const WHATSAPP = '51982177061';
  /* ===================================================== */

  const $ = s => document.querySelector(s);
  const B = document.body;
  const album = $('#album'), hit = $('#hit'), stage = $('#stage'), flipBtn = $('#flip');
  const overlay = $('#overlay'), scroller = $('#scroller'), more = $('#more');
  const closeBtn = $('#close'), music = $('#music'), musBtn = $('#musicBtn');

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = matchMedia('(hover: none)').matches;
  const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));

  $('#songName').textContent = CANCION;
  if (isTouch) {
    $('#hintMain').textContent = 'Toca el álbum para abrirlo';
    $('#hintSub').textContent = 'Arrastra con el dedo para girarlo';
  }

  /* ---------- Papel picado del fondo ---------- */
  (function bunting() {
    const colors = ['#ff4f8b', '#ffb400', '#00c2a8', '#7b5cff', '#ff6b3d', '#3fa9f5'];
    $('#bunting').innerHTML = Array.from({ length: 22 }, (_, i) =>
      `<i class="flag" style="--c:${colors[i % colors.length]};--d:${(-(i * .4) % 3).toFixed(1)}s"></i>`).join('');
  })();

  /* ---------- Giro 3D del álbum ---------- */
  let tx = 0, ty = 0, cx = 0, cy = 0;
  let frozen = false, dragging = false, moved = false, flipped = false;
  let sx = 0, sy = 0, bx = 0, by = 0;
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  const base = () => (flipped ? 180 : 0);

  window.addEventListener('pointermove', e => {
    if (frozen || reduce) return;
    if (e.pointerType === 'mouse') {
      tx = -((e.clientY / innerHeight) - .5) * 20;
      ty = base() + ((e.clientX / innerWidth) - .5) * 32;
    } else if (dragging) {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) > 8) moved = true;
      ty = base() + clamp((by - base()) + dx * .35, 40);
      tx = clamp(bx - dy * .35, 30);
    }
  });
  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || frozen) return;
    dragging = true; moved = false;
    sx = e.clientX; sy = e.clientY; bx = tx; by = ty;
  });
  const endDrag = () => { if (dragging) { dragging = false; tx = 0; ty = base(); } };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  (function loop() {
    cx += (tx - cx) * .1;
    cy += (ty - cy) * .1;
    album.style.transform = `rotateX(${cx.toFixed(2)}deg) rotateY(${cy.toFixed(2)}deg)`;
    requestAnimationFrame(loop);
  })();

  /* ---------- Voltear el álbum (portada / reverso) ---------- */
  flipBtn.addEventListener('click', () => {
    if (state !== 'closed') return;
    flipped = !flipped;
    tx = 0; ty = base();
    flipBtn.textContent = flipped ? 'Ver la portada ↻' : 'Ver el reverso ↻';
  });

  /* ---------- Música ---------- */
  const VOL = .6;
  let fadeTimer, wantMusic = false, userPaused = false;

  function fadeTo(target, ms, done) {
    clearInterval(fadeTimer);
    const start = music.volume, t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      music.volume = Math.max(0, Math.min(1, start + (target - start) * k));
      if (k === 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 50);
  }
  function setMusicUI(playing) {
    B.classList.toggle('is-playing', playing);
    musBtn.classList.toggle('paused', !playing);
    musBtn.setAttribute('aria-label', playing ? 'Pausar la música' : 'Reproducir la música');
  }
  function tryPlay() {
    if (!music.paused) return;
    music.muted = false;
    try { music.volume = 0; } catch (_) {}
    const p = music.play();
    if (p) p.then(() => { setMusicUI(true); fadeTo(VOL, 2000); })
            .catch(() => setMusicUI(false));
  }
  function playMusic() {            // se llama dentro del clic en el álbum
    wantMusic = true; userPaused = false;
    try { music.currentTime = 0; } catch (_) {}   // siempre empieza desde el inicio
    tryPlay();
  }
  function pauseMusic() {
    wantMusic = false;
    setMusicUI(false);
    fadeTo(0, 600, () => music.pause());
  }
  // si el navegador bloqueó el inicio automático, arranca con el primer toque
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev =>
    addEventListener(ev, e => {
      if (!wantMusic || userPaused || !music.paused) return;
      if (musBtn.contains(e.target)) return;
      tryPlay();
    }, true));

  musBtn.addEventListener('click', () => {
    clearInterval(fadeTimer);
    if (music.paused) {
      userPaused = false;
      music.muted = false; music.volume = VOL;
      music.play().then(() => setMusicUI(true)).catch(() => {});
    } else {
      userPaused = true;
      music.pause();
      setMusicUI(false);
    }
  });
  music.addEventListener('error', () => { musBtn.hidden = true; });

  /* ---------- Abrir / cerrar ---------- */
  let state = 'closed';

  async function openAlbum() {
    if (state !== 'closed' || flipped) return;
    state = 'opening';
    frozen = true; tx = 0; ty = 0;
    playMusic();
    B.classList.add('is-open');            // el disco sale de la funda y empieza a girar
    await wait(1300);
    overlay.classList.add('on');
    B.classList.add('is-read');
    scroller.scrollTop = 0;
    state = 'reading';
    updateMore();
    closeBtn.focus({ preventScroll: true });
  }

  async function closePanel() {
    if (state !== 'reading') return;
    state = 'closing';
    pauseMusic();
    overlay.classList.remove('on');
    B.classList.remove('is-read');
    await wait(800);
    B.classList.remove('is-open');         // el disco vuelve a la funda
    await wait(1100);
    frozen = false;
    state = 'closed';
    hit.focus({ preventScroll: true });
  }

  hit.addEventListener('click', () => {
    if (moved) { moved = false; return; }
    openAlbum();
  });
  closeBtn.addEventListener('click', closePanel);
  addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });

  /* ---------- Indicador de scroll ---------- */
  function updateMore() {
    const left = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    more.classList.toggle('show', left > 24);
  }
  scroller.addEventListener('scroll', updateMore, { passive: true });
  addEventListener('resize', updateMore);

  /* ---------- Pregunta final ---------- */
  const yes = $('#yes'), maybe = $('#maybe'), btns = $('#btns'), answer = $('#answer');

  const RESPUESTAS = {
    yes: {
      titulo: '¡Gracias, Sam! 💛',
      texto: 'De verdad me haces muy feliz. Gracias por darme otra oportunidad.',
      wa: '¡Hola! Leí tu carta y sí, quiero que volvamos a ser mejores amigos 💛',
      boton: 'Escríbeme por WhatsApp'
    },
    maybe: {
      titulo: 'Gracias por leerme',
      texto: 'Lo entiendo y lo respeto por completo. Tómate el tiempo que necesites; aquí voy a estar.',
      wa: 'Hola, leí tu carta y te lo agradezco. Necesito un poco de tiempo, pero te escribo pronto.',
      boton: 'Avisarme por WhatsApp'
    }
  };

  function responder(tipo) {
    const r = RESPUESTAS[tipo];
    const enlace = /^\d{8,15}$/.test(WHATSAPP)
      ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(r.wa)}` : '';
    answer.innerHTML =
      `<h4>${r.titulo}</h4><p>${r.texto}</p>` +
      (enlace ? `<a class="btn" href="${enlace}" target="_blank" rel="noopener">${r.boton}</a>` : '');
    btns.hidden = true;
    answer.hidden = false;
    answer.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    if (tipo === 'yes') confetti();
  }
  yes.addEventListener('click', () => responder('yes'));
  maybe.addEventListener('click', () => responder('maybe'));

  function confetti() {
    if (reduce) return;
    const colors = ['#ff4f8b', '#ff9e4f', '#ffd166', '#7b5cff', '#00c2a8', '#ffffff'];
    const layer = document.createElement('div');
    layer.className = 'confetti';
    document.body.appendChild(layer);
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('i');
      const s = 6 + Math.random() * 8;
      p.style.cssText = `width:${s}px;height:${s * (Math.random() > .5 ? 1 : .5)}px;` +
        `background:${colors[i % colors.length]};border-radius:${Math.random() > .5 ? '50%' : '2px'}`;
      layer.appendChild(p);
      const dx = (Math.random() - .5) * Math.min(innerWidth, 700);
      const up = 120 + Math.random() * 260;
      const fall = innerHeight * .5 + Math.random() * 200;
      const r = (Math.random() - .5) * 900;
      p.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1, offset: 0 },
        { transform: `translate(${dx * .6}px,${-up}px) rotate(${r * .4}deg)`, opacity: 1, offset: .4 },
        { transform: `translate(${dx}px,${fall}px) rotate(${r}deg)`, opacity: 0, offset: 1 }
      ], { duration: 1800 + Math.random() * 1200, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    }
    setTimeout(() => layer.remove(), 3400);
  }
})();
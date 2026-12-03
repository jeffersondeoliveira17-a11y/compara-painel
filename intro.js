// Abertura do login: usa o mesmo tema do app (tabela tema_abertura do Supabase, lida sem login).
// Sem internet ou sem tema válido, vale o Natal embutido; a última resposta fica guardada neste navegador.
(function () {
  var box = document.getElementById('lg-intro'); if (!box) return;
  var C = window.PAINEL_CONFIG || {};
  var BANNER = (C.url || '') + '/functions/v1/banner?id=';
  var PADRAO = [{ nome: 'Natal 2026', inicio: '2026-11-15', fim: '2026-12-25', prioridade: 10, logo_padrao: 'natal', efeito: 'neve', efeito_cores: ['#FFFFFF'], efeito_quantidade: 84, efeito_tamanho: 'medio', efeito_velocidade: 'media', chao_neve: true },
    { nome: 'Ano Novo 2027', inicio: '2026-12-01', fim: '2027-01-05', prioridade: 20, logo_padrao: 'anonovo', efeito: 'fogos', efeito_cores: ['#FFC83D', '#FF7A59', '#FF7AC8', '#4CC3FF', '#7CF2C9'], efeito_quantidade: 84, efeito_tamanho: 'medio', efeito_velocidade: 'media', chao_neve: false }];
  var CH = 'cp-intro-tema';
  var CORES = { neve: ['#FFFFFF'], confete: ['#F5C542', '#FFFFFF', '#C9A227'], estrelas: ['#F5C542', '#FFFFFF'], coracoes: ['#E74C3C', '#FF7AA2'] };
  var VEL = { lenta: 1.45, media: 1, rapida: 0.62 }, TAM = { pequeno: 0.7, medio: 1, grande: 1.4 };
  var rnd = function (i, n) { var x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  var hoje = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var temaDoDia = function (l) {
    var h = hoje();
    return (l || []).filter(function (t) { return (!t.inicio || t.inicio <= h) && (!t.fim || t.fim >= h); })
      .sort(function (a, b) { return ((b.prioridade || 0) - (a.prioridade || 0)) || String(b.inicio || '').localeCompare(String(a.inicio || '')); })[0] || null;
  };
  function particulas(t) {
    if (!t || !t.efeito || t.efeito === 'nenhum' || t.efeito === 'fogos') return []; // fogos: céu de estrelas e canvas, abaixo
    var n = Math.max(0, Math.min(160, t.efeito_quantidade == null ? 84 : t.efeito_quantidade));
    var k = TAM[t.efeito_tamanho] || 1, v = VEL[t.efeito_velocidade] || 1;
    var cores = t.efeito_cores && t.efeito_cores.length ? t.efeito_cores : (CORES[t.efeito] || ['#FFFFFF']);
    var r = [];
    for (var i = 0; i < n; i++) {
      var a = rnd(i, 2);
      var base = t.efeito === 'neve' ? (a < 0.55 ? 3 + Math.round(rnd(i, 8) * 2) : a < 0.87 ? 5 + Math.round(rnd(i, 8) * 3) : 8 + Math.round(rnd(i, 8) * 4))
        : t.efeito === 'confete' ? 6 + rnd(i, 8) * 5 : 8 + rnd(i, 8) * 8;
      var dur = (t.efeito === 'confete' ? 4200 + rnd(i, 3) * 5200 : t.efeito === 'estrelas' ? 2200 + rnd(i, 3) * 2600 : 6500 + Math.round(rnd(i, 3) * 11000)) * v;
      r.push({ tipo: t.efeito, x: (i * 0.618034 + rnd(i, 1) * 0.12) % 1, y: rnd(i, 7), tam: Math.round(base * k * 10) / 10, dur: Math.round(dur), p0: rnd(i, 4), bal: 4 + Math.round(rnd(i, 5) * 14), op: 0.6 + rnd(i, 6) * 0.4, cor: cores[i % cores.length], giro: rnd(i, 9) < 0.5 ? -1 : 1 });
    }
    return r;
  }
  var HEART = '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="COR"/></svg>';
  // fogos de artifício: os mesmos do app (3 fogos de pétalas/raios/traços + 3 rajadas de lanças com degradê), desenhados em SVG
  var pararFogos = function () {};
  var NS = 'http://www.w3.org/2000/svg';
  var lancaPath = function (r1, r2, b) { return 'M' + r1 + ' ' + (-b * 0.35) + ' L' + (r2 - 6) + ' ' + (-b) + ' L' + r2 + ' ' + (-b * 0.45) + ' L' + r2 + ' ' + (b * 0.45) + ' L' + (r2 - 6) + ' ' + b + ' L' + r1 + ' ' + (b * 0.35) + ' Z'; };
  var LANCAS_EXT = [[40, 100], [56, 88], [48, 94], [58, 84], [42, 98], [56, 86], [50, 92], [60, 82]], LANCAS_CO = [[32, 54], [38, 50]], LANCAS_CI = [[18, 38], [22, 34]];
  var SLOTS = [{ r: 0.4, x: [0.22, 0.42], y: [0.18, 0.3], espera: 0 }, { r: 0.28, x: [0.6, 0.8], y: [0.3, 0.46], espera: 900 }, { r: 0.19, x: [0.55, 0.82], y: [0.1, 0.2], espera: 1700 }];
  function soltaFogos(raiz, W, H, cores) {
    if (!raiz) return;
    var LT = Math.min(W, H * 0.75), ativos = {}, vivo = true, timers = [], n = 0;
    var reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    pararFogos = function () { vivo = false; timers.forEach(clearTimeout); };
    var agenda = function (f, ms) { timers.push(setTimeout(f, ms)); };
    var livre = function (id, R, xr, yr) { // procura um lugar onde não haja outro fogo
      var melhor = null, folga = -1e9;
      for (var k = 0; k < 14; k++) {
        var x = (xr[0] + Math.random() * (xr[1] - xr[0])) * W, y = (yr[0] + Math.random() * (yr[1] - yr[0])) * H, m = 1e9;
        for (var o in ativos) if (o !== id) m = Math.min(m, Math.hypot(ativos[o].x - x, ativos[o].y - y) - (ativos[o].R + R) * 0.8);
        if (m > folga) { folga = m; melhor = { x: x, y: y }; } if (m >= 0) break;
      }
      return melhor;
    };
    var disparo = function (px, py, R, dur, svg, ops, esc0, desce) { // caixa 2R x 2R no ponto; opacidade em 5 pontos, escala e queda lentas
      var d = document.createElement('div'); d.style.cssText = 'position:absolute;pointer-events:none;left:' + Math.round(px - R) + 'px;top:' + Math.round(py - R) + 'px;width:' + (R * 2) + 'px;height:' + (R * 2) + 'px;opacity:0';
      d.innerHTML = svg; raiz.appendChild(d);
      var offs = ops[0], vals = ops[1], quadros = offs.map(function (o, i) { return { offset: o, opacity: vals[i], transform: 'translateY(' + (desce * R * o).toFixed(1) + 'px) scale(' + (esc0 + (1 - esc0) * o).toFixed(3) + ')' }; });
      var an = d.animate(quadros, { duration: dur, easing: 'cubic-bezier(.215,.61,.355,1)', fill: 'forwards' });
      return { fim: new Promise(function (ok) { an.onfinish = function () { d.remove(); ok(); }; }) };
    };
    var grad = function (id, cor, x1, x2, userSpace, oc) { return '<linearGradient id="' + id + '"' + (userSpace ? ' gradientUnits="userSpaceOnUse" x1="' + x1 + '" y1="0" x2="' + x2 + '" y2="0"' : ' x1="0" y1="0" x2="1" y2="0"') + '>' + oc.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + cor + '" stop-opacity="' + s[1] + '"/>'; }).join('') + '</linearGradient>'; };
    function fogoSlot(atraso) { // pétalas, raios ou traços em volta de um centro vazio
      var id = 'f' + (n++);
      function rodar() {
        if (!vivo) return; var r = Math.random, t = r(), R = LT * (0.2 + r() * 0.2), cor = cores[Math.floor(r() * cores.length)], tipo = t < 0.5 ? 'petala' : t < 0.8 ? 'raio' : 'traco', N = 16 + Math.floor(r() * 12), rot = r() * 360, bulbo = r() < 0.35, dur = 3200 + Math.round(r() * 1000);
        var lg = livre(id, R, [0.12, 0.88], [0.08, 0.58]); ativos[id] = { x: lg.x, y: lg.y, R: R };
        var w = R * 0.07, gid = 'g' + (n++), NN = N + (tipo === 'raio' ? 10 : 0), s = '';
        for (var i = 0; i < NN; i++) {
          var v = 0.78 + 0.22 * Math.sin(i * 2.3), a = (i / NN) * 360;
          if (tipo === 'petala') { var r1 = R * 0.2, r2 = R * (0.55 + 0.45 * v), m = r2 - r1; s += '<g transform="rotate(' + a + ')"><path d="M' + r1 + ' 0 C' + (r1 + m * 0.5) + ' ' + (-w * 0.5) + ' ' + (r2 - m * 0.18) + ' ' + (-w) + ' ' + r2 + ' 0 C' + (r2 - m * 0.18) + ' ' + w + ' ' + (r1 + m * 0.5) + ' ' + (w * 0.5) + ' ' + r1 + ' 0 Z" fill="url(#' + gid + ')"/>' + (bulbo ? '<circle cx="' + r2 + '" cy="0" r="' + (w * 0.55) + '" fill="' + cor + '"/>' : '') + '</g>'; }
          else if (tipo === 'raio') { s += '<g transform="rotate(' + a + ')"><line x1="' + (R * 0.18) + '" y1="0" x2="' + (R * (0.6 + 0.4 * v)) + '" y2="0" stroke="url(#' + gid + ')" stroke-width="1.3"/></g>'; }
          else { s += '<g transform="rotate(' + a + ')"><line x1="' + (R * 0.85) + '" y1="0" x2="' + (R * 0.94) + '" y2="0" stroke="' + cor + '" stroke-width="2.6" stroke-linecap="round"/></g>'; }
        }
        var svg = '<svg width="100%" height="100%" viewBox="' + (-R) + ' ' + (-R) + ' ' + (R * 2) + ' ' + (R * 2) + '"><defs>' + grad(gid, cor, R * 0.2, R, true, [[0, 0], [0.55, 0.55], [1, 1]]) + '</defs>' + s + '</svg>';
        disparo(lg.x, lg.y, R, dur, svg, [[0, 0.05, 0.45, 0.8, 1], [0, 1, 0.9, 0.45, 0]], 0.18, 0.1).fim.then(function () { delete ativos[id]; if (vivo) agenda(rodar, 400 + Math.random() * 1300); });
      }
      agenda(rodar, atraso);
    }
    function rajadaSlot(cfg, k) { // anel de lanças longas com degradê e anel interno claro
      var id = 'r' + k;
      function rodar() {
        if (!vivo) return; var r = Math.random, R = cfg.r * LT * (0.9 + r() * 0.2), cor = cores[Math.floor(r() * cores.length)], rot = r() * 15, dur = 4000 + Math.round(r() * 1000);
        var lg = livre(id, R, cfg.x, cfg.y); ativos[id] = { x: lg.x, y: lg.y, R: R };
        var g1 = 'rj' + (n++), g2 = 'ri' + (n++), ext = '', int = '', i, p;
        for (i = 0; i < 24; i++) { p = LANCAS_EXT[i % 8]; ext += '<g transform="rotate(' + ((i / 24) * 360 + rot) + ')"><path d="' + lancaPath(p[0], p[1], 2.5) + '" fill="url(#' + g1 + ')"/></g>'; }
        for (i = 0; i < 16; i++) { p = LANCAS_CO[i % 2]; int += '<g transform="rotate(' + ((i / 16) * 360 + 11.25 + rot) + ')"><path d="' + lancaPath(p[0], p[1], 2) + '" fill="url(#' + g2 + ')"/></g>'; }
        for (i = 0; i < 16; i++) { p = LANCAS_CI[i % 2]; int += '<g transform="rotate(' + ((i / 16) * 360 + rot) + ')"><path d="' + lancaPath(p[0], p[1], 1.8) + '" fill="url(#' + g2 + ')"/></g>'; }
        var cab = function (conteudo, defs) { return '<svg width="100%" height="100%" viewBox="-100 -100 200 200"><defs>' + defs + '</defs>' + conteudo + '</svg>'; };
        disparo(lg.x, lg.y, R, dur, cab(ext, grad(g1, cor, 0, 1, false, [[0, 0.1], [1, 1]])), [[0, 0.06, 0.4, 0.8, 1], [0, 1, 0.95, 0.45, 0]], 0.15, 0.06).fim.then(function () { delete ativos[id]; if (vivo) agenda(rodar, 800 + Math.random() * 1600); });
        disparo(lg.x, lg.y, R, dur, cab(int, grad(g2, '#FFFBE0', 0, 1, false, [[0, 0.1], [1, 1]])), [[0, 0.05, 0.35, 0.7, 1], [0, 1, 0.9, 0.35, 0]], 0.25, 0.06);
      }
      agenda(rodar, cfg.espera);
    }
    if (reduz) return;
    [0, 500, 1100].forEach(fogoSlot); SLOTS.forEach(rajadaSlot);
  }
  var ultimo = '';
  function desenhar(t) {
    var W = box.clientWidth || 450, H = box.clientHeight || 600;
    var chao = !!(t && t.chao_neve), altChao = Math.round(W * 236 / 966);
    var fundo = t && t.fundo_id ? BANNER + t.fundo_id : (t && t.logo_padrao === 'anonovo') ? 'intro/fundo-ano-novo.jpg' : 'intro/fundo.jpg';
    var natal = !!(t && !t.logo_id && t.logo_padrao === 'natal'), anoNovo = !!(t && !t.logo_id && t.logo_padrao === 'anonovo'), fogos = !!(t && t.efeito === 'fogos');
    var logo = '';
    if (t && t.logo_id) logo = '<img class="lg-logo" style="width:' + (66.9 * (t.logo_escala || 100) / 100).toFixed(1) + '%;top:' + (t.logo_altura || 48) + '%" src="' + BANNER + t.logo_id + '" alt="">';
    else logo = '<img class="lg-logo" src="intro/' + (natal ? 'logo.png' : anoNovo ? 'logo-ano-novo.png' : 'logo-original.png') + '" alt="">';
    var escala = Math.max(0.35, Math.min(1, W * H / (450 * 600)));
    var ps = particulas(t); if (escala < 1) ps = ps.filter(function (p, i) { return i % 100 < escala * 100; });
    var fim = chao ? H - Math.round(altChao * 0.55) : H + 12;
    var h = '';
    if (fogos) for (var s = 0; s < 62; s++) h += '<i class="est" style="left:' + (rnd(s, 11) * (W - 8)).toFixed(1) + 'px;top:' + Math.round(Math.pow(rnd(s, 12), 1.15) * H * 0.56) + 'px;font-size:' + Math.round((rnd(s, 13) < 0.7 ? 4 : 7)) + 'px;color:#fff;--o:' + (0.6 + rnd(s, 14) * 0.4).toFixed(2) + ';animation-duration:' + (1.8 + rnd(s, 17) * 3).toFixed(2) + 's;animation-delay:-' + (rnd(s, 16) * 4).toFixed(2) + 's">✦</i>';
    ps.forEach(function (f) {
      var left = (f.x * (W - f.tam)).toFixed(1), d = (f.dur / 1000).toFixed(2), dl = '-' + (f.p0 * f.dur / 1000).toFixed(2) + 's';
      var vars = '--o:' + f.op.toFixed(2) + ';--b:' + (f.bal * (f.giro)) + 'px;--h:' + fim + 'px;';
      if (f.tipo === 'estrelas') {
        h += '<i class="est" style="left:' + left + 'px;top:' + Math.round((0.06 + f.y * 0.88) * H) + 'px;font-size:' + Math.round(f.tam * 1.5) + 'px;color:' + f.cor + ';--o:' + f.op.toFixed(2) + ';animation-duration:' + d + 's;animation-delay:' + dl + '">✦</i>';
      } else if (f.tipo === 'confete') {
        h += '<i style="left:' + left + 'px;width:' + f.tam + 'px;height:' + Math.max(2, Math.round(f.tam * 0.45)) + 'px;background:' + f.cor + ';border-radius:1px;' + vars + '--g:' + (f.giro * 360) + 'deg;animation-name:lgConf;animation-duration:' + d + 's;animation-delay:' + dl + '"></i>';
      } else if (f.tipo === 'coracoes') {
        var l = Math.round(f.tam * 1.3);
        h += '<i style="left:' + left + 'px;width:' + l + 'px;height:' + l + 'px;background:none;' + vars + 'animation-duration:' + d + 's;animation-delay:' + dl + '">' + HEART.replace('COR', f.cor) + '</i>';
      } else {
        h += '<i style="left:' + left + 'px;width:' + f.tam + 'px;height:' + f.tam + 'px;' + vars + 'animation-duration:' + d + 's;animation-delay:' + dl + '"></i>';
      }
    });
    box.style.backgroundImage = 'url("' + fundo + '")';
    box.innerHTML = '<div class="lg-nv">' + h + '</div>' + (fogos ? '<div class="lg-fogos"></div>' : '') + logo + (chao ? '<img class="lg-chao" src="intro/neve-chao.png" alt="">' : '') + (anoNovo || (t && t.chao_cidade) ? '<img class="lg-chao" src="intro/cidade.png" alt="">' : '');
    pararFogos(); if (fogos) soltaFogos(box.querySelector('.lg-fogos'), W, H, t.efeito_cores && t.efeito_cores.length ? t.efeito_cores : ['#FFC83D', '#FF7A59', '#FF7AC8', '#4CC3FF', '#7CF2C9']);
  }
  function aplicar(lista) {
    var t = temaDoDia(lista), chave = JSON.stringify(t) + box.clientWidth + 'x' + box.clientHeight;
    if (chave === ultimo) return; ultimo = chave; desenhar(t);
  }
  var guardado = null; try { guardado = JSON.parse(localStorage.getItem(CH)); } catch (e) {}
  var atual = Array.isArray(guardado) ? guardado : PADRAO;
  aplicar(atual);
  var campos = 'nome,inicio,fim,prioridade,fundo_id,logo_id,logo_padrao,logo_escala,logo_altura,efeito,efeito_cores,efeito_quantidade,efeito_tamanho,efeito_velocidade,chao_neve';
  if (C.url && C.chave && window.fetch) {
    fetch(C.url + '/rest/v1/tema_abertura?select=' + campos + '&status=eq.ativa', { headers: { apikey: C.chave } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (l) { if (!Array.isArray(l)) return; atual = l.length ? l : PADRAO; try { localStorage.setItem(CH, JSON.stringify(atual)); } catch (e) {} aplicar(atual); })
      .catch(function () {});
  }
  var tm; window.addEventListener('resize', function () { clearTimeout(tm); tm = setTimeout(function () { aplicar(atual); }, 250); });
})();

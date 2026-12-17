// Área "Acessos": partidas, ranking e lista de espera com números reais do Supabase (somente leitura).
(() => {
  const $ = (id) => document.getElementById(id);
  const sql = async (q) => { const sb = window.painelSb; if (!sb) throw new Error('sem conexão'); const { data, error } = await sb.rpc('painel_sql', { q }); if (error) throw error; return data || []; };
  const n = (v) => Number(v || 0).toLocaleString('pt-BR');
  const BR = "America/Sao_Paulo";
  const hojeSql = `(now() at time zone '${BR}')::date`;
  const cel = (tr, t, c) => { const td = document.createElement('td'); td.textContent = t == null ? '' : String(t); if (c) td.className = c; tr.appendChild(td); };
  const vazio = (tb, cols) => { tb.innerHTML = ''; const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols; td.textContent = 'Nada por aqui ainda.'; tr.appendChild(td); tb.appendChild(tr); };
  const quando = (s) => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  const mascara = (c) => { c = String(c || ''); const i = c.indexOf('@'); return i > 1 ? c[0] + '***' + c.slice(i) : (c.length > 4 ? c.slice(0, 2) + '***' + c.slice(-2) : c); };
  let carregando = false;
  async function carrega() {
    if (carregando) return; carregando = true;
    const q = (nome, fn) => fn().catch((e) => { console.warn('acessos:', nome, e); return null; });
    const [res, dias, rank, lista] = await Promise.all([
      q('resumo', () => sql(`select (select count(*) from public.jogo_partida where (criado_em at time zone '${BR}')::date = ${hojeSql})::int as hoje, (select count(*) from public.jogo_partida where (criado_em at time zone '${BR}')::date = ${hojeSql} - 1)::int as ontem, (select count(*) from public.jogo_partida)::int as total, (select count(*) from public.jogo_ranking)::int as jogadores, (select count(*) from public.lista_espera)::int as espera, (select count(*) from public.lista_espera where criado_em > now() - interval '7 days')::int as espera7`)),
      q('dias', () => sql(`select to_char((criado_em at time zone '${BR}')::date, 'YYYY-MM-DD') as d, count(*)::int as n from public.jogo_partida where criado_em > now() - interval '14 days' group by 1 order by 1`)),
      q('ranking', () => sql(`select nome, pontos, partidas from public.jogo_ranking order by pontos desc, recorde_em asc limit 10`)),
      q('lista', () => sql(`select criado_em, origem, coalesce(nullif(email, ''), whatsapp) as contato from public.lista_espera order by criado_em desc limit 8`)),
    ]);
    carregando = false;
    const r = res && res[0];
    if (r) {
      $('ac-hoje').textContent = n(r.hoje); $('ac-ontem').textContent = n(r.ontem) + ' ontem';
      $('ac-total').textContent = n(r.total); $('ac-jog').textContent = n(r.jogadores) + ' jogadores no ranking';
      $('ac-espera').textContent = n(r.espera); $('ac-esp7').textContent = n(r.espera7) + ' nos últimos 7 dias';
      $('ac-quando').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.';
    } else { $('ac-quando').textContent = 'Não consegui ler os números agora.'; }
    const box = $('ac-dias'); box.innerHTML = '';
    if (dias) {
      const m = {}; dias.forEach((x) => { m[x.d] = +x.n; });
      const hoje = new Date(); const lista14 = [];
      for (let i = 13; i >= 0; i--) { const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); lista14.push([k, m[k] || 0, d]); }
      const max = Math.max(1, ...lista14.map((x) => x[1]));
      lista14.forEach(([k, v, d]) => {
        const col = document.createElement('div'); col.className = 'ac-col'; col.title = d.toLocaleDateString('pt-BR') + ': ' + v + ' partidas';
        const b = document.createElement('i'); b.style.height = Math.max(v ? 4 : 1, Math.round(v / max * 100)) + '%';
        const t = document.createElement('span'); t.textContent = v || ''; const l = document.createElement('small'); l.textContent = String(d.getDate());
        col.append(t, b, l); box.appendChild(col);
      });
    }
    const tr1 = $('ac-rank'); tr1.innerHTML = '';
    if (rank && rank.length) rank.forEach((x, i) => { const tr = document.createElement('tr'); cel(tr, i + 1); cel(tr, x.nome || '(sem nome)'); cel(tr, n(x.pontos), 'cp-num'); cel(tr, n(x.partidas), 'cp-num'); tr1.appendChild(tr); }); else vazio(tr1, 4);
    const tr2 = $('ac-lista'); tr2.innerHTML = '';
    if (lista && lista.length) lista.forEach((x) => { const tr = document.createElement('tr'); cel(tr, quando(x.criado_em)); cel(tr, x.origem || ''); cel(tr, mascara(x.contato)); tr2.appendChild(tr); }); else vazio(tr2, 3);
  }
  document.addEventListener('click', (ev) => { const a = ev.target.closest && ev.target.closest('[data-go="acessos"]'); if (a) setTimeout(carrega, 50); });
  const bt = $('ac-atualiza'); if (bt) bt.addEventListener('click', carrega);
  if (decodeURIComponent(location.hash || '') === '#acessos') setTimeout(carrega, 1500);
})();

// Lista de espera completa: busca, filtro Gmail, copiar e baixar CSV (so admin; vem pelo painel_sql).
(() => {
  const $ = (id) => document.getElementById(id);
  let linhas = [];
  const ehGoogle = (e) => /@(gmail|googlemail)\.com$/i.test(String(e || '').trim());
  const quando = (s) => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  const visiveis = () => { const q = ($('ac-lc-busca').value || '').trim().toLowerCase(); const g = $('ac-lc-gmail').checked; return linhas.filter((x) => (!g || ehGoogle(x.email)) && (!q || (x.email || '').toLowerCase().includes(q) || (x.whatsapp || '').toLowerCase().includes(q))); };
  const td = (tr, t, c) => { const e = document.createElement('td'); e.textContent = t == null ? '' : String(t); if (c) e.className = c; tr.appendChild(e); };
  function desenha() {
    const v = visiveis(); const tb = $('ac-lc-tb'); tb.innerHTML = '';
    if (!v.length) { const tr = document.createElement('tr'); const e = document.createElement('td'); e.colSpan = 5; e.textContent = linhas.length ? 'Nenhum resultado para essa busca.' : 'Nada por aqui ainda.'; tr.appendChild(e); tb.appendChild(tr); }
    v.forEach((x) => { const tr = document.createElement('tr'); td(tr, quando(x.criado_em)); td(tr, x.email || ''); td(tr, x.whatsapp || ''); td(tr, x.origem || ''); td(tr, !x.email ? 'sem e-mail' : ehGoogle(x.email) ? 'Sim (Gmail)' : 'Não (não é Google)'); tb.appendChild(tr); });
    const g = linhas.filter((x) => ehGoogle(x.email)).length;
    $('ac-lc-res').textContent = linhas.length + ' inscritos no total, ' + g + ' com Gmail. Mostrando ' + v.length + '.';
  }
  async function carrega() {
    const sb = window.painelSb; if (!sb) return;
    const { data, error } = await sb.rpc('painel_sql', { q: 'select criado_em, email, whatsapp, origem from public.lista_espera order by criado_em desc' });
    if (error) { $('ac-lc-res').textContent = 'Não consegui ler a lista agora.'; return; }
    linhas = data || []; desenha();
  }
  const baixa = () => {
    const esc = (t) => '"' + String(t == null ? '' : t).replace(/"/g, '""') + '"';
    const csv = '\ufeffquando,email,whatsapp,origem,gmail\n' + visiveis().map((x) => [x.criado_em, x.email, x.whatsapp, x.origem, ehGoogle(x.email) ? 'sim' : 'nao'].map(esc).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'lista-de-espera-compara.csv'; document.body.appendChild(a); a.click(); a.remove();
  };
  const copia = async () => {
    const t = visiveis().map((x) => x.email).filter(Boolean).join('\n'); const b = $('ac-lc-copia');
    try { await navigator.clipboard.writeText(t); b.textContent = 'Copiado!'; } catch (e) { b.textContent = 'Não deu para copiar'; }
    setTimeout(() => { b.textContent = 'Copiar e-mails'; }, 1800);
  };
  if (!$('ac-lc')) return;
  $('ac-lc-busca').addEventListener('input', desenha); $('ac-lc-gmail').addEventListener('change', desenha);
  $('ac-lc-csv').addEventListener('click', baixa); $('ac-lc-copia').addEventListener('click', copia);
  document.addEventListener('click', (ev) => { const a = ev.target.closest && ev.target.closest('[data-go="acessos"],#ac-atualiza'); if (a) setTimeout(carrega, 80); });
  if (decodeURIComponent(location.hash || '') === '#acessos') setTimeout(carrega, 1600);
})();

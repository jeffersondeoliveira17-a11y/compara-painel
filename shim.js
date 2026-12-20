// Faz o painel funcionar fora do Claude: dados reais do Supabase, "dash" e ponte com o Supabase (login de administrador).
(() => {
  const cfg = window.PAINEL_CONFIG;
  const sb = window.supabase.createClient(cfg.url, cfg.chave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  window.painelSb = sb;

  // ---- runtime "dash": fontes de dados, cálculos e desenhos ----
  const fontes = {}, calcs = {}, memo = {}, desenhos = [];
  const dado = (id) => {
    if (fontes[id]) return { status: 'ok', data: fontes[id] };
    if (memo[id]) return memo[id];
    const c = calcs[id];
    if (!c) return { status: 'error', data: null };
    try { return (memo[id] = { status: 'ok', data: c.fn(...c.inputs.map((i) => dado(i).data)) }); }
    catch (e) { return { status: 'error', data: null }; }
  };
  window.dash = {
    colors: ['#138A9C', '#D9A21B', '#D9567A', '#8E5CC4'],
    data: dado,
    calc: (id, o) => { calcs[id] = o; delete memo[id]; },
    draw: (nome, fn) => desenhos.push([nome, fn]),
    onData: (f) => { try { f(); } catch (e) { /* segue */ } },
    setLink: () => {},
    params: () => ({})
  };

  // ---- números da Visão geral: vêm do banco (preços já catalogados com as notas); o que ainda não existe fica zerado ----
  const CONSULTAS = {
    semanas: `with w as (select generate_series(date_trunc('week', now() at time zone 'America/Sao_Paulo')::date - 77, date_trunc('week', now() at time zone 'America/Sao_Paulo')::date, interval '7 days')::date d), c as (select date_trunc('week', iniciada_em at time zone 'America/Sao_Paulo')::date d, usuario_id, id from conferencia), i as (select c.d, ci.resultado, ci.diferenca_centavos from conferencia_item ci join c on c.id = ci.conferencia_id) select to_char(w.d, 'YYYY-MM-DD') semana, (select count(distinct usuario_id) from c where c.d = w.d)::int usuarios_ativos, (select count(*) from c where c.d = w.d)::int conferencias, (select count(*) from i where i.d = w.d)::int itens_conferidos, (select count(*) from i where i.d = w.d and i.resultado = 'divergente')::int divergencias, (coalesce((select sum(i.diferenca_centavos) from i where i.d = w.d and i.resultado = 'divergente'), 0) / 100.0)::float cobrado_a_mais from w order by w.d`,
    redes: `select r.nome rede, count(ci.id)::int conferencias, (count(*) filter (where ci.resultado = 'divergente'))::int divergencias, (coalesce(sum(ci.diferenca_centavos) filter (where ci.resultado = 'divergente'), 0) / 100.0)::float cobrado_a_mais from conferencia c join loja l on l.id = c.loja_id join rede r on r.id = l.rede_id join conferencia_item ci on ci.conferencia_id = c.id where c.iniciada_em > now() - interval '28 days' group by r.nome order by 3 desc`,
    qualidade: `select s.nome status, count(rp.id)::int registros from (values (1, 'Válido', 'valido'), (2, 'Em quarentena', 'quarentena'), (3, 'Rejeitado', 'rejeitado')) s(o, nome, k) left join registro_preco rp on rp.status = s.k group by s.o, s.nome order by s.o`,
    cobertura: `with n as (select p.id, count(rp.id) c from produto p left join registro_preco rp on rp.produto_id = p.id and rp.status = 'valido' where p.status = 'ativo' group by p.id) select f.faixa, count(n.id)::int produtos from (values (1, '1 registro'), (2, '2 a 4 registros'), (3, '5 ou mais')) f(o, faixa) left join n on (f.o = 1 and n.c = 1) or (f.o = 2 and n.c between 2 and 4) or (f.o = 3 and n.c >= 5) group by f.o, f.faixa order by f.o`,
    produtos: `select coalesce(p.nome_curto, p.nome) produto, coalesce(c.nome, '') categoria, count(rp.id)::int registros, count(distinct rp.loja_id)::int lojas, ((array_agg(rp.preco_centavos order by rp.observado_em desc))[1] / 100.0)::float ultimo_preco from registro_preco rp join produto p on p.id = rp.produto_id left join categoria c on c.id = p.categoria_id where rp.status = 'valido' group by p.id, p.nome, p.nome_curto, c.nome order by registros desc, produto limit 10`
  };
  window.painelCarregaDados = async () => {
    await Promise.all(Object.keys(CONSULTAS).map(async (k) => {
      try { const { data, error } = await sb.rpc('painel_sql', { q: CONSULTAS[k] }); if (error) throw error; fontes[k] = data || []; }
      catch (e) { console.warn('dados da Visão geral:', k, e); fontes[k] = []; }
    }));
    for (const k in memo) delete memo[k];
  };
  const desenhaTudo = () => desenhos.forEach(([nome, fn]) => document.querySelectorAll('[data-draw="' + nome + '"]').forEach((el) => { try { fn(el); } catch (e) { console.error(nome, e); } }));

  // ---- ponte com o Supabase no lugar do conector do Claude ----
  const embrulha = (obj) => '<untrusted-data-painel>\n' + JSON.stringify(obj) + '\n</untrusted-data-painel>';
  const mcp = {
    callTool: async (servidor, ferramenta, args) => {
      const q = String((args && args.query) || '');
      const m = q.match(/http_get\('(https:\/\/api\.open-meteo\.com\/[^']+)'/);
      if (m) { // clima: o navegador busca direto (o banco não é preciso aqui)
        const r = await fetch(m[1]); if (!r.ok) throw new Error('clima ' + r.status);
        const j = await r.json(); return { payload: embrulha([{ c: j.current, h: j.hourly }]) };
      }
      const { data, error } = await sb.rpc('painel_sql', { q });
      if (error) throw new Error(error.message);
      return { payload: embrulha(data) };
    }
  };
  window.claude = { use: async (nome) => (nome === 'mcp' ? mcp : null) };

  // ---- tela de login ----
  const raiz = document.documentElement;
  const el = (id) => document.getElementById(id);
  const msg = (t, ok) => { const m = el('lg-msg'); m.textContent = t || ''; m.className = ok ? 'ok' : ''; };
  const modo = (m) => { // entrar | criar | esqueci | nova
    ['entrar', 'criar', 'esqueci', 'nova'].forEach((x) => { el('lg-' + x).hidden = x !== m; });
    msg('');
  };
  let iniciou = false;
  async function liberar(sessao) {
    if (iniciou) return;
    const { data, error } = await sb.rpc('painel_eh_admin');
    if (error || data !== true) {
      await sb.auth.signOut(); raiz.classList.add('bloqueado'); el('login').hidden = false; modo('entrar');
      msg('Esta conta não tem acesso ao painel. Peça ao administrador para liberar o seu e-mail.');
      return;
    }
    iniciou = true;
    raiz.classList.remove('bloqueado'); el('login').hidden = true;
    const menu = document.getElementById('cp-menu-perfil');
    if (menu) {
      const b = el('cp-sair'); if (b && !b.dataset.ok) { b.dataset.ok = '1'; b.addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); }); }
      const m = el('mp-mail'); if (m && sessao && sessao.user && sessao.user.email) m.textContent = sessao.user.email;
    }
    try { await window.painelCarregaDados(); } catch (e) { /* segue com os números zerados */ }
    while (typeof window.painelCarregarScript !== 'function') await new Promise((r) => setTimeout(r, 20)); // carrega.js vem logo depois deste arquivo
    window.painelIniciar();
  }
  const pedir = async (fn, ok) => { try { const r = await fn(); if (r.error) throw r.error; if (ok) msg(ok, true); return r; } catch (e) { msg(/invalid login/i.test(e.message) ? 'E-mail ou senha incorretos.' : e.message); return null; } };
  el('lg-entrar').addEventListener('submit', async (e) => { e.preventDefault(); msg('Entrando…', true);
    const r = await pedir(() => sb.auth.signInWithPassword({ email: el('e-email').value.trim(), password: el('e-senha').value }));
    if (r) { msg(''); liberar(r.data.session); } });
  el('lg-criar').addEventListener('submit', async (e) => { e.preventDefault();
    const s = el('c-senha').value; if (s.length < 8) { msg('Use pelo menos 8 caracteres na senha.'); return; }
    await pedir(() => sb.auth.signUp({ email: el('c-email').value.trim(), password: s, options: { emailRedirectTo: location.origin + location.pathname } }), 'Conta criada. Se o Supabase pedir, confirme pelo link que chegou no seu e-mail e depois entre.'); });
  el('lg-esqueci').addEventListener('submit', async (e) => { e.preventDefault();
    await pedir(() => sb.auth.resetPasswordForEmail(el('s-email').value.trim(), { redirectTo: location.origin + location.pathname }), 'Se esse e-mail existir, mandamos um link para criar uma nova senha.'); });
  el('lg-nova').addEventListener('submit', async (e) => { e.preventDefault();
    const s = el('n-senha').value; if (s.length < 8) { msg('Use pelo menos 8 caracteres.'); return; }
    const r = await pedir(() => sb.auth.updateUser({ password: s })); if (r) { msg(''); const { data } = await sb.auth.getSession(); liberar(data.session); } });
  document.querySelectorAll('[data-lg]').forEach((b) => b.addEventListener('click', () => modo(b.dataset.lg)));

  window.painelIniciar = () => { window.painelCarregarScript(); };
  sb.auth.onAuthStateChange((evento) => { if (evento === 'PASSWORD_RECOVERY') { raiz.classList.add('bloqueado'); el('login').hidden = false; modo('nova'); } });
  (async () => {
    if (/#criar/.test(location.hash)) modo('criar'); else modo('entrar');
    const { data } = await sb.auth.getSession();
    if (data.session && !/type=recovery/.test(location.hash)) liberar(data.session);
  })();
  window.painelDesenhaTudo = desenhaTudo;
})();

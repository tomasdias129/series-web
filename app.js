const VERSAO_APP = 14;
import { infoDestaque, detalhesRicos, idsMal } from './anilist.js?v=1795912035';
import { abrirDescobrir, abrirAmigos, abrirImportar, abrirDefinicoes, aplicarTema } from './mais.js?v=1795912035';
import { perguntar } from './anilist.js?v=1795912035';
import { abrirCalendario as abrirCalendarioSemanal, abrirPagina, fecharPagina, abrirEstatisticas, abrirAno, abrirConquistas, abrirDiario } from './ecras.js?v=1795912035';
// Séries que estou a ver — versão web (para o iPhone). Fala diretamente com o Supabase, com a tua conta:
// a lista é a mesma do PC, do telemóvel e da extensão do Brave.
const SUPABASE = 'https://flqfhxembcecucwqhuqt.supabase.co';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZscWZoeGVtYmNlY3Vjd3FodXF0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyOTYwMTQsImV4cCI6MjA5NDg3MjAxNH0.yiAOPwL9iX01HeDCx_gqSXBpD8JGuqHaF3UphknfWs0';

export { token, SUPABASE, ANON, VERSAO_APP, carregar, abrirFolha, fecharFolha, corresponde, norm, diasEsquecida, series, esc, supa, porVer, abrirDetalhes, aviso, lerEp, epTotal, progressoDe, aMeio, linkVer, abrirLink, desenhar, mudar, lerSessao, contagens, nomePlat };
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── Sessão ─────────────────────────────────────────────────────────
function lerSessao() { try { return JSON.parse(localStorage.getItem('sessao') || 'null'); } catch (e) { return null; } }
function guardarSessao(j, antiga) {
  const s = { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000,
    user_id: (j.user && j.user.id) || (antiga && antiga.user_id), email: (j.user && j.user.email) || (antiga && antiga.email) };
  localStorage.setItem('sessao', JSON.stringify(s));
  return s;
}
async function entrar(email, password) {
  const r = await fetch(`${SUPABASE}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || 'Email ou palavra-passe errados.');
  return guardarSessao(j);
}
let aRenovar = null;
async function token() {
  const s = lerSessao();
  if (!s) return null;
  if (s.expira - 120000 > Date.now()) return s.access_token;
  aRenovar = aRenovar || (async () => {
    const r = await fetch(`${SUPABASE}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token })
    });
    if (!r.ok) { if (r.status === 400 || r.status === 401) { localStorage.removeItem('sessao'); mostrarEntrar(); } return null; }
    return guardarSessao(await r.json(), s).access_token;
  })().finally(() => { aRenovar = null; });
  return aRenovar;
}
async function supa(caminho, opcoes = {}) {
  const t = await token();
  if (!t) throw new Error('sem sessão');
  const r = await fetch(`${SUPABASE}/rest/v1/${caminho}`, {
    ...opcoes, headers: { apikey: ANON, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(opcoes.headers || {}) }
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  const tx = await r.text();
  return tx ? JSON.parse(tx) : null;
}

// ── Estado ─────────────────────────────────────────────────────────
let series = [], progresso = {}, aba = 'em', pesquisa = '', destaqueInfo = {}, ultimaGrelha = '';
const ABAS = [
  ['em', 'Em curso', s => s.estado === 'Em curso'],
  ['pv', 'Por ver', s => porVer(s) > 0],
  ['quero', 'Quero ver', s => s.estado === 'Quero ver'],
  ['term', 'Terminadas', s => s.estado === 'Terminada'],
  ['larg', 'Largadas', s => s.estado === 'Largada'],
  ['fav', 'Favoritos', s => s.favorito],
  ['todas', 'Todas', s => true],
];
const COR = { 'Em curso': '#7cb8ff', 'Terminada': '#5fe39a', 'Quero ver': '#ffc800', 'Largada': '#ff6b7a' };

// ── Episódios («T2E5» / «15») ──────────────────────────────────────
function lerEp(t) {
  const s = String(t || '').trim();
  let m = s.match(/^T(\d+)\s*E(\d+)$/i);
  if (m) return { t: +m[1], e: +m[2], comT: true };
  m = s.match(/^(\d+)$/);
  return m ? { t: 1, e: +m[1], comT: false } : null;
}
const contagens = s => { const t = (s.episodios_temporadas || '').trim(); return t ? t.split(',').map(x => parseInt(x) || 0) : []; };
const rotulo = (t, e, comT) => comT || t > 1 ? `T${t}E${e}` : `${e}`;
function epMais(s) {
  const ep = lerEp(s.episodio), c = contagens(s);
  if (!ep) return c.length > 1 ? 'T1E1' : '1';
  if (ep.comT && c[ep.t - 1] > 0 && ep.e >= c[ep.t - 1] && ep.t < c.length) return `T${ep.t + 1}E1`;
  return rotulo(ep.t, ep.e + 1, ep.comT);
}
function epMenos(s) {
  const ep = lerEp(s.episodio), c = contagens(s);
  if (!ep) return '';
  if (ep.e > 1) return rotulo(ep.t, ep.e - 1, ep.comT);
  if (ep.t > 1 && c[ep.t - 2] > 0) return `T${ep.t - 1}E${c[ep.t - 2]}`;
  return '';
}
// como no PC: «T2E6» nas séries com temporadas, «Episódio 1111» nas outras
function epTotal(s, v = s.episodio) {
  const ep = lerEp(v);
  if (!ep) return '';
  return ep.comT ? `T${ep.t}E${ep.e}` : `Episódio ${ep.e}`;
}

// Quantos episódios já saíram e ainda não viste (igual ao PC)
function porVer(s, agora = Date.now()) {
  if (s.estado !== 'Em curso') return 0;
  const ep = lerEp(s.episodio);
  if (!ep) return 0;
  const prox = s.proximo_episodio_numero, em = s.proximo_episodio_em ? Date.parse(s.proximo_episodio_em) : null;
  if (ep.comT) {
    const c = contagens(s);
    if (ep.t <= c.length) {
      let falta = 0, certo = true;
      for (let t = ep.t; t <= c.length; t++) {
        const ultima = t === c.length;
        let sairam;
        if (ultima && prox > 0 && em) sairam = em > agora ? prox - 1 : prox;
        else if (c[t - 1] > 0) sairam = c[t - 1];
        else if (ultima && t > ep.t) sairam = 0;
        else { certo = false; break; }
        falta += Math.max(0, sairam - (t === ep.t ? ep.e : 0));
      }
      if (certo) return falta;
    }
  }
  if (prox > 0 && em) return Math.max(0, (em > agora ? prox - 1 : prox) - ep.e);
  if (!ep.comT && s.total_episodios > 0 && (s.temporadas_conhecidas || 1) <= 1) return Math.max(0, s.total_episodios - ep.e);
  return 0;
}

function quandoSai(iso) {
  const d = new Date(iso), hoje = new Date();
  const dias = Math.round((new Date(d.toDateString()) - new Date(hoje.toDateString())) / 86400000);
  const hora = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  if (dias === 0) return `hoje às ${hora}`;
  if (dias === 1) return `amanhã às ${hora}`;
  if (dias > 1 && dias < 7) return `${d.toLocaleDateString('pt-PT', { weekday: 'long' })} às ${hora}`;
  return `${d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' })} às ${hora}`;
}
const minutos = seg => `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;

// O progresso da extensão ainda vale? (igual ao PC: a meio do atual/seguinte, ou acabado o atual)
function progressoDe(s) {
  const p = progresso[s.id];
  if (!p || Date.now() - Date.parse(p.atualizado_em) > 30 * 86400000) return null;
  const a = lerEp(s.episodio), n = lerEp(p.episodio);
  const igual = (p.episodio || '') === (s.episodio || '');
  if (p.terminado) return igual ? p : null;
  if (!a) return p;
  return igual || (n && (n.t > a.t || (n.t === a.t && n.e > a.e))) ? p : null;
}
const aMeio = p => p && !p.terminado && p.segundos > 0 && p.duracao > 0;

// Onde ver: o episódio da extensão, senão a pesquisa na plataforma
function linkVer(s) {
  const p = progressoDe(s);
  if (p && p.url && p.url.startsWith('https://')) return p.url;
  const q = encodeURIComponent((s.nome_pesquisa || s.nome || '').trim());
  switch ((s.plataforma || '').trim().toLowerCase()) {
    case 'crunchyroll': return `https://www.crunchyroll.com/search?q=${q}`;
    case 'netflix': return `https://www.netflix.com/search?q=${q}`;
    case 'stremio': return `https://web.stremio.com/#/search?search=${q}`;
    default: return null;
  }
}
const nomePlat = s => ({ crunchyroll: 'Crunchyroll', netflix: 'Netflix', stremio: 'Stremio' }[(s.plataforma || '').trim().toLowerCase()] || null);

// ── Carregar ───────────────────────────────────────────────────────
async function carregar() {
  try {
    const [lista, prog] = await Promise.all([
      supa('series?select=*&order=nome'),
      supa('progresso?select=serie_id,episodio,url,segundos,duracao,terminado,atualizado_em').catch(() => [])
    ]);
    series = lista.filter(s => s.nome);
    progresso = {};
    prog.forEach(p => { progresso[p.serie_id] = p; });
    await acertarComRegisto(prog);
    desenhar();
    infoDestaque(series).then(i => { destaqueInfo = i; desenhar(); }).catch(() => { });
  } catch (e) {
    if (String(e.message).includes('sem sessão')) return;
    aviso('Sem ligação. Tenta outra vez daqui a pouco.');
  }
}

// O registo de cada série (episódio mais alto que já teve) ganha quando a lista está atrás (igual ao PC)
async function acertarComRegisto(prog) {
  const acertos = [];
  for (const p of prog) {
    const s = series.find(x => x.id === p.serie_id);
    if (!s || s.estado === 'Terminada') continue;
    const ep = lerEp(p.episodio);
    if (!ep) continue;
    const visto = p.terminado ? p.episodio : ep.e > 1 ? rotulo(ep.t, ep.e - 1, ep.comT) : null;
    const v = lerEp(visto), a = lerEp(s.episodio);
    if (!v || (a && !(v.t > a.t || (v.t === a.t && v.e > a.e)))) continue;
    try {
      await supa(`series?id=eq.${s.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ episodio: visto, estado: 'Em curso' }) });
      s.episodio = visto; s.estado = 'Em curso';
      acertos.push(`${s.nome} → ${epTotal(s)}`);
    } catch (e) { }
  }
  if (acertos.length) aviso('✓ Visto na extensão: ' + acertos.join(' · '), 5000);
}

// ── Desenhar ───────────────────────────────────────────────────────
function norm(t) { return String(t || '').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
// Pesquisa tolerante (igual ao PC/Android): sem acentos nem pontuação, palavras por outra ordem ou incompletas, um erro pequeno
function distancia(a, b) {
  const l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let ant = l[0]; l[0] = i; for (let j = 1; j <= b.length; j++) { const g = l[j]; l[j] = Math.min(l[j] + 1, l[j - 1] + 1, ant + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = g; } }
  return l[b.length];
}
function quaseIgual(q, w) {
  if (q.length < 4) return false;
  const lim = q.length >= 8 ? 2 : 1, alvo = w.length > q.length + lim ? w.slice(0, q.length + lim) : w;
  return distancia(q, alvo) <= lim || (w.length > q.length && distancia(q, w.slice(0, q.length)) <= lim);
}
function corresponde(p, ...nomes) {
  p = norm(p);
  if (!p) return true;
  const junto = p.replace(/ /g, ''), palavras = p.split(' ');
  return nomes.some(nome => {
    if (!nome) return false;
    const n = norm(nome);
    if (n.replace(/ /g, '').includes(junto)) return true;
    const doNome = n.split(' ');
    return palavras.every(q => doNome.some(w => w.startsWith(q) || quaseIgual(q, w)));
  });
}

// Séries em curso paradas há semanas (igual ao PC): há quantos dias, ou 0
function diasEsquecida(s, agora = Date.now()) {
  if (s.estado !== 'Em curso' || !s.episodio_mudou_em) return 0;
  const mudou = Date.parse(s.episodio_mudou_em);
  if (isNaN(mudou)) return 0;
  if (s.lembrar_depois_de && Date.parse(s.lembrar_depois_de) > agora) return 0;
  const dias = Math.floor((agora - mudou) / 864e5), pv = porVer(s, agora);
  const aSair = s.proximo_episodio_em && Date.parse(s.proximo_episodio_em) > agora;
  if (pv > 0 && dias >= 21) return dias;
  if (pv === 0 && !aSair && dias >= 42) return dias;
  return 0;
}

function desenhar() {
  const q = norm(pesquisa);
  const filtro = ABAS.find(a => a[0] === aba)[2];
  $('abas').innerHTML = ABAS.map(([id, nome, f]) => `<button class="aba${id === aba ? ' on' : ''}" data-a="${id}">${nome}<small>${series.filter(f).length}</small></button>`).join('');
  $('abas').querySelectorAll('.aba').forEach(b => b.onclick = () => { aba = b.dataset.a; desenhar(); });

  // destaque: só sem pesquisa, nas abas «Em curso» e «Todas»
  const emCurso = series.filter(s => s.estado === 'Em curso')
    .sort((a, b) => ((aMeio(progressoDe(b)) ? 1 : 0) - (aMeio(progressoDe(a)) ? 1 : 0)) || (porVer(b) - porVer(a)) || a.nome.localeCompare(b.nome));
  const destaques = !q && (aba === 'em' || aba === 'todas') ? emCurso.slice(0, 6) : [];
  const htmlDestaque = destaques.map(cartaoDestaque).join('');
  if (htmlDestaque !== $('destaque')._html) {
    const pos = $('destaque').scrollLeft;
    $('destaque').innerHTML = htmlDestaque; $('destaque')._html = htmlDestaque;
    $('destaque').scrollLeft = pos;
  }
  $('pontos').innerHTML = destaques.length > 1 ? destaques.map((_, i) => `<i data-i="${i}"></i>`).join('') : '';
  $('pontos').querySelectorAll('i').forEach(p => p.onclick = () => irParaDestaque(+p.dataset.i));
  marcarDestaque();
  $('destaque').querySelectorAll('[data-ver]').forEach(b => b.onclick = e => { e.stopPropagation(); abrirLink(b.dataset.ver); });
  $('destaque').querySelectorAll('.dest').forEach(d => d.onclick = () => abrirDetalhes(+d.dataset.id));

  // esquecidas e «A seguir»: só sem pesquisa, nas abas «Em curso» e «Todas»
  let extra = '';
  if (!q && (aba === 'em' || aba === 'todas')) {
    const esq = series.map(s => [s, diasEsquecida(s)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (esq.length) extra += `<div class="caixa esquecidas"><b>💤 Esqueceste-te destas?</b><div class="suave pequeno">Séries em curso paradas há semanas</div>` + esq.map(([s, d]) => {
      const sem = Math.max(1, Math.floor(d / 7)), pv = porVer(s), link = linkVer(s);
      return `<div class="esq"><div class="esq-nome" data-abrir="${s.id}">${esc(s.nome)}</div><div class="suave pequeno">Parada há ${sem} ${sem === 1 ? 'semana' : 'semanas'}${s.episodio ? ' · vais no ' + esc(epTotal(s)) : ''}${pv ? ` · ${pv} por ver` : ''}</div>
        <div class="esq-bts">${link ? `<button class="b-verde" data-ver="${esc(link)}">Continuar</button>` : ''}<button data-largar="${s.id}">Largar</button><button data-tarde="${s.id}">Mais tarde</button></div></div>`;
    }).join('') + '</div>';
    const prox = series.filter(s => s.estado === 'Em curso' && s.proximo_episodio_numero > 0 && s.proximo_episodio_em && Date.parse(s.proximo_episodio_em) > Date.now())
      .sort((a, b) => Date.parse(a.proximo_episodio_em) - Date.parse(b.proximo_episodio_em));
    if (prox.length) extra += `<div class="tit-sec"><h3>A seguir</h3><span>próximos episódios</span></div><div class="a-seguir">` + prox.map(s =>
      `<button class="seg" data-abrir="${s.id}"><span class="seg-capa" style="background-image:url('${esc(s.imagem_url || '')}')"></span><span class="seg-tx"><b>${esc(s.nome)}</b><span class="dourado">Ep. ${s.proximo_episodio_numero}</span><span class="suave pequeno">${esc(quandoSai(s.proximo_episodio_em))}</span></span></button>`).join('') + '</div>';
  }
  $('aSeguir').innerHTML = extra;
  $('aSeguir').querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => abrirDetalhes(+b.dataset.abrir));
  $('aSeguir').querySelectorAll('[data-ver]').forEach(b => b.onclick = () => abrirLink(b.dataset.ver));
  $('aSeguir').querySelectorAll('[data-largar]').forEach(b => b.onclick = () => { const s = series.find(x => x.id === +b.dataset.largar); if (s && confirm(`Largar «${s.nome}»?`)) { mudar(s, { estado: 'Largada' }); aviso('Largada'); } });
  $('aSeguir').querySelectorAll('[data-tarde]').forEach(b => b.onclick = () => { const s = series.find(x => x.id === +b.dataset.tarde); if (s) { mudar(s, { lembrar_depois_de: new Date(Date.now() + 21 * 864e5).toISOString() }); aviso('Ok, pergunto daqui a 3 semanas'); } });

  const lista = series.filter(filtro).filter(s => !q || corresponde(pesquisa, s.nome, s.nome_pesquisa));
  // os posters entram um a um (como no Android) só quando a lista muda de verdade, não nas atualizações de minuto a minuto
  const assinatura = aba + '|' + q + '|' + lista.map(s => s.id).join(',');
  const animar = assinatura !== ultimaGrelha;
  ultimaGrelha = assinatura;
  const htmlGrelha = lista.map(cartao).join('');
  if (animar || htmlGrelha !== $('grelha')._html) {   // igual ao que está: não mexe (não corta a animação de entrada)
    $('grelha').innerHTML = htmlGrelha; $('grelha')._html = htmlGrelha;
    if (animar) $('grelha').querySelectorAll('.cartao').forEach((c, i) => { c.classList.add('entra'); c.style.animationDelay = `${Math.min(i, 12) * 35}ms`; });
  }
  $('grelha').querySelectorAll('.cartao').forEach(c => c.onclick = () => abrirDetalhes(+c.dataset.id));
  $('vazio').hidden = lista.length > 0;
  $('vazio').textContent = q ? 'Nenhuma série com esse nome.' : 'Nada aqui por agora.';
}

// ── Destaque: passa sozinho de 8 em 8 segundos (pára enquanto mexes), com pontos por baixo ──
function destaqueAtual() {
  const d = $('destaque'), cs = d.querySelectorAll('.dest');
  if (!cs.length) return 0;
  const passo = cs.length > 1 ? cs[1].offsetLeft - cs[0].offsetLeft : 1;
  return Math.max(0, Math.min(cs.length - 1, Math.round(d.scrollLeft / passo)));
}
function marcarDestaque() {
  const i = destaqueAtual();
  $('pontos').querySelectorAll('i').forEach((p, j) => p.classList.toggle('on', j === i));
  $('destaque').querySelectorAll('.dest').forEach((c, j) => c.classList.toggle('ativo', j === i));
}
function irParaDestaque(i) {
  const d = $('destaque'), cs = d.querySelectorAll('.dest');
  if (!cs[i]) return;
  d.scrollTo({ left: cs[i].offsetLeft - cs[0].offsetLeft, behavior: 'smooth' });
}
let aMexerDestaque = 0;
$('destaque').addEventListener('scroll', () => { clearTimeout($('destaque')._t); $('destaque')._t = setTimeout(marcarDestaque, 80); }, { passive: true });
$('destaque').addEventListener('touchstart', () => { aMexerDestaque = Date.now(); }, { passive: true });
setInterval(() => {
  const d = $('destaque'), n = d.querySelectorAll('.dest').length;
  if (n < 2 || document.hidden || !$('folha').hidden || !$('pagina').hidden || Date.now() - aMexerDestaque < 10000) return;
  irParaDestaque((destaqueAtual() + 1) % n);
}, 8000);

function cartaoDestaque(s) {
  const p = progressoDe(s), pv = porVer(s), meio = aMeio(p), link = linkVer(s), plat = nomePlat(s);
  const meta = meio ? `<div class="meta meio">A meio do ${esc(epTotal(s, p.episodio).replace('Episódio ', 'ep. '))} · ${minutos(p.segundos)} de ${minutos(p.duracao)}</div><div class="barra"><i style="width:${Math.min(100, Math.round(p.segundos * 100 / p.duracao))}%"></i></div>`
    : `<div class="meta">${s.episodio ? esc(epTotal(s)) + ' visto' : 'Ainda não começaste'}${pv ? ` · <b>${pv} por ver</b>` : ''}</div>`;
  const prox = s.proximo_episodio_em && Date.parse(s.proximo_episodio_em) > Date.now() ? `<div class="meta">⏰ Ep. ${s.proximo_episodio_numero} sai ${esc(quandoSai(s.proximo_episodio_em))}</div>` : '';
  const img = s.imagem_url ? `url('${esc(s.imagem_url)}')` : 'none';
  const ban = destaqueInfo[s.id] && destaqueInfo[s.id].banner;
  return `<div class="dest" data-id="${s.id}"><div class="bg${ban ? ' banner' : ''}" style="background-image:${ban ? `url('${esc(ban)}')` : img}"></div><div class="poster" style="background-image:${img}"></div>
    <div class="tx"><span class="tag">${meio ? 'A MEIO DO EPISÓDIO' : pv ? 'CONTINUA A VER' : 'A VER AGORA'}</span><h2>${esc(s.nome)}</h2>${meta}${prox}
    <div class="bts">${link ? `<button class="ver" data-ver="${esc(link)}">▶ ${meio ? 'Continuar' : 'Ver'}</button>` : ''}<button class="det">Detalhes</button></div></div></div>`;
}

function cartao(s) {
  const pv = porVer(s), p = progressoDe(s);
  const nota = parseInt(s.avaliacao) > 0 ? `<span class="nota">${esc(s.avaliacao)}</span>` : '';
  const img = s.imagem_url ? `<div class="img" style="background-image:url('${esc(s.imagem_url)}')"></div>` : `<div class="ini">${esc((s.nome || '?')[0].toUpperCase())}</div>`;
  const prog = aMeio(p) ? `<span class="prog"><i style="width:${Math.min(100, Math.round(p.segundos * 100 / p.duracao))}%"></i></span>` : `<span class="faixa" style="background:${COR[s.estado] || '#555'}"></span>`;
  const nova = s.nova_temporada && s.estado === 'Em curso';
  const etiquetas = nova || pv ? `<span class="etqs">${nova ? '<span class="nova">NOVA</span>' : ''}${pv ? `<span class="pv">${pv} por ver</span>` : ''}</span>` : '';
  return `<button class="cartao" data-id="${s.id}">${img}<span class="grad"></span>${etiquetas}${nota}<span class="nome">${esc(s.nome)}</span>${s.favorito ? '<span class="fav">★</span>' : ''}${prog}</button>`;
}

// ── Folha (detalhes, formulários) ──────────────────────────────────
function abrirFolha(html) {
  const f = $('folha');
  f.innerHTML = '<div class="puxador-zona"><div class="puxador"></div></div>' + html;
  f.style.transform = ''; f.style.transition = '';
  f.hidden = false; $('fundoFolha').hidden = false; $('fundoFolha').style.opacity = '';
  f.scrollTop = 0;
  document.body.classList.add('com-folha');
}
function fecharFolha() {
  $('folha').hidden = true; $('fundoFolha').hidden = true;
  document.body.classList.remove('com-folha');
}
$('fundoFolha').onclick = fecharFolha;
// a lista de trás não mexe enquanto a folha está aberta
$('fundoFolha').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// puxar para baixo para fechar: pela barrinha, ou por qualquer sítio quando a folha está no topo
(() => {
  const f = $('folha');
  let y0 = null, dy = 0, peloPuxador = false, aArrastar = false;
  f.addEventListener('touchstart', e => {
    y0 = e.touches[0].clientY; dy = 0; aArrastar = false;
    peloPuxador = !!e.target.closest('.puxador-zona');
  }, { passive: true });
  f.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (!aArrastar && dy > 6 && (peloPuxador || f.scrollTop <= 0)) aArrastar = true;
    if (aArrastar) {
      e.preventDefault();
      const d = Math.max(0, dy);
      f.style.transition = 'none';
      f.style.transform = `translateY(${d}px)`;
      $('fundoFolha').style.opacity = String(Math.max(0.2, 1 - d / 400));
    } else if (f.scrollTop <= 0 && dy > 0) e.preventDefault();   // no topo, puxar para baixo não passa para trás
  }, { passive: false });
  const largar = () => {
    if (y0 == null) return;
    if (aArrastar) {
      f.style.transition = 'transform .2s ease-out';
      if (dy > 110) { f.style.transform = 'translateY(100%)'; setTimeout(fecharFolha, 180); }
      else { f.style.transform = ''; $('fundoFolha').style.opacity = ''; }
    }
    y0 = null; aArrastar = false;
  };
  f.addEventListener('touchend', largar);
  f.addEventListener('touchcancel', largar);
})();

function abrirLink(url) { window.open(url, '_blank', 'noopener'); }

function abrirDetalhes(id) {
  const s = series.find(x => x.id === id);
  if (!s) return;
  const pv = porVer(s), p = progressoDe(s), link = linkVer(s), plat = nomePlat(s);
  const prox = s.proximo_episodio_em && Date.parse(s.proximo_episodio_em) > Date.now() ? `<div class="proximo">⏰ Ep. ${s.proximo_episodio_numero} sai ${esc(quandoSai(s.proximo_episodio_em))}</div>` : '';
  const generos = (s.generos || '').split(',').map(g => g.trim()).filter(Boolean).slice(0, 4).map(g => `<span class="chip">${esc(g)}</span>`).join('');
  if (s.nova_temporada) { s.nova_temporada = false; supa(`series?id=eq.${s.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nova_temporada: false }) }).catch(() => { }); desenhar(); }
  abrirFolha(`
    <div id="dBanner" class="det-banner" hidden></div>
    <div class="det-topo"><div class="poster" style="background-image:url('${esc(s.imagem_url || '')}')"></div>
      <div><h2>${esc(s.nome)}</h2><span class="chip" style="background:${COR[s.estado] || '#444'};color:#14141c">${esc(s.estado || '—')}</span>${s.favorito ? '<span class="chip">★ Favorita</span>' : ''}${pv ? `<span class="chip" style="background:var(--azul)">${pv} por ver</span>` : ''}<div>${generos}</div></div></div>
    <div class="linhas">
      <div class="linha-det"><span>Episódio</span><div class="ep-ctrl"><button id="dMenos" aria-label="Menos um">−</button><b id="dEp">${esc(s.episodio ? epTotal(s) : '—')}</b><button id="dMais" aria-label="Mais um">+</button></div></div>
      ${aMeio(p) ? `<div class="linha-det"><span>A meio</span><b>${esc(epTotal(s, p.episodio))} · ${minutos(p.segundos)} de ${minutos(p.duracao)}</b></div>` : ''}
      <div class="linha-det"><span>Avaliação</span><b>${parseInt(s.avaliacao) > 0 ? esc(s.avaliacao) + '/10' : '—'}</b></div>
      <div class="linha-det"><span>Plataforma</span><b>${esc(s.plataforma || '—')}</b></div>
    </div>
    ${prox}
    ${s.sinopse ? `<p class="sinopse">${esc(s.sinopse)}</p>` : ''}
    <div class="acoes">
      ${link ? `<button class="a-ver" id="dVer">▶ ${aMeio(p) ? 'Continuar' : 'Ver'}${plat ? ' na ' + plat : ''}</button>` : ''}
      ${s.estado !== 'Terminada' ? '<button class="a-verde" id="dTerm">✓ Terminada</button>' : ''}
      <button class="a-sec" id="dFav">${s.favorito ? '★ Tirar dos favoritos' : '☆ Favorita'}</button>
      <button class="a-sec" id="dEditar">Editar</button>
      <button class="a-perigo" id="dRemover">Remover</button>
    </div>
    <div id="dRicos"></div>`);
  if (idsMal(s).length) mostrarRicos(s);
  $('dMais').onclick = () => mudar(s, { episodio: epMais(s), ...(s.estado === 'Quero ver' || s.estado === 'Largada' ? { estado: 'Em curso' } : {}) }, true);
  $('dMenos').onclick = () => { const v = epMenos(s); mudar(s, { episodio: v }, true); };
  if ($('dVer')) $('dVer').onclick = () => abrirLink(link);
  if ($('dTerm')) $('dTerm').onclick = () => pedirNota(s);
  $('dFav').onclick = () => mudar(s, { favorito: !s.favorito }, true);
  $('dEditar').onclick = () => abrirFormulario(s);
  $('dRemover').onclick = async () => {
    if (!confirm(`Remover «${s.nome}» da tua lista?`)) return;
    try { await supa(`series?id=eq.${s.id}`, { method: 'DELETE' }); series = series.filter(x => x.id !== s.id); fecharFolha(); desenhar(); aviso('Removida'); }
    catch (e) { aviso('Não consegui remover.'); }
  };
}

// banner, nota do AniList, estúdio, temporadas, extras, personagens e parecidas (igual ao Android)
async function mostrarRicos(s) {
  const zona = $('dRicos');
  zona.innerHTML = '<p class="suave pequeno centro">A carregar mais informação…</p>';
  let r;
  try { r = await detalhesRicos(s, series); } catch (e) { r = null; }
  if (!$('dRicos') || $('dRicos') !== zona) return;   // fechaste ou abriste outra
  if (!r) { zona.innerHTML = ''; return; }
  if (r.banner) { const b = $('dBanner'); b.style.backgroundImage = `url('${r.banner.replace(/'/g, '%27')}')`; b.hidden = false; }
  const MARCA = { vista: ['✓ Vista', 'm-vista'], 'a-ver': ['A ver', 'm-aver'], 'por-ver': ['Por ver', 'm-porver'] };
  let h = '';
  const info = [r.nota ? `★ ${r.nota}% no AniList` : '', r.estudio, (r.romaji && norm(r.romaji) !== norm(s.nome)) ? r.romaji : '', r.nativo].filter(Boolean);
  if (info.length) h += `<p class="suave pequeno">${info.map(esc).join(' · ')}</p>`;
  if (r.trailer) h += `<button class="a-sec pequeno-b" id="dTrailer">▶ Trailer</button>`;
  if (r.temporadas.length > 1 || (r.temporadas.length === 1 && r.extras.length)) h += `<div class="sub-tit">Temporadas</div>` + r.temporadas.map(t => {
    const mk = MARCA[t.marca];
    return `<a class="temp" href="${esc(t.url)}" target="_blank" rel="noopener"><span><b>T${t.n}</b> ${esc(t.titulo)}<br><span class="suave pequeno">${t.ano || ''}${t.eps ? ` · ${t.eps} eps.` : ''}${t.epAtual ? ` · vais no ${t.epAtual}` : ''}</span></span>${mk ? `<span class="marca ${mk[1]}">${mk[0]}</span>` : ''}</a>`;
  }).join('');
  if (r.extras.length) h += `<div class="sub-tit">Filmes e especiais</div>` + r.extras.map(x => `<a class="temp" href="${esc(x.url)}" target="_blank" rel="noopener"><span>${esc(x.titulo)}<br><span class="suave pequeno">${esc(x.formato)}${x.ano ? ' · ' + x.ano : ''}</span></span></a>`).join('');
  if (r.personagens.length) h += `<div class="sub-tit">Personagens</div><div class="fila">` + r.personagens.map(p => `<div class="pers"><span class="pers-img" style="background-image:url('${esc(p.imagem)}')"></span><span class="pequeno">${esc(p.nome)}</span></div>`).join('') + '</div>';
  if (r.parecidas.length) h += `<div class="sub-tit">Se gostas desta</div><div class="fila">` + r.parecidas.map((p, i) => `<button class="par" data-par="${i}"><span class="par-img" style="background-image:url('${esc(p.imagem)}')">${p.tenho ? '<span class="tenho">Na lista</span>' : ''}</span><span class="pequeno">${esc(p.titulo)}</span>${p.nota ? `<span class="dourado pequeno">★ ${p.nota}%</span>` : ''}</button>`).join('') + '</div>';
  zona.innerHTML = h;
  if ($('dTrailer')) $('dTrailer').onclick = () => abrirLink(r.trailer);
  zona.querySelectorAll('[data-par]').forEach(b => b.onclick = () => {
    const p = r.parecidas[+b.dataset.par];
    if (p.tenho) { const m = series.find(x => idsMal(x).includes(p.idMal) || norm(x.nome) === norm(p.titulo)); if (m) abrirDetalhes(m.id); else abrirLink(p.url); return; }
    abrirSugestao(p);
  });
}

// uma série do AniList que ainda não tens: ver e juntar ao «Quero ver»
export function abrirSugestao(p) {
  abrirFolha(`<div class="det-topo"><div class="poster" style="background-image:url('${esc(p.imagem || '')}')"></div><div><h2>${esc(p.titulo)}</h2>
    <p class="suave pequeno">${[p.formato === 'MOVIE' ? 'Filme' : p.eps ? p.eps + ' episódios' : '', p.nota ? `★ ${p.nota}%` : ''].filter(Boolean).join(' · ')}</p>
    <div>${(p.generos || '').split(',').filter(Boolean).slice(0, 4).map(g => `<span class="chip">${esc(g)}</span>`).join('')}</div></div></div>
    ${p.sinopse ? `<p class="sinopse">${esc(p.sinopse)}</p>` : ''}
    <div class="acoes"><button class="a-verde" id="sJuntar">＋ Juntar ao Quero ver</button>${p.url ? '<button class="a-sec" id="sAniList">Ver no AniList</button>' : ''}</div>`);
  $('sJuntar').onclick = async () => {
    try {
      await supa('series', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
        nome: p.titulo, estado: 'Quero ver', episodio: '', plataforma: '', user_id: lerSessao().user_id,
        mal_id: p.idMal ? String(p.idMal) : null, imagem_url: p.imagem || null, sinopse: p.sinopse || null, generos: p.generos || null,
        total_episodios: p.eps || null, mini_serie: p.formato === 'MOVIE' ? 'Filme' : p.eps && p.eps <= 12 ? 'Sim' : p.eps ? 'Não' : null
      }) });
      p.tenho = true; fecharFolha(); aviso(`✓ «${p.titulo}» está no Quero ver`); carregar();
    } catch (e) { aviso('Não consegui juntar.'); }
  };
  if ($('sAniList')) $('sAniList').onclick = () => abrirLink(p.url);
}

async function mudar(s, campos, reabrir) {
  const antes = { ...s };
  Object.assign(s, campos);
  desenhar();
  if (reabrir) abrirDetalhes(s.id);
  try { await supa(`series?id=eq.${s.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(campos) }); }
  catch (e) { Object.assign(s, antes); desenhar(); if (reabrir) abrirDetalhes(s.id); aviso('Não consegui guardar. Vê a ligação.'); }
}

function pedirNota(s) {
  abrirFolha(`<h2>Terminaste «${esc(s.nome)}»!</h2><p class="suave">Que nota lhe dás?</p>
    <div class="notas">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>
    <button class="sec" id="semNota" style="width:100%">Sem nota</button>`);
  $('folha').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { mudar(s, { estado: 'Terminada', avaliacao: b.dataset.n }); fecharFolha(); aviso('✓ Terminada'); });
  $('semNota').onclick = () => { mudar(s, { estado: 'Terminada' }); fecharFolha(); aviso('✓ Terminada'); };
}

function abrirFormulario(s) {
  const nova = !s;
  s = s || { nome: '', estado: 'Em curso', episodio: '', plataforma: '' };
  abrirFolha(`<h2>${nova ? 'Nova série' : 'Editar'}</h2>
    <form class="form" id="fSerie">
      <label>Nome</label><input type="text" id="fNome" value="${esc(s.nome)}" required autocomplete="off"><div id="fSug" class="f-sug"></div>
      <label>Estado</label><select id="fEstado">${['Em curso', 'Quero ver', 'Terminada', 'Largada'].map(e => `<option${e === s.estado ? ' selected' : ''}>${e}</option>`).join('')}</select>
      <label>Episódio (último que viste: «12» ou «T2E5»)</label><input type="text" id="fEp" value="${esc(s.episodio || '')}" autocapitalize="characters">
      <label>Plataforma</label><select id="fPlat">${['', 'CrunchyRoll', 'Netflix', 'Stremio'].map(p => `<option value="${p}"${(p || '').toLowerCase() === (s.plataforma || '').toLowerCase() ? ' selected' : ''}>${p || '—'}</option>`).join('')}</select>
      <button class="prim" type="submit">${nova ? 'Adicionar' : 'Guardar'}</button>
    </form>`);
  // ao escrever o nome de uma série nova: sugestões do AniList (escolher uma traz o poster, a sinopse e o resto)
  let escolhida = null, tSug = null;
  if (nova) $('fNome').oninput = () => {
    escolhida = null; clearTimeout(tSug);
    const q = $('fNome').value.trim();
    if (q.length < 2) { $('fSug').innerHTML = ''; return; }
    tSug = setTimeout(async () => {
      let d; try { d = await perguntar(`query($q:String){Page(perPage:6){media(search:$q,type:ANIME,isAdult:false){idMal title{english romaji} coverImage{medium large} format episodes seasonYear genres description(asHtml:false) externalLinks{site}}}}`, { q }); } catch (e) { return; }
      if ($('fNome').value.trim() !== q) return;
      const lista = d.Page.media;
      $('fSug').innerHTML = lista.map((m, i) => `<button type="button" class="f-op" data-i="${i}"><span class="f-capa" style="background-image:url('${esc(m.coverImage.medium || '')}')"></span><span><b>${esc(m.title.english || m.title.romaji)}</b><br><span class="suave pequeno">${[m.format === 'MOVIE' ? 'Filme' : m.format, m.episodes ? m.episodes + ' eps' : '', m.seasonYear || ''].filter(Boolean).join(' · ')}</span></span></button>`).join('');
      $('fSug').querySelectorAll('.f-op').forEach(b => b.onclick = () => {
        const m = lista[+b.dataset.i], sites = (m.externalLinks || []).map(x => x.site);
        escolhida = { mal_id: m.idMal ? String(m.idMal) : null, imagem_url: m.coverImage.large || null, generos: (m.genres || []).join(',') || null, total_episodios: m.episodes || null,
          sinopse: (m.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || null, mini_serie: m.format === 'MOVIE' ? 'Filme' : m.episodes && m.episodes <= 12 ? 'Sim' : m.episodes ? 'Não' : null };
        $('fNome').value = m.title.english || m.title.romaji;
        if (!$('fPlat').value) $('fPlat').value = sites.includes('Crunchyroll') ? 'CrunchyRoll' : sites.includes('Netflix') ? 'Netflix' : '';
        $('fSug').innerHTML = `<p class="dourado pequeno">✓ Com poster e informação do AniList</p>`;
      });
    }, 350);
  };
  $('fSerie').onsubmit = async e => {
    e.preventDefault();
    const dados = { nome: $('fNome').value.trim(), estado: $('fEstado').value, episodio: $('fEp').value.trim().toUpperCase(), plataforma: $('fPlat').value };
    if (!dados.nome) return;
    if (dados.episodio && !lerEp(dados.episodio)) { aviso('O episódio é «12» ou «T2E5».'); return; }
    try {
      if (nova) {
        await supa('series', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ...dados, ...(escolhida || {}), user_id: lerSessao().user_id }) });
        aviso(escolhida ? '✓ Adicionada' : '✓ Adicionada (o PC vai buscar o poster e a informação)');
      } else {
        await supa(`series?id=eq.${s.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(dados) });
        aviso('✓ Guardado');
      }
      fecharFolha(); carregar();
    } catch (er) { aviso('Não consegui guardar.'); }
  };
}

// «Estatísticas» abre as quatro: Estatísticas, Diário, O teu ano e Conquistas (como no Android)
function abrirMenuEstatisticas() {
  abrirFolha(`<h2>Estatísticas</h2><div class="grelha-menu">
    <button data-p="est"><span>📊</span><b>Estatísticas</b><small>Números, notas e géneros</small></button>
    <button data-p="diario"><span>📖</span><b>Diário</b><small>O que viste dia a dia</small></button>
    <button data-p="ano"><span>🎬</span><b>O teu ano</b><small>O resumo do ano</small></button>
    <button data-p="conq"><span>🏆</span><b>Conquistas</b><small>As tuas medalhas</small></button></div>`);
  const P = { est: abrirEstatisticas, diario: abrirDiario, conq: abrirConquistas, ano: () => abrirAno() };
  $('folha').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { fecharFolha(); P[b.dataset.p](); });
}
export async function atualizarApp() {
  aviso('A atualizar a app…');
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); } catch (e) { }
  location.replace(location.pathname + '?v=' + Date.now());
}

let tAviso = null;
function aviso(texto, ms = 2600) {
  $('aviso').textContent = texto; $('aviso').classList.add('on');
  clearTimeout(tAviso); tAviso = setTimeout(() => $('aviso').classList.remove('on'), ms);
}

// ── Arranque ───────────────────────────────────────────────────────
function mostrarEntrar() { $('app').hidden = true; $('entrar').hidden = false; }
function mostrarApp() { $('entrar').hidden = true; $('app').hidden = false; carregar(); }

$('fEntrar').onsubmit = async e => {
  e.preventDefault();
  $('erroEntrar').textContent = '';
  try { await entrar($('email').value.trim(), $('pass').value); mostrarApp(); }
  catch (er) { $('erroEntrar').textContent = er.message; }
};
$('q').oninput = () => { pesquisa = $('q').value; desenhar(); };
$('bNova').onclick = () => abrirFormulario(null);
$('bDef').onclick = () => abrirDefinicoes();
const ATALHOS = { desc: abrirDescobrir, amigos: abrirAmigos, cal: () => abrirCalendarioSemanal(), est: abrirMenuEstatisticas };
document.querySelectorAll('[data-at]').forEach(b => b.onclick = () => ATALHOS[b.dataset.at]());

// volta a ler quando voltas à app, e de minuto a minuto com ela aberta
document.addEventListener('visibilitychange', () => { if (!document.hidden && lerSessao()) carregar(); });
setInterval(() => { if (!document.hidden && lerSessao() && $('folha').hidden) carregar(); }, 60000);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); })).catch(() => { });
aplicarTema();
window.__arrancou = true;
if (lerSessao()) mostrarApp(); else mostrarEntrar();

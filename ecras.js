// Ecrãs inteiros (abrem por cima da lista, com «‹» para voltar): os mesmos da app Android.
import { series, esc, supa, porVer, abrirDetalhes, aviso } from './app.js?v=1795912035';

const $ = id => document.getElementById(id);
const PT = 'pt-PT';
const MIN_EP = 24, MIN_FILME = 100;
const ANO_INICIAL_EM_SERIES = 2027;

// ── A página por cima ──────────────────────────────────────────────
let aoVoltar = null;
export function abrirPagina(titulo, html, depois) {
  $('pagTitulo').textContent = titulo;
  $('pagCorpo').innerHTML = html;
  $('pagina').hidden = false;
  $('pagina').scrollTop = 0;
  document.body.classList.add('com-pagina');
  if (!history.state || !history.state.pagina) history.pushState({ pagina: true }, '');
  if (depois) depois($('pagCorpo'));
  animarNumeros($('pagCorpo'));
}
// os números dos cartões contam do zero até ao valor (como no Android), em 0,9 s
export function animarNumeros(raiz) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  raiz.querySelectorAll('.tile b, .ano-num').forEach(el => {
    const no = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.textContent));
    if (!no) return;
    const texto = no.textContent, m = texto.match(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/);
    if (!m) return;
    const bruto = m[0], dec = bruto.includes(',') ? bruto.split(',')[1].length : 0;
    const alvo = parseFloat(bruto.replace(/\./g, '').replace(',', '.'));
    if (!(alvo > 0)) return;
    const fmt = v => v.toLocaleString(PT, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const antes = texto.slice(0, m.index), depois = texto.slice(m.index + bruto.length), t0 = performance.now();
    const passo = t => {
      const p = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - p, 3);
      no.textContent = antes + fmt(p < 1 ? (dec ? alvo * e : Math.round(alvo * e)) : alvo) + depois;
      if (p < 1) requestAnimationFrame(passo); else no.textContent = texto;
    };
    requestAnimationFrame(passo);
  });
}
export function fecharPagina(daHistoria) {
  if ($('pagina').hidden) return;
  $('pagina').hidden = true;
  document.body.classList.remove('com-pagina');
  if (!daHistoria && history.state && history.state.pagina) history.back();
  if (aoVoltar) { const f = aoVoltar; aoVoltar = null; f(); }
}
$('pagVoltar').onclick = () => fecharPagina();
window.addEventListener('popstate', () => fecharPagina(true));

// ── Peças comuns ───────────────────────────────────────────────────
const nSeries = n => `${n} ${n === 1 ? 'série' : 'séries'}`;
const nEps = n => `${n} ${n === 1 ? 'episódio' : 'episódios'}`;
const umaDec = x => x.toLocaleString(PT, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const numero = x => x % 1 === 0 ? String(x) : umaDec(x);
const maiuscula = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const nota = s => { const n = parseInt(String(s.avaliacao || '').trim()); return n >= 1 && n <= 10 && String(n) === String(s.avaliacao).trim() ? n : null; };
const dataFim = s => { const t = (s.terminada_em || '').trim().slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null; const d = new Date(t + 'T12:00:00'); return isNaN(d) ? null : d; };
const generosDe = s => (s.generos || '').split(',').map(g => g.trim()).filter(Boolean);
function tempo(min) { const h = min / 60; return `${Math.round(h).toLocaleString(PT)} h · ${umaDec(h / 24)} dias`; }
function contar(lista, chave) { const m = new Map(); for (const x of lista) { const k = chave(x); if (k) m.set(k, (m.get(k) || 0) + 1); } return m; }

const tile = (titulo, valor, extra = '') => `<div class="tile${extra}"><span>${esc(titulo)}</span><b>${esc(valor)}</b></div>`;
const tituloSec = (t, sub) => `<div class="sec-tit"><h3>${esc(t)}</h3>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
function barras(titulo, sub, lista, vazio) {
  // lista: [rotulo, valor, fracao]
  const corpo = lista.length ? lista.map(([r, v, f]) => `<div class="barra-l"><div class="barra-t"><span>${esc(r)}</span><b>${esc(v)}</b></div><div class="barra-f"><i style="width:${Math.max(2, Math.round(f * 100))}%"></i></div></div>`).join('')
    : `<p class="suave">${esc(vazio)}</p>`;
  return tituloSec(titulo, sub) + `<div class="caixa">${corpo}</div>`;
}

// Episódios vistos (igual ao Android/PC: terminadas contam o total; em curso e largadas o episódio)
function episodiosVistos(lista = series) {
  let n = 0;
  for (const s of lista) {
    if (s.estado === 'Terminada') n += Math.max(0, s.total_episodios || 0);
    else if (s.estado === 'Em curso' || s.estado === 'Largada') n += parseInt(String(s.episodio || '').split(/E/i).pop()) || 0;
  }
  return n;
}

// ── Estatísticas ───────────────────────────────────────────────────
export function abrirEstatisticas() {
  const hoje = new Date(), ano = hoje.getFullYear();
  const terminadas = series.filter(s => s.estado === 'Terminada');
  const comNota = terminadas.map(s => ({ s, n: nota(s) })).filter(x => x.n);
  const vistos = episodiosVistos();
  const notasTodas = terminadas.map(s => parseInt(s.avaliacao)).filter(n => !isNaN(n));
  const media = notasTodas.length ? notasTodas.reduce((a, b) => a + b, 0) / notasTodas.length : 0;
  const datas = terminadas.map(dataFim);
  const comData = datas.filter(Boolean);
  const maisLonga = series.filter(s => s.total_episodios > 0).sort((a, b) => b.total_episodios - a.total_episodios)[0];

  let h = `<div class="tiles">${tile('Episódios vistos', vistos.toLocaleString(PT))}${tile('Tempo visto', tempo(vistos * MIN_EP))}
    ${tile(`Terminadas em ${ano}`, nSeries(comData.filter(d => d.getFullYear() === ano).length))}${tile('Média das notas', media > 0 ? umaDec(media) : '—')}</div>`;
  if (maisLonga) h += `<div class="caixa destaque-caixa"><b class="grande">${esc(maisLonga.nome)}</b><div class="dourado">${maisLonga.total_episodios} episódios</div><span class="suave">Série mais longa</span></div>`;

  // próximas estreias (o PC vai buscar ao AniList)
  const estreias = series.filter(s => s.proxima_estreia_tipo && ['NOT_YET_RELEASED', 'RELEASING'].includes(s.proxima_estreia_estado))
    .map(s => {
      const [a, m, d] = (s.proxima_estreia_data || '').split('-').map(x => parseInt(x));
      const ordem = a ? a * 10000 + (m || 12) * 100 + (d || 31) : Infinity;
      let txt = 'data por anunciar';
      if (a && !m) txt = String(a);
      else if (a && m && !d) txt = new Date(a, m - 1, 1).toLocaleDateString(PT, { month: 'long', year: 'numeric' });
      else if (a) { const dt = new Date(a, m - 1, d); const dias = Math.round((dt - new Date(hoje.toDateString())) / 864e5); txt = dt.toLocaleDateString(PT) + (dias === 0 ? ' · hoje' : dias === 1 ? ' · amanhã' : dias > 1 ? ` · daqui a ${dias} dias` : ''); }
      return { s, ordem, txt };
    }).sort((x, y) => x.ordem - y.ordem || x.s.nome.localeCompare(y.s.nome));
  h += tituloSec('📅 Próximas estreias');
  h += estreias.length ? `<div class="caixa">${estreias.map(e => `<div class="linha-lista" data-id="${e.s.id}"><span><b>${esc(e.s.proxima_estreia_titulo || e.s.nome)}</b><br><span class="suave">${esc({ temporada: 'Nova temporada', filme: 'Filme' }[e.s.proxima_estreia_tipo] || e.s.proxima_estreia_tipo || '')}</span></span><span class="dourado direita">${esc(e.txt)}</span></div>`).join('')}</div>`
    : '<p class="suave">Ainda não há estreias guardadas. São atualizadas pela app do PC.</p>';

  // top, notas
  const top = [...comNota].sort((a, b) => b.n - a.n || (b.s.total_episodios || 0) - (a.s.total_episodios || 0) || a.s.nome.localeCompare(b.s.nome)).slice(0, 5);
  h += barras('Top das tuas séries', 'Ordenadas por nota; em caso de empate, a mais longa primeiro', top.map(x => [x.s.nome, `★ ${x.n}`, x.n / 10]), 'Ainda não há séries terminadas com nota.');
  const cn = contar(comNota, x => x.n), maxN = Math.max(1, ...cn.values());
  h += barras('Distribuição das notas', 'Só séries terminadas', [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].filter(n => cn.has(n)).map(n => [`Nota ${n}`, String(cn.get(n)), cn.get(n) / maxN]), 'Ainda não há séries terminadas com nota.');

  // plataformas
  const plats = [...contar(series, s => (s.plataforma || '').trim())].map(([p, n]) => {
    const ns = comNota.filter(x => (x.s.plataforma || '').trim() === p).map(x => x.n);
    return [p, n, ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : null];
  }).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  h += barras('Séries por plataforma', 'Todas as séries; a média (★) conta só as terminadas', plats.map(([p, n, m]) => [p, nSeries(n) + (m != null ? ` · ★ ${umaDec(m)}` : ''), n / (plats[0] ? plats[0][1] : 1)]), 'Ainda não há plataformas guardadas.');

  // tipos
  const longas = series.filter(s => s.mini_serie === 'Não').length, mini = series.filter(s => s.mini_serie === 'Sim').length, filmes = series.filter(s => s.mini_serie === 'Filme').length, sem = series.length - longas - mini - filmes;
  const maxT = Math.max(1, longas, mini, filmes, sem);
  const tipos = [['Séries longas (mais de 12 eps.)', longas], ['Mini-séries (até 12 eps.)', mini], ['Filmes', filmes]];
  if (sem > 0) tipos.push(['Sem informação', sem]);
  h += barras('Tipos', 'Todas as séries guardadas', tipos.map(([r, n]) => [r, String(n), n / maxT]), 'Ainda não há séries guardadas.');

  // terminadas por ano e mês
  const porAno = [...contar(comData, d => d.getFullYear())].sort((a, b) => b[0] - a[0]), maxA = Math.max(1, ...porAno.map(x => x[1]));
  const semData = datas.length - comData.length;
  h += barras('Terminadas por ano', semData > 0 ? `Só séries terminadas; ${semData} sem data conhecida` : 'Só séries terminadas', porAno.map(([a, n]) => [String(a), nSeries(n), n / maxA]), 'Ainda não há séries terminadas com data.');
  const meses = [];
  for (let i = 0; i < 12; i++) { const d = new Date(ano, hoje.getMonth() - i, 1); meses.push([maiuscula(d.toLocaleDateString(PT, { month: 'long', year: 'numeric' })), comData.filter(x => x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth()).length]); }
  const maxM = Math.max(1, ...meses.map(x => x[1]));
  h += barras('Terminadas nos últimos 12 meses', null, meses.map(([r, n]) => [r, nSeries(n), n / maxM]), '');

  // lista de espera
  const espera = series.filter(s => s.estado === 'Quero ver');
  const epsEspera = espera.reduce((a, s) => a + Math.max(0, s.total_episodios || 0), 0), semTotal = espera.filter(s => !(s.total_episodios > 0)).length;
  h += tituloSec('Lista de espera', 'Séries em «Quero ver»') + `<div class="tiles">${tile(semTotal ? `Quero ver (${semTotal} sem nº de episódios)` : 'Quero ver', `${nSeries(espera.length)} · ${epsEspera.toLocaleString(PT)} eps.`)}${tile('Tempo para ver tudo', tempo(epsEspera * MIN_EP))}</div>`;

  // largadas
  const larg = series.filter(s => s.estado === 'Largada');
  const lp = [...contar(larg, s => (s.plataforma || '').trim())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  h += tituloSec('Largadas', 'Séries que deixaste de ver') + `<div class="tiles">${tile('Largadas', nSeries(larg.length), ' largo')}</div>`;
  if (lp.length) h += barras('Largadas por plataforma', null, lp.map(([p, n]) => [p, nSeries(n), n / lp[0][1]]), '');

  // géneros
  const gs = [...contar(series.flatMap(generosDe), g => g)].sort((a, b) => b[1] - a[1]);
  h += barras('Distribuição por género', null, gs.map(([g, n]) => [g, String(n), n / (gs[0] ? gs[0][1] : 1)]), 'Ainda não há géneros guardados.');
  const porG = new Map();
  comNota.forEach(x => generosDe(x.s).forEach(g => { if (!porG.has(g)) porG.set(g, []); porG.get(g).push(x.n); }));
  const melhores = [...porG].filter(([, v]) => v.length >= 3).map(([g, v]) => [g, v.reduce((a, b) => a + b, 0) / v.length, v.length])
    .sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0].localeCompare(b[0])).slice(0, 8);
  h += barras('Géneros mais bem avaliados', 'Média das terminadas; mínimo de 3 séries por género', melhores.map(([g, m, n]) => [g, `${umaDec(m)} · ${n} séries`, m / 10]), 'Ainda não há géneros com 3 ou mais séries avaliadas.');

  abrirPagina('Estatísticas', h, c => c.querySelectorAll('[data-id]').forEach(e => e.onclick = () => abrirDetalhes(+e.dataset.id)));
}

// ── O teu ano em séries ────────────────────────────────────────────
export function abrirAno(ano) {
  const atual = new Date().getFullYear();
  const ultimo = Math.max(ANO_INICIAL_EM_SERIES, atual);
  ano = ano || ultimo;
  const doAno = series.filter(s => s.estado === 'Terminada').map(s => [s, dataFim(s)]).filter(([, d]) => d && d.getFullYear() === ano);
  const nav = `<div class="ano-nav"><button class="ib" id="anoMenos"${ano <= ANO_INICIAL_EM_SERIES ? ' disabled' : ''}>‹</button><b>${ano}</b><button class="ib" id="anoMais"${ano >= ultimo ? ' disabled' : ''}>›</button></div>`;
  let h = nav;
  if (atual < ANO_INICIAL_EM_SERIES) {
    h += `<div class="caixa centro"><div class="emoji-grande">🎬</div><p>O teu ano em séries começa em ${ANO_INICIAL_EM_SERIES}.</p><p class="suave">Vai terminando séries: no fim do ano tens aqui o resumo.</p></div>`;
  } else if (!doAno.length) {
    h += `<div class="caixa centro"><div class="emoji-grande">📭</div><p>Ainda não terminaste nenhuma série em ${ano}.</p></div>`;
  } else {
    let eps = 0, min = 0;
    for (const [s] of doAno) { const e = Math.max(0, s.total_episodios || 0); eps += e; min += s.mini_serie === 'Filme' ? MIN_FILME : e * MIN_EP; }
    const meses = Array.from({ length: 12 }, (_, m) => [maiuscula(new Date(2000, m, 1).toLocaleDateString(PT, { month: 'long' })), doAno.filter(([, d]) => d.getMonth() === m).length]);
    const melhorMes = meses.reduce((a, b) => b[1] > a[1] ? b : a);
    const topDe = (lista, n) => { const m = new Map(); lista.forEach(x => { const k = x.toLowerCase(); m.set(k, m.has(k) ? [m.get(k)[0], m.get(k)[1] + 1] : [x, 1]); }); return [...m.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n); };
    const generos = topDe(doAno.flatMap(([s]) => generosDe(s)), 5);
    const plats = topDe(doAno.map(([s]) => (s.plataforma || '').trim()).filter(Boolean), 3);
    const notas = doAno.map(([s]) => [s.nome, parseInt(s.avaliacao)]).filter(([, n]) => n > 0);
    const melhores = [...notas].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
    const media = notas.length ? notas.reduce((a, x) => a + x[1], 0) / notas.length : null;
    const longa = doAno.map(([s]) => s).filter(s => s.total_episodios > 1).sort((a, b) => b.total_episodios - a.total_episodios)[0];
    const maxM = Math.max(1, ...meses.map(x => x[1]));
    h += `<div class="ano-heroi"><div class="ano-num">${doAno.length}</div><div>${doAno.length === 1 ? 'série terminada' : 'séries terminadas'}</div></div>
      <div class="tiles">${tile('Episódios', eps.toLocaleString(PT))}${tile('Horas', `~${Math.round(min / 60).toLocaleString(PT)} h`)}${melhorMes[1] ? tile('Melhor mês', `${melhorMes[0]} · ${melhorMes[1]}`) : ''}${media != null ? tile('Média das notas', umaDec(media)) : ''}</div>`;
    h += tituloSec('Mês a mês') + `<div class="caixa"><div class="meses">${meses.map(([r, n]) => `<div class="mes"><i style="height:${Math.round(n * 100 / maxM)}%"></i><span>${esc(r.slice(0, 3))}</span></div>`).join('')}</div></div>`;
    if (melhores.length) h += tituloSec('As melhores') + `<div class="caixa">${melhores.map(([n, v], i) => `<div class="linha-lista"><span>${['🥇', '🥈', '🥉'][i]} ${esc(n)}</span><b class="dourado">★ ${v}</b></div>`).join('')}</div>`;
    if (generos.length) h += barras('Géneros', null, generos.map(([g, n]) => [g, String(n), n / generos[0][1]]), '');
    if (plats.length) h += barras('Plataformas', null, plats.map(([p, n]) => [p, nSeries(n), n / plats[0][1]]), '');
    if (longa) h += `<div class="caixa destaque-caixa"><span class="suave">A mais longa</span><b class="grande">${esc(longa.nome)}</b><div class="dourado">${longa.total_episodios} episódios</div></div>`;
  }
  abrirPagina('O teu ano em séries', h, c => {
    const m = c.querySelector('#anoMenos'), p = c.querySelector('#anoMais');
    if (m) m.onclick = () => abrirAnoSemHistoria(ano - 1);
    if (p) p.onclick = () => abrirAnoSemHistoria(ano + 1);
  });
}
function abrirAnoSemHistoria(ano) { abrirAno(ano); }

// ── Conquistas ─────────────────────────────────────────────────────
function calcularConquistas() {
  const term = series.filter(s => s.estado === 'Terminada');
  const larg = series.filter(s => s.estado === 'Largada');
  const eps = episodiosVistos();
  const avaliadas = term.filter(nota).length, dez = term.filter(s => nota(s) === 10).length;
  const generos = new Set(term.flatMap(s => generosDe(s).map(g => g.toLowerCase()))).size;
  const maiorPlat = Math.max(0, ...contar(term, s => (s.plataforma || '').trim().toLowerCase()).values());
  const melhorMes = Math.max(0, ...contar(term.map(dataFim).filter(Boolean), d => `${d.getFullYear()}-${d.getMonth()}`).values());
  const sequelas = term.filter(s => (s.temporadas_conhecidas || 0) >= 2).length;
  const longa = Math.max(0, ...term.map(s => s.total_episodios || 0));
  const filmes = term.filter(s => s.mini_serie === 'Filme').length, mini = term.filter(s => s.mini_serie === 'Sim').length;
  const arrumado = term.length > 0 && !series.some(s => s.estado === 'Em curso');
  return [
    ['🏃', 'Maratonista', n => `Vê ${n} episódios`, eps, [100, 500, 1500]],
    ['📚', 'Colecionador', n => `Termina ${nSeries(n)}`, term.length, [10, 30, 100]],
    ['📝', 'Crítico', n => `Avalia ${nSeries(n)}`, avaliadas, [10, 30, 60]],
    ['💯', 'Nota máxima', n => `Dá nota 10 a ${nSeries(n)}`, dez, [1, 5, 15]],
    ['🧭', 'Explorador', n => `Termina séries de ${n} géneros diferentes`, generos, [5, 10, 15]],
    ['🏠', 'Fiel à casa', n => `Termina ${nSeries(n)} na mesma plataforma`, maiorPlat, [10, 25, 50]],
    ['📅', 'Mês em cheio', n => `Termina ${nSeries(n)} no mesmo mês`, melhorMes, [2, 3, 5]],
    ['🔁', 'Fã de sequelas', n => `Termina ${nSeries(n)} com 2 ou mais temporadas`, sequelas, [3, 10, 20]],
    ['🏔', 'Resistência', n => `Termina uma série com ${n} episódios`, longa, [50, 100, 300]],
    ['🎞', 'Cinéfilo', n => `Termina ${n} filmes`, filmes, [3, 10, 25]],
    ['⚡', 'Curto e grosso', n => `Termina ${n} mini-séries`, mini, [5, 15, 30]],
    ['🚫', 'Desistente', n => `Larga ${nSeries(n)}`, larg.length, [1, 5, 10]],
    ['🧹', 'Arrumado', () => 'Não ter nenhuma série em curso', arrumado ? 1 : 0, [1], true],
  ].map(([icone, nome, objetivo, valor, niveis, simNao]) => {
    const feitos = niveis.filter(n => valor >= n).length, completa = feitos === niveis.length;
    const proximo = completa ? niveis[niveis.length - 1] : niveis[feitos];
    const nivel = niveis.length === 1 ? (completa ? 'completa' : '') : ['', 'bronze', 'prata', 'ouro'][feitos];
    return { icone, nome, objetivo, valor, niveis, simNao, feitos, completa, proximo, nivel };
  });
}
export function abrirConquistas() {
  const lista = calcularConquistas();
  const medalhas = lista.reduce((a, c) => a + c.feitos, 0), total = lista.reduce((a, c) => a + c.niveis.length, 0);
  let h = `<div class="caixa destaque-caixa centro"><div class="ano-num">${medalhas}<small>/${total}</small></div><span class="suave">medalhas desbloqueadas</span>
    <div class="barra-f" style="margin-top:10px"><i style="width:${Math.round(medalhas * 100 / total)}%"></i></div></div><div class="conquistas">`;
  for (const c of lista) {
    const prog = c.simNao ? (c.completa ? 'Feito!' : 'Ainda não') : c.completa ? `${c.valor.toLocaleString(PT)} · tudo desbloqueado` : `${c.valor.toLocaleString(PT)} / ${c.proximo.toLocaleString(PT)}`;
    const frac = c.completa ? 1 : Math.min(1, c.valor / c.proximo);
    h += `<div class="conq ${c.nivel || 'nada'}"><div class="conq-ic">${c.icone}</div><div class="conq-tx"><b>${esc(c.nome)}</b>${c.nivel ? `<span class="conq-nivel">${c.nivel}</span>` : ''}
      <div class="suave">${esc(c.objetivo(c.proximo))}</div><div class="barra-f"><i style="width:${Math.round(frac * 100)}%"></i></div><small class="suave">${esc(prog)}</small></div></div>`;
  }
  abrirPagina('Conquistas', h + '</div>');
}

// ── Diário (histórico) ─────────────────────────────────────────────
function lerEpH(t) { if (!t) return null; let m = String(t).trim().match(/^T(\d+)\s*E(\d+)$/i); if (m) return [+m[1], +m[2]]; m = String(t).trim().match(/^(\d+)$/); return m ? [0, +m[1]] : null; }
function vistosEm(r) {
  if (r.estado_antes == null && r.episodio_antes == null) return 0;
  const a = lerEpH(r.episodio_antes), d = lerEpH(r.episodio);
  if (!d) return 0;
  if (!a) return r.estado_antes === 'Quero ver' ? d[1] : 0;
  if (d[0] === a[0]) return Math.max(0, d[1] - a[1]);
  return d[0] > a[0] ? d[1] : 0;
}
function descrever(r, v) {
  if (r.estado_antes == null && r.episodio_antes == null) return [`Adicionaste à lista (${r.estado})`, 'novo'];
  if (r.estado !== r.estado_antes) {
    if (r.estado === 'Terminada') return ['Terminaste 🎉', 'fim'];
    if (r.estado === 'Largada') return ['Largaste', 'largada'];
    if (r.estado === 'Em curso' && r.estado_antes === 'Quero ver') return ['Começaste a ver', 'comeco'];
    if (r.estado === 'Em curso' && r.estado_antes === 'Terminada') return ['Voltou: nova temporada', 'comeco'];
    if (r.estado === 'Em curso') return ['Voltaste a ver', 'comeco'];
    if (r.estado === 'Quero ver') return ['Passou para Quero ver', 'novo'];
    return null;
  }
  if (v > 0) return [`${r.episodio_antes ? r.episodio_antes + ' → ' : ''}${r.episodio}  (+${v})`, 'ep'];
  return null;
}
export async function abrirDiario() {
  abrirPagina('Diário', '<p class="suave centro">A carregar…</p>');
  let regs;
  try {
    const desde = new Date(Date.now() - 90 * 864e5).toISOString();
    regs = await supa(`historico?select=nome,episodio_antes,episodio,estado_antes,estado,criado_em&criado_em=gte.${desde}&order=criado_em.desc&limit=5000`);
  } catch (e) { $('pagCorpo').innerHTML = '<p class="suave centro">Não consegui carregar o histórico.</p>'; return; }
  const diaDe = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const hoje = diaDe(new Date());
  const lista = regs.map(r => { const q = new Date(r.criado_em); return { r, v: vistosEm(r), q, dia: diaDe(q) }; }).filter(x => !isNaN(x.q));
  const soma = dias => lista.filter(x => (hoje - x.dia) / 864e5 < dias).reduce((a, x) => a + x.v, 0);
  const ritmo = soma(28) / 4;
  const diasCom = new Set(lista.filter(x => x.v > 0).map(x => +x.dia));
  let seguidos = 0, d = diasCom.has(+hoje) ? new Date(hoje) : new Date(+hoje - 864e5);
  while (diasCom.has(+diaDe(d))) { seguidos++; d = new Date(+d - 864e5); }
  const porDiaSemana = new Map();
  lista.filter(x => x.v > 0).forEach(x => porDiaSemana.set(x.dia.getDay(), (porDiaSemana.get(x.dia.getDay()) || 0) + x.v));
  const diaPref = [...porDiaSemana].sort((a, b) => b[1] - a[1])[0];

  let h = `<div class="tiles">${tile('Esta semana', nEps(soma(7)))}${tile('Últimos 30 dias', nEps(soma(30)))}${tile('O teu ritmo', ritmo > 0 ? `${numero(ritmo)} por semana` : '—')}${tile('Dias seguidos', seguidos > 0 ? `${seguidos} ${seguidos === 1 ? 'dia' : 'dias'} 🔥` : '—')}
    ${diaPref ? tile('Dia em que vês mais', maiuscula(new Date(2024, 0, 7 + diaPref[0]).toLocaleDateString(PT, { weekday: 'long' }))) : ''}</div>`;

  // previsões: quando apanhas as séries com episódios por ver
  const prev = series.map(s => [s, porVer(s)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(([s, pv]) => {
    const v = lista.filter(x => (hoje - x.dia) / 864e5 < 28 && x.r.nome.toLowerCase() === s.nome.toLowerCase()).reduce((a, x) => a + x.v, 0);
    const ps = v / 4;
    if (ps <= 0) return [s, `${pv} por ver · sem ritmo nas últimas 4 semanas`];
    const sem = Math.ceil(pv / ps);
    return [s, `${pv} por ver · a ${numero(ps)}/semana apanhas ` + (sem <= 1 ? 'esta semana' : `em ~${sem} semanas (por volta de ${new Date(+hoje + sem * 7 * 864e5).toLocaleDateString(PT, { day: 'numeric', month: 'long' })})`)];
  });
  if (prev.length) h += tituloSec('Quando apanhas') + `<div class="caixa">${prev.map(([s, t]) => `<div class="linha-lista" data-id="${s.id}"><span><b>${esc(s.nome)}</b><br><span class="suave">${esc(t)}</span></span></div>`).join('')}</div>`;

  // dia a dia
  const dias = new Map();
  for (const x of lista) { const desc = descrever(x.r, x.v); if (!desc) continue; const k = +x.dia; if (!dias.has(k)) dias.set(k, []); dias.get(k).push([x, desc]); }
  if (!dias.size) h += '<p class="suave centro">Ainda não há nada nos últimos 90 dias.</p>';
  for (const [k, itens] of [...dias].sort((a, b) => b[0] - a[0])) {
    const dia = new Date(k), diff = Math.round((hoje - dia) / 864e5);
    const nome = diff === 0 ? 'Hoje' : diff === 1 ? 'Ontem' : diff < 7 ? maiuscula(dia.toLocaleDateString(PT, { weekday: 'long' })) : dia.toLocaleDateString(PT, { day: 'numeric', month: 'long' });
    const total = itens.reduce((a, [x]) => a + x.v, 0);
    h += `<div class="cal-dia">${esc(nome)}${total ? ` <span class="suave">· ${nEps(total)}</span>` : ''}</div>`;
    h += itens.sort((a, b) => b[0].q - a[0].q).map(([x, [txt, tipo]]) => `<div class="diario-item ${tipo}"><span><b>${esc(x.r.nome)}</b><br><span class="suave">${esc(txt)}</span></span><small class="suave">${x.q.toLocaleTimeString(PT, { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('');
  }
  $('pagCorpo').innerHTML = h;
  $('pagCorpo').querySelectorAll('[data-id]').forEach(e => e.onclick = () => abrirDetalhes(+e.dataset.id));
}

// ── Calendário semanal (igual ao Android) ──────────────────────────
// Previsão com um episódio por semana a partir do próximo episódio guardado; os que já saíram e ainda não viste ficam «por ver».
const MAX_SEMANAS_CAL = 80, MAX_ATRAS_CAL = 12, MAX_EM_ATRASO = 30;
function epAtualNum(t) { const s = String(t || '').trim(); const m = s.match(/^T\d+E(\d+)$/i); const n = m ? m[1] : s; return /^\d+$/.test(n) ? +n : 0; }
function projetar(s, agora) {
  if (s.estado !== 'Em curso' || !(s.proximo_episodio_numero > 0) || !s.proximo_episodio_em) return [];
  const prox = s.proximo_episodio_numero, base = Date.parse(s.proximo_episodio_em);
  if (isNaN(base)) return [];
  const atual = epAtualNum(s.episodio);
  const m = String(s.episodio || '').match(/^T(\d+)E/i), nTemps = (s.episodios_temporadas || '').split(',').filter(x => x.trim()).length;
  const temporadaAntiga = m && nTemps > 1 && +m[1] < nTemps;   // ex.: vais na T1 e está a sair a T2
  const sabe = atual > 0 && !temporadaAntiga && prox - 1 - atual <= MAX_EM_ATRASO;
  const primeiro = sabe ? Math.max(atual + 1, prox - MAX_ATRAS_CAL, 1) : prox;
  let ultimo = prox + MAX_SEMANAS_CAL;
  if (s.total_episodios > 0) ultimo = Math.min(ultimo, s.total_episodios);
  const r = [];
  for (let e = primeiro; e <= ultimo; e++) {
    const q = base + 7 * 864e5 * (e - prox), saiu = q <= agora;
    r.push({ s, ep: e, quando: new Date(q), saiu, porVer: sabe && saiu });
  }
  return r;
}
const segunda = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const mesmoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
let semanaCal = null;
export function abrirCalendario(inicio) {
  const hoje = new Date(), agora = Date.now();
  semanaCal = inicio || segunda(hoje);
  const fim = new Date(semanaCal); fim.setDate(fim.getDate() + 7);
  const eps = series.flatMap(s => projetar(s, agora)).filter(x => x.quando >= semanaCal && x.quando < fim).sort((a, b) => a.quando - b.quando || a.s.nome.localeCompare(b.s.nome));
  const estaSemana = mesmoDia(semanaCal, segunda(hoje));
  const ultimoDia = new Date(fim); ultimoDia.setDate(ultimoDia.getDate() - 1);
  const fmt = d => d.toLocaleDateString(PT, { day: 'numeric', month: 'short' }).replace('.', '');
  const nSer = new Set(eps.map(x => x.s.id)).size;
  // por ver no total (todas as semanas)
  let pvEps = 0; const pvSeries = new Set();
  series.forEach(s => { const n = projetar(s, agora).filter(x => x.porVer).length; if (n) { pvEps += n; pvSeries.add(s.id); } });

  let h = `<div class="cal-nav"><button class="ib" id="calAntes" aria-label="Semana anterior">‹</button>
    <button class="cal-sem" id="calHoje"><b>${estaSemana ? 'Esta semana' : `${fmt(semanaCal)} – ${fmt(ultimoDia)}`}</b><span class="suave pequeno">${estaSemana ? `${fmt(semanaCal)} – ${fmt(ultimoDia)}` : 'toca para voltar a hoje'}</span></button>
    <button class="ib" id="calDepois" aria-label="Semana seguinte">›</button></div>
    <div class="tiles">${tile('Esta semana', `${eps.length} ${eps.length === 1 ? 'episódio' : 'episódios'} · ${nSeries(nSer)}`)}${tile('Por ver', pvEps ? `${pvEps} em ${nSeries(pvSeries.size)}` : 'Estás em dia ✓')}</div>`;
  // fita dos 7 dias
  h += '<div class="cal-dias">';
  for (let i = 0; i < 7; i++) {
    const d = new Date(semanaCal); d.setDate(d.getDate() + i);
    const doDia = eps.filter(x => mesmoDia(x.quando, d));
    h += `<button class="cal-d${mesmoDia(d, hoje) ? ' hoje' : ''}${doDia.length ? '' : ' vazio'}" data-dia="${i}"><span>${d.toLocaleDateString(PT, { weekday: 'short' }).replace('.', '').slice(0, 3)}</span><b>${d.getDate()}</b><i>${doDia.length ? '●'.repeat(Math.min(3, doDia.length)) : ''}</i></button>`;
  }
  h += '</div>';
  // dia a dia
  for (let i = 0; i < 7; i++) {
    const d = new Date(semanaCal); d.setDate(d.getDate() + i);
    const doDia = eps.filter(x => mesmoDia(x.quando, d));
    const eHoje = mesmoDia(d, hoje), passou = d < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    h += `<div class="cal-dia-t${passou ? ' passou' : ''}" id="calDia${i}"><span>${maiuscula(d.toLocaleDateString(PT, { weekday: 'long' }))} <span class="suave">${d.getDate()}/${d.getMonth() + 1}</span></span>${eHoje ? '<span class="cal-hoje">HOJE</span>' : ''}</div>`;
    if (!doDia.length) { h += '<div class="cal-vazio suave pequeno">Sem episódios</div>'; continue; }
    h += doDia.map(x => `<button class="cal-cartao${x.porVer ? ' por-ver' : ''}${x.saiu && !x.porVer ? ' saiu' : ''}" data-id="${x.s.id}">
      <span class="cal-capa" style="background-image:url('${esc(x.s.imagem_url || '')}')"></span>
      <span class="cal-tx"><b>${esc(x.s.nome)}</b><span class="dourado">Ep. ${x.ep}</span>${x.porVer ? '<span class="cal-pv">● Por ver</span>' : ''}</span>
      <span class="cal-hora">${x.quando.toLocaleTimeString(PT, { hour: '2-digit', minute: '2-digit' })}</span></button>`).join('');
  }
  h += `<p class="suave pequeno" style="margin-top:18px">Previsão com um episódio por semana, a partir do próximo episódio guardado pela app do PC. Horas de emissão do Japão, na tua hora. Os cartões com contorno verde já saíram e ainda não os viste.</p>`;
  abrirPagina('Calendário', h, c => {
    const mudar = dias => { const n = new Date(semanaCal); n.setDate(n.getDate() + dias); abrirCalendario(n); };
    c.querySelector('#calAntes').onclick = () => mudar(-7);
    c.querySelector('#calDepois').onclick = () => mudar(7);
    c.querySelector('#calHoje').onclick = () => abrirCalendario();
    c.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => { const alvo = c.querySelector('#calDia' + b.dataset.dia); $('pagina').scrollTo({ top: alvo.offsetTop - 70, behavior: 'smooth' }); });
    c.querySelectorAll('.cal-cartao').forEach(b => b.onclick = () => abrirDetalhes(+b.dataset.id));
    // abre no dia de hoje
    if (estaSemana && !inicio) { const alvo = c.querySelector('#calDia' + ((hoje.getDay() + 6) % 7)); if (alvo && alvo.offsetTop > 400) $('pagina').scrollTo(0, alvo.offsetTop - 70); }
  });
}

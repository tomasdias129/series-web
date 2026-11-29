// Descobrir (Para ti, Temporada, Não sei), Amigos, Importar do AniList e Definições — iguais à app Android.
import { series, esc, supa, aviso, lerSessao, carregar, abrirDetalhes, mudar, abrirLink, corresponde, norm, atualizarApp, VERSAO_APP, token, SUPABASE, ANON } from './app.js?v=1795911771';
import { abrirPagina, fecharPagina } from './ecras.js?v=1795911771';
import { perguntar, idsMal } from './anilist.js?v=1795911771';

const $ = id => document.getElementById(id);
const corpo = () => $('pagCorpo');
const nSeries = n => `${n} ${n === 1 ? 'série' : 'séries'}`;
const juntar = (sel, ev, f) => corpo().querySelectorAll(sel).forEach(e => e[ev] = () => f(e));

// ── AniList com cache de 6 horas (igual ao Android) ────────────────
async function perguntarGuardado(query, vars) {
  const k = 'al:' + query.length + ':' + JSON.stringify(vars);
  try { const c = JSON.parse(sessionStorage.getItem(k) || localStorage.getItem(k)); if (c && Date.now() - c.em < 6 * 36e5) return c.d; } catch (e) { }
  for (let t = 0; t < 3; t++) {
    try {
      const d = await perguntar(query, vars);
      try {
        // limpa as respostas antigas (mais de 6 horas) para não encher o iPhone
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const kk = localStorage.key(i);
          if (kk && kk.startsWith('al:')) { try { if (Date.now() - JSON.parse(localStorage.getItem(kk)).em > 6 * 36e5) localStorage.removeItem(kk); } catch (e) { localStorage.removeItem(kk); } }
        }
        localStorage.setItem(k, JSON.stringify({ em: Date.now(), d }));
      } catch (e) { }
      return d;
    } catch (e) { await new Promise(r => setTimeout(r, 1500 * (t + 1))); }
  }
  return null;
}
const CAMPOS = 'id idMal title{romaji english} coverImage{large} genres averageScore episodes format seasonYear description(asHtml:false) siteUrl externalLinks{site}';
const normJ = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function tenhoFn() {
  const mal = new Set(series.flatMap(idsMal)), nomes = new Set(series.flatMap(s => [s.nome, s.nome_pesquisa]).map(normJ).filter(Boolean));
  return m => (m.idMal && mal.has(m.idMal)) || [m.title && m.title.english, m.title && m.title.romaji].some(t => t && nomes.has(normJ(t)));
}
function resumo(t) {
  if (!t) return '';
  let l = t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const f = l.toLowerCase().indexOf('(source'); if (f > 0) l = l.slice(0, f).trim();
  return l.length > 320 ? l.slice(0, 320).trimEnd() + '…' : l;
}
function sugestao(m, porque, sequela, tenho) {
  const ing = m.title && m.title.english, rom = (m.title && m.title.romaji) || '', nome = ing || rom;
  const sites = (m.externalLinks || []).map(x => x.site), d = m.startDate || {};
  return {
    chave: m.id, nome, original: rom !== nome ? rom : '', img: (m.coverImage && m.coverImage.large) || '', generos: (m.genres || []).join(', '),
    nota: m.averageScore || 0, eps: m.episodes || 0, formato: m.format || '', ano: m.seasonYear || 0,
    data: d.month ? (d.day ? `${String(d.day).padStart(2, '0')}/${String(d.month).padStart(2, '0')}` : `${String(d.month).padStart(2, '0')}/${d.year}`) : '',
    sinopse: resumo(m.description), url: m.siteUrl || '', malId: m.idMal || null,
    plataforma: sites.includes('Crunchyroll') ? 'CrunchyRoll' : sites.includes('Netflix') ? 'Netflix' : '',
    porque, sequela: !!sequela, tenho: tenho(m)
  };
}
// juntar uma sugestão ao «Quero ver»
export async function juntarAoQueroVer(s) {
  await supa('series', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
    nome: s.nome, estado: 'Quero ver', episodio: '', avaliacao: '', plataforma: s.plataforma || '', user_id: lerSessao().user_id,
    mal_id: s.malId ? String(s.malId) : null, imagem_url: s.img || null, sinopse: s.sinopse || null, generos: s.generos || null,
    total_episodios: s.eps || null, mini_serie: s.formato === 'MOVIE' ? 'Filme' : s.eps && s.eps <= 12 ? 'Sim' : s.eps ? 'Não' : null
  }) });
}

// ── Descobrir ──────────────────────────────────────────────────────
let abaDesc = 'ti', proxima = false, filtroG = '', soSeq = false, esconder = false;
const resultados = {};
const adicionadas = new Set();

async function paraTi() {
  const tenho = tenhoFn();
  let base = series.filter(s => idsMal(s).length && (parseInt(s.avaliacao) || 0) >= 8).sort((a, b) => (parseInt(b.avaliacao) || 0) - (parseInt(a.avaliacao) || 0));
  if (base.length < 5) base = base.concat(series.filter(s => idsMal(s).length && s.estado === 'Terminada' && !base.includes(s)));
  base = base.slice(0, 25);
  if (!base.length) return { titulo: 'Para ti', itens: [], aviso: 'Dá notas às séries que terminaste (8 ou mais) para eu saber do que gostas.' };
  const contaG = new Map();
  base.flatMap(s => (s.generos || '').split(',').map(g => g.trim().toLowerCase()).filter(Boolean)).forEach(g => contaG.set(g, (contaG.get(g) || 0) + 1));
  const favoritos = new Set([...contaG].sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]));
  const nomePorMal = new Map();
  base.forEach(s => idsMal(s).forEach(id => { if (!nomePorMal.has(id)) nomePorMal.set(id, s.nome); }));
  const ids = [...new Set(base.map(s => idsMal(s)[0]))];
  const origens = [];
  for (let i = 0; i < ids.length; i += 5) {
    const d = await perguntarGuardado(`query($ids:[Int]){Page(perPage:10){media(idMal_in:$ids,type:ANIME){idMal recommendations(sort:RATING_DESC,perPage:6){nodes{rating mediaRecommendation{${CAMPOS}}}}}}}`, { ids: ids.slice(i, i + 5) });
    if (d) origens.push(...d.Page.media);
  }
  if (!origens.length) return { titulo: 'Para ti', itens: [], aviso: 'Não consegui falar com o AniList. Tenta outra vez daqui a pouco.' };
  const cand = new Map();
  for (const o of origens) {
    const nomeO = nomePorMal.get(o.idMal) || '';
    for (const no of (o.recommendations && o.recommendations.nodes) || []) {
      const rec = no.mediaRecommendation;
      if (!rec || !rec.id || tenho(rec)) continue;
      const c = cand.get(rec.id) || { m: rec, pontos: 0, porque: [] };
      c.pontos += 1 + Math.min(300, Math.max(0, no.rating || 0)) / 100;
      if (nomeO && !c.porque.includes(nomeO)) c.porque.push(nomeO);
      cand.set(rec.id, c);
    }
  }
  const pont = c => c.pontos + (c.m.genres || []).filter(g => favoritos.has(g.toLowerCase())).length * 0.4 + (c.m.averageScore || 60) / 100;
  const itens = [...cand.values()].sort((a, b) => pont(b) - pont(a)).slice(0, 36).map(c => {
    const p = c.porque;
    const porque = !p.length ? '' : p.length === 1 ? `Porque gostaste de ${p[0]}` : p.length === 2 ? `Porque gostaste de ${p[0]} e ${p[1]}` : `Porque gostaste de ${p[0]}, ${p[1]} e mais ${p.length - 2}`;
    return sugestao(c.m, porque, false, tenho);
  });
  return { titulo: 'Para ti', itens, aviso: itens.length ? '' : 'Já tens todas as recomendações na lista! 😄' };
}

async function temporada(prox) {
  const tenho = tenhoFn(), meusMal = new Set(series.flatMap(idsMal));
  const d = new Date(); if (prox) d.setMonth(d.getMonth() + 3);
  const m = d.getMonth() + 1;
  const [est, ano] = m === 12 ? ['WINTER', d.getFullYear() + 1] : m <= 2 ? ['WINTER', d.getFullYear()] : m <= 5 ? ['SPRING', d.getFullYear()] : m <= 8 ? ['SUMMER', d.getFullYear()] : ['FALL', d.getFullYear()];
  const titulo = { WINTER: 'Inverno', SPRING: 'Primavera', SUMMER: 'Verão', FALL: 'Outono' }[est] + ' ' + ano;
  const todos = [];
  for (let p = 1; p <= 6; p++) {
    const r = await perguntarGuardado(`query($season:MediaSeason,$year:Int,$page:Int){Page(page:$page,perPage:25){pageInfo{hasNextPage} media(season:$season,seasonYear:$year,type:ANIME,isAdult:false,sort:POPULARITY_DESC){${CAMPOS} startDate{year month day} relations{edges{relationType node{idMal type}}}}}}`, { season: est, year: ano, page: p });
    if (!r) break;
    todos.push(...r.Page.media);
    if (!r.Page.pageInfo.hasNextPage) break;
  }
  if (!todos.length) return { titulo, itens: [], aviso: 'Não consegui falar com o AniList. Tenta outra vez daqui a pouco.' };
  const itens = todos.filter(x => ['TV', 'TV_SHORT', 'ONA', 'MOVIE'].includes(x.format)).map(x => sugestao(x, '',
    ((x.relations && x.relations.edges) || []).some(e => ['PREQUEL', 'PARENT'].includes(e.relationType) && e.node && meusMal.has(e.node.idMal)), tenho));
  return { titulo, itens, aviso: '' };
}

function cartaoSug(s, i) {
  const tem = s.tenho || adicionadas.has(s.chave);
  const meta = [s.nota ? `★ ${s.nota}%` : '', s.formato === 'MOVIE' ? 'Filme' : s.formato === 'TV_SHORT' ? 'Curta' : s.formato, s.eps ? `${s.eps} eps` : '', s.data ? `estreia ${s.data}` : s.ano || ''].filter(Boolean).join(' · ');
  return `<div class="sug"><span class="sug-img" data-url="${esc(s.url)}" style="background-image:url('${esc(s.img)}')"></span><div class="sug-tx">
    <b>${esc(s.nome)}</b>${s.sequela ? '<span class="etq-seq">Continuação de uma série tua</span>' : ''}<span class="suave pequeno">${esc(meta)}</span>
    ${s.porque ? `<span class="dourado pequeno">${esc(s.porque)}</span>` : ''}${s.generos ? `<span class="suave pequeno">${esc(s.generos)}</span>` : ''}
    ${s.sinopse ? `<span class="sug-sin">${esc(s.sinopse)}</span>` : ''}
    <button class="${tem ? 'b-tenho' : 'b-juntar'}" data-i="${i}"${tem ? ' disabled' : ''}>${tem ? 'Na tua lista ✓' : '＋ Quero ver'}</button></div></div>`;
}

export function abrirDescobrir() {
  abrirPagina('Descobrir', '', () => desenharDescobrir());
}
async function desenharDescobrir() {
  const abas = `<div class="abas-pag">${[['ti', 'Para ti'], ['temp', 'Temporada'], ['nao', 'Não sei']].map(([k, t]) => `<button class="aba${abaDesc === k ? ' on' : ''}" data-ab="${k}">${t}</button>`).join('')}</div>`;
  if (abaDesc === 'nao') { corpo().innerHTML = abas; roleta(); ligarAbas(); return; }
  const chave = abaDesc === 'ti' ? 'ti' : (proxima ? 'prox' : 'esta');
  let cab = abaDesc === 'ti' ? '<p class="suave pequeno">Recomendações do AniList a partir das séries a que deste nota alta.</p>' : '';
  const r = resultados[chave];
  if (abaDesc === 'temp') {
    cab += `<div class="pilulas">${[['esta', !proxima ? (r ? r.titulo : 'Esta temporada') : 'Esta temporada'], ['prox', proxima ? (r ? r.titulo : 'Próxima') : 'Próxima']].map(([k, t]) => `<button class="pil${(k === 'prox') === proxima ? ' on' : ''}" data-t="${k}">${esc(t)}</button>`).join('')}
      <button class="pil${soSeq ? ' on' : ''}" id="fSeq">Só sequelas</button><button class="pil${esconder ? ' on' : ''}" id="fEsc">Esconder as que tenho</button></div>`;
    if (r && r.itens.length) {
      const gs = [...new Set(r.itens.flatMap(s => s.generos.split(',').map(g => g.trim()).filter(Boolean)))].sort();
      cab += `<div class="pilulas"><button class="pil${!filtroG ? ' on' : ''}" data-g="">Todos</button>${gs.map(g => `<button class="pil${filtroG === g ? ' on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div>`;
    }
  }
  if (!r) {
    corpo().innerHTML = abas + cab + '<div class="carrega"><span class="roda"></span></div>';
    ligarAbas();
    resultados[chave] = await (abaDesc === 'ti' ? paraTi() : temporada(proxima));
    if (!$('pagina').hidden && $('pagTitulo').textContent === 'Descobrir') desenharDescobrir();
    return;
  }
  let itens = r.itens;
  if (abaDesc === 'temp') itens = itens.filter(s => (!filtroG || s.generos.split(',').map(g => g.trim()).includes(filtroG)) && (!soSeq || s.sequela) && (!esconder || !s.tenho));
  const lista = itens.length ? itens.map(cartaoSug).join('') : `<div class="caixa">${esc(r.itens.length ? 'Nenhuma série com estes filtros.' : r.aviso)}</div>`;
  corpo().innerHTML = abas + cab + `<div class="sugs">${lista}</div>`;
  ligarAbas();
  juntar('[data-t]', 'onclick', b => { proxima = b.dataset.t === 'prox'; filtroG = ''; desenharDescobrir(); });
  juntar('[data-g]', 'onclick', b => { filtroG = b.dataset.g; desenharDescobrir(); });
  if ($('fSeq')) $('fSeq').onclick = () => { soSeq = !soSeq; desenharDescobrir(); };
  if ($('fEsc')) $('fEsc').onclick = () => { esconder = !esconder; desenharDescobrir(); };
  juntar('.sug-img', 'onclick', e => { if (e.dataset.url) abrirLink(e.dataset.url); });
  juntar('[data-i]', 'onclick', async b => {
    const s = itens[+b.dataset.i];
    b.disabled = true; b.textContent = 'A juntar…';
    try { await juntarAoQueroVer(s); adicionadas.add(s.chave); b.className = 'b-tenho'; b.textContent = 'Na tua lista ✓'; aviso(`✓ «${s.nome}» está no Quero ver`); carregar(); }
    catch (e) { b.disabled = false; b.textContent = '＋ Quero ver'; aviso('Não consegui juntar.'); }
  });
}
function ligarAbas() { juntar('[data-ab]', 'onclick', b => { abaDesc = b.dataset.ab; desenharDescobrir(); }); }

// «Não sei o que ver»: roleta das séries em «Quero ver»
const TEMPOS = [['qualquer', 'Sem pressa'], ['ep', 'Um episódio'], ['tarde', 'Uma tarde'], ['fds', 'Um fim de semana']];
const HUMORES = [['', 'Qualquer coisa'], ['Action', 'Ação'], ['Comedy', 'Comédia'], ['Romance', 'Romance'], ['Drama', 'Drama'], ['Fantasy', 'Fantasia'], ['curto', 'Algo curto']];
let tempoR = 'qualquer', humorR = '';
function roleta() {
  const quero = series.filter(s => s.estado === 'Quero ver');
  const zona = document.createElement('div');
  zona.innerHTML = `<div class="sub-tit">Quanto tempo tens?</div><div class="pilulas">${TEMPOS.map(([v, t]) => `<button class="pil${tempoR === v ? ' on' : ''}" data-tempo="${v}">${t}</button>`).join('')}</div>
    <div class="sub-tit">O que te apetece?</div><div class="pilulas">${HUMORES.map(([v, t]) => `<button class="pil${humorR === v ? ' on' : ''}" data-humor="${v}">${t}</button>`).join('')}</div>
    <button class="prim" id="rGirar" style="width:100%;margin-top:16px">🎲 Escolhe por mim</button><div id="rRes"></div>`;
  corpo().appendChild(zona);
  juntar('[data-tempo]', 'onclick', b => { tempoR = b.dataset.tempo; desenharDescobrir(); });
  juntar('[data-humor]', 'onclick', b => { humorR = b.dataset.humor; desenharDescobrir(); });
  const candidatas = () => quero.filter(s => {
    const tot = s.total_episodios || 0, filme = s.mini_serie === 'Filme', curta = filme || s.mini_serie === 'Sim' || (tot >= 1 && tot <= 13);
    if (tempoR === 'tarde' && !(filme || (tot >= 1 && tot <= 6))) return false;
    if (tempoR === 'fds' && !(filme || (tot >= 1 && tot <= 26))) return false;
    if (humorR === 'curto') return curta;
    if (humorR) return (s.generos || '').split(',').map(g => g.trim()).includes(humorR);
    return true;
  });
  const girar = () => {
    const lista = candidatas(), res = $('rRes');
    if (!lista.length) { res.innerHTML = `<div class="caixa centro">${quero.length ? 'Nenhuma série da tua lista Quero ver encaixa. Experimenta outras respostas.' : 'A tua lista Quero ver está vazia. Junta séries no Para ti ou na Temporada!'}</div>`; return; }
    $('rGirar').disabled = true;
    let espera = 50, n = 0;
    const passo = () => {
      if (n++ < 18) { res.innerHTML = `<div class="caixa centro roleta"><b class="grande">${esc(lista[Math.floor(Math.random() * lista.length)].nome)}</b></div>`; espera *= 1.13; setTimeout(passo, espera); return; }
      const e = lista[Math.floor(Math.random() * lista.length)];
      $('rGirar').disabled = false;
      const meta = [e.mini_serie === 'Filme' ? 'Filme' : e.total_episodios ? `${e.total_episodios} episódios` : '', e.generos || '', e.plataforma || ''].filter(Boolean).join(' · ');
      res.innerHTML = `<div class="caixa centro roleta escolhida">${e.imagem_url ? `<span class="rol-capa" style="background-image:url('${esc(e.imagem_url)}')"></span>` : ''}<b class="grande">🎉 ${esc(e.nome)}</b>${meta ? `<span class="suave pequeno">${esc(meta)}</span>` : ''}
        <div class="acoes" style="justify-content:center"><button class="a-verde" id="rComecar">Começar a ver</button><button class="a-sec" id="rOutra">Outra</button></div></div>`;
      $('rComecar').onclick = () => { mudar(e, { estado: 'Em curso' }); $('rComecar').textContent = 'Está em curso ✓'; $('rComecar').disabled = true; };
      $('rOutra').onclick = girar;
    };
    passo();
  };
  $('rGirar').onclick = girar;
}

// ── Amigos ─────────────────────────────────────────────────────────
const rpc = (f, p = {}) => supa('rpc/' + f, { method: 'POST', body: JSON.stringify(p) });
const tenhoNome = nome => series.some(s => normJ(s.nome) === normJ(nome));
function quando(t) {
  const d = new Date(t); if (isNaN(d)) return '';
  const hoje = new Date(); const dias = Math.round((new Date(hoje.toDateString()) - new Date(d.toDateString())) / 864e5);
  return dias === 0 ? 'hoje ' + d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : dias === 1 ? 'ontem' : d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
}
function vistosH(r) {
  const ler = t => { if (!t) return null; let m = String(t).match(/^T(\d+)\s*E(\d+)$/i); if (m) return [+m[1], +m[2]]; m = String(t).match(/^(\d+)$/); return m ? [0, +m[1]] : null; };
  if (r.estado_antes == null && r.episodio_antes == null) return 0;
  const a = ler(r.episodio_antes), d = ler(r.episodio); if (!d) return 0;
  if (!a) return r.estado_antes === 'Quero ver' ? d[1] : 0;
  return d[0] === a[0] ? Math.max(0, d[1] - a[1]) : d[0] > a[0] ? d[1] : 0;
}
let abaAmigos = 'amigos';
export function abrirAmigos() { abrirPagina('Amigos', '', () => desenharAmigos()); }
async function desenharAmigos() {
  const abas = `<div class="abas-pag">${[['amigos', 'Amigos'], ['ativ', 'Atividade'], ['recs', 'Recomendações']].map(([k, t]) => `<button class="aba${abaAmigos === k ? ' on' : ''}" data-am="${k}">${t}</button>`).join('')}</div>`;
  corpo().innerHTML = abas + '<div class="carrega"><span class="roda"></span></div>';
  const ligar = () => juntar('[data-am]', 'onclick', b => { abaAmigos = b.dataset.am; desenharAmigos(); });
  ligar();
  try {
    if (abaAmigos === 'amigos') {
      const [perfil, amigos] = await Promise.all([rpc('meu_perfil_amigos'), rpc('os_meus_amigos')]);
      const p = (perfil || [])[0] || {};
      const ord = { recebido: 0, amigo: 1, enviado: 2 };
      const lista = (amigos || []).map(a => ({ id: a.amigo, nome: a.nome, estado: a.estado })).sort((a, b) => ord[a.estado] - ord[b.estado] || String(a.nome).localeCompare(b.nome));
      corpo().innerHTML = abas + `<div class="caixa"><span class="suave pequeno">O teu código de amigo</span><div class="codigo">${esc(p.codigo || '······')}</div>
          <button class="a-sec pequeno-b" id="aCopiar">Copiar</button> <span class="suave pequeno">Manda-o a quem quiseres adicionar.</span></div>
        <div class="caixa"><span class="suave pequeno">O teu nome (é o que os amigos veem)</span><div class="linha-in"><input type="text" id="aNome" value="${esc(p.nome || '')}" maxlength="40"><button class="a-verde pequeno-b" id="aGuardar">Guardar</button></div>
          ${p.nome ? '' : '<p class="suave pequeno">Escolhe o teu nome antes de adicionar amigos: é o que eles veem no teu pedido.</p>'}</div>
        <div class="caixa"><span class="suave pequeno">Adicionar amigo</span><div class="linha-in"><input type="text" id="aCodigo" placeholder="Código (ex: K7M2QX)" autocapitalize="characters"><button class="a-verde pequeno-b" id="aEnviar"${p.nome ? '' : ' disabled'}>Enviar</button></div></div>
        <div class="sub-tit">Os teus amigos</div>` + (lista.length ? lista.map(a => `<div class="amigo"${a.estado === 'amigo' ? ` data-ver="${a.id}"` : ''}><span class="av">${esc((a.nome || '?')[0].toUpperCase())}</span>
          <span class="am-tx"><b>${esc(a.nome || 'Amigo')}</b><span class="suave pequeno">${a.estado === 'amigo' ? 'Toca para ver a lista' : a.estado === 'recebido' ? 'Quer ser teu amigo' : 'Pedido enviado'}</span></span>
          ${a.estado === 'recebido' ? `<button class="a-verde pequeno-b" data-aceitar="${a.id}">Aceitar</button><button class="a-sec pequeno-b" data-recusar="${a.id}">Recusar</button>` : `<button class="a-sec pequeno-b" data-remover="${a.id}" data-nome="${esc(a.nome || '')}" data-est="${a.estado}">${a.estado === 'amigo' ? 'Remover' : 'Cancelar'}</button>`}</div>`).join('')
          : '<p class="suave">Ainda não tens amigos aqui. Partilha o teu código!</p>');
      ligar();
      $('aCopiar').onclick = async () => { try { await navigator.clipboard.writeText(p.codigo || ''); aviso('Copiado ✓'); } catch (e) { aviso(p.codigo || ''); } };
      $('aGuardar').onclick = async () => { const n = $('aNome').value.trim(); if (!n) return aviso('Escreve um nome primeiro.'); try { await rpc('definir_nome_publico', { novo_nome: n }); aviso('Nome guardado ✓'); desenharAmigos(); } catch (e) { aviso('Não consegui guardar.'); } };
      $('aEnviar').onclick = async () => {
        const c = $('aCodigo').value.trim().toUpperCase(); if (!c) return;
        let r; try { r = String(await rpc('pedir_amizade', { codigo: c })).replace(/"/g, '').trim(); } catch (e) { r = ''; }
        aviso({ pedido: 'Pedido enviado! Quando aceitar, aparece na tua lista.', aceite: 'Já te tinha pedido amizade: agora são amigos! 🎉', ja_amigos: 'Já são amigos.', ja_pedido: 'Já enviaste um pedido a esta pessoa.', nao_existe: 'Não encontrei ninguém com esse código.', eu: 'Esse é o teu código 😄' }[r] || 'Não consegui enviar o pedido. Tenta outra vez.', 4000);
        desenharAmigos();
      };
      juntar('[data-aceitar]', 'onclick', async b => { await rpc('responder_amizade', { outro: b.dataset.aceitar, aceitar: true }).catch(() => { }); desenharAmigos(); });
      juntar('[data-recusar]', 'onclick', async b => { await rpc('responder_amizade', { outro: b.dataset.recusar, aceitar: false }).catch(() => { }); desenharAmigos(); });
      corpo().querySelectorAll('[data-remover]').forEach(b => b.onclick = async ev => {
        ev.stopPropagation();
        if (!confirm(b.dataset.est === 'amigo' ? `Remover ${b.dataset.nome} dos amigos?` : 'Cancelar o pedido?')) return;
        const eu = lerSessao().user_id, o = b.dataset.remover;
        try { await supa(`amizades?or=(and(de.eq.${eu},para.eq.${o}),and(de.eq.${o},para.eq.${eu}))`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); } catch (e) { aviso('Não consegui.'); }
        desenharAmigos();
      });
      juntar('[data-ver]', 'onclick', e => { const a = lista.find(x => x.id === e.dataset.ver); if (a) abrirAmigo(a); });
    } else if (abaAmigos === 'ativ') {
      const ativ = (await rpc('atividade_dos_amigos', { dias: 14 })) || [];
      const itens = ativ.map(a => {
        const r = { nome: a.serie, episodio_antes: a.episodio_antes || null, episodio: a.episodio || null, estado_antes: a.estado_antes || null, estado: a.estado || null };
        const nota = parseInt(a.avaliacao), v = vistosH(r);
        let t = null;
        if (r.estado_antes == null && r.episodio_antes == null) t = r.estado === 'Quero ver' ? `quer ver ${r.nome}` : `adicionou ${r.nome} (${r.estado})`;
        else if (r.estado !== r.estado_antes) t = { Terminada: nota ? `acabou ${r.nome} e deu ${nota} ⭐` : `acabou ${r.nome} 🎉`, Largada: `largou ${r.nome}`, 'Em curso': `começou a ver ${r.nome}`, 'Quero ver': `quer ver ${r.nome}` }[r.estado] || null;
        else if (v > 0) t = `viu ${v === 1 ? '1 episódio' : v + ' episódios'} de ${r.nome}`;
        return t ? `<div class="amigo"><span class="ativ-capa" style="background-image:url('${esc(a.imagem_url || '')}')"></span><span class="am-tx"><span><b>${esc(a.nome_amigo || 'Um amigo')}</b> ${esc(t)}</span><span class="suave pequeno">${esc(quando(a.criado_em))}</span></span></div>` : '';
      }).filter(Boolean);
      corpo().innerHTML = abas + (itens.join('') || '<p class="suave">Nada nos últimos 14 dias. Quando os teus amigos virem episódios ou acabarem séries, aparece aqui.</p>');
      ligar();
    } else {
      const recs = (await rpc('recomendacoes_recebidas')) || [];
      corpo().innerHTML = abas + (recs.length ? recs.map(r => {
        const tem = tenhoNome(r.nome);
        return `<div class="caixa"><b>${esc(r.nome_amigo)} recomendou-te ${esc(r.nome)}</b> <span class="suave pequeno">· ${esc(quando(r.criado_em))}</span>${r.mensagem ? `<p class="suave pequeno">«${esc(r.mensagem)}»</p>` : ''}
          <div class="acoes"><button class="${tem ? 'a-sec' : 'a-verde'} pequeno-b" data-rq="${r.id}"${tem ? ' disabled' : ''}>${tem ? 'Na tua lista ✓' : '＋ Quero ver'}</button><button class="a-sec pequeno-b" data-rd="${r.id}">Dispensar</button></div></div>`;
      }).join('') : '<p class="suave">Ainda ninguém te recomendou séries. Quando um amigo o fizer, aparece aqui.</p>');
      ligar();
      juntar('[data-rq]', 'onclick', async b => {
        const r = recs.find(x => String(x.id) === b.dataset.rq);
        try {
          await supa('series', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nome: r.nome, estado: 'Quero ver', episodio: '', avaliacao: '', plataforma: '', mal_id: r.mal_id || null, user_id: lerSessao().user_id }) });
          supa(`recomendacoes?id=eq.${r.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: '{"vista":true}' }).catch(() => { });
          aviso(`✓ «${r.nome}» está no Quero ver (o PC vai buscar o poster)`); await carregar(); desenharAmigos();
        } catch (e) { aviso('Não consegui juntar.'); }
      });
      juntar('[data-rd]', 'onclick', async b => { await supa(`recomendacoes?id=eq.${b.dataset.rd}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }).catch(() => { }); desenharAmigos(); });
    }
  } catch (e) {
    corpo().innerHTML = abas + '<p class="suave centro">Não consegui carregar. Vê a ligação.</p>'; ligar();
  }
}
async function abrirAmigo(a) {
  abrirPagina(a.nome || 'Amigo', '<div class="carrega"><span class="roda"></span></div>');
  let lista = [];
  try { lista = (await rpc('series_do_amigo', { amigo: a.id })) || []; } catch (e) { corpo().innerHTML = '<p class="suave centro">Não consegui carregar.</p>'; return; }
  const comum = lista.filter(s => tenhoNome(s.nome)).length;
  let h = `<p class="suave pequeno">${nSeries(lista.length)} · ${comum} em comum contigo</p>
    <div class="caixa"><b>Recomendar-lhe uma série</b><input type="text" id="rSerie" placeholder="Uma série tua" style="margin-top:8px" autocomplete="off"><div id="rSug"></div>
    <input type="text" id="rMsg" placeholder="Mensagem (opcional)" maxlength="300" style="margin-top:8px"><button class="a-verde pequeno-b" id="rEnviar" style="margin-top:8px">Recomendar</button></div>`;
  if (!lista.length) h += '<p class="suave">A lista deste amigo ainda está vazia.</p>';
  for (const [estado, titulo] of [['Em curso', 'A ver agora'], ['Terminada', 'Terminadas'], ['Quero ver', 'Quer ver'], ['Largada', 'Largadas']]) {
    const g = lista.filter(s => s.estado === estado);
    if (!g.length) continue;
    h += `<div class="sub-tit">${titulo} <span class="suave">${g.length}</span></div>` + g.map((s, i) => {
      const tem = tenhoNome(s.nome);
      return `<div class="amigo"><span class="ativ-capa" style="background-image:url('${esc(s.imagem_url || '')}')"></span><span class="am-tx"><b>${esc(s.nome)}${s.favorito ? ' <span class="dourado">★</span>' : ''}</b>
        <span class="suave pequeno">${[s.estado === 'Terminada' && s.avaliacao ? `nota ${s.avaliacao}` : '', s.estado !== 'Terminada' && s.episodio ? `vai no ${s.episodio}` : ''].filter(Boolean).join(' · ')}</span></span>
        ${tem ? '<span class="suave pequeno">Tens ✓</span>' : `<button class="a-sec pequeno-b" data-q="${esc(s.nome)}" data-mal="${esc(s.mal_id || '')}" data-img="${esc(s.imagem_url || '')}" data-gen="${esc(s.generos || '')}">＋ Quero ver</button>`}</div>`;
    }).join('');
  }
  corpo().innerHTML = h;
  $('rSerie').oninput = () => {
    const q = $('rSerie').value;
    const sug = q.length >= 2 ? series.filter(s => corresponde(q, s.nome) && s.nome !== q).slice(0, 4) : [];
    $('rSug').innerHTML = sug.map(s => `<button class="sug-nome" data-n="${esc(s.nome)}">${esc(s.nome)}</button>`).join('');
    $('rSug').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { $('rSerie').value = b.dataset.n; $('rSug').innerHTML = ''; });
  };
  $('rEnviar').onclick = async () => {
    const nome = $('rSerie').value.trim(); if (!nome) return;
    try { await supa('recomendacoes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ de: lerSessao().user_id, para: a.id, nome, mensagem: $('rMsg').value.trim() || null }) }); aviso('Recomendação enviada ✓'); $('rSerie').value = ''; $('rMsg').value = ''; }
    catch (e) { aviso('Não consegui enviar. Tenta outra vez.'); }
  };
  juntar('[data-q]', 'onclick', async b => {
    try {
      await supa('series', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nome: b.dataset.q, estado: 'Quero ver', episodio: '', avaliacao: '', plataforma: '', mal_id: b.dataset.mal || null, imagem_url: b.dataset.img || null, generos: b.dataset.gen || null, user_id: lerSessao().user_id }) });
      b.outerHTML = '<span class="suave pequeno">Tens ✓</span>'; aviso(`✓ «${b.dataset.q}» está no Quero ver`); carregar();
    } catch (e) { aviso('Não consegui juntar.'); }
  });
}

// ── Importar do AniList ────────────────────────────────────────────
export function abrirImportar() {
  abrirPagina('Importar do AniList', `<p class="suave">Traz a tua lista do AniList para aqui. As séries que já tens ficam como estão.</p>
    <div class="linha-in"><input type="text" id="iUser" placeholder="Nome de utilizador do AniList" autocapitalize="none" autocomplete="off"><button class="a-verde pequeno-b" id="iLer">Ver lista</button></div><div id="iRes"></div>`);
  $('iLer').onclick = async () => {
    const u = $('iUser').value.trim(), res = $('iRes');
    if (!u) return aviso('Escreve o teu nome de utilizador do AniList.');
    res.innerHTML = '<div class="carrega"><span class="roda"></span></div>';
    let d;
    try { d = await perguntar(`query($u:String){MediaListCollection(userName:$u,type:ANIME){lists{entries{status progress score(format:POINT_10) media{idMal title{romaji english}}}}}}`, { u }); }
    catch (e) { res.innerHTML = '<p class="suave">Não encontrei esse utilizador no AniList (ou a lista dele é privada).</p>'; return; }
    const EST = { CURRENT: 'Em curso', REPEATING: 'Em curso', PAUSED: 'Em curso', PLANNING: 'Quero ver', COMPLETED: 'Terminada', DROPPED: 'Largada' };
    const mal = new Set(series.flatMap(idsMal)), nomes = new Set(series.flatMap(s => [s.nome, s.nome_pesquisa]).map(normJ).filter(Boolean));
    const vistos = new Set(), lista = [];
    for (const l of d.MediaListCollection.lists) for (const e of l.entries) {
      const t = e.media.title, nome = t.english || t.romaji, estado = EST[e.status];
      if (!nome || !estado || vistos.has(nome)) continue;
      vistos.add(nome);
      const nota = Math.round(e.score || 0);
      lista.push({ nome, estado, episodio: (estado === 'Em curso' || estado === 'Largada') && e.progress > 0 ? String(e.progress) : '', avaliacao: estado === 'Terminada' && nota > 0 ? String(nota) : '', malId: e.media.idMal || null,
        tenho: (e.media.idMal && mal.has(e.media.idMal)) || nomes.has(normJ(nome)) });
    }
    const novas = lista.filter(x => !x.tenho);
    res.innerHTML = `<div class="caixa"><b>${nSeries(lista.length)} no AniList</b><br><span class="suave pequeno">${novas.length} novas · ${lista.length - novas.length} já tens</span></div>` +
      (novas.length ? `<button class="prim" id="iGravar" style="width:100%">Importar ${nSeries(novas.length)}</button>` + novas.slice(0, 200).map(x => `<div class="linha-lista"><span>${esc(x.nome)}<br><span class="suave pequeno">${esc(x.estado)}${x.episodio ? ' · ep. ' + x.episodio : ''}${x.avaliacao ? ' · nota ' + x.avaliacao : ''}</span></span></div>`).join('') : '<p class="suave">Já tens tudo! 😄</p>');
    if ($('iGravar')) $('iGravar').onclick = async () => {
      $('iGravar').disabled = true; $('iGravar').textContent = 'A importar…';
      let feitas = 0;
      for (let i = 0; i < novas.length; i += 100) {
        try {
          await supa('series', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(novas.slice(i, i + 100).map(x => ({ nome: x.nome, estado: x.estado, avaliacao: x.avaliacao, episodio: x.episodio, plataforma: '', mal_id: x.malId ? String(x.malId) : null, user_id: lerSessao().user_id }))) });
          feitas += Math.min(100, novas.length - i);
        } catch (e) { }
      }
      aviso(`✓ Importei ${nSeries(feitas)}. O PC vai buscar os posters.`, 5000);
      await carregar(); fecharPagina();
    };
  };
}

// ── Definições ─────────────────────────────────────────────────────
export function abrirDefinicoes() {
  const s = lerSessao();
  const tema = localStorage.getItem('tema') || 'escuro';
  abrirPagina('Definições', `<div class="sub-tit">Tema</div><div class="pilulas">${[['escuro', 'Escuro'], ['claro', 'Claro'], ['sistema', 'Igual ao iPhone']].map(([k, t]) => `<button class="pil${tema === k ? ' on' : ''}" data-tema="${k}">${t}</button>`).join('')}</div>
    <div class="sub-tit">Notificações</div><div id="dNotif" class="caixa"><span class="suave pequeno">A verificar…</span></div>
    <div class="sub-tit">Conta</div><div class="caixa"><span class="suave pequeno">Entraste como</span><br><b>${esc(s && s.email)}</b></div>
    <button class="menu-op" id="dAtualizarLista">↻ Atualizar a lista</button>
    <button class="menu-op" id="dImportar">⬇ Importar do AniList</button>
    <button class="menu-op" id="dSair">Terminar sessão</button>
    <button class="menu-op" id="dApagar" style="color:var(--vermelho)">Apagar a minha conta</button>
    <div class="sub-tit">App</div><button class="menu-op" id="dApp">⟳ Atualizar a app</button><p class="suave pequeno">Versão ${VERSAO_APP}</p>`);
  $('dApp').onclick = () => atualizarApp();
  desenharNotificacoes();
  $('dAtualizarLista').onclick = () => { carregar(); aviso('A atualizar…'); };
  juntar('[data-tema]', 'onclick', b => { localStorage.setItem('tema', b.dataset.tema); aplicarTema(); abrirDefinicoes(); });
  $('dImportar').onclick = () => abrirImportar();
  $('dSair').onclick = () => { localStorage.removeItem('sessao'); location.reload(); };
  $('dApagar').onclick = async () => {
    if (!confirm('Isto apaga a tua conta e TODAS as tuas séries, mangás, conquistas e histórico. Não dá para desfazer. Continuar?')) return;
    if (!confirm('Última confirmação: apagar mesmo tudo?')) return;
    try { await rpc('apagar_minha_conta'); localStorage.clear(); alert('A tua conta e os teus dados foram apagados.'); location.reload(); }
    catch (e) { aviso('Não consegui apagar a conta. Vê a ligação.'); }
  };
}
export function aplicarTema() {
  const t = localStorage.getItem('tema') || 'escuro';
  const claro = t === 'claro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.tema = claro ? 'claro' : 'escuro';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = claro ? '#f4f4f8' : '#14141c';
}
matchMedia('(prefers-color-scheme: light)').addEventListener('change', aplicarTema);

// ── Notificações push (iPhone: só com a app instalada no ecrã principal, iOS 16.4 ou mais recente) ──
const URL_AVISOS = () => `${SUPABASE}/functions/v1/avisos-push`;
const TIPOS_AVISO = [['avisos_episodios', '📺 Episódios novos'], ['avisos_estreias', '📅 Estreias de temporadas e filmes'], ['avisos_amigos', '👥 Amigos e recomendações'], ['avisos_esquecidas', '💤 Séries esquecidas (uma vez por semana)']];
function chaveParaBytes(b64) {
  const p = '='.repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
async function inscricaoAtual() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}
async function desenharNotificacoes() {
  const z = $('dNotif'); if (!z) return;
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!('PushManager' in window) || !('Notification' in window)) {
    z.innerHTML = instalada ? '<p class="suave pequeno">Este iPhone não suporta notificações de apps web. Atualiza o iOS (16.4 ou mais recente).</p>'
      : '<p class="suave pequeno">Para receberes notificações, abre a app pelo ícone do ecrã principal (no Safari: Partilhar → Adicionar ao ecrã principal).</p>';
    return;
  }
  let sub = null; try { sub = await inscricaoAtual(); } catch (e) { }
  const ligadas = sub && Notification.permission === 'granted';
  let def = {};
  try { def = (await supa(`definicoes?select=${TIPOS_AVISO.map(t => t[0]).join(',')}&user_id=eq.${lerSessao().user_id}`))[0] || {}; } catch (e) { }
  if (!ligadas) {
    z.innerHTML = Notification.permission === 'denied'
      ? '<p class="suave pequeno">As notificações estão bloqueadas para esta app. Liga-as em Definições do iPhone → Notificações → Séries.</p>'
      : '<p class="pequeno">Recebe um aviso quando sai um episódio novo das séries que estás a ver, quando estreia uma temporada e quando um amigo te recomenda algo.</p><button class="prim" id="nAtivar" style="width:100%">🔔 Ativar notificações</button>';
    if ($('nAtivar')) $('nAtivar').onclick = ativarNotificacoes;
    return;
  }
  z.innerHTML = `<p class="pequeno"><b>✓ Notificações ligadas neste iPhone</b></p>` +
    TIPOS_AVISO.map(([k, t]) => `<label class="interruptor"><span>${t}</span><input type="checkbox" data-av="${k}"${def[k] === false ? '' : ' checked'}><i></i></label>`).join('') +
    `<div class="acoes"><button class="a-sec pequeno-b" id="nTeste">Enviar um teste</button><button class="a-sec pequeno-b" id="nDesligar">Desligar</button></div>`;
  z.querySelectorAll('[data-av]').forEach(c => c.onchange = async () => {
    try {
      await supa('definicoes?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: lerSessao().user_id, [c.dataset.av]: c.checked }) });
      aviso('✓ Guardado');
    } catch (e) { c.checked = !c.checked; aviso('Não consegui guardar.'); }
  });
  $('nTeste').onclick = testarNotificacao;
  $('nDesligar').onclick = async () => {
    try {
      const s = await inscricaoAtual();
      if (s) { await supa(`push_inscricoes?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }).catch(() => { }); await s.unsubscribe(); }
      aviso('Notificações desligadas neste iPhone');
    } catch (e) { aviso('Não consegui desligar.'); }
    desenharNotificacoes();
  };
}
async function ativarNotificacoes() {
  const b = $('nAtivar'); if (b) { b.disabled = true; b.textContent = 'A ativar…'; }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { aviso('Sem autorização, não dá para enviar notificações.'); desenharNotificacoes(); return; }
    const { chave } = await (await fetch(URL_AVISOS())).json();
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(chave) });
    const j = sub.toJSON();
    await supa('push_inscricoes?on_conflict=endpoint', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, aparelho: /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : 'outro' }) });
    aviso('✓ Notificações ligadas!');
    await desenharNotificacoes();
    testarNotificacao();
  } catch (e) {
    console.error(e);
    aviso('Não consegui ligar as notificações. Tenta outra vez.', 4000);
    desenharNotificacoes();
  }
}
async function testarNotificacao() {
  try {
    const r = await fetch(URL_AVISOS(), { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: '{"teste":true}' });
    aviso(r.ok ? 'Enviei uma notificação de teste 🔔' : 'O teste falhou. Desliga e liga outra vez.', 3500);
  } catch (e) { aviso('O teste falhou. Vê a ligação.'); }
}

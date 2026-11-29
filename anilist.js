// AniList (público, sem conta): banners do destaque e os detalhes ricos. Igual à app Android.
const URL_ANILIST = 'https://graphql.anilist.co';
const TV = ['TV', 'TV_SHORT', 'ONA'];

export async function perguntar(query, variables) {
  const r = await fetch(URL_ANILIST, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables }) });
  if (!r.ok) throw new Error('AniList ' + r.status);
  const j = await r.json();
  if (!j.data) throw new Error('AniList sem dados');   // erro do AniList (ex.: utilizador que não existe)
  return j.data;
}
export const idsMal = s => (s.mal_id || '').split(',').map(x => parseInt(x.trim())).filter(x => x > 0);
const inicioDe = d => (d && d.year || 9999) * 10000 + (d && d.month || 12) * 100 + (d && d.day || 31);
const temporadaDe = ep => { const m = String(ep || '').match(/^\s*T(\d+)\s*E(\d+)/i); return m ? [+m[1], +m[2]] : null; };
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

// ── Destaque: banner largo e links oficiais das séries em curso (guardados 7 dias) ──
export async function infoDestaque(series) {
  const emCurso = series.filter(s => s.estado === 'Em curso').map(s => [s, idsMal(s)]).filter(x => x[1].length);
  if (!emCurso.length) return {};
  let cache = ler('destaque', null);
  if (!cache || Date.now() - cache.em > 7 * 864e5) cache = { em: Date.now(), m: {} };
  const faltam = [...new Set(emCurso.flatMap(x => x[1]))].filter(id => !(id in cache.m));
  for (let i = 0; i < faltam.length; i += 50) {
    const lote = faltam.slice(i, i + 50);
    try {
      const d = await perguntar(`query($ids:[Int]){Page(perPage:50){media(idMal_in:$ids,type:ANIME){idMal bannerImage format startDate{year month day} externalLinks{site url}}}}`, { ids: lote });
      lote.forEach(id => { cache.m[id] = { b: '', f: '', i: 0, l: {} }; });
      for (const m of d.Page.media) {
        const l = {};
        (m.externalLinks || []).forEach(x => { if ((x.site === 'Crunchyroll' || x.site === 'Netflix') && !l[x.site.toLowerCase()]) l[x.site.toLowerCase()] = x.url.replace('http://', 'https://'); });
        cache.m[m.idMal] = { b: m.bannerImage || '', f: m.format || '', i: inicioDe(m.startDate), l };
      }
    } catch (e) { break; }
  }
  guardar('destaque', cache);
  const res = {};
  for (const [s, ids] of emCurso) {
    const temps = ids.map(id => cache.m[id]).filter(m => m && TV.includes(m.f)).sort((a, b) => a.i - b.i);
    const t = temporadaDe(s.episodio), daT = t ? temps[t[0] - 1] : null;
    const banner = (daT && daT.b) || ([...temps].reverse().find(m => m.b) || {}).b || ([...ids].reverse().map(id => cache.m[id]).find(m => m && m.b) || {}).b || null;
    const links = {};
    [daT, ...[...temps].reverse(), ...ids.map(id => cache.m[id])].filter(Boolean).forEach(m => Object.entries(m.l || {}).forEach(([k, v]) => { if (!links[k]) links[k] = v; }));
    res[s.id] = { banner, links };
  }
  return res;
}

// ── Detalhes ricos (nota, estúdio, temporadas, extras, personagens, parecidas) ──
const cacheRicos = {};
const norm = t => String(t || '').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export async function detalhesRicos(serie, minhas) {
  const chaveCache = `${serie.id}|${serie.episodio}|${serie.estado}`;
  if (cacheRicos[chaveCache]) return cacheRicos[chaveCache];
  const ids = [...new Set(idsMal(serie))];
  if (!ids.length) return null;
  const d1 = await perguntar(`query($ids:[Int]){Page(perPage:50){media(idMal_in:$ids,type:ANIME){idMal title{english romaji native} format episodes startDate{year month day} siteUrl bannerImage}}}`, { ids });
  const entradas = d1.Page.media.map(m => ({ idMal: m.idMal, titulo: (m.title && (m.title.english || m.title.romaji)) || '', romaji: m.title && m.title.romaji, nativo: m.title && m.title.native, formato: m.format, eps: m.episodes || 0, ano: (m.startDate && m.startDate.year) || 0, inicio: inicioDe(m.startDate), url: m.siteUrl || '', banner: m.bannerImage }))
    .sort((a, b) => a.inicio - b.inicio);
  const tv = entradas.filter(e => TV.includes(e.formato));
  const t = temporadaDe(serie.episodio);
  const tAtual = t ? t[0] : (tv.length === 1 && serie.estado === 'Em curso' ? 1 : 0);
  const eAtual = t ? t[1] : (parseInt(serie.episodio) || 0);
  const temporadas = tv.map((e, i) => {
    const n = i + 1;
    const marca = serie.estado === 'Terminada' ? 'vista' : !tAtual ? '' : n < tAtual ? 'vista' : n === tAtual ? 'a-ver' : 'por-ver';
    return { n, titulo: e.titulo, ano: e.ano, eps: e.eps, url: e.url, marca, epAtual: marca === 'a-ver' ? eAtual : 0 };
  });
  const FORMATOS = { MOVIE: 'Filme', SPECIAL: 'Especial', OVA: 'OVA', MUSIC: 'Música' };
  const extras = entradas.filter(e => !TV.includes(e.formato)).map(e => ({ titulo: e.titulo, formato: FORMATOS[e.formato] || e.formato, ano: e.ano, url: e.url }));
  const principal = (tv[tAtual - 1] || tv[0] || {}).idMal || ids[0];
  const daPrincipal = entradas.find(e => e.idMal === principal) || entradas[0] || {};
  let m = null;
  try {
    m = (await perguntar(`query($id:Int){Media(idMal:$id,type:ANIME){averageScore studios(isMain:true){nodes{name}} trailer{id site}
      characters(sort:[ROLE,RELEVANCE],perPage:8){edges{role node{name{full} image{medium}}}}
      recommendations(sort:RATING_DESC,perPage:8){nodes{mediaRecommendation{idMal title{english romaji} coverImage{large} siteUrl averageScore episodes format genres description(asHtml:false)}}}}}`, { id: principal })).Media;
  } catch (e) { }
  const meusMal = new Set(minhas.flatMap(s => idsMal(s)));
  const meusNomes = new Set(minhas.map(s => norm(s.nome)));
  const r = {
    banner: daPrincipal.banner || (entradas.find(e => e.banner) || {}).banner || null,
    romaji: daPrincipal.romaji, nativo: daPrincipal.nativo,
    nota: (m && m.averageScore) || 0,
    estudio: m ? m.studios.nodes.map(n => n.name).join(', ') : '',
    trailer: m && m.trailer && m.trailer.site === 'youtube' ? `https://www.youtube.com/watch?v=${m.trailer.id}` : null,
    temporadas, extras,
    personagens: m ? m.characters.edges.filter(c => c.node).map(c => ({ nome: c.node.name.full, imagem: (c.node.image && c.node.image.medium) || '', principal: c.role === 'MAIN' })) : [],
    parecidas: m ? m.recommendations.nodes.map(n => n.mediaRecommendation).filter(Boolean).map(x => ({
      idMal: x.idMal, titulo: (x.title.english || x.title.romaji), imagem: (x.coverImage && x.coverImage.large) || '', url: x.siteUrl, nota: x.averageScore || 0,
      tenho: meusMal.has(x.idMal) || meusNomes.has(norm(x.title.english)) || meusNomes.has(norm(x.title.romaji)),
      eps: x.episodes, formato: x.format, generos: (x.genres || []).join(','), sinopse: (x.description || '').replace(/<[^>]+>/g, '').trim()
    })).slice(0, 6) : []
  };
  cacheRicos[chaveCache] = r;
  return r;
}

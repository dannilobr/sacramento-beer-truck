// Sistema interno da Chopp BH (R-010). Funções comuns: login, GitHub e ponte com o Drive.
// Nenhuma senha, chave ou dado de cliente fica neste arquivo: tudo vem das variáveis secretas da Vercel.
//   SESSAO_SEGREDO  texto aleatório longo para assinar o login
//   GITHUB_TOKEN    chave fine-grained (só Contents no sacramento-ia), criada pelo diretor
//   GITHUB_REPO     ex.: dannilobr/sacramento-ia
//   PONTE_URL       endereço do Apps Script do diretor (Drive)
//   PONTE_SEGREDO   senha-ponte combinada com o Apps Script
//   GITHUB_OAUTH_ID / GITHUB_OAUTH_SEGREDO  app OAuth do GitHub do diretor (v1.9): só a conta master abre a tela Acessos
// Sem essas variáveis, fora da produção, o sistema roda em MODO DEMONSTRAÇÃO (nada é gravado).
const crypto = require('crypto');

// Tira espaços e quebras de linha que às vezes vêm junto ao colar a chave na Vercel.
const E = {};
for (const k of ['SESSAO_SEGREDO', 'GITHUB_TOKEN', 'GITHUB_REPO', 'PONTE_URL', 'PONTE_SEGREDO', 'VERCEL_ENV', 'GITHUB_OAUTH_ID', 'GITHUB_OAUTH_SEGREDO']) {
  if (process.env[k] !== undefined) E[k] = String(process.env[k]).trim();
}
const PRODUCAO = E.VERCEL_ENV === 'production';
const CONFIGURADO = !!(E.SESSAO_SEGREDO && E.GITHUB_TOKEN && E.GITHUB_REPO && E.PONTE_URL && E.PONTE_SEGREDO);
const DEMO = !CONFIGURADO && !PRODUCAO;
const SEGREDO = E.SESSAO_SEGREDO || (DEMO ? 'demonstracao-sem-valor' : '');
const HORAS_SESSAO = 12;
const MAX_ERROS = 5;
const MINUTOS_BLOQUEIO = 15;

const AREAS_POR_TIPO = {
  entrega: 'delivery', recolha: 'delivery', 'estoque-semanal': 'delivery',
  caixa: 'beertruck', 'estoque-praca': 'beertruck',
  recibo: 'recibos', correcao: null,
};

function responder(res, status, corpo) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.end(JSON.stringify(corpo));
}

function b64url(buf) { return Buffer.from(buf).toString('base64url'); }

function assinar(dados) {
  const corpo = b64url(JSON.stringify(dados));
  const sig = crypto.createHmac('sha256', SEGREDO).update(corpo).digest('base64url');
  return corpo + '.' + sig;
}

function verificarAssinatura(token) {
  if (!token || !SEGREDO) return null;
  const [corpo, sig] = token.split('.');
  if (!corpo || !sig) return null;
  const esperado = crypto.createHmac('sha256', SEGREDO).update(corpo).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString());
    if (!dados.exp || Date.now() > dados.exp) return null;
    return dados;
  } catch { return null; }
}

function lerCookie(req, nome) {
  const c = req.headers.cookie || '';
  for (const parte of c.split(';')) {
    const [k, ...v] = parte.trim().split('=');
    if (k === nome) return v.join('=');
  }
  return null;
}

function gravarSessao(res, usuario) {
  const dados = { u: usuario.usuario, n: usuario.nome, a: usuario.areas, t: !!usuario.trocar,
    exp: Date.now() + HORAS_SESSAO * 3600e3 };
  res.setHeader('Set-Cookie', `sessao=${assinar(dados)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HORAS_SESSAO * 3600}`);
  return dados;
}

function apagarSessao(res) {
  res.setHeader('Set-Cookie', ['sessao=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0', 'master=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0']);
}

function sessao(req) { return verificarAssinatura(lerCookie(req, 'sessao')); }

// Usuário master (diretor, 13/12, v1.9): a tela Acessos exige, além do login com área admin,
// o login com a conta do GitHub do diretor. Conferido pelo número fixo da conta (não muda se o nome mudar).
const MASTER_GITHUB = { login: 'dannilobr', id: 86117928 };
const HORAS_MASTER = 2;
const OAUTH_PRONTO = !!(E.GITHUB_OAUTH_ID && E.GITHUB_OAUTH_SEGREDO);
function gravarMaster(res, gh) {
  const dados = { m: gh.login, id: gh.id, exp: Date.now() + HORAS_MASTER * 3600e3 };
  res.setHeader('Set-Cookie', [`master=${assinar(dados)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HORAS_MASTER * 3600}`,
    'gh_estado=; Path=/api/; HttpOnly; Secure; SameSite=Lax; Max-Age=0']);
}
function masterOk(req) {
  if (DEMO) return true;
  const m = verificarAssinatura(lerCookie(req, 'master'));
  return !!(m && m.id === MASTER_GITHUB.id);
}

// area pode ser uma lista: basta ter uma delas. "admin" (só o diretor, D-v1.9) pode tudo.
function podeUsar(s, area) {
  if (!s) return false;
  if (!area) return true;
  const lista = Array.isArray(area) ? area : [area];
  return s.a.includes('admin') || lista.some(a => s.a.includes(a));
}
// Áreas que o diretor pode dar pelo site (v1.9). "admin" NÃO está aqui: só se dá na planilha.
const AREAS = {
  delivery: 'Delivery (pedidos do dia, rota, entrega, recolha, estoque)',
  beertruck: 'Beer Truck (caixa e estoque da praça)',
  recibos: 'Recibos de despesas',
  pedidos: 'Cadastrar e editar pedidos',
  relatorios: 'Relatórios de pedidos',
  financeiro: 'Relatório financeiro',
  inventario: 'Inventário (patrimônio)',
  sacrapacks: 'SACRAPACKS: pedidos de growlers e copos',
};
// Senha provisória gerada pelo site: fácil de ditar, sem letras que confundem (0/O, 1/l).
function senhaProvisoria() {
  const letras = 'abcdefghjkmnpqrstuvwxyz', nums = '23456789';
  const pega = (x, n) => Array.from(crypto.randomBytes(n), b => x[b % x.length]).join('');
  return pega(letras, 4) + '-' + pega(nums, 4);
}
// Senha provisória: antiga (texto na planilha) ou nova (só o hash, v1.9).
function confereProvisoria(senha, guardada) {
  const g = String(guardada || '').trim();
  if (!g) return false;
  if (g.startsWith('scrypt$')) return conferirHash(senha.trim(), g);
  return iguais(senha.trim(), g);
}

// Senhas: scrypt com sal aleatório. Formato "scrypt$sal$hash".
function gerarHash(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(senha, sal, 64).toString('hex');
  return `scrypt$${sal}$${h}`;
}
function conferirHash(senha, guardado) {
  if (!guardado || !guardado.startsWith('scrypt$')) return false;
  const [, sal, h] = guardado.split('$');
  const calc = crypto.scryptSync(senha, sal, 64);
  const ref = Buffer.from(h, 'hex');
  return ref.length === calc.length && crypto.timingSafeEqual(ref, calc);
}
function iguais(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Ponte com o Drive do diretor (Apps Script).
async function ponte(acao, dados = {}) {
  const r = await fetch(E.PONTE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ segredo: E.PONTE_SEGREDO, acao, ...dados }),
    redirect: 'follow',
  });
  const txt = await r.text();
  let j;
  try { j = JSON.parse(txt); } catch { throw new Error('ponte: resposta inválida'); }
  if (!j.ok) throw new Error('ponte: ' + (j.erro || 'erro') + (j.erro === 'acesso negado' ? ' (tamanho da senha-ponte: ' + String(E.PONTE_SEGREDO || '').length + ', esperado 72)' : ''));
  return j;
}

// GitHub (repositório privado sacramento-ia).
const GH = 'https://api.github.com';
function ghHeaders() {
  return { Authorization: `Bearer ${E.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'choppbh-sistema-interno' };
}
async function ghLer(caminho) {
  const r = await fetch(`${GH}/repos/${E.GITHUB_REPO}/contents/${encodeURI(caminho)}`, { headers: ghHeaders() });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GitHub leitura ' + r.status);
  const j = await r.json();
  return { sha: j.sha, texto: Buffer.from(j.content, 'base64').toString('utf8') };
}
async function ghListar(pasta) {
  const r = await fetch(`${GH}/repos/${E.GITHUB_REPO}/contents/${encodeURI(pasta)}`, { headers: ghHeaders() });
  if (r.status === 404) return [];
  if (!r.ok) throw new Error('GitHub lista ' + r.status);
  const j = await r.json();
  return Array.isArray(j) ? j.filter(x => x.type === 'file').map(x => x.path) : [];
}
async function ghGravar(caminho, texto, mensagem, sha) {
  const corpo = { message: mensagem, content: Buffer.from(texto, 'utf8').toString('base64') };
  if (sha) corpo.sha = sha;
  const r = await fetch(`${GH}/repos/${E.GITHUB_REPO}/contents/${encodeURI(caminho)}`, {
    method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (r.status === 409 || r.status === 422) { const e = new Error('conflito'); e.conflito = true; throw e; }
  if (!r.ok) throw new Error('GitHub gravação ' + r.status);
  return r.json();
}

// Data e hora de Brasília.
function agoraBR() {
  const d = new Date();
  const p = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(d); // 2026-12-10 14:30:05
  return { iso: p.replace(' ', 'T') + '-03:00', dia: p.slice(0, 10), mes: p.slice(0, 7), carimbo: p.replace(' ', 'T').replace(/:/g, '-') };
}

function exigirPost(req, res) {
  if (req.method !== 'POST') { responder(res, 405, { erro: 'Use POST.' }); return false; }
  if (!CONFIGURADO && !DEMO) { responder(res, 503, { erro: 'Sistema ainda não ligado. Avise o diretor.' }); return false; }
  return true;
}

module.exports = { E, DEMO, CONFIGURADO, PRODUCAO, MAX_ERROS, MINUTOS_BLOQUEIO, AREAS_POR_TIPO,
  responder, gravarSessao, apagarSessao, sessao, podeUsar, gerarHash, conferirHash, iguais,
  AREAS, senhaProvisoria, MASTER_GITHUB, OAUTH_PRONTO, gravarMaster, masterOk, assinar, verificarAssinatura, lerCookie, confereProvisoria, ponte, ghLer, ghListar, ghGravar, agoraBR, exigirPost };

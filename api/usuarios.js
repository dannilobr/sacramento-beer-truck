// /api/usuarios  -> administração de acessos (SÓ o usuário master: área "admin" + login com o GitHub do diretor, v1.9). SISTEMA-INTERNO.md §15 (diretor, 13/12).
//   GET                                   -> lista os usuários (nome, usuário, áreas, bloqueado). Nunca devolve senha nem hash.
//   POST { acao: 'criar', nome, usuario, areas }      -> cria com senha provisória gerada aqui (mostrada UMA vez ao diretor)
//   POST { acao: 'editar', usuario, nome, areas, bloqueado } -> muda nome, áreas ou bloqueio
//   POST { acao: 'senha', usuario }                   -> gera nova senha provisória (a antiga deixa de valer)
// Na planilha só vai o HASH da senha provisória (scrypt). Ninguém dá "admin" pelo site: só na planilha, pelo diretor.
const crypto = require('crypto');
const L = require('./_lib');

const USUARIOS_DEMO = [
  { nome: 'Diretor (exemplo)', usuario: 'diretor', areas: ['admin'], admin: true, bloqueado: false, provisoria: false, temSenha: true },
  { nome: 'Entregador (exemplo)', usuario: 'entregador', areas: ['delivery'], admin: false, bloqueado: false, provisoria: false, temSenha: true },
  { nome: 'Atendente (exemplo)', usuario: 'atendente', areas: ['pedidos', 'relatorios'], admin: false, bloqueado: false, provisoria: true, temSenha: false },
];

const limparAreas = a => [...new Set((Array.isArray(a) ? a : String(a || '').split(/[,\s]+/)).map(x => String(x).trim().toLowerCase()).filter(x => x in L.AREAS))];
const limparNome = n => String(n || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 60);

// ---------- Login com GitHub do usuário master (v1.9; junto aqui para caber no limite de 12 funções do plano grátis da Vercel) ----------
//   GET /api/usuarios?github=entrar  -> manda para o GitHub (precisa estar logado com área admin)
//   GET /api/usuarios?code=...       -> volta do GitHub: só a conta do diretor (número fixo) libera Acessos por 2 horas
// Não pede nenhuma permissão do GitHub (só lê o perfil público) e não guarda o token.
function voltar(res, para) { res.statusCode = 302; res.setHeader('Location', para); res.setHeader('Cache-Control', 'no-store'); res.end(); }
async function loginGithub(req, res, url, code) {
    if (!L.OAUTH_PRONTO) return voltar(res, '/interno/acessos/?github=desligado');
  if (!code) { // ida
    const s = L.sessao(req);
    if (!s || !s.a.includes('admin')) return voltar(res, '/interno/acessos/?github=sem-login');
    const estado = crypto.randomBytes(24).toString('base64url');
    res.setHeader('Set-Cookie', `gh_estado=${L.assinar({ e: estado, exp: Date.now() + 10 * 60e3 })}; Path=/api/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
    const ida = new URL('https://github.com/login/oauth/authorize');
    ida.searchParams.set('client_id', L.E.GITHUB_OAUTH_ID);
    ida.searchParams.set('state', estado);
    ida.searchParams.set('allow_signup', 'false');
    return voltar(res, ida.toString());
  }
  const guardado = L.verificarAssinatura(L.lerCookie(req, 'gh_estado'));
  const estado = url.searchParams.get('state') || '';
  if (!guardado || !L.iguais(guardado.e, estado)) return voltar(res, '/interno/acessos/?github=expirou');
  try {
    const t = await fetch('https://github.com/login/oauth/access_token', { method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: L.E.GITHUB_OAUTH_ID, client_secret: L.E.GITHUB_OAUTH_SEGREDO, code }) });
    const tj = await t.json();
    if (!tj.access_token) return voltar(res, '/interno/acessos/?github=falhou');
    const u = await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${tj.access_token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'choppbh-sistema-interno' } });
    const gh = await u.json();
    if (gh.id !== L.MASTER_GITHUB.id) {
      console.error('github: conta recusada', JSON.stringify({ login: gh.login }));
      return voltar(res, '/interno/acessos/?github=recusado');
    }
    L.gravarMaster(res, gh);
    return voltar(res, '/interno/acessos/?github=ok');
  } catch (e) {
    console.error('github', e.message);
    return voltar(res, '/interno/acessos/?github=falhou');
  }
}

module.exports = async (req, res) => {
  const url = new URL(req.url, 'https://www.choppbh.com.br');
  if (req.method === 'GET' && (url.searchParams.get('github') === 'entrar' || url.searchParams.get('code'))) return loginGithub(req, res, url, url.searchParams.get('code'));
  const s = L.sessao(req);
  if (!s || !s.a.includes('admin')) return L.responder(res, 401, { erro: 'Só o administrador principal mexe nos acessos.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });
  if (!L.masterOk(req)) return L.responder(res, 403, { master: true, oauth: L.OAUTH_PRONTO,
    erro: L.OAUTH_PRONTO ? 'Confirme que é você: entre com a sua conta do GitHub.' : 'O login com GitHub ainda não foi ligado na Vercel. Avise o Narcelio.' });

  if (req.method === 'GET') {
    if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, areas: L.AREAS, usuarios: USUARIOS_DEMO });
    try {
      const { usuarios } = await L.ponte('listarUsuarios');
      return L.responder(res, 200, { ok: true, areas: L.AREAS, usuarios });
    } catch (e) {
      console.error('listarUsuarios', e.message);
      const velha = /desconhecida/.test(e.message);
      return L.responder(res, 502, { erro: velha ? 'A ponte do Drive ainda não tem a administração de acessos (falta a versão 7).' : 'Não consegui ler os usuários agora.' });
    }
  }

  if (!L.exigirPost(req, res)) return;
  const b = req.body || {};
  const acao = String(b.acao || '');
  const usuario = String(b.usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) return L.responder(res, 400, { erro: 'Usuário: de 3 a 30 letras minúsculas, números, ponto ou traço (sem espaço e sem acento).' });
  if (usuario === s.u) return L.responder(res, 400, { erro: 'Você não pode mudar o seu próprio acesso por aqui.' });

  let dados, senha = null;
  if (acao === 'criar') {
    const nome = limparNome(b.nome), areas = limparAreas(b.areas);
    if (!nome) return L.responder(res, 400, { erro: 'Escreva o nome da pessoa.' });
    if (!areas.length) return L.responder(res, 400, { erro: 'Marque pelo menos uma área.' });
    senha = L.senhaProvisoria();
    dados = { novo: true, nome, usuario, areas: areas.join(', '), provisoria: L.gerarHash(senha) };
  } else if (acao === 'editar') {
    dados = { usuario };
    if (b.nome !== undefined) { dados.nome = limparNome(b.nome); if (!dados.nome) return L.responder(res, 400, { erro: 'Escreva o nome da pessoa.' }); }
    if (b.areas !== undefined) { const a = limparAreas(b.areas); if (!a.length) return L.responder(res, 400, { erro: 'Marque pelo menos uma área (ou bloqueie o usuário).' }); dados.areas = a.join(', '); }
    if (b.bloqueado !== undefined) dados.bloqueado = !!b.bloqueado;
  } else if (acao === 'senha') {
    senha = L.senhaProvisoria();
    dados = { usuario, provisoria: L.gerarHash(senha) };
  } else return L.responder(res, 400, { erro: 'Ação desconhecida.' });

  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, senha });
  try {
    await L.ponte('salvarUsuario', { dados });
    console.log('usuarios', JSON.stringify({ acao, usuario, por: s.u })); // registro sem senha
    return L.responder(res, 200, { ok: true, senha });
  } catch (e) {
    console.error('salvarUsuario', e.message);
    const m = e.message.replace(/^ponte: /, '');
    if (/já existe|não encontrado|administrador/.test(m)) return L.responder(res, 400, { erro: m.charAt(0).toUpperCase() + m.slice(1) + '.' });
    const velha = /desconhecida/.test(m);
    return L.responder(res, 502, { erro: velha ? 'A ponte do Drive ainda não tem a administração de acessos (falta a versão 7).' : 'Não consegui salvar agora. Tente de novo.' });
  }
};

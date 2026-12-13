// /api/github  -> login com GitHub, só para a conta master do diretor (v1.9, diretor 13/12: "plugin de login com github dando permissão somente ao meu acesso").
//   GET /api/github            -> manda para o GitHub (precisa estar logado no sistema com área admin)
//   GET /api/github?code=...   -> volta do GitHub: confere a conta; se for a do diretor, libera a tela Acessos por 2 horas
// Não pede nenhuma permissão do GitHub (só lê o perfil público) e não guarda o token.
const crypto = require('crypto');
const L = require('./_lib');

function voltar(res, para) { res.statusCode = 302; res.setHeader('Location', para); res.setHeader('Cache-Control', 'no-store'); res.end(); }

module.exports = async (req, res) => {
  const url = new URL(req.url, 'https://choppbh.com.br');
  const code = url.searchParams.get('code');
  if (!L.OAUTH_PRONTO) return voltar(res, '/interno/acessos/?github=desligado');
  if (!code) {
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
};

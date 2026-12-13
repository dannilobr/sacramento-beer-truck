// POST /api/entrar  { usuario, senha }  -> faz o login
const L = require('./_lib');

module.exports = async (req, res) => {
  if (!L.exigirPost(req, res)) return;
  const usuario = String((req.body || {}).usuario || '').trim().toLowerCase().slice(0, 40);
  const senha = String((req.body || {}).senha || '').slice(0, 200);
  if (!usuario || !senha) return L.responder(res, 400, { erro: 'Preencha usuário e senha.' });

  if (L.DEMO) {
    if (senha !== 'demo') return L.responder(res, 401, { erro: 'Na demonstração a senha é "demo".' });
    const s = L.gravarSessao(res, { usuario, nome: usuario, areas: ['admin'], trocar: false });
    return L.responder(res, 200, { ok: true, demo: true, nome: s.n, areas: s.a, trocar: false });
  }

  try {
    const { usuario: u } = await L.ponte('usuario', { usuario });
    if (!u) return L.responder(res, 401, { erro: 'Usuário ou senha errados.' });
    if (u.bloqueado) return L.responder(res, 403, { erro: 'Acesso bloqueado. Fale com o diretor.' });
    if (u.bloqueadoAte && Date.now() < u.bloqueadoAte) {
      return L.responder(res, 429, { erro: `Muitas tentativas. Tente de novo em ${L.MINUTOS_BLOQUEIO} minutos.` });
    }
    let trocar = false, certo = false;
    if (u.hash && L.conferirHash(senha, u.hash)) certo = true;
    else if (L.confereProvisoria(senha, u.provisoria)) { certo = true; trocar = true; }

    if (!certo) {
      // Diagnóstico sem mostrar senha: só tamanhos e tipo do que veio da planilha.
      console.error('entrar: senha não confere', JSON.stringify({ usuario, digitada: senha.length,
        provisoria: String(u.provisoria || '').startsWith('scrypt$') ? 'hash' : String(u.provisoria || '').length, tipoProvisoria: typeof u.provisoria, temHash: !!u.hash }));
      const erros = (u.erros || 0) + 1;
      const bloqueadoAte = erros >= L.MAX_ERROS ? Date.now() + L.MINUTOS_BLOQUEIO * 60e3 : 0;
      await L.ponte('erro', { usuario, erros: bloqueadoAte ? 0 : erros, bloqueadoAte });
      return L.responder(res, 401, { erro: 'Usuário ou senha errados.' });
    }
    if (u.erros || u.bloqueadoAte) await L.ponte('erro', { usuario, erros: 0, bloqueadoAte: 0 });
    const areas = String(u.areas || '').split(/[,\s]+/).filter(Boolean);
    const s = L.gravarSessao(res, { usuario, nome: u.nome || usuario, areas, trocar });
    return L.responder(res, 200, { ok: true, nome: s.n, areas: s.a, trocar });
  } catch (e) {
    console.error('entrar', e.message);
    return L.responder(res, 502, { erro: 'Não consegui conferir o login agora. Tente de novo em instantes.' });
  }
};

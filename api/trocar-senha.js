// POST /api/trocar-senha  { atual, nova }
const L = require('./_lib');
const FRACAS = ['12345678', '123456789', 'password', 'senha123', 'choppbh123', 'sacramento'];

module.exports = async (req, res) => {
  if (!L.exigirPost(req, res)) return;
  const s = L.sessao(req);
  if (!s) return L.responder(res, 401, { erro: 'Faça o login de novo.' });
  const atual = String((req.body || {}).atual || '').slice(0, 200);
  const nova = String((req.body || {}).nova || '').slice(0, 200);
  if (nova.length < 8) return L.responder(res, 400, { erro: 'A senha nova precisa ter pelo menos 8 caracteres.' });
  if (FRACAS.includes(nova.toLowerCase()) || /^(\d)\1+$/.test(nova) || nova === atual) {
    return L.responder(res, 400, { erro: 'Escolha uma senha mais difícil (diferente da atual).' });
  }
  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true });
  try {
    const { usuario: u } = await L.ponte('usuario', { usuario: s.u });
    if (!u || u.bloqueado) return L.responder(res, 403, { erro: 'Acesso bloqueado.' });
    const confere = (u.hash && L.conferirHash(atual, u.hash)) || (u.provisoria && L.iguais(atual, u.provisoria));
    if (!confere) return L.responder(res, 401, { erro: 'A senha atual está errada.' });
    await L.ponte('senha', { usuario: s.u, hash: L.gerarHash(nova) });
    L.gravarSessao(res, { usuario: s.u, nome: s.n, areas: s.a, trocar: false });
    return L.responder(res, 200, { ok: true });
  } catch (e) {
    console.error('trocar-senha', e.message);
    return L.responder(res, 502, { erro: 'Não consegui trocar a senha agora. Tente de novo.' });
  }
};

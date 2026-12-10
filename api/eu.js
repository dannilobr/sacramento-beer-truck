// GET /api/eu  -> quem está logado
const L = require('./_lib');
module.exports = (req, res) => {
  const s = L.sessao(req);
  if (!s) return L.responder(res, 401, { erro: 'Não logado.', demo: L.DEMO });
  L.responder(res, 200, { ok: true, usuario: s.u, nome: s.n, areas: s.a, trocar: s.t, demo: L.DEMO });
};

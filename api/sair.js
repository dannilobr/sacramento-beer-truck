// POST /api/sair  -> encerra o login
const L = require('./_lib');
module.exports = (req, res) => { L.apagarSessao(res); L.responder(res, 200, { ok: true }); };

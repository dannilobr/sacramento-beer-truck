// GET /api/rota?dia=AAAA-MM-DD  -> melhor rota do dia (entregas + recolhas), calculada pelo Google Maps na ponte do Drive
const L = require('./_lib');

module.exports = async (req, res) => {
  const s = L.sessao(req);
  if (!L.podeUsar(s, 'delivery')) return L.responder(res, 401, { erro: 'Faça o login.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });
  const dia = String((req.query || {}).dia || new URL(req.url, 'http://x').searchParams.get('dia') || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return L.responder(res, 400, { erro: 'Escolha o dia.' });

  if (L.DEMO) {
    return L.responder(res, 200, { ok: true, demo: true, dia,
      paradas: [
        { n: 1, codigo: 'P-902', tipo: 'recolha', bairro: 'Buritis (exemplo)', endereco: 'Endereço de exemplo, 200', km: 14.2, min: 31 },
        { n: 2, codigo: 'P-901', tipo: 'entrega', bairro: 'Savassi (exemplo)', endereco: 'Endereço de exemplo, 100', km: 6.8, min: 18 },
      ],
      semEndereco: [], kmTotal: 29.5, minutosTotal: 68, voltaKm: 8.5, voltaMin: 19, melhorSaida: '10h',
      comparacao: [{ saida: '08h', minutos: 92 }, { saida: '10h', minutos: 68 }, { saida: '14h', minutos: 71 }, { saida: '17h30', minutos: 104 }],
      mapa: 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=Pra%C3%A7a+Sete+BH&destination=Pra%C3%A7a+Sete+BH&waypoints=Buritis+BH%7CSavassi+BH' });
  }
  try {
    const arq = await L.ghLer('operacao/delivery/pedidos.json');
    const pedidos = arq ? (JSON.parse(arq.texto).pedidos || []) : [];
    const paradas = [];
    for (const p of pedidos) {
      if (['a-entregar', 'nao-entregue'].includes(p.status) && p.entrega === dia) paradas.push({ codigo: p.codigo, cliente: p.cliente, bairro: p.bairro, tipo: 'entrega' });
      else if (p.status === 'entregue' && p.recolha === dia) paradas.push({ codigo: p.codigo, cliente: p.cliente, bairro: p.bairro, tipo: 'recolha' });
    }
    if (!paradas.length) return L.responder(res, 200, { ok: true, dia, paradas: [], semEndereco: [] });
    const r = await L.ponte('rota', { dia, paradas });
    delete r.ok;
    return L.responder(res, 200, { ok: true, dia, ...r });
  } catch (e) {
    console.error('rota', e.message);
    return L.responder(res, 502, { erro: 'Não consegui calcular a rota agora: ' + e.message.replace(/^ponte: /, '') });
  }
};

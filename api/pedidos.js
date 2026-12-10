// GET /api/pedidos  -> pedidos do quadro do delivery (com endereço só para quem está logado)
const L = require('./_lib');
const ARQ = 'operacao/delivery/pedidos.json';

const DEMONSTRACAO = [
  { codigo: 'P-901', bairro: 'Savassi (exemplo)', entrega: '2026-12-11', recolha: '2026-12-14', levar: 'CH-05 110 V + CO₂ 9 kg + 1 × 50 L', pago: false, valor: 650, recebido: 300, pagamentoObs: 'Pagou 50% no Pix (exemplo)', status: 'a-entregar', endereco: 'Endereço de exemplo, 100' },
  { codigo: 'P-902', bairro: 'Buritis (exemplo)', entrega: '2026-12-09', recolha: '2026-12-12', levar: 'Chopeira 220 V + CO₂ 7 kg + 1 × 30 L', pago: true, chopeirasInstaladas: ['CH-07'], consignado: { barris: '1 × 50 L (exemplo)', valor: 450, pagoAntecipado: true }, status: 'entregue', endereco: 'Endereço de exemplo, 200' },
  { codigo: 'P-903', bairro: 'Pampulha (exemplo)', entrega: '2026-12-05', recolha: '2026-12-07', levar: '2 × 50 L', pago: true, status: 'recolhido' },
];

module.exports = async (req, res) => {
  const s = L.sessao(req);
  if (!L.podeUsar(s, 'delivery')) return L.responder(res, 401, { erro: 'Faça o login.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });
  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, pedidos: DEMONSTRACAO });
  try {
    const arq = await L.ghLer(ARQ);
    const pedidos = arq ? (JSON.parse(arq.texto).pedidos || []) : [];
    const clientes = [...new Set(pedidos.map(p => p.cliente).filter(Boolean))];
    if (clientes.length) {
      try {
        const { enderecos } = await L.ponte('enderecos', { clientes });
        for (const p of pedidos) if (p.cliente && enderecos[p.cliente]) p.endereco = enderecos[p.cliente];
      } catch (e) { console.error('enderecos', e.message); }
    }
    return L.responder(res, 200, { ok: true, pedidos });
  } catch (e) {
    console.error('pedidos', e.message);
    return L.responder(res, 502, { erro: 'Não consegui carregar os pedidos agora.' });
  }
};

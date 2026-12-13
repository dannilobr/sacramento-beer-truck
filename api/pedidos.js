// GET /api/pedidos  -> pedidos do quadro do delivery (com nome, telefone e endereço do cliente só para quem está logado; vêm do Drive)
const L = require('./_lib');
const ARQ = 'operacao/delivery/pedidos.json';

const DEMONSTRACAO = [
  { codigo: 'P-901', cliente: 'CLI-901', bairro: 'Savassi (exemplo)', entrega: '2026-12-11', recolha: '2026-12-14', levar: 'CH-05 110 V + CO₂ 9 kg + 1 × 50 L', pago: false, valor: 650, recebido: 300, pagamentoObs: 'Pagou 50% no Pix (exemplo)', status: 'a-entregar', endereco: 'Endereço de exemplo, 100', nomeCliente: 'Cliente Exemplo', telefone: '(31) 99999-0000' },
  { codigo: 'P-902', cliente: 'CLI-902', bairro: 'Buritis (exemplo)', entrega: '2026-12-09', recolha: '2026-12-12', levar: 'Chopeira 220 V + CO₂ 7 kg + 1 × 30 L', pago: true, chopeirasInstaladas: ['CH-07'], consignado: { barris: '1 × 50 L (exemplo)', valor: 450, pagoAntecipado: true }, status: 'entregue', endereco: 'Endereço de exemplo, 200', nomeCliente: 'Outro Cliente (exemplo)', telefone: '(31) 98888-0000' },
  { codigo: 'P-903', bairro: 'Pampulha (exemplo)', entrega: '2026-12-05', recolha: '2026-12-07', levar: '2 × 50 L', pago: true, status: 'recolhido' },
];

module.exports = async (req, res) => {
  const s = L.sessao(req);
  if (!L.podeUsar(s, ['delivery', 'pedidos', 'relatorios', 'financeiro', 'inventario'])) return L.responder(res, 401, { erro: 'Faça o login.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });
  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, pedidos: DEMONSTRACAO });
  try {
    const arq = await L.ghLer(ARQ);
    const pedidos = arq ? (JSON.parse(arq.texto).pedidos || []) : [];
    const clientes = [...new Set(pedidos.map(p => p.cliente).filter(Boolean))];
    if (clientes.length) {
      // Nome, telefone e endereço vêm só do Drive (Fichas de Clientes), na hora; nunca são gravados no GitHub.
      try {
        const { clientes: fichas } = await L.ponte('clientes', { clientes });
        for (const p of pedidos) {
          const f = p.cliente && fichas[String(p.cliente).toUpperCase()];
          if (!f) continue;
          if (f.nome) p.nomeCliente = f.nome;
          if (f.telefone) p.telefone = f.telefone;
          if (f.endereco) p.endereco = f.endereco;
        }
      } catch (e) {
        console.error('clientes', e.message);
        try { // ponte antiga, sem a ação "clientes": pelo menos o endereço
          const { enderecos } = await L.ponte('enderecos', { clientes });
          for (const p of pedidos) if (p.cliente && enderecos[p.cliente]) p.endereco = enderecos[p.cliente];
        } catch (e2) { console.error('enderecos', e2.message); }
      }
    }
    return L.responder(res, 200, { ok: true, pedidos });
  } catch (e) {
    console.error('pedidos', e.message);
    return L.responder(res, 502, { erro: 'Não consegui carregar os pedidos agora.' });
  }
};

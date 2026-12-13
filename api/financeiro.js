// GET /api/financeiro?de=AAAA-MM-DD&ate=AAAA-MM-DD  -> recibos de despesas e caixas do Beer Truck do período (área "financeiro" ou admin).
// SISTEMA-INTERNO.md §16 (diretor, 13/12). Os pedidos (recebimentos do delivery) vêm de /api/pedidos; a conta é feita na tela.
// Só leitura: nada é gravado aqui. Sem dado pessoal (os arquivos do GitHub já não têm).
const L = require('./_lib');

const DEMO = {
  recibos: [
    { dia: '2026-12-08', origem: 'delivery', valor: 120, descricao: 'Gasolina (exemplo)', por: 'entregador' },
    { dia: '2026-12-10', origem: 'beertruck', valor: 85.5, descricao: 'Gelo e copos (exemplo)', por: 'beertruck' },
    { dia: '2026-12-11', origem: 'geral', valor: 60, descricao: 'Recarga de CO₂ (exemplo)', por: 'diretor' },
  ],
  caixas: [
    { dia: '2026-12-10', praca: 'castelo', entrada: 100, saida: 940, despesas: 50, vaga: 30, limpeza: 20 },
    { dia: '2026-12-11', praca: 'cidade-nova', entrada: 100, saida: 780, despesas: 30, vaga: 30, limpeza: 0 },
  ],
};

const dataOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
function meses(de, ate) {
  const lista = [];
  let [a, m] = de.slice(0, 7).split('-').map(Number);
  const fim = ate.slice(0, 7);
  while (lista.length < 13) {
    const mm = `${a}-${String(m).padStart(2, '0')}`;
    lista.push(mm);
    if (mm >= fim) break;
    if (++m > 12) { m = 1; a++; }
  }
  return lista;
}
async function lerVarios(caminhos) {
  const saida = [];
  for (let i = 0; i < caminhos.length; i += 8) {
    const lote = await Promise.all(caminhos.slice(i, i + 8).map(async c => { try { const f = await L.ghLer(c); return f ? JSON.parse(f.texto) : null; } catch { return null; } }));
    saida.push(...lote.filter(Boolean));
  }
  return saida;
}

module.exports = async (req, res) => {
  const s = L.sessao(req);
  if (!L.podeUsar(s, 'financeiro')) return L.responder(res, 401, { erro: 'Você não tem acesso ao financeiro.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });
  const url = new URL(req.url, 'http://x');
  const hoje = L.agoraBR().dia;
  let de = url.searchParams.get('de'), ate = url.searchParams.get('ate');
  if (!dataOk(ate)) ate = hoje;
  if (!dataOk(de)) de = ate.slice(0, 8) + '01';
  if (de > ate) [de, ate] = [ate, de];
  const dentro = d => d && d >= de && d <= ate;

  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, de, ate, recibos: DEMO.recibos.filter(r => dentro(r.dia)), caixas: DEMO.caixas.filter(c => dentro(c.dia)) });
  try {
    const lm = meses(de, ate);
    const pastas = await Promise.all(lm.flatMap(m => [L.ghListar(`financeiro/recibos/${m}`), L.ghListar(`operacao/beertruck/${m}`)]));
    const arqRecibos = [], arqCaixas = [];
    pastas.forEach((lista, i) => (i % 2 ? arqCaixas : arqRecibos).push(...lista.filter(c => c.endsWith('.json') && (i % 2 === 0 || /-caixa-/.test(c)))));
    if (arqRecibos.length + arqCaixas.length > 400) return L.responder(res, 400, { erro: 'Período grande demais. Escolha no máximo alguns meses.' });
    const [regR, regC] = await Promise.all([lerVarios(arqRecibos), lerVarios(arqCaixas)]);
    const n = x => (typeof x === 'number' && Number.isFinite(x) ? x : Number(String(x ?? '').replace(',', '.')) || 0);
    const recibos = regR.map(r => ({ dia: (r.dados && r.dados.dia) || String(r.enviadoEm || '').slice(0, 10), origem: r.dados && r.dados.origem, valor: n(r.dados && r.dados.valor),
      descricao: String((r.dados && r.dados.descricao) || '').slice(0, 120), por: r.por })).filter(r => dentro(r.dia));
    const caixas = regC.filter(r => r.tipo === 'caixa' && r.totais).map(r => ({ dia: (r.dados && r.dados.dia) || String(r.enviadoEm || '').slice(0, 10), praca: r.dados && r.dados.praca,
      entrada: n(r.totais.entrada), saida: n(r.totais.saida), despesas: n(r.totais.despesas), vaga: n(r.totais.vaga), limpeza: n(r.totais.limpeza) })).filter(c => dentro(c.dia));
    return L.responder(res, 200, { ok: true, de, ate, recibos, caixas });
  } catch (e) {
    console.error('financeiro', e.message);
    return L.responder(res, 502, { erro: 'Não consegui carregar o financeiro agora.' });
  }
};

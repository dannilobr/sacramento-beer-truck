// /api/pedido  -> cadastro e edição de pedido pelo atendente (área "pedidos" ou admin, v1.9). SISTEMA-INTERNO.md §13 (diretor, 13/12).
//   GET  -> lista de clientes da planilha "Fichas de Clientes" (Drive), para escolher no formulário
//   POST { pedido, cliente } -> grava o cliente no Drive (ponte v6) e o pedido no pedidos.json do GitHub
// Nome, telefone e endereço vão SÓ para o Drive. No GitHub o pedido leva só códigos, bairro e valores (LGPD).
const L = require('./_lib');
const ARQ = 'operacao/delivery/pedidos.json';
const STATUS = ['a-entregar', 'entregue', 'nao-entregue', 'recolhido', 'cancelado'];
const DOC = ['sim', 'nao', 'pendente'];
const FORMAS = ['pix', 'dinheiro', 'cartao', 'boleto', 'outro'];

const CLIENTES_DEMO = [
  { codigo: 'CLI-901', nome: 'Cliente Exemplo', telefone: '(31) 99999-0000', endereco: 'Endereço de exemplo, 100', bairro: 'Savassi (exemplo)', obs: '' },
  { codigo: 'CLI-902', nome: 'Outro Cliente (exemplo)', telefone: '(31) 98888-0000', endereco: 'Endereço de exemplo, 200', bairro: 'Buritis (exemplo)', obs: '' },
];

const txt = (v, n = 300) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const data = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
const valor = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };
const opc = (v, lista) => lista.includes(v) ? v : null;

function montarPedido(e) {
  const p = {
    tipo: e.tipo === 'retirada' ? 'retirada' : 'entrega',
    entrega: data(e.entrega), recolha: data(e.recolha),
    bairro: txt(e.bairro, 80) || null,
    levar: txt(e.levar, 600),
    chopeiras: Array.isArray(e.chopeiras) ? [...new Set(e.chopeiras.map(x => txt(x, 8).toUpperCase()).filter(x => /^CH-\d{2,3}$/.test(x)))].slice(0, 10) : [],
    valor: valor(e.valor), recebido: valor(e.recebido) ?? 0,
    formaPagamento: opc(e.formaPagamento, FORMAS),
    pagamentoObs: txt(e.pagamentoObs, 300),
    nota: e.nota === 'sim' ? true : e.nota === 'nao' ? false : null,
    documentos: { foto: opc(e.docFoto, DOC) || 'pendente', endereco: opc(e.docEndereco, DOC) || 'pendente' },
    obs: txt(e.obs, 600),
  };
  if (p.tipo === 'retirada' && !p.bairro) p.bairro = 'retirada na base (cliente busca)';
  p.pago = e.pago === true || (p.valor != null && p.valor > 0 && p.recebido >= p.valor);
  const c = e.consignado || {};
  p.consignado = txt(c.barris, 120) ? { barris: txt(c.barris, 120), valor: valor(c.valor), pagoAntecipado: c.pagoAntecipado === true ? true : c.pagoAntecipado === false ? false : null } : null;
  if (e.status != null) p.status = opc(e.status, STATUS);
  return p;
}

const proximoCodigo = lista => 'P-' + String(lista.reduce((m, p) => Math.max(m, parseInt((String(p.codigo).match(/^P-(\d+)/) || [])[1] || 0, 10)), 0) + 1).padStart(3, '0');

module.exports = async (req, res) => {
  const s = L.sessao(req);
  // SACRAPACKS (v1.10, §17): mesma função, dados separados (outra planilha e outra pasta no GitHub).
  if (new URL(req.url, 'http://x').searchParams.get('empresa') === 'sacrapacks') return require('./_sacrapacks')(req, res, s);
  if (!L.podeUsar(s, 'pedidos')) return L.responder(res, 401, { erro: 'Você não tem acesso a cadastrar pedidos.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });

  if (req.method === 'GET') {
    if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, clientes: CLIENTES_DEMO });
    try {
      const { clientes } = await L.ponte('listarClientes');
      return L.responder(res, 200, { ok: true, clientes });
    } catch (e) {
      console.error('listarClientes', e.message);
      const velha = /desconhecida/.test(e.message);
      return L.responder(res, 502, { erro: velha ? 'A ponte do Drive ainda não tem o cadastro de clientes (falta a versão 6).' : 'Não consegui ler os clientes agora.' });
    }
  }

  if (!L.exigirPost(req, res)) return;
  const corpo = req.body || {};
  const ent = corpo.pedido || {};
  const cli = corpo.cliente || {};
  const editar = /^P-\d{3}(\.\d{1,2})?$/.test(String(ent.codigo || '')) ? String(ent.codigo) : null;
  const novo = montarPedido(ent);
  if (!editar) { novo.status = 'a-entregar'; }
  if (!novo.entrega && novo.status !== 'cancelado') return L.responder(res, 400, { erro: 'Informe a data de entrega (ou de retirada).' });
  if (novo.recolha && novo.entrega && novo.recolha < novo.entrega) return L.responder(res, 400, { erro: 'A recolha não pode ser antes da entrega.' });
  const codCliente = /^CLI-\d{3,4}$/i.test(String(cli.codigo || '')) ? String(cli.codigo).toUpperCase() : null;
  if (!codCliente && !txt(cli.nome)) return L.responder(res, 400, { erro: 'Escolha o cliente ou cadastre um novo (falta o nome).' });

  const t = L.agoraBR();
  if (L.DEMO) {
    return L.responder(res, 200, { ok: true, demo: true, codigo: editar || 'P-904', cliente: codCliente || 'CLI-903', pedido: novo });
  }
  try {
    // 1) Cliente: só no Drive (planilha "Fichas de Clientes").
    let cliente = codCliente;
    const dadosCli = { nome: txt(cli.nome, 120), telefone: txt(cli.telefone, 40), endereco: txt(cli.endereco, 200), bairro: txt(cli.bairro, 80), obs: txt(cli.obs, 300) };
    if (!cliente || cli.alterado) {
      const r = await L.ponte('salvarCliente', { cliente: { codigo: cliente || '', ...dadosCli } });
      cliente = r.codigo;
    }
    if (!novo.bairro && dadosCli.bairro) novo.bairro = dadosCli.bairro;
    // 2) Pedido: GitHub, sem dado pessoal. Tenta de novo se outra pessoa gravou ao mesmo tempo.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const arq = await L.ghLer(ARQ);
      const j = arq ? JSON.parse(arq.texto) : { pedidos: [] };
      j.pedidos = j.pedidos || [];
      let codigo = editar, msg;
      if (editar) {
        const p = j.pedidos.find(x => x.codigo === editar);
        if (!p) return L.responder(res, 404, { erro: 'Pedido ' + editar + ' não encontrado.' });
        const mudou = Object.keys(novo).filter(k => JSON.stringify(p[k] ?? null) !== JSON.stringify(novo[k] ?? null));
        if (p.cliente !== cliente) mudou.push('cliente');
        Object.assign(p, novo, { cliente, status: novo.status || p.status });
        p.historico = (p.historico || []).concat({ em: t.iso, por: s.u, acao: 'editado' + (mudou.length ? ': ' + mudou.join(', ') : ' (sem mudança)') });
        msg = `Pedido ${editar}: editado pelo atendente (${s.u})`;
      } else {
        codigo = proximoCodigo(j.pedidos);
        j.pedidos.push({ codigo, cliente, ...novo, status: 'a-entregar', criadoEm: t.iso, historico: [{ em: t.iso, por: s.u, acao: 'criado pelo atendente no site' }] });
        msg = `Pedido ${codigo}: novo, cadastrado pelo atendente (${s.u})`;
      }
      j.atualizado = t.iso;
      try {
        await L.ghGravar(ARQ, JSON.stringify(j, null, 2) + '\n', msg, arq && arq.sha);
        return L.responder(res, 200, { ok: true, codigo, cliente });
      } catch (e) { if (!e.conflito) throw e; }
    }
    return L.responder(res, 409, { erro: 'Outra pessoa gravou ao mesmo tempo. Toque em Salvar de novo.' });
  } catch (e) {
    console.error('pedido', e.message);
    const velha = /desconhecida/.test(e.message);
    return L.responder(res, 502, { erro: velha ? 'A ponte do Drive ainda não tem o cadastro de clientes (falta a versão 6). Nada foi gravado.' : 'Não consegui gravar agora. Nada se perdeu na tela: tente de novo.' });
  }
};

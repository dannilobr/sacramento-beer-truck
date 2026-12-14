// Pedidos da SACRAPACKS (v1.10, SISTEMA-INTERNO.md §17, diretor 14/12/2026). Chamado por /api/pedido?empresa=sacrapacks
// (fica junto de /api/pedido porque o plano grátis da Vercel aceita só 12 funções; arquivo com "_" não vira função).
//   GET  -> clientes da planilha "Clientes SACRAPACKS" (Drive) + pedidos SPK do GitHub
//   POST { pedido, cliente } -> grava o cliente no Drive (ponte v8, base 'sacrapacks') e o pedido em sacrapacks/pedidos/pedidos.json
// Separado da Sacramento: outra planilha, outra pasta no GitHub. No GitHub só códigos, cidade/bairro e números (LGPD).
const L = require('./_lib');
const ARQ = 'sacrapacks/pedidos/pedidos.json';
const PRODUTOS = ['growler-ambar', 'growler-cristal', 'copo', 'tampa', 'keg-30', 'outro'];
const UNIDADES = ['un', 'fardo', 'caixa', 'milheiro'];
const STATUS = ['orcamento', 'confirmado', 'producao', 'entregue', 'cancelado'];
const FORMAS = ['pix', 'boleto', 'dinheiro', 'cartao', 'transferencia', 'outro'];

const CLIENTES_DEMO = [
  { codigo: 'SPK-C91', nome: 'Cervejaria Exemplo', contato: 'Ana (exemplo)', telefone: '(31) 99999-0000', email: 'compras@exemplo.com', documento: '', endereco: 'Endereço de exemplo, 100', bairro: 'Centro', cidade: 'Belo Horizonte', obs: '' },
  { codigo: 'SPK-C92', nome: 'Growleria Exemplo', contato: 'Bruno (exemplo)', telefone: '(31) 98888-0000', email: '', documento: '', endereco: 'Endereço de exemplo, 200', bairro: 'Eldorado', cidade: 'Contagem', obs: '' },
];
const PEDIDOS_DEMO = [
  { codigo: 'SPK-901', cliente: 'SPK-C91', nomeCliente: 'Cervejaria Exemplo', cidade: 'Belo Horizonte', bairro: 'Centro', status: 'confirmado', entrega: '2026-12-18', frete: 0, desconto: 0,
    itens: [{ produto: 'growler-ambar', gravado: false, qtd: 10, unidade: 'fardo', preco: 152.7, descricao: '' }, { produto: 'copo', gravado: true, qtd: 5, unidade: 'caixa', preco: 391.95, descricao: 'Copo 400 ml com logo' }],
    total: 3486.75, parcelas: [{ data: '2026-12-18', valor: 1743.38, pago: true }, { data: '2027-01-18', valor: 1743.37, pago: false }], formaPagamento: 'pix', nota: true, obs: 'Exemplo' },
  { codigo: 'SPK-902', cliente: 'SPK-C92', nomeCliente: 'Growleria Exemplo', cidade: 'Contagem', bairro: 'Eldorado', status: 'orcamento', entrega: null, frete: 50, desconto: 0,
    itens: [{ produto: 'growler-cristal', gravado: false, qtd: 2, unidade: 'fardo', preco: 152.7, descricao: '' }], total: 355.4, parcelas: [], formaPagamento: null, nota: null, obs: '' },
];

const txt = (v, n = 300) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const data = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
const num = v => { if (v === '' || v == null) return null; const n = typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
const reais = v => { const n = num(v); return n == null ? null : Math.round(n * 100) / 100; };
const opc = (v, lista) => lista.includes(v) ? v : null;
const centavos = v => Math.round((v || 0) * 100);

function montarPedido(e) {
  const itens = (Array.isArray(e.itens) ? e.itens : []).slice(0, 30).map(i => ({
    produto: opc(i.produto, PRODUTOS) || 'outro', gravado: i.gravado === true,
    qtd: num(i.qtd), unidade: opc(i.unidade, UNIDADES) || 'un', preco: reais(i.preco), descricao: txt(i.descricao, 120),
  })).filter(i => i.qtd);
  const p = {
    status: opc(e.status, STATUS) || 'orcamento',
    entrega: data(e.entrega), cidade: txt(e.cidade, 60) || null, bairro: txt(e.bairro, 80) || null,
    itens, frete: reais(e.frete) || 0, desconto: reais(e.desconto) || 0,
    formaPagamento: opc(e.formaPagamento, FORMAS),
    nota: e.nota === 'sim' || e.nota === true ? true : e.nota === 'nao' || e.nota === false ? false : null,
    obs: txt(e.obs, 600),
  };
  const soma = itens.reduce((s, i) => s + centavos((i.qtd || 0) * (i.preco || 0)), 0);
  p.total = Math.max(soma + centavos(p.frete) - centavos(p.desconto), 0) / 100;
  p.parcelas = (Array.isArray(e.parcelas) ? e.parcelas : []).slice(0, 24).map(x => ({ data: data(x.data), valor: reais(x.valor), pago: x.pago === true })).filter(x => x.valor);
  return p;
}
const proximo = lista => 'SPK-' + String(lista.reduce((m, p) => Math.max(m, parseInt((String(p.codigo).match(/^SPK-(\d+)$/) || [])[1] || 0, 10)), 0) + 1).padStart(3, '0');

module.exports = async (req, res, s) => {
  // Só o diretor (diretor, 14/12: "somente eu terei acesso"): exige a área admin; "sacrapacks" não se dá pelo site.
  if (!s || !s.a.includes('admin')) return L.responder(res, 401, { erro: 'Os pedidos da SACRAPACKS são só do diretor.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });

  if (req.method === 'GET') {
    if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, clientes: CLIENTES_DEMO, pedidos: PEDIDOS_DEMO });
    let clientes = [], erroClientes = null;
    try { clientes = (await L.ponte('listarClientes', { base: 'sacrapacks' })).clientes || []; }
    catch (e) { console.error('spk listarClientes', e.message); erroClientes = 'Não consegui ler os clientes da SACRAPACKS agora.'; }
    try {
      const arq = await L.ghLer(ARQ);
      const pedidos = arq ? (JSON.parse(arq.texto).pedidos || []) : [];
      const porCod = Object.fromEntries(clientes.map(c => [c.codigo, c]));
      for (const p of pedidos) if (porCod[p.cliente]) p.nomeCliente = porCod[p.cliente].nome; // nome só na tela, nunca gravado
      return L.responder(res, 200, { ok: true, clientes, erroClientes, pedidos });
    } catch (e) {
      console.error('spk pedidos', e.message);
      return L.responder(res, 502, { erro: 'Não consegui ler os pedidos da SACRAPACKS agora.' });
    }
  }

  if (!L.exigirPost(req, res)) return;
  const corpo = req.body || {};
  const ent = corpo.pedido || {}, cli = corpo.cliente || {};
  const editar = /^SPK-\d{3,4}$/.test(String(ent.codigo || '')) ? String(ent.codigo) : null;
  const novo = montarPedido(ent);
  if (!novo.itens.length) return L.responder(res, 400, { erro: 'Coloque pelo menos um item com quantidade.' });
  const somaParc = novo.parcelas.reduce((s, x) => s + centavos(x.valor), 0);
  if (novo.parcelas.length && somaParc !== centavos(novo.total)) return L.responder(res, 400, { erro: `As parcelas somam R$ ${(somaParc / 100).toFixed(2).replace('.', ',')}, mas o total é R$ ${novo.total.toFixed(2).replace('.', ',')}. Ajuste antes de salvar.` });
  const codCliente = /^SPK-C\d{2,4}$/i.test(String(cli.codigo || '')) ? String(cli.codigo).toUpperCase() : null;
  if (!codCliente && !txt(cli.nome)) return L.responder(res, 400, { erro: 'Escolha o cliente ou cadastre um novo (falta o nome da empresa).' });

  const t = L.agoraBR();
  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, codigo: editar || 'SPK-903', cliente: codCliente || 'SPK-C93', pedido: novo });
  try {
    let cliente = codCliente;
    const dadosCli = { nome: txt(cli.nome, 120), contato: txt(cli.contato, 80), telefone: txt(cli.telefone, 40), email: txt(cli.email, 120), documento: txt(cli.documento, 30),
      endereco: txt(cli.endereco, 200), bairro: txt(cli.bairro, 80), cidade: txt(cli.cidade, 60), obs: txt(cli.obs, 300) };
    if (!cliente || cli.alterado) cliente = (await L.ponte('salvarCliente', { base: 'sacrapacks', cliente: { codigo: cliente || '', ...dadosCli } })).codigo;
    if (!novo.cidade && dadosCli.cidade) novo.cidade = dadosCli.cidade;
    if (!novo.bairro && dadosCli.bairro) novo.bairro = dadosCli.bairro;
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
        Object.assign(p, novo, { cliente });
        p.historico = (p.historico || []).concat({ em: t.iso, por: s.u, acao: 'editado' + (mudou.length ? ': ' + mudou.join(', ') : ' (sem mudança)') });
        msg = `SACRAPACKS ${editar}: editado (${s.u})`;
      } else {
        codigo = proximo(j.pedidos);
        j.pedidos.push({ codigo, cliente, ...novo, criadoEm: t.iso, historico: [{ em: t.iso, por: s.u, acao: 'criado no site' }] });
        msg = `SACRAPACKS ${codigo}: novo pedido (${s.u})`;
      }
      j.atualizado = t.iso;
      try {
        await L.ghGravar(ARQ, JSON.stringify(j, null, 2) + '\n', msg, arq && arq.sha);
        return L.responder(res, 200, { ok: true, codigo, cliente });
      } catch (e) { if (!e.conflito) throw e; }
    }
    return L.responder(res, 409, { erro: 'Outra pessoa gravou ao mesmo tempo. Toque em Salvar de novo.' });
  } catch (e) {
    console.error('spk pedido', e.message);
    const velha = /desconhecida|não encontrad/.test(e.message);
    return L.responder(res, 502, { erro: velha ? 'A ponte do Drive ainda não tem os clientes da SACRAPACKS (falta a versão 8). Nada foi gravado.' : 'Não consegui gravar agora. Nada se perdeu na tela: tente de novo.' });
  }
};

// POST /api/enviar  { tipo, dados, fotos?: { foto, comprovante, comprovanteConsig, comprovanteDevolucao } (base64) }
// Grava a ficha no GitHub (sem dado pessoal) e a foto no Drive. Ninguém edita depois: correção é outra ficha.
const L = require('./_lib');

const PRACAS = ['castelo', 'cidade-nova', 'gutierrez', 'evento', 'outra'];
const NOTAS = [2, 5, 10, 20, 50, 100];
const ORIGENS = ['delivery', 'beertruck', 'geral'];
// Fotos aceitas: a da chopeira/recibo e os comprovantes de pagamento (roteiro §3A).
const FOTOS = { foto: null, fotoNumero: null, comprovante: 'comprovantes', comprovanteConsig: 'comprovantes', comprovanteDevolucao: 'comprovantes' };

function limpar(v, prof = 0) {
  if (prof > 3) return null;
  if (typeof v === 'string') return v.slice(0, 1000);
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean' || v === null) return v;
  if (Array.isArray(v)) return v.slice(0, 20).map(x => limpar(x, prof + 1));
  if (typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).slice(0, 60)) if (/^[a-zA-Z0-9_-]{1,40}$/.test(k)) o[k] = limpar(v[k], prof + 1);
    return o;
  }
  return null;
}
const num = x => { const n = Number(String(x ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };

function somarDinheiro(bloco = {}) {
  let total = num(bloco.moedas);
  for (const n of NOTAS) total += n * Math.floor(num(bloco['n' + n]));
  return Math.round(total * 100) / 100;
}

async function atualizarPedido(codigo, mudar, mensagem) {
  const ARQ = 'operacao/delivery/pedidos.json';
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const arq = await L.ghLer(ARQ);
    if (!arq) return;
    const j = JSON.parse(arq.texto);
    const p = (j.pedidos || []).find(x => x.codigo === codigo);
    if (!p) return;
    mudar(p);
    j.atualizado = L.agoraBR().iso;
    try { await L.ghGravar(ARQ, JSON.stringify(j, null, 2) + '\n', mensagem, arq.sha); return; }
    catch (e) { if (!e.conflito) throw e; }
  }
}

module.exports = async (req, res) => {
  if (!L.exigirPost(req, res)) return;
  const s = L.sessao(req);
  const corpo = req.body || {};
  const tipo = String(corpo.tipo || '');
  if (!(tipo in L.AREAS_POR_TIPO)) return L.responder(res, 400, { erro: 'Tipo de ficha desconhecido.' });
  if (!L.podeUsar(s, L.AREAS_POR_TIPO[tipo])) return L.responder(res, 401, { erro: 'Faça o login (ou você não tem acesso a esta ficha).' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });

  const dados = limpar(corpo.dados || {});
  if (JSON.stringify(dados).length > 20000) return L.responder(res, 413, { erro: 'Ficha grande demais.' });
  const t = L.agoraBR();
  const reg = { tipo, enviadoEm: t.iso, por: s.u, nome: s.n, dados };
  const fotos = {};
  const fb = corpo.fotos && typeof corpo.fotos === 'object' ? corpo.fotos : {};
  for (const k of Object.keys(FOTOS)) if (typeof fb[k] === 'string' && fb[k]) fotos[k] = fb[k];
  if (!fotos.foto && corpo.foto && corpo.foto.base64) fotos.foto = String(corpo.foto.base64);
  if (Object.values(fotos).reduce((a, b) => a + b.length, 0) > 4_200_000) return L.responder(res, 413, { erro: 'Fotos grandes demais. Tente mandar de novo.' });
  let caminho, destinoFoto, nomeFoto, rotulo;

  if (tipo === 'entrega' || tipo === 'recolha') {
    const pedido = String(dados.pedido || '');
    if (!/^P-\d{3}(\.\d{1,2})?$/.test(pedido)) return L.responder(res, 400, { erro: 'Escolha o pedido.' });
    caminho = `operacao/delivery/checklists/${t.mes}/${t.carimbo}-${pedido}-${tipo}.json`;
    destinoFoto = 'checklists'; nomeFoto = `${t.dia}-${pedido}-${tipo}.jpg`; rotulo = `${tipo} ${pedido}`;
    const precisa = [['comprovante', ['tudo', 'parte'].includes(dados.recebeu) && num(dados.valorRecebido) > 0, 'Tire a foto do comprovante do pagamento.'],
      ['comprovanteConsig', dados.recebeuConsig === 'sim', 'Tire a foto do comprovante do consignado.'],
      ['comprovanteDevolucao', dados.devolveuConsig === 'sim', 'Tire a foto do comprovante da devolução.']];
    for (const [k, exige, erro] of precisa) if (exige && !fotos[k]) return L.responder(res, 400, { erro });
    if (['tudo', 'parte'].includes(dados.recebeu) && !num(dados.valorRecebido)) return L.responder(res, 400, { erro: 'Diga quanto recebeu.' });
  } else if (tipo === 'estoque-semanal') {
    caminho = `operacao/delivery/estoque/${t.mes}/${t.carimbo}-contagem.json`; rotulo = 'contagem de estoque';
  } else if (tipo === 'caixa' || tipo === 'estoque-praca') {
    const praca = String(dados.praca || '');
    if (!PRACAS.includes(praca)) return L.responder(res, 400, { erro: 'Escolha a praça.' });
    if (tipo === 'caixa') {
      reg.totais = { entrada: somarDinheiro(dados.entrada), saida: somarDinheiro(dados.saida),
        vaga: num(dados.vaga), limpeza: num(dados.limpeza) };
      reg.totais.despesas = Math.round((reg.totais.vaga + reg.totais.limpeza) * 100) / 100;
    }
    caminho = `operacao/beertruck/${t.mes}/${t.dia}-${praca}-${tipo === 'caixa' ? 'caixa' : 'estoque'}-${t.carimbo.slice(11)}.json`;
    rotulo = `${tipo === 'caixa' ? 'caixa' : 'estoque'} ${praca}`;
  } else if (tipo === 'recibo') {
    const origem = String(dados.origem || '');
    if (!ORIGENS.includes(origem)) return L.responder(res, 400, { erro: 'Diga de onde é a despesa.' });
    if (!num(dados.valor)) return L.responder(res, 400, { erro: 'Informe o valor.' });
    if (!fotos.foto) return L.responder(res, 400, { erro: 'Tire a foto do recibo.' });
    caminho = `financeiro/recibos/${t.mes}/${t.carimbo}-${origem}.json`;
    destinoFoto = 'recibos'; nomeFoto = `${t.carimbo}-${origem}-recibo.jpg`; rotulo = `recibo ${origem} R$ ${num(dados.valor)}`;
  } else if (tipo === 'correcao') {
    if (!String(dados.texto || '').trim()) return L.responder(res, 400, { erro: 'Explique a correção.' });
    reg.situacao = 'aguardando aprovo do diretor';
    caminho = `operacao/correcoes/${t.mes}/${t.carimbo}-${s.u}.json`; rotulo = 'pedido de correção';
  }

  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, caminho, registro: reg });

  try {
    if (destinoFoto) for (const [k, b64] of Object.entries(fotos)) {
      const nome = k === 'foto' ? nomeFoto : nomeFoto.replace(/\.jpg$/, `-${k}.jpg`);
      const f = await L.ponte('foto', { destino: FOTOS[k] || destinoFoto, mes: t.mes, nome, base64: b64 });
      reg[k] = { arquivo: nome, driveId: f.id };
    }
    await L.ghGravar(caminho, JSON.stringify(reg, null, 2) + '\n', `Sistema interno: ${rotulo} (${s.u})`);
    // Pagamento recebido na hora e consignado (roteiro §3A): soma no pedido, com o comprovante.
    const pagamento = p => {
      if (['tudo', 'parte'].includes(dados.recebeu) && num(dados.valorRecebido) > 0) {
        const v = num(dados.valorRecebido);
        p.recebimentos = (p.recebimentos || []).concat({ em: t.iso, valor: v, forma: dados.formaPagamento || null, por: s.u, ficha: tipo, comprovante: reg.comprovante?.driveId || null });
        p.recebido = Math.round(((typeof p.recebido === 'number' ? p.recebido : 0) + v) * 100) / 100;
        if (dados.recebeu === 'tudo' || (typeof p.valor === 'number' && p.recebido >= p.valor)) p.pago = true;
      }
      if (p.consignado && dados.recebeuConsig === 'sim') Object.assign(p.consignado, { cobrado: num(dados.valorConsig), cobradoEm: t.iso, comprovanteCobranca: reg.comprovanteConsig?.driveId || null });
      if (p.consignado && dados.devolveuConsig === 'sim') Object.assign(p.consignado, { devolvido: num(dados.valorDevolvido), devolvidoEm: t.iso, comprovanteDevolucao: reg.comprovanteDevolucao?.driveId || null });
    };
    if (tipo === 'entrega') {
      await atualizarPedido(dados.pedido, p => {
        p.status = dados.naoEntregue ? 'nao-entregue' : 'entregue'; p.entregueEm = t.iso; pagamento(p);
        if (!dados.naoEntregue && dados.numerosChopeira) p.chopeirasInstaladas = String(dados.numerosChopeira).split(', ').filter(Boolean).slice(0, 8);
      }, `Pedido ${dados.pedido}: ${dados.naoEntregue ? 'não entregue' : 'entregue'} (${s.u})`);
    } else if (tipo === 'recolha') {
      await atualizarPedido(dados.pedido, p => {
        p.status = 'recolhido'; p.recolhidoEm = t.iso; pagamento(p);
        if (dados.numerosChopeira) p.chopeirasRecolhidas = String(dados.numerosChopeira).split(', ').filter(Boolean).slice(0, 8);
      },
        `Pedido ${dados.pedido}: recolhido (${s.u})`);
    }
    return L.responder(res, 200, { ok: true, caminho });
  } catch (e) {
    console.error('enviar', e.message);
    return L.responder(res, 502, { erro: 'Não consegui gravar agora. Nada foi perdido na tela: tente enviar de novo.' });
  }
};

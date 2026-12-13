// /api/patrimonio  -> inventário com número de patrimônio (área "inventario" ou admin, v1.9). SISTEMA-INTERNO.md §14 (diretor, 13/12).
//   GET  -> itens do operacao/patrimonio.json (GitHub, sem dado pessoal)
//   POST { item } -> cria (próximo número da sigla) ou edita um item; nada é apagado (baixado fica como "baixado")
const L = require('./_lib');
const ARQ = 'operacao/patrimonio.json';
const SIGLAS = { chopeira: 'CH', co2: 'CO', extratora: 'EX', regulador: 'RG', barril: 'BR', eletrica: 'EL', moveis: 'MV', outros: 'OU' };
const SITUACOES = ['deposito', 'conserto', 'comodato', 'baixado'];

const DEMO_ITENS = [
  { numero: 'CH-01', categoria: 'chopeira', descricao: 'Chopeira inox (exemplo)', marca: 'Exemplo', voltagem: '110 V', torneiras: 1, situacao: 'deposito', obs: '' },
  { numero: 'CH-07', categoria: 'chopeira', descricao: 'Chopeira frente vermelha (exemplo)', marca: 'Exemplo', voltagem: '220 V', torneiras: 1, situacao: 'deposito', obs: '' },
  { numero: 'CH-05', categoria: 'chopeira', descricao: 'Chopeira 2 torneiras (exemplo)', marca: 'Exemplo', voltagem: '110 V', torneiras: 2, situacao: 'deposito', obs: '' },
  { numero: 'CO-01', categoria: 'co2', descricao: 'Cilindro de CO₂ 9 kg (exemplo)', marca: '', voltagem: '', torneiras: null, situacao: 'conserto', obs: 'Recarga (exemplo)' },
];

const txt = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

module.exports = async (req, res) => {
  const s = L.sessao(req);
  if (!L.podeUsar(s, 'inventario')) return L.responder(res, 401, { erro: 'Você não tem acesso ao inventário.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });

  if (req.method === 'GET') {
    if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, itens: DEMO_ITENS });
    try {
      const arq = await L.ghLer(ARQ);
      return L.responder(res, 200, { ok: true, itens: arq ? (JSON.parse(arq.texto).itens || []) : [] });
    } catch (e) {
      console.error('patrimonio', e.message);
      return L.responder(res, 502, { erro: 'Não consegui carregar o inventário agora.' });
    }
  }

  if (!L.exigirPost(req, res)) return;
  const e = (req.body || {}).item || {};
  const categoria = SIGLAS[e.categoria] ? e.categoria : null;
  if (!categoria) return L.responder(res, 400, { erro: 'Escolha a categoria.' });
  if (!txt(e.descricao)) return L.responder(res, 400, { erro: 'Escreva a descrição do item.' });
  const dados = {
    categoria, descricao: txt(e.descricao), marca: txt(e.marca, 80),
    voltagem: ['110 V', '220 V', 'bivolt'].includes(e.voltagem) ? e.voltagem : '',
    torneiras: [1, 2, 3, 4].includes(Number(e.torneiras)) ? Number(e.torneiras) : null,
    situacao: SITUACOES.includes(e.situacao) ? e.situacao : 'deposito',
    obs: txt(e.obs, 400),
  };
  const editar = /^[A-Z]{2}-\d{2,4}$/.test(String(e.numero || '')) ? String(e.numero) : null;
  const t = L.agoraBR();
  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, numero: editar || SIGLAS[categoria] + '-99' });
  try {
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const arq = await L.ghLer(ARQ);
      const j = arq ? JSON.parse(arq.texto) : { itens: [] };
      j.itens = j.itens || [];
      let numero = editar, msg;
      if (editar) {
        const it = j.itens.find(x => x.numero === editar);
        if (!it) return L.responder(res, 404, { erro: 'Item ' + editar + ' não encontrado.' });
        const mudou = Object.keys(dados).filter(k => JSON.stringify(it[k] ?? null) !== JSON.stringify(dados[k] ?? null));
        Object.assign(it, dados);
        it.historico = (it.historico || []).concat({ em: t.iso, por: s.u, acao: 'editado' + (mudou.length ? ': ' + mudou.join(', ') : ' (sem mudança)') });
        msg = `Inventário ${editar}: editado (${s.u})`;
      } else {
        const sigla = SIGLAS[categoria];
        const maior = j.itens.reduce((m, x) => { const r = String(x.numero).match(new RegExp('^' + sigla + '-(\\d+)$')); return r ? Math.max(m, +r[1]) : m; }, 0);
        numero = sigla + '-' + String(maior + 1).padStart(2, '0');
        j.itens.push({ numero, ...dados, historico: [{ em: t.iso, por: s.u, acao: 'cadastrado no site' }] });
        msg = `Inventário ${numero}: novo item (${s.u})`;
      }
      j.atualizado = t.iso;
      try {
        await L.ghGravar(ARQ, JSON.stringify(j, null, 2) + '\n', msg, arq && arq.sha);
        return L.responder(res, 200, { ok: true, numero });
      } catch (err) { if (!err.conflito) throw err; }
    }
    return L.responder(res, 409, { erro: 'Outra pessoa gravou ao mesmo tempo. Tente de novo.' });
  } catch (err) {
    console.error('patrimonio', err.message);
    return L.responder(res, 502, { erro: 'Não consegui gravar agora. Tente de novo.' });
  }
};

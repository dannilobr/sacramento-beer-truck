// Sistema interno da Chopp BH (R-010): telas do celular. Cada página diz qual ficha é em <body data-pagina="...">.
(function () {
  'use strict';
  const LINK_INSTRUCOES = 'https://www.choppbh.com.br/como-usar-chopeira/';
  const PRACAS = [['castelo', 'Castelo (quarta)'], ['cidade-nova', 'Cidade Nova (quinta)'], ['gutierrez', 'Gutierrez (sexta)'], ['evento', 'Evento'], ['outra', 'Outra']];
  const NOTAS = [2, 5, 10, 20, 50, 100];
  const STATUS = { 'a-entregar': 'A entregar', entregue: 'Entregue · a recolher', 'nao-entregue': 'Não entregue', recolhido: 'Recolhido', cancelado: 'Cancelado' };
  const SN = [['sim', 'Sim'], ['nao', 'Não']];
  const SNNA = [['sim', 'Sim'], ['nao', 'Não'], ['na', 'Não se aplica']];

  // ---------- Pagamento pendente e consignado (diretor, 10/12; roteiro §3A) ----------
  const reais = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
  const numOk = v => typeof v === 'number' && Number.isFinite(v);
  function falta(p) {
    if (!p || p.pago) return 0;
    if (numOk(p.valor)) return Math.max(Math.round((p.valor - (numOk(p.recebido) ? p.recebido : 0)) * 100) / 100, 0);
    return null; // pendente, mas sem valor informado
  }
  function textoPendencia(p) {
    const f = falta(p);
    if (f === 0) return '';
    return f == null ? 'Pagamento pendente: valor não informado. Confira com o diretor.'
      : `Falta receber ${reais(f)}` + (numOk(p.valor) ? ` (recebido ${reais(numOk(p.recebido) ? p.recebido : 0)} de ${reais(p.valor)})` : '');
  }
  function textoConsignado(p) {
    const c = p && p.consignado;
    if (!c) return '';
    return `Consignado: ${c.barris || 'barril'}${numOk(c.valor) ? ' · ' + reais(c.valor) : ''} · ` + (c.pagoAntecipado === true ? 'PAGO ANTECIPADO' : c.pagoAntecipado === false ? 'não pago' : 'pagamento a confirmar');
  }
  const CAMPOS_RECEBER = [
    { t: 'aviso', k: 'avisoPag' },
    { t: 'op', k: 'recebeu', r: 'Recebeu o que faltava?', ops: [['tudo', 'Sim, tudo'], ['parte', 'Só uma parte'], ['nao', 'Não recebeu']] },
    { t: 'din', k: 'valorRecebido', r: 'Quanto recebeu agora (R$)?', quandoNao: ['recebeu', 'nao'] },
    { t: 'op', k: 'formaPagamento', r: 'Como pagou?', ops: [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão']], quandoNao: ['recebeu', 'nao'] },
    { t: 'foto', k: 'comprovante', r: 'Foto do comprovante', ajuda: 'Pix ou cartão: foto ou print do comprovante. Dinheiro: foto do recibo assinado.', obrig: true, quandoNao: ['recebeu', 'nao'] },
    { t: 'texto', k: 'motivoNaoRecebeu', r: 'Por que não recebeu?', quando: ['recebeu', 'nao'], multi: true },
  ];
  // Número da chopeira (diretor, 10/12; roteiro §3 4A e §4 2A)
  const normCH = t => [...new Set((String(t || '').match(/\d+/g) || []).map(n => 'CH-' + String(parseInt(n, 10)).padStart(2, '0')))];
  const chEsperadas = p => !p ? [] : Array.isArray(p.chopeiras) && p.chopeiras.length ? p.chopeiras : normCH((String(p.levar || '').match(/CH-\d+/g) || []).join(' '));
  const chInstaladas = p => p && Array.isArray(p.chopeirasInstaladas) && p.chopeirasInstaladas.length ? p.chopeirasInstaladas : chEsperadas(p);
  const CONSIG_COBRAR = [['consignado', 'usado'], ['consigPago', 'nao']];
  const CONSIG_DEVOLVER = [['consignado', 'nao-usado'], ['consigPago', 'sim']];

  // ---------- Fichas (itens pedidos pelo diretor em 10/12/2026) ----------
  const FICHAS = {
    entrega: {
      titulo: 'Checklist de entrega', area: 'delivery', tipo: 'entrega',
      blocos: [
        { t: 'Pedido', campos: [
          { t: 'pedido', k: 'pedido', r: 'Qual pedido?', status: ['a-entregar', 'nao-entregue'] },
          // Diretor, 11/12: ao iniciar a entrega o checklist já aparece inteiro; "Não consegui" fica como exceção.
          { t: 'op', k: 'situacao', r: 'Situação da entrega', ajuda: 'Siga o checklist abaixo item por item. Só marque "Não consegui entregar" se não der para entregar.', padrao: 'entregue', ops: [['entregue', '✅ Entregando'], ['nao-entregue', '❌ Não consegui entregar']] },
          { t: 'texto', k: 'motivo', r: 'Por que não entregou?', quando: ['situacao', 'nao-entregue'], multi: true },
        ] },
        { t: '💰 Receber ANTES de montar', quando: [['situacao', 'entregue'], ['temPendencia', 'sim']], campos: CAMPOS_RECEBER },
        { t: 'O que foi entregue', quando: ['situacao', 'entregue'], campos: [
          { t: 'op', k: 'chopeiras', r: 'Quantas chopeiras?', ops: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['0', 'Sem chopeira']] },
          { t: 'op', k: 'voltagem', r: 'Voltagem da chopeira', ops: [['110', '110 V'], ['220', '220 V']], quandoNao: ['chopeiras', '0'] },
          { t: 'numChopeira', k: 'numerosChopeira', modo: 'entrega', r: 'Número da chopeira que você está instalando', quandoNao: ['chopeiras', '0'] },
          { t: 'op', k: 'chopeiraConfere', r: 'O número confere com o pedido?', ops: [['sim', 'Sim, confere'], ['nao', 'Não confere']], quandoNao: ['chopeiras', '0'] },
          { t: 'texto', k: 'motivoChopeira', r: 'Por que é outra chopeira? Quem autorizou?', multi: true, quando: ['chopeiraConfere', 'nao'] },
          { t: 'foto', k: 'fotoNumero', r: 'Foto do número da chopeira', ajuda: 'Foto da etiqueta com o número (CH-…).', obrig: true, quandoNao: ['chopeiras', '0'] },
          { t: 'tamanhos', k: 'barris', r: 'Barris entregues', ajuda: 'Marque o ✓ no tamanho e diga quantos.' },
          { t: 'cilindros', k: 'cilindros', r: 'Cilindro de CO₂' },
          { t: 'op', k: 'copos', r: 'Entregou os copos?', ops: SNNA },
        ] },
        { t: 'Instalação', quando: ['situacao', 'entregue'], campos: [
          { t: 'op', k: 'tomada', r: 'Mediu a tomada com o medidor de tensão ANTES de instalar? Deu quanto?', ajuda: 'Use a tomadinha que mede a tensão.', ops: [['110', '110 V'], ['220', '220 V'], ['nao', 'Não medi']] },
          { t: 'op', k: 'confirmouVoltagem', r: 'Confirmou a voltagem da tomada com o cliente?', ops: SN },
          { t: 'op', k: 'transformador', r: 'Vai usar transformador?', ops: SN },
          { t: 'aviso', k: 'avisoTransf', quando: ['transformador', 'sim'], texto: '⚠️ ATENÇÃO DOBRADA com o transformador. Ele tem ENTRADA e SAÍDA de 110 V e 220 V. A ENTRADA vai na tomada do local (a voltagem que você mediu). A SAÍDA tem que ser igual à chopeira: chopeira 220 V → saída 220 V; chopeira 110 V → saída 110 V. Sempre confira antes de ligar.' },
          { t: 'op', k: 'transfEntrada', r: 'A ENTRADA do transformador está ligada na tomada de:', ops: [['110', '110 V'], ['220', '220 V']], quando: ['transformador', 'sim'] },
          { t: 'op', k: 'transfSaida', r: 'A chopeira está ligada na SAÍDA de:', ops: [['110', '110 V'], ['220', '220 V']], quando: ['transformador', 'sim'] },
          { t: 'aviso', k: 'avisoErroTransf', quando: ['transformador', 'sim'] },
          { t: 'op', k: 'transfConfirmou', r: 'Conferiu entrada e saída ANTES de ligar a chopeira?', ops: SN, quando: ['transformador', 'sim'] },
          { t: 'op', k: 'testou', r: 'Testou o equipamento (gelando e servindo)?', ops: SN },
          { t: 'op', k: 'vazamento', r: 'Verificou se tem vazamento?', ops: [['sem', 'Sem vazamento'], ['com', 'Tem vazamento'], ['nao', 'Não verifiquei']] },
          { t: 'op', k: 'mangueiras', r: 'Mangueiras em bom estado e limpas?', ops: SN },
        ] },
        { t: 'Orientação ao cliente', quando: ['situacao', 'entregue'], campos: [
          { t: 'op', k: 'orientouLigar', r: 'Mostrou como LIGAR e DESLIGAR o equipamento?', ops: SN },
          { t: 'op', k: 'orientouTorneira', r: 'Torneira italiana: ensinou o colarinho, a tirar o chope e a regular a vazão?', ops: SNNA },
          { t: 'op', k: 'orientouExtensao', r: 'Avisou: não usar extensão sem análise prévia?', ops: SN },
          { t: 'op', k: 'orientouVentilacao', r: 'Avisou: não cobrir a chopeira nem a ventilação?', ops: SN },
          { t: 'link' },
          { t: 'op', k: 'enviouLink', r: 'Entregou o link de instruções ao cliente?', ops: SN },
        ] },
        { t: 'Foto e observação', campos: [
          { t: 'foto', r: 'Foto da chopeira instalada', obrig: ['situacao', 'entregue'] },
          { t: 'texto', k: 'obs', r: 'Observação', multi: true, opcional: true },
        ] },
      ],
    },
    recolha: {
      titulo: 'Checklist de recolha', area: 'delivery', tipo: 'recolha',
      blocos: [
        { t: 'Pedido', campos: [{ t: 'pedido', k: 'pedido', r: 'Qual pedido?', status: ['entregue'], mostraPago: true }] },
        { t: '💰 Pagamento pendente', quando: ['temPendencia', 'sim'], campos: CAMPOS_RECEBER },
        { t: 'Antes de desmontar', campos: [
          { t: 'op', k: 'temChopeira', r: 'Vai retirar chopeira neste pedido?', ops: SN },
          { t: 'numChopeira', k: 'numerosChopeira', modo: 'recolha', r: 'Número da chopeira que você está retirando', quando: ['temChopeira', 'sim'] },
          { t: 'op', k: 'chopeiraConfere', r: 'É a mesma chopeira que foi instalada?', ops: [['sim', 'Sim, é a mesma'], ['nao', 'Não é']], quando: ['temChopeira', 'sim'] },
          { t: 'texto', k: 'motivoChopeira', r: 'O que aconteceu? Onde está a chopeira instalada?', multi: true, quando: [['temChopeira', 'sim'], ['chopeiraConfere', 'nao']] },
          { t: 'foto', k: 'fotoNumero', r: 'Foto do número da chopeira', ajuda: 'Foto da etiqueta com o número (CH-…).', obrig: true, quando: ['temChopeira', 'sim'] },
          { t: 'op', k: 'testouAntes', r: 'Testou a chopeira antes de sair: está refrigerando?', ops: SN },
          { t: 'op', k: 'esgotou', r: 'Esgotou o chope da mangueira com água?', ops: SN },
          { t: 'op', k: 'limpou', r: 'Limpou a chopeira e passou o pano?', ops: SN },
          { t: 'op', k: 'bandeja', r: 'Tinha pia: lavou a bandejinha (pingadeira)?', ops: SNNA },
        ] },
        { t: 'O que recolheu', campos: [
          { t: 'op', k: 'gas', r: 'Gás (cilindro)', ops: SNNA },
          { t: 'op', k: 'extensao', r: 'Extensão', ops: SNNA },
          { t: 'op', k: 'balde', r: 'Balde', ops: SNNA },
          { t: 'op', k: 'pingadeira', r: 'Pingadeira', ops: SNNA },
          { t: 'tamanhos', k: 'barris', r: 'Barris recolhidos', ajuda: 'Marque o ✓ no tamanho e diga quantos.' },
        ] },
        { t: 'Chope que sobrou', campos: [
          { t: 'op', k: 'sobrou', r: 'Sobrou chope?', ops: SN },
          { t: 'num', k: 'litrosSobra', r: 'Quanto sobrou (litros, aproximado)?', quando: ['sobrou', 'sim'] },
          { t: 'op', k: 'sobraCamara', r: 'Voltou para a câmara fria?', ops: SN, quando: ['sobrou', 'sim'] },
          { t: 'op', k: 'consignado', r: 'Tinha barril consignado?', ops: [['nao-tinha', 'Não tinha'], ['usado', 'Sim, usado'], ['nao-usado', 'Sim, NÃO usado']] },
          { t: 'op', k: 'consignadoCamara', r: 'O consignado voltou DIRETO para a câmara fria?', ops: SN, quando: ['consignado', 'nao-usado'] },
          { t: 'aviso', k: 'avisoConsig', quandoNao: ['consignado', 'nao-tinha'] },
          { t: 'op', k: 'recebeuConsig', r: 'Cobrou o consignado usado?', ops: [['sim', 'Sim, recebi'], ['nao', 'Não recebi']], quando: CONSIG_COBRAR },
          { t: 'din', k: 'valorConsig', r: 'Quanto recebeu do consignado (R$)?', quando: [...CONSIG_COBRAR, ['recebeuConsig', 'sim']] },
          { t: 'foto', k: 'comprovanteConsig', r: 'Foto do comprovante do consignado', obrig: true, quando: [...CONSIG_COBRAR, ['recebeuConsig', 'sim']] },
          { t: 'op', k: 'devolveuConsig', r: 'Devolveu ao cliente o valor pago do consignado?', ops: [['sim', 'Sim, devolvi'], ['nao', 'Ainda não']], quando: CONSIG_DEVOLVER },
          { t: 'din', k: 'valorDevolvido', r: 'Quanto devolveu (R$)?', quando: [...CONSIG_DEVOLVER, ['devolveuConsig', 'sim']] },
          { t: 'foto', k: 'comprovanteDevolucao', r: 'Foto do comprovante da devolução', obrig: true, quando: [...CONSIG_DEVOLVER, ['devolveuConsig', 'sim']] },
          { t: 'texto', k: 'motivoConsig', r: 'Por que não? O que foi combinado?', multi: true, quando: [['recebeuConsig', 'nao']] },
          { t: 'texto', k: 'motivoDevolucao', r: 'Por que não devolveu? O que foi combinado?', multi: true, quando: [...CONSIG_DEVOLVER, ['devolveuConsig', 'nao']] },
        ] },
        { t: 'Fim', campos: [
          { t: 'op', k: 'conferidos', r: 'Conferiu os equipamentos depois da recolha?', ops: SN },
          { t: 'foto', r: 'Foto da chopeira', obrig: true },
          { t: 'texto', k: 'obs', r: 'Observação', multi: true, opcional: true },
        ] },
      ],
    },
    'estoque-semanal': {
      titulo: 'Estoque total · contagem semanal', area: 'delivery', tipo: 'estoque-semanal',
      blocos: [
        { t: 'Barris CHEIOS', campos: [{ t: 'barris', k: 'cheios', r: 'Marca, tamanho e quantidade' }] },
        { t: 'Vasilhames (barris VAZIOS da empresa)', campos: [
          { t: 'tamanhos', k: 'vazios', r: 'Vasilhames vazios', ajuda: 'Marque o ✓ no tamanho e diga quantos.' },
        ] },
        { t: 'Observação', campos: [{ t: 'texto', k: 'obs', r: 'Observação', multi: true, opcional: true }] },
      ],
    },
    caixa: {
      titulo: 'Beer Truck · caixa do dia', area: 'beertruck', tipo: 'caixa',
      blocos: [
        { t: 'Dia e praça', campos: [{ t: 'data', k: 'dia', r: 'Dia' }, { t: 'op', k: 'praca', r: 'Praça', ops: PRACAS }] },
        { t: 'Entrada', campos: [{ t: 'notas', k: 'entrada', r: 'Quantas notas de cada' }] },
        { t: 'Saída', campos: [{ t: 'notas', k: 'saida', r: 'Quantas notas de cada' }] },
        { t: 'Despesas', campos: [
          { t: 'din', k: 'vaga', r: 'Vaga (R$)', ajuda: 'Coloque 0 se não teve' },
          { t: 'din', k: 'limpeza', r: 'Limpeza (R$)', ajuda: 'Coloque 0 se não teve' },
        ] },
        { t: 'Observação', campos: [{ t: 'texto', k: 'obs', r: 'Observação', multi: true, opcional: true }] },
      ],
    },
    'estoque-praca': {
      titulo: 'Beer Truck · estoque do dia', area: 'beertruck', tipo: 'estoque-praca',
      blocos: [
        { t: 'Dia e praça', campos: [{ t: 'data', k: 'dia', r: 'Dia' }, { t: 'op', k: 'praca', r: 'Praça', ops: PRACAS }] },
        { t: 'Chope', campos: [
          { t: 'num', k: 'litros', r: 'Quanto saiu de chope (litros, aproximado)?' },
          { t: 'num', k: 'abertos', r: 'Quantos barris ABRIU no dia?' },
          { t: 'num', k: 'esvaziados', r: 'Quantos barris ESVAZIOU no dia?' },
        ] },
        { t: 'Observação', campos: [{ t: 'texto', k: 'obs', r: 'Observação', multi: true, opcional: true }] },
      ],
    },
    recibo: {
      titulo: 'Recibos de despesas', area: 'recibos', tipo: 'recibo',
      blocos: [
        { t: 'Recibo', campos: [
          { t: 'foto', r: 'Foto do recibo', obrig: true },
          { t: 'data', k: 'dia', r: 'Dia da despesa' },
          { t: 'op', k: 'origem', r: 'De onde é a despesa?', ops: [['delivery', 'Delivery'], ['beertruck', 'Beer Truck'], ['geral', 'Geral']] },
          { t: 'din', k: 'valor', r: 'Valor (R$)' },
          { t: 'texto', k: 'descricao', r: 'O que foi?', ajuda: 'Ex.: gasolina, gelo, CO₂, copos' },
          { t: 'texto', k: 'obs', r: 'Observação', multi: true, opcional: true },
        ] },
      ],
    },
  };

  // ---------- Utilidades ----------
  const $ = (s, el = document) => el.querySelector(s);
  const h = (tag, attrs = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    for (const f of filhos.flat()) if (f != null) e.append(f.nodeType ? f : document.createTextNode(String(f)));
    return e;
  };
  const real = v => 'R$ ' + (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dataBR = d => d ? d.split('-').reverse().join('/') : '—';
  // Atalhos de mapa e WhatsApp para o entregador (diretor, 11/12).
  const IPHONE = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const linkGoogle = end => 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(end);
  const linkWaze = end => 'https://waze.com/ul?navigate=yes&q=' + encodeURIComponent(end);
  const linkApple = end => 'https://maps.apple.com/?dirflg=d&daddr=' + encodeURIComponent(end);
  const linkZap = tel => { const d = String(tel).replace(/\D/g, ''); return 'https://wa.me/' + (d.length <= 11 ? '55' + d : d); };
  const fora = { target: '_blank', rel: 'noopener' };
  // Ícone + nome em cada atalho (diretor, 11/12): Google Maps, Waze, Ligar, WhatsApp.
  const ico = nome => h('img', { class: 'ico', src: '/sistema/icones/' + nome + '.svg', alt: '' });
  const botoesMapa = end => [h('a', { class: 'com-ico', href: linkGoogle(end), ...fora }, ico('google-maps'), 'Google Maps'),
    h('a', { class: 'com-ico', href: linkWaze(end), ...fora }, ico('waze'), 'Waze'),
    IPHONE ? h('a', { class: 'com-ico', href: linkApple(end), ...fora }, ico('apple-mapas'), 'Mapas') : ''];
  const botaoLigar = tel => h('a', { class: 'com-ico', href: 'tel:' + String(tel).replace(/[^\d+]/g, '') }, ico('telefone'), 'Ligar');
  const botaoZap = tel => h('a', { class: 'com-ico zap', href: linkZap(tel), ...fora }, ico('whatsapp'), 'WhatsApp');

  // Tempo em BH para o entregador se prevenir (diretor, 11/12). Fonte: MET Norway, via /api/clima.
  const CLIMA = [[/thunder/, '⛈️', 'Trovoadas'], [/heavyrain/, '🌧️', 'Chuva forte'], [/lightrain|lightsleet/, '🌦️', 'Chuva fraca'], [/showers/, '🌦️', 'Pancadas de chuva'],
    [/rain|sleet/, '🌧️', 'Chuva'], [/fog/, '🌫️', 'Neblina'], [/^cloudy/, '☁️', 'Nublado'], [/partlycloudy/, '⛅', 'Parcialmente nublado'],
    [/fair/, '🌤️', 'Poucas nuvens'], [/clearsky_night/, '🌙', 'Céu limpo'], [/clearsky/, '☀️', 'Céu limpo']];
  const tempo = cod => (CLIMA.find(c => c[0].test(cod || '')) || [0, '🌡️', ''])
  function cartaoClima() {
    const caixa = h('div', { class: 'clima' }, h('span', { class: 'ajuda' }, 'Carregando o tempo em BH…'));
    api('clima').then(r => {
      if (!r || !r.ok) return caixa.replaceChildren(h('span', { class: 'ajuda' }, 'Previsão do tempo indisponível agora.'));
      const [, ic, txt] = tempo(r.agora.simbolo);
      const alertas = [];
      if (r.chuva) alertas.push((r.chuva.trovoada ? '⛈️ Trovoada' : '🌂 Chuva') + ` a partir das ${r.chuva.aPartirDe} (até ${String(r.chuva.mm).replace('.', ',')} mm). Leve capa, lona para cobrir a chopeira e cuidado com piso molhado.`);
      if (r.chuva && r.chuva.trovoada) alertas.push('⚡ Com raios, não monte nem desmonte em área aberta: espere passar.');
      if (r.hoje && r.hoje.max >= 30) alertas.push('🥵 Calor forte: leve água, gelo extra e deixe o chopp na sombra.');
      if (r.uvMax >= 8) alertas.push('🧢 Sol muito forte: protetor solar, boné e hidratação.');
      caixa.replaceChildren(
        h('div', { class: 'clima-topo' }, h('span', { class: 'clima-ic' }, ic),
          h('div', {}, h('b', { class: 'clima-temp' }, r.agora.temp + '°C'), h('div', {}, txt + ' · Belo Horizonte'),
            h('div', { class: 'ajuda' }, (r.agora.sensacao != null ? `Sensação ${r.agora.sensacao}°C` : '') + (r.hoje ? ` · Hoje: mín ${r.hoje.min}° / máx ${r.hoje.max}°` : '')))),
        h('div', { class: 'clima-horas' }, r.horas.map(x => h('div', {}, h('small', {}, x.h), h('span', {}, tempo(x.simbolo)[1]), h('b', {}, x.temp + '°'),
          x.mm ? h('small', { class: 'mm' }, String(x.mm).replace('.', ',') + ' mm') : ''))),
        alertas.length ? h('div', { class: 'clima-alertas' }, alertas.map(a => h('div', {}, a))) : h('div', { class: 'ajuda' }, '✅ Sem chuva prevista nas próximas horas.'),
        h('div', { class: 'clima-fonte' }, 'Previsão: MET Norway'));
    });
    return caixa;
  }

  // Campo de data sempre em português (dia/mês/ano), em qualquer navegador (diretor, 11/12).
  // Mostra dd/mm/aaaa; guarda e devolve AAAA-MM-DD. O 📅 abre o calendário do celular.
  function campoData(iso, aoMudar) {
    const br = d => d ? d.split('-').reverse().join('/') : '';
    const nat = h('input', { type: 'date', class: 'data-nativa', tabindex: '-1', 'aria-hidden': 'true', value: iso || '' });
    const txt = h('input', { type: 'text', inputmode: 'numeric', class: 'data-br', placeholder: 'dd/mm/aaaa', maxlength: '10', value: br(iso), 'aria-label': 'Data (dia/mês/ano)' });
    const embrulho = h('span', { class: 'campo-data' }, txt, h('button', { type: 'button', class: 'data-btn', 'aria-label': 'Abrir calendário',
      onclick: () => { try { nat.showPicker(); } catch { nat.focus(); nat.click(); } } }, '📅'), nat);
    embrulho.valor = iso || '';
    const avisar = v => { embrulho.valor = v; aoMudar && aoMudar(v); };
    txt.addEventListener('input', () => {
      const d = txt.value.replace(/\D/g, '').slice(0, 8);
      txt.value = d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
      if (!d) { nat.value = ''; return avisar(''); }
      if (d.length === 8) {
        const v = d.slice(4) + '-' + d.slice(2, 4) + '-' + d.slice(0, 2);
        const t = new Date(v + 'T12:00:00');
        if (!isNaN(t) && t.toISOString().slice(0, 10) === v) { nat.value = v; avisar(v); }
      }
    });
    nat.addEventListener('change', () => { txt.value = br(nat.value); avisar(nat.value); });
    embrulho.definir = v => { txt.value = br(v); nat.value = v || ''; embrulho.valor = v || ''; };
    return embrulho;
  }
  const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  async function api(caminho, corpo) {
    const r = await fetch('/api/' + caminho, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), credentials: 'same-origin' } : { credentials: 'same-origin' });
    let j = {}; try { j = await r.json(); } catch {}
    j.status = r.status; return j;
  }

  const pagina = document.body.dataset.pagina;
  const raiz = $('#app');
  let EU = null;

  // ---------- Cabeçalho e menu ----------
  const LINKS = [
    ['*', '/interno/', 'Início', 'inicio'], ['*', '/interno/tutorial/', '📖 Tutorial', 'tutorial'],
    ['delivery', '/delivery/pedidos/', 'Pedidos', 'pedidos'], ['delivery', '/delivery/rota/', 'Rota', 'rota'], ['delivery', '/delivery/entrega/', 'Entrega', 'entrega'],
    ['delivery', '/delivery/recolha/', 'Recolha', 'recolha'], ['delivery', '/delivery/estoque/', 'Estoque total', 'estoque-semanal'],
    ['beertruck', '/beertruck/relatorio/caixa/', 'Caixa BT', 'caixa'], ['beertruck', '/beertruck/relatorio/estoque/', 'Estoque BT', 'estoque-praca'],
    ['recibos', '/beertruck/recibos/', 'Recibos', 'recibo'], ['admin', '/inventario/', 'Inventário', 'inventario'],
  ];
  const pode = area => !!EU && (area === '*' || EU.areas.includes('admin') || EU.areas.includes(area));
  function cabecalho() {
    document.body.prepend(
      h('div', { class: 'topo' }, h('a', { class: 'marca', href: '/' }, 'CHOPP ', h('span', {}, 'BH'), ' · interno'),
        EU ? h('div', { class: 'quem' }, EU.nome, h('button', { onclick: telaTrocarSenha }, 'senha'), h('button', { onclick: sair }, 'sair')) : ''),
      EU ? h('nav', { class: 'menu' }, LINKS.filter(l => pode(l[0])).map(l => h('a', { href: l[1], class: l[3] === pagina ? 'ativo' : '' }, l[2]))) : '');
    const ativo = $('.menu a.ativo'); if (ativo) ativo.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  async function sair() { await api('sair', {}); location.reload(); }
  function aviso(el, texto, tipo = 'erro') { el.replaceChildren(texto ? h('div', { class: 'msg ' + tipo }, texto) : ''); }
  function faixaDemo() { return EU && EU.demo ? h('div', { class: 'demo' }, 'MODO DEMONSTRAÇÃO: nada é gravado de verdade. Os pedidos são exemplos.') : ''; }

  // ---------- Login e senha ----------
  function telaLogin(demo) {
    const msg = h('div');
    const u = h('input', { type: 'text', autocomplete: 'username', autocapitalize: 'none', placeholder: 'usuário' });
    const s = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'senha' });
    const form = h('form', { class: 'login', onsubmit: async ev => {
      ev.preventDefault(); aviso(msg, '');
      const r = await api('entrar', { usuario: u.value, senha: s.value });
      if (r.ok) location.reload(); else aviso(msg, r.erro || 'Não deu certo.');
    } },
      h('h1', {}, 'Entrar'), h('p', { class: 'sub' }, 'Sistema interno da Chopp BH'),
      demo ? h('div', { class: 'demo' }, 'Demonstração: qualquer usuário, senha "demo".') : '',
      h('div', { class: 'bloco' }, h('div', { class: 'campo' }, h('label', {}, 'Usuário'), u), h('div', { class: 'campo' }, h('label', {}, 'Senha'), s)),
      msg, h('button', { class: 'btn principal', type: 'submit' }, 'Entrar'));
    raiz.replaceChildren(form); u.focus();
  }
  function telaTrocarSenha(obrigatoria) {
    const msg = h('div');
    const a = h('input', { type: 'password', autocomplete: 'current-password' });
    const n = h('input', { type: 'password', autocomplete: 'new-password' });
    const n2 = h('input', { type: 'password', autocomplete: 'new-password' });
    raiz.replaceChildren(h('form', { class: 'login', onsubmit: async ev => {
      ev.preventDefault();
      if (n.value !== n2.value) return aviso(msg, 'As duas senhas novas estão diferentes.');
      const r = await api('trocar-senha', { atual: a.value, nova: n.value });
      if (r.ok) { aviso(msg, 'Senha trocada!', 'ok'); setTimeout(() => location.reload(), 900); } else aviso(msg, r.erro || 'Não deu certo.');
    } },
      h('h1', {}, 'Trocar senha'),
      obrigatoria === true ? h('p', { class: 'sub' }, 'Primeiro acesso: troque a senha provisória por uma sua, com pelo menos 8 caracteres.') : '',
      h('div', { class: 'bloco' },
        h('div', { class: 'campo' }, h('label', {}, 'Senha atual'), a),
        h('div', { class: 'campo' }, h('label', {}, 'Senha nova (mín. 8)'), n),
        h('div', { class: 'campo' }, h('label', {}, 'Repita a senha nova'), n2)),
      msg, h('button', { class: 'btn principal', type: 'submit' }, 'Salvar senha'),
      obrigatoria === true ? '' : h('p', { style: 'margin-top:12px;text-align:center' }, h('a', { href: location.pathname, style: 'color:var(--cinza)' }, 'voltar'))));
    a.focus();
  }

  // ---------- Quadro de pedidos ----------
  async function telaPedidos() {
    const lista = h('div', {}, 'Carregando…');
    let filtro = 'abertos';
    const filtros = h('div', { class: 'filtros' });
    // Filtro por data (diretor, 11/12): vale a data de entrega e a de recolha do pedido.
    const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const somaDias = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
    let periodo = 'todas', diaEscolhido = '';
    const filtrosData = h('div', { class: 'filtros' });
    const campoDia = campoData('', v => { diaEscolhido = v; periodo = v ? 'dia' : 'todas'; desenhar(); });
    campoDia.classList.add('dia-filtro');
    function faixaDatas() {
      const hoje = somaDias(0);
      if (periodo === 'hoje') return [hoje, hoje];
      if (periodo === 'amanha') return [somaDias(1), somaDias(1)];
      if (periodo === 'semana') return [hoje, somaDias(6)];
      if (periodo === 'dia' && diaEscolhido) return [diaEscolhido, diaEscolhido];
      return null;
    }
    const naFaixa = (p, f) => !f || [p.entrega, p.recolha].some(d => d && d >= f[0] && d <= f[1]);
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Pedidos'), cartaoClima(), h('p', { class: 'sub' }, 'Em aberto primeiro. Toque em "Iniciar entrega" ou "Iniciar recolha".'), filtros,
      h('p', { class: 'sub rotulo-filtro' }, '📅 Data (entrega ou recolha)'), filtrosData, lista);
    const r = await api('pedidos');
    if (!r.ok) return aviso(lista, r.erro || 'Erro ao carregar.');
    const ordem = { 'a-entregar': 0, 'nao-entregue': 1, entregue: 2, recolhido: 3, cancelado: 4 };
    const todos = (r.pedidos || []).sort((a, b) => (ordem[a.status] ?? 9) - (ordem[b.status] ?? 9) ||
      String(a.status === 'entregue' ? a.recolha : a.entrega).localeCompare(String(b.status === 'entregue' ? b.recolha : b.entrega)));
    const grupos = [['abertos', 'Em aberto', p => ['a-entregar', 'nao-entregue', 'entregue'].includes(p.status)],
      ['a-entregar', 'A entregar', p => ['a-entregar', 'nao-entregue'].includes(p.status)],
      ['entregue', 'A recolher', p => p.status === 'entregue'], ['todos', 'Todos', () => true]];
    function desenhar() {
      filtros.replaceChildren(...grupos.map(g => h('button', { class: g[0] === filtro ? 'sel' : '', onclick: () => { filtro = g[0]; desenhar(); } }, g[1])));
      const DATAS = [['todas', 'Todas as datas'], ['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['semana', 'Próximos 7 dias']];
      if (periodo !== 'dia') campoDia.definir('');
      filtrosData.replaceChildren(...DATAS.map(d => h('button', { class: d[0] === periodo ? 'sel' : '',
        onclick: () => { periodo = d[0]; diaEscolhido = ''; desenhar(); } }, d[1])), campoDia);
      campoDia.classList.toggle('sel', periodo === 'dia');
      const fn = grupos.find(g => g[0] === filtro)[2];
      const faixa = faixaDatas();
      const ps = todos.filter(p => fn(p) && naFaixa(p, faixa));
      lista.replaceChildren(ps.length ? '' : h('p', { class: 'sub' }, faixa ? 'Nenhum pedido nessa data.' : 'Nenhum pedido aqui.'), ...ps.map(p => {
        return h('div', { class: 'pedido ' + p.status },
          h('div', { class: 'cab' }, h('span', { class: 'cod' }, p.codigo), h('span', { class: 'etq' }, STATUS[p.status] || p.status)),
          p.nomeCliente || p.telefone ? h('div', { class: 'info' }, '👤 ', h('b', {}, p.nomeCliente || 'Cliente'),
            p.telefone ? [' · ', h('a', { class: 'tel-zap', href: linkZap(p.telefone), ...fora, title: 'Abrir no WhatsApp' }, ico('whatsapp'), ' WhatsApp ' + p.telefone)] : '') : '',
          h('div', { class: 'info' }, p.endereco ? [ico('google-maps'), ' ', h('a', { href: linkGoogle(p.endereco), ...fora, title: 'Abrir no Google Maps' }, p.endereco)] : ['📍 ', h('b', {}, p.bairro || '—')],
            p.endereco && p.bairro ? ` (${p.bairro})` : ''),
          h('div', { class: 'info' }, '🚚 Entrega: ', h('b', {}, dataBR(p.entrega)), ' · ↩️ Recolha: ', h('b', {}, dataBR(p.recolha))),
          p.levar ? h('div', { class: 'info' }, '📦 ', p.levar) : '',
          h('div', { class: 'info' }, h('span', { class: 'etq ' + (p.pago ? 'pago' : 'naopago') }, p.pago ? 'Pago' : (falta(p) ? 'Falta ' + reais(falta(p)) : 'Não pago'))),
          !p.pago ? h('div', { class: 'info pendente' }, '💰 ', textoPendencia(p), p.pagamentoObs ? ' · ' + p.pagamentoObs : '') : '',
          p.consignado ? h('div', { class: 'info' }, '🛢️ ', textoConsignado(p)) : '',
          p.obs ? h('div', { class: 'info' }, '📝 ', p.obs) : '',
          h('div', { class: 'acoes' },
            p.endereco ? botoesMapa(p.endereco) : '',
            p.telefone ? botaoLigar(p.telefone) : '',
            p.telefone ? botaoZap(p.telefone) : '',
            ['a-entregar', 'nao-entregue'].includes(p.status) ? h('a', { class: 'cheio', href: '/delivery/entrega/?pedido=' + encodeURIComponent(p.codigo) }, temRascunho('entrega', p.codigo) ? '▶️ Continuar entrega' : '▶️ Iniciar entrega') : '',
            p.status === 'entregue' ? h('a', { class: 'cheio', href: '/delivery/recolha/?pedido=' + encodeURIComponent(p.codigo) }, temRascunho('recolha', p.codigo) ? '▶️ Continuar recolha' : '▶️ Iniciar recolha') : ''));
      }));
    }
    desenhar();
  }

  // ---------- Janela "Orientações para o cliente" (diretor, 10/12) ----------
  const MSG_ORIENTACOES = 'Olá! Aqui é da Chopp BH 🍺\n\nObrigado pela confiança! Seguem as orientações de uso da sua chopeira:\n' + LINK_INSTRUCOES +
    '\n\nLembretes importantes:\n• Não use extensão sem a nossa análise prévia.\n• Não cubra a chopeira nem a área de ventilação.\n• Se usar transformador: a ENTRADA vai na tomada do local e a SAÍDA tem que ser da mesma voltagem da chopeira (chopeira 220 V → saída 220 V; chopeira 110 V → saída 110 V). Na dúvida, chame a gente antes de ligar.\n\nQualquer dúvida, é só chamar a gente por aqui. Boa festa! 🍻';
  function janelaOrientacoes(aoEnviar) {
    const msg = h('div');
    const ddi = h('input', { type: 'text', inputmode: 'numeric', value: '55', maxlength: '3', 'aria-label': 'DDI' });
    const ddd = h('input', { type: 'text', inputmode: 'numeric', placeholder: '31', maxlength: '2', 'aria-label': 'DDD' });
    const num = h('input', { type: 'text', inputmode: 'numeric', placeholder: '99999-9999', maxlength: '10', 'aria-label': 'Celular' });
    const so = el => el.value.replace(/\D/g, '');
    const fechar = () => caixa.remove();
    const caixa = h('div', { class: 'aviso-app', onclick: e => { if (e.target === caixa) fechar(); } }, h('div', { class: 'aviso-app-cx' },
      h('img', { src: '/sistema/icone-192.png', alt: '' }), h('b', {}, 'Orientações para o cliente'),
      h('div', { class: 'previa-msg' }, MSG_ORIENTACOES),
      h('div', { class: 'campo' }, h('span', { class: 'rot' }, 'WhatsApp do cliente'), h('div', { class: 'ajuda' }, 'País · DDD · celular. Não precisa salvar o contato.'),
        h('div', { class: 'tel' }, h('span', {}, '+'), ddi, ddd, num)),
      msg,
      h('button', { class: 'btn principal', onclick: () => {
        const n = so(ddi) + so(ddd) + so(num);
        if (so(ddi).length < 1 || so(ddd).length !== 2 || !/^\d{8,9}$/.test(so(num))) return aviso(msg, 'Confira o número: DDD com 2 dígitos e celular com 8 ou 9.');
        window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(MSG_ORIENTACOES), '_blank', 'noopener');
        if (aoEnviar) aoEnviar();
        fechar();
      } }, 'Enviar pelo WhatsApp'),
      h('button', { class: 'btn secundario', onclick: fechar }, 'Fechar')));
    document.body.append(caixa);
    ddd.focus();
  }

  // ---------- Melhor rota do dia (diretor, 10/12) ----------
  const km = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  function telaRota() {
    // O entregador escolhe quais pedidos entram na rota e de onde sai (diretor, 11/12).
    const saida = h('div');
    const listaParadas = h('div', { class: 'paradas-escolha' }, h('span', { class: 'ajuda' }, 'Carregando os pedidos…'));
    const marcados = new Set();
    let todosPedidos = [];
    let origem = 'gps';
    const dia = campoData(hoje(), () => desenharParadas(true));
    const tipoDe = p => p.status === 'entregue' ? 'RECOLHA' : 'ENTREGA';
    const doDia = (p, d) => (['a-entregar', 'nao-entregue'].includes(p.status) && p.entrega === d) || (p.status === 'entregue' && p.recolha === d);
    const linhaParada = p => h('label', { class: 'parada-op' },
      h('input', { type: 'checkbox', checked: marcados.has(p.codigo), onchange: e => { e.target.checked ? marcados.add(p.codigo) : marcados.delete(p.codigo); contar(); } }),
      h('span', {}, h('b', {}, `${p.codigo} · ${tipoDe(p)}`), h('small', {}, [p.nomeCliente, p.bairro].filter(Boolean).join(' · ') || '—',
        ' · ', tipoDe(p) === 'RECOLHA' ? 'recolha ' + dataBR(p.recolha) : 'entrega ' + dataBR(p.entrega))));
    const contador = h('div', { class: 'ajuda' });
    function contar() { contador.textContent = marcados.size ? `${marcados.size} parada(s) marcada(s).` : 'Marque pelo menos uma parada.'; }
    function desenharParadas(reiniciar) {
      const d = dia.valor || hoje();
      const abertos = todosPedidos.filter(p => ['a-entregar', 'nao-entregue', 'entregue'].includes(p.status));
      const doDiaL = abertos.filter(p => doDia(p, d)), outros = abertos.filter(p => !doDia(p, d));
      if (reiniciar) { marcados.clear(); doDiaL.forEach(p => marcados.add(p.codigo)); }
      listaParadas.replaceChildren(
        h('h2', {}, 'Paradas do dia ' + dataBR(d)),
        doDiaL.length ? h('div', {}, doDiaL.map(linhaParada)) : h('p', { class: 'ajuda' }, 'Nenhuma entrega ou recolha marcada para este dia.'),
        outros.length ? h('details', { class: 'outros-pedidos' }, h('summary', {}, `Outros pedidos em aberto (${outros.length}) · marque para incluir`), outros.map(linhaParada)) : '',
        contador);
      contar();
    }
    api('pedidos').then(r => {
      if (!r || !r.ok) return listaParadas.replaceChildren(h('div', { class: 'msg erro' }, (r && r.erro) || 'Não consegui carregar os pedidos.'));
      todosPedidos = r.pedidos || [];
      desenharParadas(true);
    });
    const escolhaOrigem = h('div', { class: 'filtros' });
    function desenharOrigem() {
      escolhaOrigem.replaceChildren(...[['gps', '📍 Onde estou agora'], ['base', '🏠 Da base']].map(([k, t]) =>
        h('button', { type: 'button', class: k === origem ? 'sel' : '', onclick: () => { origem = k; desenharOrigem(); } }, t)));
    }
    desenharOrigem();
    const posicao = () => new Promise((ok, erro) => {
      if (!navigator.geolocation) return erro(new Error('Este celular não informa a localização.'));
      navigator.geolocation.getCurrentPosition(p => ok(p.coords.latitude.toFixed(5) + ',' + p.coords.longitude.toFixed(5)),
        () => erro(new Error('Não consegui pegar a sua localização. Libere a localização para o site ou escolha "Da base".')), { enableHighAccuracy: true, timeout: 15000 });
    });
    const botao = h('button', { class: 'btn principal', onclick: async () => {
      saida.replaceChildren();
      if (!marcados.size) return aviso(saida, 'Marque pelo menos uma parada.');
      botao.disabled = true; botao.textContent = origem === 'gps' ? 'Pegando sua localização…' : 'Calculando…';
      let q = 'rota?dia=' + encodeURIComponent(dia.valor || hoje()) + '&pedidos=' + encodeURIComponent([...marcados].join(','));
      try { if (origem === 'gps') { q += '&origem=' + encodeURIComponent(await posicao()); botao.textContent = 'Calculando…'; } }
      catch (e) { botao.disabled = false; botao.textContent = 'Calcular a melhor rota'; return aviso(saida, e.message); }
      const r = await api(q);
      botao.disabled = false; botao.textContent = 'Calcular a melhor rota';
      if (!r.ok) return aviso(saida, r.erro || 'Não deu certo.');
      if (!r.paradas.some(p => p.tipo !== 'retirada')) return saida.replaceChildren(r.paradas.length ? h('div', { class: 'msg ok' }, 'Só retirada na garagem: ' + r.paradas.map(p => p.codigo).join(', ') + '. Prepare e deixe na garagem.') : '',h('div', { class: 'bloco' }, 'Nenhuma entrega ou recolha com endereço neste dia.'),
        r.semEndereco && r.semEndereco.length ? h('div', { class: 'msg erro' }, 'Sem endereço na ficha: ' + r.semEndereco.join(', ')) : '');
      const pico = r.melhorSaida && /^(0[7-8]h|17h|18h|19h)/.test(r.melhorSaida);
      saida.replaceChildren(
        r.melhorSaida ? h('div', { class: 'bloco destaque' }, h('b', {}, '⏰ Melhor horário para sair: ' + r.melhorSaida),
          h('div', { class: 'ajuda' }, 'Tempo previsto com trânsito: ', r.comparacao.map(c => `${c.saida} → ${c.minutos} min`).join(' · ')),
          pico ? h('div', { class: 'ajuda' }, 'Atenção: é horário de pico.') : '') : '',
        h('div', { class: 'bloco' }, h('h2', {}, 'Ordem das paradas'),
          h('ol', { class: 'rota' }, h('li', { class: 'base' }, h('b', {}, r.origemGps ? 'Saída: onde você está' : 'Saída da base')),
            r.paradas.filter(p => p.tipo !== 'retirada').map(p => h('li', {}, h('b', {}, `${p.codigo} · ${p.tipo === 'entrega' ? 'ENTREGA' : 'RECOLHA'}`),
              h('div', {}, p.endereco ? [ico('google-maps'), ' ', h('a', { href: linkGoogle(p.endereco), ...fora }, p.endereco)] : p.bairro),
              p.achado ? h('div', { class: 'ajuda' }, 'No mapa: ' + p.achado) : '',
              h('div', { class: 'ajuda' }, `${km(p.km)} km` + (p.min != null ? ` · ${p.min} min` : ' (aprox.)') + ' desde a parada anterior'),
              p.endereco ? h('div', { class: 'acoes mini' }, botoesMapa(p.endereco)) : '')),
            h('li', { class: 'base' }, h('b', {}, r.terminaNaBase ? 'Volta para a base' : 'Volta ao ponto de saída'),
              r.voltaKm != null ? h('div', { class: 'ajuda' }, `${km(r.voltaKm)} km · ${r.voltaMin} min`) : ''),
            r.paradas.filter(p => p.tipo === 'retirada').map(p => h('li', { class: 'base garagem' }, h('b', {}, `${p.codigo} · RETIRADA NA GARAGEM`),
              h('div', { class: 'ajuda' }, 'Não é parada de carro: preparar o pedido e deixar na garagem para o cliente buscar.')))),
          r.kmTotal != null ? h('div', { class: 'total' }, `Total: ${km(r.kmTotal)} km · cerca de ${r.minutosTotal} min dirigindo`) : ''),
        r.conferirEndereco && r.conferirEndereco.length ? h('div', { class: 'msg erro' }, '⚠️ Não achei no mapa de BH (conferir o endereço na ficha): ' + r.conferirEndereco.join(', ')) : '',
        r.semEndereco && r.semEndereco.length ? h('div', { class: 'msg erro' }, 'Ficaram fora (sem endereço na ficha): ' + r.semEndereco.join(', ')) : '',
        r.mapa ? h('a', { class: 'btn principal com-ico', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none', href: r.mapa, target: '_blank', rel: 'noopener' }, ico('google-maps'), 'Abrir a rota inteira no Google Maps') : '',
        h('p', { class: 'sub', style: 'margin-top:8px' }, 'O Waze e o Mapas do iPhone levam a um endereço por vez: use os botões de cada parada, na ordem.'),
        h('p', { class: 'sub', style: 'margin-top:10px' }, 'Regra: vai primeiro ao ponto mais longe da base e volta pelos mais próximos entre si, terminando na base. Retirada na garagem fica por último. Picos usuais em BH: 7h–9h e 17h–19h30.'));
    } }, 'Calcular a melhor rota');
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Melhor rota'), cartaoClima(),
      h('p', { class: 'sub' }, 'Marque as paradas e o sistema monta o caminho mais rápido, fugindo do pico.'),
      h('div', { class: 'bloco' }, h('div', { class: 'campo' }, h('label', {}, 'Dia'), dia), listaParadas),
      h('div', { class: 'bloco' }, h('label', { class: 'rotulo' }, 'Sair de onde?'), escolhaOrigem,
        h('div', { class: 'ajuda' }, 'O caminho termina na base (garagem). Pedido de retirada não vira parada: fica por último, para preparar na garagem.')),
      botao, h('div', { style: 'margin-top:14px' }, saida));
  }

  // ---------- Tutorial (diretor, 11/12). REGRA: toda mudança no sistema atualiza este passo a passo e as fotos
  // (SISTEMA-INTERNO.md §0). As fotos são da tela de DEMONSTRAÇÃO (sem dado de cliente), em /sistema/tutorial/.
  const TUTORIAL_VERSAO = 'v1.7.1 · 11/12/2026';
  const TUTORIAL = [
    { area: '*', titulo: '1. Entrar e instalar no celular', img: '01-entrar', passos: [
      'Abra choppbh.com.br/interno e digite o seu usuário e a senha que o diretor passou.',
      'No primeiro acesso o sistema pede para criar uma senha sua (pelo menos 8 letras/números). Guarde bem.',
      'Para virar um "aplicativo": no iPhone, toque em Compartilhar → "Adicionar à Tela de Início". No Android, menu ⋮ → "Adicionar à tela inicial".',
      'Errou a senha 5 vezes? Espere 15 minutos ou peça ao diretor para liberar.'] },
    { area: '*', titulo: '2. Tela de início e clima', img: '02-inicio', passos: [
      'O cartão do clima mostra a temperatura agora em BH, máxima e mínima, e as próximas horas.',
      'Se vier chuva ou raio, aparecem avisos: levar capa e lona, cuidado com piso molhado, não montar ao ar livre com trovoada.',
      'Os cartões levam para cada parte do sistema. O menu de cima também.'] },
    { area: 'delivery', titulo: '3. Pedidos', img: '03-pedidos', passos: [
      'Mostra os pedidos em aberto primeiro. Use os botões para filtrar: Em aberto, A entregar, A recolher, Todos.',
      'Filtre por data: Hoje, Amanhã, Próximos 7 dias ou escolha um dia no 📅.',
      'Toque no endereço para abrir no Google Maps. Botões com ícone: Google Maps, Waze, Ligar e WhatsApp (abre a conversa com o cliente).',
      'Para começar, toque em "▶️ Iniciar entrega" (ou "▶️ Iniciar recolha").'] },
    { area: 'delivery', titulo: '4. Checklist de entrega', img: '04-entrega', passos: [
      'O pedido já vem escolhido e o checklist já aparece inteiro. Responda na ordem: pagamento (se faltar receber, receba ANTES de montar), chopeira, barris, gás, instalação, teste e orientação ao cliente (extensão, ventilação, transformador).',
      'Não deu para entregar? Toque em "❌ Não consegui entregar" lá em cima e explique o motivo.',
      'Fotos obrigatórias: número da chopeira (etiqueta CH-…) e chopeira instalada. Comprovante quando receber.',
      'O progresso é salvo sozinho neste celular. Pode tocar em "💾 Salvar" quando quiser. Se sair da tela, volte em Pedidos → "▶️ Continuar entrega".',
      'No fim, toque em "✅ Entregar". Aparece "Tem certeza?": confira e toque em "Sim, enviar". Se faltar algo, o sistema avisa o que é.'] },
    { area: 'delivery', titulo: '5. Confirmação antes de enviar', img: '05-confirmar', passos: [
      'Depois de enviar não dá para editar. Se errar, use "Errei numa ficha já enviada: pedir correção" no fim da tela.',
      'Enviou sem internet ou deu erro? O progresso continua salvo: é só tentar de novo.'] },
    { area: 'delivery', titulo: '6. Checklist de recolha', img: '06-recolha', passos: [
      'Em Pedidos, no pedido "Entregue · a recolher", toque em "▶️ Iniciar recolha".',
      'Confira o número da chopeira (tem que ser a mesma instalada), teste, esgote e limpe antes de desmontar.',
      'Anote o que recolheu, o chope que sobrou e o consignado (cobrar ou devolver, o sistema diz qual).',
      'No fim, "✅ Recolher" → "Sim, enviar".'] },
    { area: 'delivery', titulo: '7. Melhor rota do dia', img: '07-rota', passos: [
      'Escolha o dia. As entregas e recolhas do dia já vêm marcadas; desmarque as que não vai fazer. Em "Outros pedidos em aberto" dá para incluir mais.',
      'Escolha de onde sai: "📍 Onde estou agora" (libere a localização quando o celular pedir) ou "🏠 Da base".',
      'Toque em "Calcular a melhor rota". A regra: vai primeiro ao ponto MAIS LONGE da base e volta pelos mais próximos entre si, terminando na base.',
      'Retirada na garagem (o cliente busca) não é parada de carro: aparece por último, para deixar o pedido pronto na garagem.',
      'Em cada parada há os botões Google Maps e Waze. O botão grande abre a rota inteira no Google Maps.',
      'Se aparecer "conferir endereço", o endereço da ficha não foi achado no mapa: avise o diretor ou o Baco.'] },
    { area: 'delivery', titulo: '8. Estoque total', img: '08-estoque', passos: [
      'Uma vez por semana: conte barris cheios, vazios, cilindros e chopeiras e envie.'] },
    { area: 'beertruck', titulo: '9. Beer Truck: caixa e estoque', img: '', passos: [
      'Caixa BT: no fim da praça, conte as notas e moedas de entrada e saída e envie.',
      'Estoque BT: o que saiu e o que voltou do caminhão.'] },
  ];
  function telaTutorial() {
    const itens = TUTORIAL.filter(t => pode(t.area));
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Tutorial'),
      h('p', { class: 'sub' }, 'Passo a passo para usar o sistema. Toque em cada parte para abrir. Atualizado: ' + TUTORIAL_VERSAO + '.'),
      h('div', { class: 'tutorial' }, itens.map((t, i) => h('details', { class: 'bloco tut', open: i === 0 },
        h('summary', {}, t.titulo),
        h('ol', {}, t.passos.map(p => h('li', {}, p))),
        t.img ? h('img', { class: 'tut-img', src: '/sistema/tutorial/' + t.img + '.png', alt: 'Tela: ' + t.titulo, loading: 'lazy' }) : ''))),
      h('p', { class: 'sub' }, 'Dúvida que não está aqui? Fale com o diretor.'));
  }

  // ---------- Rascunho da ficha (diretor, 11/12): o progresso fica salvo NESTE celular até enviar ----------
  const chaveRasc = (tipo, cod) => 'chopp-rasc:' + tipo + ':' + (cod || '');
  const lerLS = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const gravarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const apagarLS = k => { try { localStorage.removeItem(k); } catch { /* sem armazenamento */ } };
  const temRascunho = (tipo, cod) => !!lerLS(chaveRasc(tipo, cod));
  const horaBR = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // ---------- Fichas ----------
  async function telaFicha(ficha) {
    const setters = {}; // k -> função que repõe o valor salvo no rascunho
    const valores = {};
    const fotos = {};
    let pedidos = [];
    let pedidoAtual = null;
    const avisos = {};
    const msg = h('div');
    const form = h('form', { onsubmit: e => e.preventDefault() });
    const depende = [];
    const preValor = new URLSearchParams(location.search).get('pedido');

    if (ficha.blocos.some(b => b.campos.some(c => c.t === 'pedido'))) {
      const r = await api('pedidos');
      if (!r.ok) { raiz.replaceChildren(h('div', { class: 'msg erro' }, r.erro || 'Erro ao carregar pedidos.')); return; }
      pedidos = r.pedidos || [];
    }

    // quando: ['campo', 'valor'] ou uma lista delas (todas precisam valer)
    const cond = q => (Array.isArray(q[0]) ? q : [q]).every(([k, v]) => valores[k] === v);
    const condNao = q => !(valores[q[0]] === q[1] || valores[q[0]] == null);
    function divergenciaCH(a) {
      const esp = a.modo === 'recolha' ? chInstaladas(pedidoAtual) : chEsperadas(pedidoAtual);
      const dig = normCH(valores[a.k]);
      const fora = dig.filter(x => !esp.includes(x));
      return { esp, fora: esp.length ? fora : [] };
    }
    function atualizarAvisos() {
      const p = pedidoAtual;
      for (const a of Object.values(avisos).filter(x => x && x.modo)) {
        const { esp, fora } = divergenciaCH(a);
        a.dica.textContent = !p ? 'Escolha o pedido primeiro.' : esp.length
          ? (a.modo === 'recolha' ? 'Instalada neste pedido: ' : 'O pedido manda levar: ') + esp.join(' ou ') + '. Confira o número na etiqueta.'
          : (a.modo === 'recolha' ? 'O pedido não anotou o número instalado. Digite o que está na etiqueta.' : 'O pedido não diz o número. Digite o que está na etiqueta.');
        a.alerta.replaceChildren(fora.length ? h('div', { class: 'msg erro' }, `⚠️ ${fora.join(', ')} NÃO é ${a.modo === 'recolha' ? 'a chopeira instalada' : 'a do pedido'} (${esp.join(' ou ')}). Confira antes de seguir!`) : '');
      }
      if (avisos.avisoPag && avisos.avisoPag.replaceChildren) avisos.avisoPag.replaceChildren(p ? h('div', { class: 'msg erro' }, '💰 ', textoPendencia(p), p.pagamentoObs ? h('div', {}, '📝 ', p.pagamentoObs) : '') : '');
      if (avisos.avisoConsig) {
        let t = '';
        if (!p || !p.consignado || typeof p.consignado.pagoAntecipado !== 'boolean') t = 'Não está anotado se o cliente já pagou o consignado. Confira com o diretor antes de cobrar ou devolver.';
        else if (valores.consignado === 'usado') t = p.consignado.pagoAntecipado ? '✅ Consignado usado e já pago antecipado: nada a cobrar.' : '💰 Consignado usado e NÃO pago: cobrar do cliente' + (numOk(p.consignado.valor) ? ' ' + reais(p.consignado.valor) : '') + '.';
        else if (valores.consignado === 'nao-usado') t = p.consignado.pagoAntecipado ? '↩️ Consignado NÃO usado e pago antecipado: devolver ao cliente o valor que ele pagou' + (numOk(p.consignado.valor) ? ' (' + reais(p.consignado.valor) + ')' : '') + '.' : '✅ Consignado não usado e não pago: nada a cobrar. Barril direto para a câmara fria.';
        avisos.avisoConsig.replaceChildren(t ? h('div', { class: 'msg ' + (t.startsWith('✅') ? 'ok' : 'erro') }, t) : '');
      }
    }
    // Trava do transformador (diretor, 10/12): saída igual à chopeira, entrada igual à tomada medida.
    function erroTransf() {
      if (ficha.tipo === 'entrega' && valores.situacao === 'entregue' && valores.transformador === 'sim') {
        if (valores.voltagem && valores.transfSaida && valores.transfSaida !== valores.voltagem)
          return `⚠️ PARE: a chopeira é ${valores.voltagem} V e está na saída ${valores.transfSaida} V do transformador. Corrija antes de ligar!`;
        if (['110', '220'].includes(valores.tomada) && valores.transfEntrada && valores.transfEntrada !== valores.tomada)
          return `⚠️ PARE: a tomada mediu ${valores.tomada} V, mas a entrada do transformador está em ${valores.transfEntrada} V. Corrija antes de ligar!`;
        if (valores.transfConfirmou === 'nao') return '⚠️ Confira a entrada e a saída do transformador antes de ligar a chopeira.';
      }
      return null;
    }
    function atualizarVisiveis() {
      atualizarAvisos();
      if (avisos.avisoErroTransf) { const e = erroTransf(); avisos.avisoErroTransf.replaceChildren(e ? h('div', { class: 'msg erro' }, e) : ''); }
      for (const [el, q, nao] of depende) el.classList.toggle('escondido', nao ? !condNao(q) : !cond(q));
    }
    function grupoOpcoes(c) {
      const wrap = h('div', { class: 'opcoes' });
      const marcar = v => { valores[c.k] = v; for (const b of wrap.children) b.classList.toggle('sel', b.dataset.v === v); atualizarVisiveis(); };
      setters[c.k] = marcar;
      for (const [v, rot] of c.ops) wrap.append(h('button', { type: 'button', 'data-v': v, class: v === 'nao' || v === 'com' ? 'nao' : '', onclick: () => marcar(v) }, rot));
      return wrap;
    }
    function campo(c) {
      let ctl;
      if (c.t === 'op') ctl = grupoOpcoes(c);
      else if (c.t === 'texto') ctl = h(c.multi ? 'textarea' : 'input', { type: 'text', oninput: e => valores[c.k] = e.target.value });
      else if (c.t === 'num' || c.t === 'din') ctl = h('input', { type: 'number', inputmode: c.t === 'din' ? 'decimal' : 'numeric', min: '0', step: c.t === 'din' ? '0.01' : '1', oninput: e => valores[c.k] = e.target.value });
      else if (c.t === 'data') { valores[c.k] = hoje(); ctl = campoData(hoje(), v => { valores[c.k] = v; }); setters[c.k] = v => { ctl.definir(v); valores[c.k] = v; }; }
      if (['texto', 'num', 'din'].includes(c.t)) { const el0 = ctl; setters[c.k] = v => { el0.value = v; valores[c.k] = v; }; }
      else if (c.t === 'pedido') {
        const ok = pedidos.filter(p => c.status.includes(p.status));
        const info = h('div', { class: 'ajuda' });
        const sel = h('select', { onchange: e => {
          valores[c.k] = e.target.value;
          const p = pedidos.find(x => x.codigo === e.target.value);
          pedidoAtual = p || null;
          valores.temPendencia = p && !p.pago ? 'sim' : 'nao';
          valores.consigPago = p && p.consignado && typeof p.consignado.pagoAntecipado === 'boolean' ? (p.consignado.pagoAntecipado ? 'sim' : 'nao') : null;
          info.replaceChildren(p ? h('span', {}, (p.endereco || p.bairro || ''), ' · ', p.levar || '', c.mostraPago ? [' · ', h('span', { class: 'etq ' + (p.pago ? 'pago' : 'naopago') }, p.pago ? 'Pago' : 'Não pago')] : '',
            p.consignado ? h('div', {}, '🛢️ ', textoConsignado(p)) : '') : '');
          atualizarVisiveis();
        } }, h('option', { value: '' }, ok.length ? 'Escolha…' : 'Nenhum pedido disponível'), ok.map(p => h('option', { value: p.codigo }, `${p.codigo} · ${p.bairro || ''} · ${dataBR(c.status.includes('entregue') ? p.recolha : p.entrega)}`)));
        ctl = h('div', {}, sel, info);
        setters[c.k] = v => { if (ok.some(p => p.codigo === v)) { sel.value = v; sel.dispatchEvent(new Event('change')); } };
        if (preValor && ok.some(p => p.codigo === preValor)) { sel.value = preValor; sel.dispatchEvent(new Event('change')); }
      } else if (c.t === 'cilindros' || c.t === 'barris') {
        valores[c.k] = [];
        const linhas = h('div');
        const add = (ini) => {
          const item = Object.assign(c.t === 'cilindros' ? { tipo: '', kg: '' } : { marca: '', litros: '', qtd: '' }, ini || {});
          valores[c.k].push(item);
          const sel = (k, ops) => { const el = h('select', { onchange: e => item[k] = e.target.value }, h('option', { value: '' }, '…'), ops.map(o => h('option', { value: o }, o))); el.value = item[k] || ''; return el; };
          const linha = c.t === 'cilindros'
            ? h('div', { class: 'linha-rep' }, sel('tipo', ['ferro', 'alumínio']), sel('kg', ['4 kg', '6 kg', '7 kg', '9 kg']))
            : h('div', { class: 'linha-rep tres' }, h('input', { type: 'text', placeholder: 'marca', value: item.marca, oninput: e => item.marca = e.target.value }), sel('litros', ['10 L', '15 L', '20 L', '30 L', '50 L']), h('input', { type: 'number', inputmode: 'numeric', min: '0', placeholder: 'qtd', value: item.qtd, oninput: e => item.qtd = e.target.value }));
          linha.append(h('button', { type: 'button', class: 'btn x', onclick: () => { valores[c.k].splice(valores[c.k].indexOf(item), 1); linha.remove(); } }, '×'));
          linhas.append(linha);
        };
        ctl = h('div', {}, c.t === 'cilindros' ? h('div', { class: 'ajuda' }, 'Tipo e tamanho. Toque em "+" para mais de um.') : '', linhas,
          h('button', { type: 'button', class: 'btn secundario pequeno', onclick: () => add() }, c.t === 'cilindros' ? '+ cilindro' : '+ linha'));
        add();
        setters[c.k] = lista => { if (!Array.isArray(lista) || !lista.length) return; valores[c.k] = []; linhas.replaceChildren(); lista.forEach(x => add(x)); };
      } else if (c.t === 'tamanhos') {
        const v = valores[c.k] = {};
        const ligar = {};
        setters[c.k] = salvo => { for (const [t, q] of Object.entries(salvo || {})) if (ligar[t]) ligar[t](q); };
        ctl = h('div', { class: 'tamanhos' }, [10, 15, 20, 30, 50].map(t => {
          const qtd = h('input', { type: 'number', inputmode: 'numeric', min: '1', placeholder: 'quantos?', class: 'escondido', oninput: e => { v[t + 'L'] = e.target.value; } });
          const marca = h('button', { type: 'button', class: 'marca', onclick: () => {
            const ligado = !marca.classList.contains('sel'); marca.classList.toggle('sel', ligado); qtd.classList.toggle('escondido', !ligado);
            if (ligado) { v[t + 'L'] = v[t + 'L'] || '1'; qtd.value = v[t + 'L']; qtd.focus(); } else { delete v[t + 'L']; }
          } }, h('span', { class: 'v' }, '✓'), ` ${t} L`);
          ligar[t + 'L'] = q => { marca.classList.add('sel'); qtd.classList.remove('escondido'); v[t + 'L'] = q; qtd.value = q; };
          return h('div', { class: 'linha-tam' }, marca, qtd);
        }));
      } else if (c.t === 'notas') {
        const v = valores[c.k] = {};
        const total = h('div', { class: 'total' }, 'Total: R$ 0,00');
        const recalc = () => { let t = Number(String(v.moedas || 0).replace(',', '.')) || 0; for (const n of NOTAS) t += n * (parseInt(v['n' + n]) || 0); total.textContent = 'Total: ' + real(t); };
        ctl = h('div', {}, h('div', { class: 'grade-notas' },
          NOTAS.map(n => h('div', {}, h('label', {}, `Notas de R$ ${n}`), h('input', { type: 'number', inputmode: 'numeric', min: '0', placeholder: '0', oninput: e => { v['n' + n] = e.target.value; recalc(); } }))),
          h('div', {}, h('label', {}, 'Moedas (R$)'), h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '0.05', placeholder: '0,00', oninput: e => { v.moedas = e.target.value; recalc(); } }))), total);
      } else if (c.t === 'numChopeira') {
        const dica = h('div', { class: 'ajuda' });
        const alerta = h('div');
        avisos['ch_' + c.k] = { dica, alerta, modo: c.modo, k: c.k };
        const entrada = h('input', { type: 'text', inputmode: 'text', placeholder: 'Ex.: CH-05 (duas: CH-05, CH-12)', oninput: e => { valores[c.k] = normCH(e.target.value).join(', '); atualizarVisiveis(); } });
        setters[c.k] = v => { entrada.value = v; valores[c.k] = v; atualizarVisiveis(); };
        ctl = h('div', {}, dica, entrada, alerta);
      } else if (c.t === 'aviso') {
        const el = h('div', { class: 'campo' });
        if (c.texto) el.append(h('div', { class: 'msg erro' }, c.texto)); else avisos[c.k] = el;
        if (c.quando) depende.push([el, c.quando]);
        if (c.quandoNao) depende.push([el, c.quandoNao, true]);
        return el;
      } else if (c.t === 'foto') {
        const kf = c.k || 'foto';
        const prev = h('img', { class: 'foto-prev escondido', alt: '' });
        const st = h('div', { class: 'ajuda' });
        setters['foto:' + kf] = b64 => { fotos[kf] = b64; prev.src = 'data:image/jpeg;base64,' + b64; prev.classList.remove('escondido'); st.textContent = 'Foto guardada no rascunho.'; };
        ctl = h('div', {}, h('input', { type: 'file', accept: 'image/*', capture: 'environment', onchange: async e => {
          const f = e.target.files[0]; if (!f) return;
          st.textContent = 'Preparando a foto…';
          try { fotos[kf] = await reduzir(f); prev.src = 'data:image/jpeg;base64,' + fotos[kf]; prev.classList.remove('escondido'); st.textContent = 'Foto pronta.'; salvarRascunho(); }
          catch { st.textContent = 'Não consegui ler a foto. Tente de novo.'; delete fotos[kf]; }
        } }), st, prev);
      } else if (c.t === 'link') {
        return h('div', { class: 'campo' }, h('span', { class: 'rot' }, 'Orientações para o cliente'),
          h('div', { class: 'ajuda' }, 'Manda pelo WhatsApp o link das instruções da chopeira, sem precisar salvar o contato.'),
          h('button', { type: 'button', class: 'btn secundario', onclick: () => janelaOrientacoes(() => {
            const b = [...form.querySelectorAll('.opcoes button')].find(x => x.dataset.v === 'sim' && x.closest('.campo')?.textContent.includes('Entregou o link'));
            if (b) b.click();
          }) }, '📲 Mandar orientações pelo WhatsApp'));
      }
      const el = h('div', { class: 'campo' }, h(c.t === 'op' || c.t === 'tamanhos' || c.t === 'notas' || c.t === 'cilindros' || c.t === 'barris' ? 'span' : 'label', { class: 'rot' }, c.r, c.opcional ? ' (opcional)' : ''), c.ajuda ? h('div', { class: 'ajuda' }, c.ajuda) : '', ctl);
      if (c.quando) depende.push([el, c.quando]);
      if (c.quandoNao) depende.push([el, c.quandoNao, true]);
      return el;
    }
    // Rascunho: guarda as respostas e as fotos neste celular a cada mudança e no botão "Salvar progresso".
    const usaRasc = ['entrega', 'recolha'].includes(ficha.tipo);
    const statusRasc = h('div', { class: 'status-rasc' });
    let timerRasc = null, carregando = false;
    function salvarRascunho(manual) {
      if (!usaRasc || carregando) return;
      const cod = valores.pedido || preValor || '';
      const k = chaveRasc(ficha.tipo, cod);
      const okDados = gravarLS(k, { em: Date.now(), valores });
      const okFotos = gravarLS(k + ':fotos', fotos);
      if (!okFotos) apagarLS(k + ':fotos');
      if (preValor && cod !== preValor) { apagarLS(chaveRasc(ficha.tipo, preValor)); apagarLS(chaveRasc(ficha.tipo, preValor) + ':fotos'); }
      statusRasc.textContent = !okDados ? '⚠️ Este celular não deixou salvar o progresso.' :
        (manual ? '💾 Progresso salvo às ' : 'Salvo automaticamente às ') + horaBR(Date.now()) + (okFotos ? '' : ' (as fotos não couberam: tire de novo se sair da tela)');
    }
    const salvarDepois = () => { clearTimeout(timerRasc); timerRasc = setTimeout(() => salvarRascunho(false), 700); };
    form.addEventListener('input', salvarDepois); form.addEventListener('change', salvarDepois); form.addEventListener('click', salvarDepois);
    function apagarRascunho() { const k = chaveRasc(ficha.tipo, valores.pedido || preValor || ''); apagarLS(k); apagarLS(k + ':fotos'); if (preValor) { apagarLS(chaveRasc(ficha.tipo, preValor)); apagarLS(chaveRasc(ficha.tipo, preValor) + ':fotos'); } }

    for (const b of ficha.blocos) {
      const bl = h('div', { class: 'bloco' }, h('h2', {}, b.t), b.campos.map(campo));
      if (b.quando) depende.push([bl, b.quando]);
      form.append(bl);
    }
    // Valor inicial (ex.: entrega já começa em "Entregando", para o checklist aparecer na hora).
    for (const b of ficha.blocos) for (const c of b.campos) if (c.padrao != null && valores[c.k] == null && setters[c.k]) setters[c.k](c.padrao);
    atualizarVisiveis();
    let avisoRasc = '';
    const salvo = usaRasc ? lerLS(chaveRasc(ficha.tipo, preValor || '')) : null;
    if (salvo && salvo.valores) {
      carregando = true;
      for (const b of ficha.blocos) for (const c of b.campos) if (c.k && setters[c.k] && salvo.valores[c.k] != null) setters[c.k](salvo.valores[c.k]);
      for (const [kf, b64] of Object.entries(lerLS(chaveRasc(ficha.tipo, preValor || '') + ':fotos') || {})) if (setters['foto:' + kf]) setters['foto:' + kf](b64);
      carregando = false;
      atualizarVisiveis();
      avisoRasc = h('div', { class: 'msg ok' }, `Continuando de onde parou (salvo às ${horaBR(salvo.em)}). `,
        h('button', { type: 'button', class: 'link', onclick: () => { if (confirm('Apagar o que foi preenchido e começar do zero?')) { apagarRascunho(); location.reload(); } } }, 'Começar do zero'));
    }

    function visivel(c, bloco) {
      if (bloco.quando && !cond(bloco.quando)) return false;
      if (c.quandoNao && !condNao(c.quandoNao)) return false;
      return !c.quando || cond(c.quando);
    }
    function conferir() {
      const et = erroTransf(); if (et) return et;
      for (const a of Object.values(avisos).filter(x => x && x.modo)) {
        const campoCh = ficha.blocos.flatMap(b => b.campos.map(c => [c, b])).find(([c]) => c.k === a.k);
        if (campoCh && visivel(campoCh[0], campoCh[1]) && valores.chopeiraConfere === 'sim' && divergenciaCH(a).fora.length)
          return 'O número digitado não é o ' + (a.modo === 'recolha' ? 'da chopeira instalada' : 'do pedido') + '. Confira a etiqueta, ou marque "Não" e explique.';
      }
      for (const b of ficha.blocos) for (const c of b.campos) {
        if (!visivel(c, b) || c.opcional || c.t === 'link' || c.t === 'aviso') continue;
        if (c.t === 'foto') {
          const obrig = c.obrig === true || (Array.isArray(c.obrig) && valores[c.obrig[0]] === c.obrig[1]);
          if (obrig && !fotos[c.k || 'foto']) return 'Falta: ' + c.r;
          continue;
        }
        if (c.t === 'tamanhos') { const v = valores[c.k]; if (Object.values(v).some(q => !(parseInt(q) > 0))) return 'Diga quantos barris em cada tamanho marcado: ' + c.r; continue; }
        if (['notas', 'cilindros', 'barris'].includes(c.t)) continue;
        const v = valores[c.k];
        if (v == null || String(v).trim() === '') return 'Falta responder: ' + c.r;
      }
      return null;
    }
    const rotuloFinal = () => ficha.tipo === 'entrega' ? (valores.situacao === 'nao-entregue' ? 'Enviar' : '✅ Entregar')
      : ficha.tipo === 'recolha' ? '✅ Recolher' : 'Enviar';
    // Confirmação antes de enviar (diretor, 11/12): "Tem certeza? Preencheu todos os campos?"
    function confirmarEnvio() {
      const falta = conferir();
      if (falta) { aviso(msg, falta); msg.scrollIntoView({ block: 'center' }); return; }
      aviso(msg, '');
      const nFotos = Object.keys(fotos).length;
      const fechar = () => caixa.remove();
      const caixa = h('div', { class: 'aviso-app', onclick: e => { if (e.target === caixa) fechar(); } }, h('div', { class: 'aviso-app-cx' },
        h('b', {}, 'Tem certeza que quer ' + (ficha.tipo === 'entrega' ? (valores.situacao === 'nao-entregue' ? 'enviar como NÃO ENTREGUE' : 'finalizar a ENTREGA') : ficha.tipo === 'recolha' ? 'finalizar a RECOLHA' : 'enviar') + '?'),
        h('p', {}, 'Preencheu todos os campos e conferiu as fotos? Depois de enviar não dá para editar.'),
        valores.pedido ? h('p', { class: 'ajuda' }, `Pedido ${valores.pedido} · ${nFotos} foto(s)`) : '',
        h('button', { class: 'btn principal', onclick: () => { fechar(); enviarFicha(); } }, 'Sim, enviar'),
        h('button', { class: 'btn secundario', onclick: fechar }, 'Voltar e conferir')));
      document.body.append(caixa);
    }
    async function enviarFicha() {
      const dados = {};
      for (const b of ficha.blocos) for (const c of b.campos) if (c.k && c.t !== 'aviso' && c.t !== 'foto' && visivel(c, b)) dados[c.k] = valores[c.k];
      const enviarFotos = {};
      for (const b of ficha.blocos) for (const c of b.campos) if (c.t === 'foto' && visivel(c, b) && fotos[c.k || 'foto']) enviarFotos[c.k || 'foto'] = fotos[c.k || 'foto'];
      if (ficha.tipo === 'entrega') dados.naoEntregue = valores.situacao === 'nao-entregue';
      for (const k of ['cilindros', 'cheios']) if (Array.isArray(dados[k])) dados[k] = dados[k].filter(x => Object.values(x).some(Boolean));
      botao.disabled = true; botao.textContent = 'Enviando…'; aviso(msg, '');
      const r = await api('enviar', { tipo: ficha.tipo, dados, fotos: enviarFotos });
      botao.disabled = false; botao.textContent = rotuloFinal();
      if (!r.ok) { salvarRascunho(true); return aviso(msg, (r.erro || 'Não deu certo. Tente de novo.') + ' O progresso continua salvo.'); }
      apagarRascunho();
      raiz.replaceChildren(faixaDemo(), h('div', { class: 'msg ok' }, r.demo ? 'Demonstração: a ficha estaria salva (nada foi gravado).' : 'Ficha enviada e guardada! ✅'),
        h('div', { class: 'cartoes' },
          h('a', { href: '/interno/' }, h('b', {}, 'Início'), h('span', {}, 'Voltar ao menu')),
          ficha.area === 'delivery' ? h('a', { href: '/delivery/pedidos/' }, h('b', {}, 'Ver pedidos'), h('span', {}, 'Voltar ao quadro')) : '',
          h('a', { href: location.pathname }, h('b', {}, 'Nova ficha'), h('span', {}, ficha.titulo))));
      document.querySelector('.enviar-fixo')?.remove();
      scrollTo(0, 0);
    }
    const botao = h('button', { class: 'btn principal', type: 'button', onclick: confirmarEnvio }, rotuloFinal());
    form.addEventListener('click', () => setTimeout(() => { if (!botao.disabled) botao.textContent = rotuloFinal(); }, 0));
    const botaoSalvar = usaRasc ? h('button', { class: 'btn secundario', type: 'button', onclick: () => salvarRascunho(true) }, '💾 Salvar') : '';

    raiz.replaceChildren(faixaDemo(), h('h1', {}, ficha.titulo + (preValor ? ' · ' + preValor : '')), avisoRasc,
      h('p', { class: 'sub' }, usaRasc ? 'Vá preenchendo na ordem. O progresso fica salvo neste celular: se sair da tela, é só voltar em "Continuar". No fim, toque em ' + (ficha.tipo === 'entrega' ? '"Entregar"' : '"Recolher"') + '.' : 'Depois de enviar não dá para editar. Se errar, use "pedir correção" lá embaixo.'),
      form, msg, rodapeCorrecao());
    document.body.append(h('div', { class: 'enviar-fixo' + (usaRasc ? ' duplo' : '') }, h('div', { class: 'linha-botoes' }, botaoSalvar, botao), statusRasc));
  }

  function rodapeCorrecao() {
    return h('div', { class: 'rodape-correcao' }, h('button', { type: 'button', onclick: telaCorrecao }, 'Errei numa ficha já enviada: pedir correção'));
  }
  function telaCorrecao() {
    document.querySelector('.enviar-fixo')?.remove();
    const msg = h('div');
    const t = h('textarea', { placeholder: 'Ex.: no pedido P-014 marquei cilindro de 7 kg, mas era de 9 kg.' });
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Pedir correção'),
      h('p', { class: 'sub' }, 'A correção só vale depois que o diretor aprovar.'),
      h('div', { class: 'bloco' }, h('div', { class: 'campo' }, h('label', {}, 'O que precisa corrigir?'), t)), msg,
      h('button', { class: 'btn principal', onclick: async () => {
        if (!t.value.trim()) return aviso(msg, 'Escreva o que precisa corrigir.');
        const r = await api('enviar', { tipo: 'correcao', dados: { texto: t.value, pagina } });
        if (r.ok) raiz.replaceChildren(h('div', { class: 'msg ok' }, 'Pedido de correção enviado ao diretor.'), h('a', { class: 'btn secundario', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none', href: location.pathname }, 'Voltar'));
        else aviso(msg, r.erro || 'Não deu certo.');
      } }, 'Enviar pedido de correção'));
  }

  // Reduz a foto para ~1600 px (JPEG) para enviar rápido pelo celular.
  function reduzir(arquivo) {
    return new Promise((ok, erro) => {
      const img = new Image();
      img.onload = () => {
        const max = 1600, esc = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * esc); cv.height = Math.round(img.height * esc);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(img.src);
        ok(cv.toDataURL('image/jpeg', 0.72).split(',')[1]);
      };
      img.onerror = erro;
      img.src = URL.createObjectURL(arquivo);
    });
  }

  // ---------- Menu inicial (/interno) ----------
  const GRUPOS = [
    ['Delivery', 'delivery', [['🚚', '/delivery/pedidos/', 'Pedidos', 'O que entregar e recolher hoje'], ['🗺️', '/delivery/rota/', 'Melhor rota', 'Ordem das paradas do dia'], ['📦', '/delivery/entrega/', 'Entrega', 'Checklist da entrega'],
      ['↩️', '/delivery/recolha/', 'Recolha', 'Checklist da recolha'], ['🛢️', '/delivery/estoque/', 'Estoque total', 'Contagem semanal e vasilhames']]],
    ['Beer Truck', 'beertruck', [['💵', '/beertruck/relatorio/caixa/', 'Caixa do dia', 'Notas, moedas, vaga e limpeza'], ['🍺', '/beertruck/relatorio/estoque/', 'Estoque do dia', 'Litros e barris da praça']]],
    ['Despesas', 'recibos', [['🧾', '/beertruck/recibos/', 'Recibos', 'Foto de recibo de qualquer despesa']]],
    ['Diretor', 'admin', [['🗂️', '/inventario/', 'Inventário', 'Equipamentos (em breve)']]],
    ['Ajuda', '*', [['📖', '/interno/tutorial/', 'Tutorial', 'Passo a passo de como usar o sistema']]],
  ];
  function telaInicio() {
    const blocos = GRUPOS.filter(g => pode(g[1])).map(g => h('div', {}, h('h2', { class: 'grupo' }, g[0]),
      h('div', { class: 'botoes-inicio' }, g[2].map(([ic, url, rot, sub]) => h('a', { href: url }, h('span', { class: 'ic' }, ic), h('b', {}, rot), h('small', {}, sub))))));
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Olá, ' + EU.nome), cartaoClima(), h('p', { class: 'sub' }, 'O que você vai fazer agora?'), ...blocos,
      h('p', { class: 'sub', style: 'margin-top:20px' }, 'Dica: salve esta página na tela inicial do celular.'));
  }

  // ---------- Páginas simples ----------
  function telaMenuBeerTruck() {
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Beer Truck · relatório do dia'), h('p', { class: 'sub' }, 'Escolha o que vai lançar.'),
      h('div', { class: 'cartoes' },
        h('a', { href: '/beertruck/relatorio/caixa/' }, h('b', {}, 'Caixa'), h('span', {}, 'Entrada e saída em notas e moedas, vaga e limpeza')),
        h('a', { href: '/beertruck/relatorio/estoque/' }, h('b', {}, 'Estoque'), h('span', {}, 'Litros que saíram, barris abertos e esvaziados')),
        pode('recibos') ? h('a', { href: '/beertruck/recibos/' }, h('b', {}, 'Recibos'), h('span', {}, 'Foto de recibo de qualquer despesa')) : ''));
  }
  function telaInventario() {
    raiz.replaceChildren(h('h1', {}, 'Inventário'), h('div', { class: 'bloco' }, h('p', {}, 'Em breve. O diretor vai definir como será o inventário dos equipamentos.')));
  }

  // ---------- Aviso "instalar o app" (diretor, 10/12) ----------
  let pedidoInstalar = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; avisoInstalar(); });
  function avisoInstalar() {
    if (!EU || document.querySelector('.aviso-app')) return;
    const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (instalado) return;
    try { if (Date.now() < Number(localStorage.getItem('avisoAppAte') || 0)) return; } catch {}
    const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (!iphone && !pedidoInstalar && pagina !== 'inicio') return;
    const fechar = () => { try { localStorage.setItem('avisoAppAte', String(Date.now() + 7 * 864e5)); } catch {} caixa.remove(); };
    let corpo;
    if (pedidoInstalar) corpo = [h('p', {}, 'Coloque o sistema na tela do seu celular, como um aplicativo.'),
      h('button', { class: 'btn principal', onclick: async () => { pedidoInstalar.prompt(); const r = await pedidoInstalar.userChoice; pedidoInstalar = null; if (r.outcome === 'accepted') caixa.remove(); else fechar(); } }, 'Instalar o app')];
    else if (iphone) corpo = [h('p', {}, 'Coloque o sistema na tela do seu iPhone:'),
      h('ol', {}, h('li', {}, 'Toque no botão ', h('b', {}, 'Compartilhar'), ' (quadrado com seta ↑), embaixo ou no topo do Safari.'),
        h('li', {}, 'Escolha ', h('b', {}, 'Adicionar à Tela de Início'), '.'), h('li', {}, 'Toque em ', h('b', {}, 'Adicionar'), '.'))];
    else corpo = [h('p', {}, 'Coloque o sistema na tela do seu celular:'),
      h('ol', {}, h('li', {}, 'Toque nos ', h('b', {}, '3 pontinhos ⋮'), ' do navegador.'), h('li', {}, 'Escolha ', h('b', {}, 'Instalar app'), ' ou ', h('b', {}, 'Adicionar à tela inicial'), '.'))];
    const caixa = h('div', { class: 'aviso-app' }, h('div', { class: 'aviso-app-cx' },
      h('img', { src: '/sistema/icone-192.png', alt: '' }), h('b', {}, 'Instale o app Chopp BH'), ...corpo,
      h('button', { class: 'btn secundario', onclick: fechar }, 'Agora não')));
    document.body.append(caixa);
  }

  // ---------- Início ----------
  const AREA_PAGINA = { inicio: '*', tutorial: '*', rota: 'delivery', pedidos: 'delivery', entrega: 'delivery', recolha: 'delivery', 'estoque-semanal': 'delivery', 'menu-beertruck': 'beertruck', caixa: 'beertruck', 'estoque-praca': 'beertruck', recibo: 'recibos', inventario: 'admin' };
  (async function iniciar() {
    const r = await api('eu');
    if (!r.ok) { cabecalho(); return telaLogin(r.demo); }
    EU = r; cabecalho();
    if (EU.trocar) return telaTrocarSenha(true);
    if (!pode(AREA_PAGINA[pagina])) {
      const primeiro = LINKS.find(l => l[0] !== '*' && pode(l[0])) || LINKS[0];
      return raiz.replaceChildren(h('div', { class: 'msg erro' }, 'Você não tem acesso a esta página.'), primeiro ? h('a', { class: 'btn secundario', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none', href: primeiro[1] }, 'Ir para ' + primeiro[2]) : '');
    }
    setTimeout(avisoInstalar, 1500);
    if (pagina === 'inicio') return telaInicio();
    if (pagina === 'pedidos') return telaPedidos();
    if (pagina === 'rota') return telaRota();
    if (pagina === 'tutorial') return telaTutorial();
    if (pagina === 'menu-beertruck') return telaMenuBeerTruck();
    if (pagina === 'inventario') return telaInventario();
    if (FICHAS[pagina]) return telaFicha(FICHAS[pagina]);
  })();
})();

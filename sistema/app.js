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
    ['recibos', '/beertruck/recibos/', 'Recibos', 'recibo'], ['pedidos', '/interno/pedido/', '➕ Novo pedido', 'pedido-editar'],
    ['relatorios', '/interno/relatorios/', '📊 Relatórios', 'relatorios'], ['financeiro', '/interno/financeiro/', '💰 Financeiro', 'financeiro'],
    ['inventario', '/inventario/', '🗂️ Inventário', 'inventario'], ['admin', '/interno/sacrapacks/', '📦 SACRAPACKS', 'sacrapacks'], ['admin', '/interno/acessos/', '🔐 Acessos', 'acessos'],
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
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Pedidos'),
      pode('pedidos') || pode('relatorios') ? h('div', { class: 'linha-botoes', style: 'margin:6px 0 12px' }, pode('pedidos') ? h('a', { class: 'btn principal', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none', href: '/interno/pedido/' }, '+ Novo pedido') : '',
        pode('relatorios') ? h('a', { class: 'btn secundario', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none', href: '/interno/relatorios/' }, '📊 Relatórios') : '') : '',
      cartaoClima(), h('p', { class: 'sub' }, 'Em aberto primeiro. Toque em "Iniciar entrega" ou "Iniciar recolha".'), filtros,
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
          pode('pedidos') && (p.nota != null || p.documentos) ? h('div', { class: 'info' }, '🧾 Nota: ', h('b', {}, p.nota === true ? 'sim' : p.nota === false ? 'não' : '—'),
            p.documentos ? ' · 🪪 Documento: ' + ({ sim: 'tem', nao: 'não tem', pendente: 'pendente' }[p.documentos.foto] || '—') + ' · Comprovante: ' + ({ sim: 'tem', nao: 'não tem', pendente: 'pendente' }[p.documentos.endereco] || '—') : '') : '',
          h('div', { class: 'acoes' },
            p.endereco ? botoesMapa(p.endereco) : '',
            p.telefone ? botaoLigar(p.telefone) : '',
            p.telefone ? botaoZap(p.telefone) : '',
            ['a-entregar', 'nao-entregue'].includes(p.status) ? h('a', { class: 'cheio', href: '/delivery/entrega/?pedido=' + encodeURIComponent(p.codigo) }, temRascunho('entrega', p.codigo) ? '▶️ Continuar entrega' : '▶️ Iniciar entrega') : '',
            p.status === 'entregue' ? h('a', { class: 'cheio', href: '/delivery/recolha/?pedido=' + encodeURIComponent(p.codigo) }, temRascunho('recolha', p.codigo) ? '▶️ Continuar recolha' : '▶️ Iniciar recolha') : '',
            pode('pedidos') ? h('a', { class: 'editar', href: '/interno/pedido/?codigo=' + encodeURIComponent(p.codigo) }, '✏️ Editar') : ''));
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
  const TUTORIAL_VERSAO = 'v1.10 · 14/12/2026';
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
      'Para começar, toque em "▶️ Iniciar entrega" (ou "▶️ Iniciar recolha").',
      'Só o diretor vê os botões "+ Novo pedido", "📊 Relatórios" e "✏️ Editar" em cada pedido.'] },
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
    { area: 'pedidos', titulo: '10. Novo pedido e editar', img: '09-novo-pedido', passos: [
      'Toque em "➕ Novo pedido" (no Início, no menu ou em Pedidos). Quem cadastra é o atendente; o cliente não pede sozinho pelo site.',
      'Atalho: abra "🎤 Falar ou colar o pedido", toque em "Falar o pedido" e diga tudo (cliente, telefone, endereço, bairro, datas, chopeira, barris, valor, pagamento, nota, documento). Ou cole a mensagem do cliente. Toque em "Preencher os campos com o texto".',
      'Sem o botão de microfone? Toque na caixa de texto e use o 🎤 do teclado do celular.',
      'Confira cada parte: 1. Cliente (busque pelo nome ou telefone; se não achar, preencha como cliente novo), 2. Datas, 3. Chopeiras (as laranjas já estão na rua ou reservadas) e o resto, 4. Pagamento e nota fiscal, 5. Documento com foto e comprovante de endereço (só marcar se tem).',
      'Toque em "💾 Salvar pedido" e confira o resumo. O código P-… sai sozinho. O cliente novo ganha o código CLI-… na planilha do Drive.',
      'Para mudar um pedido: em Pedidos, toque em "✏️ Editar". Ali dá para mudar a situação (até Cancelado). Tudo fica no histórico do pedido.',
      'O rascunho fica salvo neste celular até salvar o pedido.'] },
    { area: 'relatorios', titulo: '11. Relatórios', img: '10-relatorios', passos: [
      'Toque em "📊 Relatórios". Escolha o período (Esta semana, Semana passada, Este mês, Mês passado, Tudo) ou digite De e Até.',
      'Escolha qual data conta (entrega, recolha ou qualquer uma) e o relatório: A entregar, Entregues, A recolher, Recolha atrasada, Recolhidos, Pagos, Não pagos, Precisa de nota, Cancelados.',
      'O resumo mostra quantos pedidos, valor total, recebido e a receber.',
      '"🖨️ Gerar PDF" abre a impressão: escolha "Salvar como PDF". "📊 Baixar planilha" baixa um arquivo que abre no Excel ou no Google Planilhas.'] },
    { area: 'inventario', titulo: '12. Inventário', img: '11-inventario', passos: [
      'Toque em "🗂️ Inventário". Cada item tem um número de patrimônio: CH chopeira, CO cilindro de CO₂, EX extratora, RG regulador, BR barril, EL extensão/elétrica, MV móveis, OU outros.',
      'Onde está cada chopeira vem sozinho dos pedidos: "Na rua" (entregue), "Reservada" (pedido a entregar) ou a situação cadastrada (Depósito, Em conserto, Comodato, Baixado).',
      '"+ Novo item" cadastra um equipamento; o número sai sozinho. "✏️ Editar" muda descrição, marca, situação e observação.',
      'Nada é apagado: o que foi vendido, perdido ou quebrou fica como "Baixado". "🖨️ PDF" gera a lista para imprimir.'] },
    { area: 'financeiro', titulo: '13. Financeiro', img: '12-financeiro', passos: [
      'Toque em "💰 Financeiro". Escolha o período (Este mês, Mês passado, Esta semana, Semana passada, Este ano) ou digite De e Até.',
      'O resumo mostra Entradas, Saídas, Resultado (entradas menos saídas) e o que falta receber dos pedidos com entrega no período.',
      'Entradas: o que o delivery recebeu (separado por Pix, dinheiro, cartão…), consignado cobrado e o caixa do Beer Truck. Saídas: recibos de despesas (delivery, Beer Truck, geral), vaga e limpeza e devolução de consignado.',
      'Embaixo vem cada movimento, dia a dia. "🖨️ Gerar PDF" e "📊 Baixar planilha" funcionam como nos Relatórios.'] },
    { area: 'admin', titulo: '14. Acessos (só o usuário master)', img: '13-acessos', passos: [
      'Toque em "🔐 Acessos". Aparecem todas as pessoas que entram no sistema e o que cada uma pode usar.',
      '"+ Novo usuário": escreva o nome, confira o usuário e marque as áreas (Delivery, Beer Truck, Recibos, Cadastrar pedidos, Relatórios, Financeiro, Inventário). Toque em "Criar usuário".',
      'O sistema mostra a senha provisória UMA vez: anote e passe para a pessoa. No primeiro acesso ela é obrigada a trocar.',
      '"✏️ Editar" muda o nome e as áreas (vale no próximo login da pessoa). "🔑 Nova senha" gera outra senha provisória (a antiga para de valer). "🚫 Bloquear" impede a pessoa de entrar; nada é apagado.',
      'Ninguém ganha a área de administrador pelo site: acessos ficam só com você.',
      'Segurança extra: ao abrir Acessos, toque em "🔒 Entrar com GitHub" e entre com a sua conta do GitHub. Só a sua conta é aceita, e a liberação vale 2 horas.'] },
    { area: 'admin', titulo: '15. Pedidos da SACRAPACKS (só você)', img: '14-sacrapacks', passos: [
      'Entre por "📦 SACRAPACKS" no menu ou pelo endereço sacrapacks.com.br/pedidos (o mesmo usuário e senha).',
      'A lista mostra o que foi vendido, o que falta receber e os orçamentos. Toque num pedido para abrir e mudar.',
      '"➕ Novo pedido SACRAPACKS": busque o cliente (ou cadastre um novo: empresa, contato, telefone, e-mail, CNPJ, endereço e cidade).',
      'Itens: escolha o produto (growler âmbar ou cristal, copo, tampa, keg 30 L), liso ou gravado, a unidade (unidade, fardo, caixa, milheiro), a quantidade e o preço. O total é calculado sozinho.',
      'Pagamento: desconto, forma de pagamento e parcelas. "Dividir o total igual" reparte o valor; marque cada parcela como Paga quando o dinheiro cair.',
      'Os dados do cliente ficam só na planilha "Clientes SACRAPACKS" do Drive; os números ficam separados da Chopp BH.',
      'Só você (administrador principal) entra aqui. Essa área não aparece em Acessos e não pode ser dada a outra pessoa.'] },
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
    ['Gestão', ['pedidos', 'relatorios', 'financeiro', 'inventario'], [['➕', '/interno/pedido/', 'Novo pedido', 'Cadastrar pedido (pode falar no microfone)', 'pedidos'], ['📊', '/interno/relatorios/', 'Relatórios', 'Pedidos por período, pagos, a recolher… em PDF', 'relatorios'],
      ['💰', '/interno/financeiro/', 'Financeiro', 'Entradas, saídas, resultado e a receber', 'financeiro'], ['🗂️', '/inventario/', 'Inventário', 'Patrimônio: chopeiras e equipamentos', 'inventario']]],
    ['SACRAPACKS', 'admin', [['📦', '/interno/sacrapacks/', 'Pedidos SACRAPACKS', 'Growlers, copos, tampas e kegs: pedidos e a receber', 'admin']]],
    ['Administração', 'admin', [['🔐', '/interno/acessos/', 'Acessos', 'Criar usuário e escolher o que cada um usa', 'admin']]],
    ['Ajuda', '*', [['📖', '/interno/tutorial/', 'Tutorial', 'Passo a passo de como usar o sistema']]],
  ];
  function telaInicio() {
    const podeG = a => Array.isArray(a) ? a.some(pode) : pode(a);
    const blocos = GRUPOS.filter(g => podeG(g[1])).map(g => h('div', {}, h('h2', { class: 'grupo' }, g[0]),
      h('div', { class: 'botoes-inicio' }, g[2].filter(c => !c[4] || pode(c[4])).map(([ic, url, rot, sub]) => h('a', { href: url }, h('span', { class: 'ic' }, ic), h('b', {}, rot), h('small', {}, sub))))));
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

  // ================= v1.8 (diretor, 13/12): cadastro de pedido, relatórios e inventário — SISTEMA-INTERNO.md §12 a §14 =================
  const DOCS = [['sim', 'Tem'], ['nao', 'Não tem'], ['pendente', 'Pendente']];
  const FORMAS = [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão'], ['boleto', 'Boleto'], ['outro', 'Outro']];
  const CATEGORIAS = [['chopeira', 'Chopeiras', 'CH'], ['co2', 'Cilindros de CO₂', 'CO'], ['extratora', 'Extratoras', 'EX'], ['regulador', 'Reguladores', 'RG'],
    ['barril', 'Barris', 'BR'], ['eletrica', 'Extensões e elétrica', 'EL'], ['moveis', 'Móveis e estrutura', 'MV'], ['outros', 'Outros', 'OU']];
  const SITUACOES = [['deposito', 'Depósito'], ['conserto', 'Em conserto'], ['comodato', 'Comodato'], ['baixado', 'Baixado']];
  const primeiroNome = n => String(n || '').trim().split(/\s+/)[0] || '';
  const soDig = t => String(t || '').replace(/\D/g, '');

  // Botões de escolha (um só). get() lê o valor atual; set(v) grava.
  function escolha(lista, get, set, extra) {
    const caixa = h('div', { class: 'opcoes' });
    const desenhar = () => caixa.replaceChildren(...lista.map(([v, rot]) => h('button', { type: 'button', class: get() === v ? 'sel' : '',
      onclick: () => { set(get() === v && extra && extra.desmarcar ? null : v); desenhar(); } }, rot)));
    desenhar(); caixa.redesenhar = desenhar; return caixa;
  }
  const campo = (rot, el, ajuda) => h('div', { class: 'campo' }, h('span', { class: 'rot' }, rot), ajuda ? h('div', { class: 'ajuda' }, ajuda) : '', el);
  function entrada(get, set, attrs = {}) {
    const el = h(attrs.multi ? 'textarea' : 'input', { type: 'text', ...attrs, value: attrs.multi ? null : (get() ?? '') });
    if (attrs.multi) el.value = get() ?? '';
    el.addEventListener('input', () => set(el.value));
    el.definir = v => { el.value = v ?? ''; };
    return el;
  }
  // Onde está cada chopeira agora, pelos pedidos (§14).
  function ondeEsta(numero, pedidos, ignorar) {
    for (const p of pedidos) if (p.codigo !== ignorar && p.status === 'entregue' && chInstaladas(p).includes(numero))
      return { cls: 'rua', txt: 'Na rua · ' + p.codigo + (p.nomeCliente ? ' (' + primeiroNome(p.nomeCliente) + ')' : '') + (p.recolha ? ' · volta ' + dataBR(p.recolha) : '') };
    for (const p of pedidos) if (p.codigo !== ignorar && ['a-entregar', 'nao-entregue'].includes(p.status) && chEsperadas(p).includes(numero))
      return { cls: 'reservada', txt: 'Reservada · ' + p.codigo + (p.nomeCliente ? ' (' + primeiroNome(p.nomeCliente) + ')' : '') + (p.entrega ? ' · sai ' + dataBR(p.entrega) : '') };
    return null;
  }

  // ---------- Falar o pedido (§13): lê o texto e preenche o que der. Sem IA paga; o diretor confere antes de salvar. ----------
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6 };
  const isoLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function dataFalada(trecho) {
    const t = trecho.toLowerCase(), agora = new Date();
    if (/\bhoje\b/.test(t)) return isoLocal(agora);
    if (/depois de amanh/.test(t)) { const d = new Date(); d.setDate(d.getDate() + 2); return isoLocal(d); }
    if (/\bamanh/.test(t)) { const d = new Date(); d.setDate(d.getDate() + 1); return isoLocal(d); }
    let m = t.match(/\b(\d{1,2})\s*(?:\/|-|de\s+)\s*(\d{1,2}|[a-zç]+)(?:\s*(?:\/|-|de\s+)\s*(\d{2,4}))?/);
    if (m) {
      const mes = /^\d+$/.test(m[2]) ? +m[2] : MESES.indexOf(m[2]) + 1;
      if (mes >= 1 && mes <= 12) {
        let ano = m[3] ? +m[3] : agora.getFullYear(); if (ano < 100) ano += 2000;
        const d = new Date(ano, mes - 1, +m[1]);
        if (!m[3] && d < new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 7)) d.setFullYear(ano + 1);
        if (d.getDate() === +m[1]) return isoLocal(d);
      }
    }
    m = t.match(/\bdia\s+(\d{1,2})\b/);
    if (m) {
      const d = new Date(agora.getFullYear(), agora.getMonth(), +m[1]);
      if (d < new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())) d.setMonth(d.getMonth() + 1);
      return isoLocal(d);
    }
    const i = SEMANA.findIndex(s => new RegExp('\\b' + s).test(t.replace('sabado', 'sábado').replace('terca', 'terça')));
    if (i >= 0) { const d = new Date(); let dif = (i - d.getDay() + 7) % 7; if (dif === 0) dif = 7; d.setDate(d.getDate() + dif); return isoLocal(d); }
    return null;
  }
  const maiusc = t => t.toLowerCase().split(' ').map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(' ');
  function lerFala(texto) {
    const t = ' ' + String(texto || '').replace(/\s+/g, ' ') + ' ', b = t.toLowerCase(), r = {}, achou = [];
    const tel = t.match(/(\(?\b\d{2}\)?[\s.-]?9?\s?\d{4}[\s.-]?\d{4}\b)/);
    if (tel) { r.telefone = tel[1].trim(); achou.push('telefone'); }
    const val = b.match(/r\$\s*([\d.]+(?:,\d{1,2})?)/) || b.match(/\b([\d.]{2,7}(?:,\d{1,2})?)\s*(?:reais|conto)\b/);
    if (val) { r.valor = val[1].replace(/\./g, ''); achou.push('valor'); }
    const ent = b.match(/(entreg\w*|levar|leva|chega\w*|retir\w*|busca\w*)\s+(?:no |na |em |para |pra |o |a )*((?:dia\s+)?\d{1,2}(?:\s*(?:\/|-|de\s+)\s*(?:\d{1,2}|[a-zç]+))?|hoje|amanhã|amanha|depois de amanhã|segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)/);
    const rec = b.match(/(recolh\w*|busc\w* de volta|devolv\w*|volta)\s+(?:no |na |em |para |pra |o |a )*((?:dia\s+)?\d{1,2}(?:\s*(?:\/|-|de\s+)\s*(?:\d{1,2}|[a-zç]+))?|hoje|amanhã|amanha|depois de amanhã|segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)/);
    if (ent && dataFalada(ent[2])) { r.entrega = dataFalada(ent[2]); achou.push('data de entrega'); }
    if (rec && dataFalada(rec[2])) { r.recolha = dataFalada(rec[2]); achou.push('data de recolha'); }
    if (!r.entrega) { const d = dataFalada(b); if (d) { r.entrega = d; achou.push('data de entrega'); } }
    // A recolha nunca antes da entrega: "segunda" depois de "sexta" é a segunda seguinte.
    while (r.entrega && r.recolha && r.recolha < r.entrega) { const d = new Date(r.recolha + 'T12:00:00'); d.setDate(d.getDate() + (/^\d{4}-\d{2}-\d{2}$/.test(r.recolha) && rec && /\d/.test(rec[2]) ? 0 : 7)); if (/\d/.test(rec[2])) d.setMonth(d.getMonth() + 1); r.recolha = isoLocal(d); }
    const levar = [];
    const volt = b.match(/\b(110|127|220)\s*(?:v\b|volts?)?/);
    const chop = b.match(/\b(\d|um|uma|duas|dois|três|tres)?\s*chopeiras?\b/);
    if (chop || volt) levar.push((chop && chop[1] && (NUMEROS[chop[1]] || +chop[1]) > 1 ? (NUMEROS[chop[1]] || +chop[1]) + ' chopeiras' : 'Chopeira') + (volt ? ' ' + (volt[1] === '127' ? '110' : volt[1]) + ' V' : ''));
    const rx = /\b(\d+|um|uma|dois|duas|três|tres|quatro|cinco|seis)?\s*(?:barris?|barril|x)?\s*(?:de\s+)?(10|15|20|30|50)\s*(?:l\b|litros?)/g;
    let m; while ((m = rx.exec(b))) levar.push((m[1] ? (NUMEROS[m[1]] || +m[1]) : 1) + ' × ' + m[2] + ' L');
    const marca = b.match(/\b(albanos|brahma|krug|l[äa]ut|heineken|amstel|stella|antarctica|original|backer|wals|verace|tr[ée]s lobos)\b/);
    if (marca) { const nm = marca[1].charAt(0).toUpperCase() + marca[1].slice(1); const ult = levar.length - 1; if (ult >= 0 && / L$/.test(levar[ult])) levar[ult] += ' ' + nm; else levar.push(nm); }
    if (/\bco2\b|\bgás\b|\bgas\b|cilindro/.test(b)) levar.push('CO₂');
    if (levar.length) { r.levar = levar.join(' + '); achou.push('o que levar'); }
    if (/(cliente|ele|ela|vai)\s+(retira|busca|buscar|pegar|pega)|retirada|retira na base|busca na base|busca na garagem/.test(b)) { r.tipo = 'retirada'; achou.push('retirada na base'); }
    const parcial = /metade|uma parte|parte no|sinal|entrada de|\d+ ?%|por cento/.test(b);
    if (/\b(já )?pag(o|ou|a)\b(?! não)| quitado/.test(b) && !/não pag|nao pag|falta pagar|vai pagar|a pagar/.test(b)) {
      if (parcial) { r.pagamentoObs = 'Pagamento parcial (falado): conferir quanto já recebeu'; achou.push('pagamento parcial'); } else { r.pago = true; achou.push('pago'); } }
    const forma = b.match(/\b(pix|dinheiro|cart[ãa]o|boleto)\b/);
    if (forma) { r.formaPagamento = forma[1].startsWith('cart') ? 'cartao' : forma[1]; achou.push('forma de pagamento'); }
    if (/sem nota|não precisa de nota|nao precisa de nota/.test(b)) { r.nota = 'nao'; achou.push('nota'); }
    else if (/com nota|precisa de nota|nota fiscal|emitir nota/.test(b)) { r.nota = 'sim'; achou.push('nota'); }
    if (/(sem|falta|faltando|não tem|nao tem|não mandou|nao mandou) (o )?(documento|identidade|rg|cnh)/.test(b)) { r.docFoto = 'nao'; achou.push('documento'); }
    else if (/\b(documento|identidade|rg|cnh)\b/.test(b)) { r.docFoto = 'sim'; achou.push('documento'); }
    if (/(sem|falta|faltando|não tem|nao tem|não mandou|nao mandou) (o )?comprovante/.test(b)) { r.docEndereco = 'nao'; achou.push('comprovante'); }
    else if (/comprovante de (endere|resid)|(documento|identidade|rg|cnh) e (o )?comprovante|(tem|mandou|enviou|recebi|com) (o )?comprovante/.test(b)) { r.docEndereco = 'sim'; achou.push('comprovante'); }
    const bai = t.match(/\bbairro\s+(?:é\s+|do\s+|da\s+)?([A-Za-zÀ-ÿ' ]{3,40}?)(?=[,.;]| telefone| tel| entrega| dia| r\$| valor| endere| rua| \d|$)/i);
    if (bai) { r.bairro = maiusc(bai[1].trim()); achou.push('bairro'); }
    const end = t.match(/\b((?:rua|r\.|avenida|av\.?|alameda|al\.|praça|travessa|rodovia)\s+[^,]{2,60},?\s*(?:n[º°o.]?\s*)?\d{1,5}[^,.;]{0,30})/i);
    if (end) { r.endereco = end[1].trim(); achou.push('endereço'); }
    const nom = t.match(/\b(?:cliente|nome|para o|para a|pro|pra)\s+(?:é\s+|do\s+|da\s+|se chama\s+)?([A-Za-zÀ-ÿ]{3,}(?:\s+(?!de\b|da\b|do\b|e\b|no\b|na\b|dia\b|entrega|bairro|telefone)[A-Za-zÀ-ÿ]{3,})?)/i);
    if (nom && !/^(dia|entrega|amanh|hoje|base|garagem|festa|evento|chopeira|barril|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo|recolh)/i.test(nom[1])) { r.nome = maiusc(nom[1]); achou.push('nome'); }
    return { r, achou };
  }

  // ---------- Novo pedido / editar pedido (§13) ----------
  async function telaPedidoEditar() {
    const cod = new URLSearchParams(location.search).get('codigo') || '';
    raiz.replaceChildren(faixaDemo(), h('h1', {}, cod ? 'Editar ' + cod : 'Novo pedido'), h('p', { class: 'sub' }, 'Carregando…'));
    const [rc, rp, ri] = await Promise.all([api('pedido'), api('pedidos'), api('patrimonio')]);
    const clientes = rc.ok ? rc.clientes || [] : [];
    const pedidos = rp.ok ? rp.pedidos || [] : [];
    const chopeiras = (ri.ok ? ri.itens || [] : []).filter(i => i.categoria === 'chopeira' && i.situacao !== 'baixado');
    const atual = cod ? pedidos.find(p => p.codigo === cod) : null;
    if (cod && !atual) return raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Editar ' + cod), h('div', { class: 'msg erro' }, rp.ok ? 'Pedido não encontrado.' : (rp.erro || 'Erro ao carregar.')));
    const CHAVE = chaveRasc('pedido', cod || 'novo');
    const vazio = { cliente: { codigo: '', nome: '', telefone: '', endereco: '', bairro: '', obs: '', alterado: false }, tipo: 'entrega', entrega: '', recolha: '',
      chopeiras: [], levar: '', valor: '', recebido: '', pago: false, formaPagamento: null, pagamentoObs: '', consigBarris: '', consigValor: '', consigPago: null,
      nota: null, docFoto: 'pendente', docEndereco: 'pendente', status: 'a-entregar', obs: '', fala: '' };
    let v = JSON.parse(JSON.stringify(vazio));
    if (atual) {
      const f = clientes.find(c => c.codigo === atual.cliente) || {};
      Object.assign(v, {
        cliente: { codigo: atual.cliente || '', nome: atual.nomeCliente || f.nome || '', telefone: atual.telefone || f.telefone || '', endereco: atual.endereco || f.endereco || '', bairro: f.bairro || atual.bairro || '', obs: f.obs || '', alterado: false },
        tipo: atual.tipo === 'retirada' || /retirada|cliente busca/i.test(atual.bairro || '') ? 'retirada' : 'entrega',
        entrega: atual.entrega || '', recolha: atual.recolha || '', chopeiras: chInstaladas(atual), levar: atual.levar || '',
        valor: numOk(atual.valor) ? String(atual.valor).replace('.', ',') : '', recebido: numOk(atual.recebido) ? String(atual.recebido).replace('.', ',') : '',
        pago: !!atual.pago, formaPagamento: atual.formaPagamento || null, pagamentoObs: atual.pagamentoObs || '',
        consigBarris: atual.consignado?.barris || '', consigValor: numOk(atual.consignado?.valor) ? String(atual.consignado.valor).replace('.', ',') : '', consigPago: atual.consignado?.pagoAntecipado ?? null,
        nota: atual.nota === true ? 'sim' : atual.nota === false ? 'nao' : null,
        docFoto: atual.documentos?.foto || 'pendente', docEndereco: atual.documentos?.endereco || 'pendente', status: atual.status, obs: atual.obs || '',
      });
    }
    const rasc = lerLS(CHAVE);
    const msgTopo = h('div');
    const form = h('div');
    const salvarRasc = () => gravarLS(CHAVE, { em: Date.now(), v });
    let tRasc; const mudou = () => { clearTimeout(tRasc); tRasc = setTimeout(salvarRasc, 600); };

    function desenhar() {
      const cli = v.cliente;
      const setCli = k => x => { cli[k] = x; if (cli.codigo) cli.alterado = true; mudou(); };
      // Cliente
      const busca = h('input', { type: 'text', placeholder: 'Buscar pelo nome ou telefone…', autocomplete: 'off' });
      const achados = h('div', { class: 'achados' });
      busca.addEventListener('input', () => {
        const q = busca.value.trim().toLowerCase(), d = soDig(q);
        const lista = q.length < 2 ? [] : clientes.filter(c => c.nome.toLowerCase().includes(q) || (d.length >= 4 && soDig(c.telefone).includes(d)) || c.codigo.toLowerCase() === q).slice(0, 6);
        achados.replaceChildren(...lista.map(c => h('button', { type: 'button', class: 'achado', onclick: () => { v.cliente = { ...c, alterado: false }; if (!v.bairro) v.bairro = c.bairro; mudou(); desenhar(); } },
          h('b', {}, c.nome), h('small', {}, [c.codigo, c.telefone, c.bairro].filter(Boolean).join(' · ')))));
      });
      const blocoCliente = h('div', { class: 'bloco' }, h('h2', {}, '1. Cliente'),
        !rc.ok ? h('div', { class: 'msg erro' }, rc.erro || 'Não consegui ler os clientes.') : '',
        h('div', { class: 'campo' }, busca, achados),
        h('p', { class: 'sub', style: 'margin:0 0 10px' }, cli.codigo ? ['Cliente: ', h('b', {}, cli.codigo), cli.alterado ? ' · os dados alterados vão para a planilha' : '', ' · ',
          h('button', { type: 'button', class: 'link', onclick: () => { v.cliente = JSON.parse(JSON.stringify(vazio.cliente)); mudou(); desenhar(); } }, 'trocar por cliente novo')]
          : 'Cliente novo: o código CLI sai ao salvar. Ou busque acima um cliente já cadastrado.'),
        campo('Nome', entrada(() => cli.nome, setCli('nome'), { autocomplete: 'off' })),
        campo('Telefone / WhatsApp', entrada(() => cli.telefone, setCli('telefone'), { inputmode: 'tel', placeholder: '(31) 9…' })),
        campo(v.tipo === 'retirada' ? 'Endereço do cliente (opcional na retirada)' : 'Endereço da entrega', entrada(() => cli.endereco, setCli('endereco'), { placeholder: 'Rua, número, complemento, cidade' })),
        campo('Bairro', entrada(() => cli.bairro, setCli('bairro'))),
        campo('Observação do cliente', entrada(() => cli.obs, setCli('obs'), { placeholder: 'Ex.: ligar ao chegar, prédio com elevador' })),
        h('p', { class: 'ajuda' }, '🔒 Nome, telefone e endereço vão só para a planilha "Fichas de Clientes" do Drive. Nunca para o GitHub.'));
      // Datas
      const blocoDatas = h('div', { class: 'bloco' }, h('h2', {}, '2. Entrega e recolha'),
        campo('Tipo', escolha([['entrega', '🚚 Entrega no endereço'], ['retirada', '🅿️ Cliente retira na base']], () => v.tipo, x => { v.tipo = x || 'entrega'; mudou(); desenhar(); })),
        campo(v.tipo === 'retirada' ? 'Data da retirada' : 'Data da entrega', campoData(v.entrega, x => { v.entrega = x; mudou(); })),
        campo(v.tipo === 'retirada' ? 'Data da devolução' : 'Data da recolha', campoData(v.recolha, x => { v.recolha = x; mudou(); }), 'Pode deixar em branco se ainda não sabe.'));
      // O que levar
      const chips = h('div', { class: 'chips-ch' }, chopeiras.map(c => {
        const onde = ondeEsta(c.numero, pedidos, cod);
        const sel = v.chopeiras.includes(c.numero);
        return h('button', { type: 'button', class: 'chip-ch' + (sel ? ' sel' : '') + (onde ? ' ocupada' : ''), onclick: () => {
          v.chopeiras = sel ? v.chopeiras.filter(x => x !== c.numero) : v.chopeiras.concat(c.numero); mudou(); desenhar(); } },
          h('b', {}, c.numero), h('small', {}, [c.voltagem, c.torneiras ? c.torneiras + (c.torneiras > 1 ? ' torneiras' : ' torneira') : ''].filter(Boolean).join(' · ')),
          h('small', { class: 'onde' }, onde ? onde.txt : c.situacao === 'deposito' ? 'Livre' : (SITUACOES.find(s => s[0] === c.situacao) || [0, c.situacao])[1]));
      }));
      const blocoLevar = h('div', { class: 'bloco' }, h('h2', {}, '3. O que levar'),
        campo('Chopeiras', chopeiras.length ? chips : h('p', { class: 'ajuda' }, ri.ok ? 'Nenhuma chopeira no inventário.' : 'Inventário indisponível agora.'), 'Toque para escolher. As marcadas em laranja já estão na rua ou reservadas para outro pedido.'),
        campo('Barris, CO₂ e o resto', entrada(() => v.levar, x => { v.levar = x; mudou(); }, { multi: true, placeholder: 'Ex.: 1 × 50 L Albanos + CO₂ 9 kg + extratora + regulador' })));
      // Pagamento
      const blocoPag = h('div', { class: 'bloco' }, h('h2', {}, '4. Pagamento e nota'),
        campo('Valor total (R$)', entrada(() => v.valor, x => { v.valor = x; mudou(); }, { inputmode: 'decimal', placeholder: '0,00' })),
        campo('Já recebido (R$)', entrada(() => v.recebido, x => { v.recebido = x; mudou(); }, { inputmode: 'decimal', placeholder: '0,00' })),
        campo('Está pago?', escolha([[true, '✅ Pago'], [false, 'Ainda não']], () => v.pago, x => { v.pago = !!x; mudou(); })),
        campo('Forma de pagamento', escolha(FORMAS, () => v.formaPagamento, x => { v.formaPagamento = x; mudou(); }, { desmarcar: true })),
        campo('Observação do pagamento', entrada(() => v.pagamentoObs, x => { v.pagamentoObs = x; mudou(); }, { placeholder: 'Ex.: 50% no Pix, resto na entrega' })),
        campo('Consignado (opcional)', entrada(() => v.consigBarris, x => { v.consigBarris = x; mudou(); }, { placeholder: 'Ex.: 1 × 30 L Albanos' })),
        campo('Valor do consignado (R$)', entrada(() => v.consigValor, x => { v.consigValor = x; mudou(); }, { inputmode: 'decimal' }), 'Só se tiver consignado.'),
        campo('Consignado pago antes?', escolha([[true, 'Pago antecipado'], [false, 'Não pago']], () => v.consigPago, x => { v.consigPago = x; mudou(); }, { desmarcar: true })),
        campo('Precisa de nota fiscal?', escolha([['sim', 'Sim'], ['nao', 'Não']], () => v.nota, x => { v.nota = x; mudou(); }, { desmarcar: true })));
      // Documentação e situação
      const blocoDoc = h('div', { class: 'bloco' }, h('h2', {}, '5. Documentação e observações'),
        campo('Documento com foto', escolha(DOCS, () => v.docFoto, x => { v.docFoto = x || 'pendente'; mudou(); })),
        campo('Comprovante de endereço', escolha(DOCS, () => v.docEndereco, x => { v.docEndereco = x || 'pendente'; mudou(); }), 'Aqui marca só se tem ou não. A foto do documento não passa pelo sistema.'),
        cod ? campo('Situação do pedido', escolha(Object.entries(STATUS).map(([k, t]) => [k, t]), () => v.status, x => { v.status = x || v.status; mudou(); })) : '',
        campo('Observações do pedido', entrada(() => v.obs, x => { v.obs = x; mudou(); }, { multi: true })));
      form.replaceChildren(blocoFala(), blocoCliente, blocoDatas, blocoLevar, blocoPag, blocoDoc,
        atual && atual.historico ? h('details', { class: 'bloco' }, h('summary', {}, 'Histórico deste pedido'), h('ul', { class: 'hist' }, atual.historico.map(x => h('li', {}, dataHora(x.em) + ' · ' + x.por + ' · ' + x.acao)))) : '');
    }
    // Falar o pedido
    let gravando = null;
    function blocoFala() {
      const caixa = entrada(() => v.fala, x => { v.fala = x; mudou(); }, { multi: true, placeholder: 'Ex.: Cliente João, telefone 31 99999 8888, rua das Flores 120, bairro Santa Tereza, entrega sexta, recolha segunda, chopeira 220, dois barris de 50 litros Albanos, 1300 reais, pagou metade no pix, com nota, mandou documento' });
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const resp = h('div');
      const btnMic = h('button', { type: 'button', class: 'btn secundario com-ico' + (gravando ? ' gravando' : ''), onclick: () => {
        if (!SR) return aviso(resp, 'Este navegador não tem o microfone do sistema. Toque na caixa de texto e use o 🎤 do teclado do celular.', 'ok');
        if (gravando) { gravando.stop(); return; }
        const rec = new SR(); rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = false;
        const antes = caixa.value ? caixa.value.trim() + ' ' : '';
        let falado = '';
        rec.onresult = e => { falado = ''; for (const res of e.results) falado += res[0].transcript + ' '; caixa.value = antes + falado.trim(); v.fala = caixa.value; mudou(); };
        rec.onerror = e => aviso(resp, e.error === 'not-allowed' ? 'O celular não deixou usar o microfone. Libere nas configurações ou use o 🎤 do teclado.' : 'O microfone parou. Tente de novo ou use o 🎤 do teclado.');
        rec.onend = () => { gravando = null; btnMic.classList.remove('gravando'); btnMic.lastChild.textContent = 'Falar o pedido'; };
        rec.start(); gravando = rec; btnMic.classList.add('gravando'); btnMic.lastChild.textContent = 'Parar de gravar';
      } }, '🎤 ', 'Falar o pedido');
      const btnLer = h('button', { type: 'button', class: 'btn principal', onclick: () => {
        const { r, achou } = lerFala(caixa.value);
        if (!achou.length) return aviso(resp, 'Não reconheci nada no texto. Preencha os campos abaixo à mão.');
        const c = v.cliente;
        const porTel = r.telefone && clientes.find(x => soDig(x.telefone).slice(-8) === soDig(r.telefone).slice(-8));
        const porNome = !porTel && r.nome && clientes.filter(x => x.nome.toLowerCase().startsWith(r.nome.toLowerCase()));
        if (porTel) v.cliente = { ...porTel, alterado: false };
        else {
          if (r.nome) c.nome = r.nome; if (r.telefone) c.telefone = r.telefone;
          if (r.endereco) c.endereco = r.endereco; if (r.bairro) c.bairro = r.bairro;
          if (c.codigo) c.alterado = true;
        }
        for (const k of ['tipo', 'entrega', 'recolha', 'levar', 'valor', 'formaPagamento', 'pagamentoObs', 'nota', 'docFoto', 'docEndereco']) if (r[k]) v[k] = r[k];
        if (r.pago) v.pago = true;
        mudou(); desenhar();
        aviso(msgTopo, '✍️ Preenchi: ' + achou.join(', ') + '.' + (porTel ? ' Cliente já cadastrado: ' + porTel.nome + ' (' + porTel.codigo + ').' : '')
          + (porNome && porNome.length ? ' Parecido com cliente já cadastrado: ' + porNome.map(x => x.nome).join(', ') + ' (busque no campo Cliente).' : '') + ' Confira tudo antes de salvar.', 'ok');
        msgTopo.scrollIntoView({ block: 'start' });
      } }, 'Preencher os campos com o texto');
      return h('details', { class: 'bloco destaque', open: !cod }, h('summary', {}, '🎤 Falar ou colar o pedido'),
        h('p', { class: 'ajuda', style: 'margin:8px 0' }, 'Fale tudo de uma vez (cliente, telefone, endereço, datas, chopeira, barris, valor, pagamento, nota, documento) ou cole uma mensagem. Depois toque em "Preencher". Sempre confira antes de salvar.'),
        caixa, h('div', { class: 'linha-botoes', style: 'margin-top:8px' }, btnMic), h('div', { style: 'margin-top:8px' }, btnLer), resp);
    }
    function montar() {
      return { pedido: { codigo: cod || undefined, tipo: v.tipo, entrega: v.entrega, recolha: v.recolha, bairro: v.cliente.bairro, levar: v.levar, chopeiras: v.chopeiras,
        valor: v.valor, recebido: v.recebido, pago: v.pago, formaPagamento: v.formaPagamento, pagamentoObs: v.pagamentoObs,
        consignado: v.consigBarris ? { barris: v.consigBarris, valor: v.consigValor, pagoAntecipado: v.consigPago } : null,
        nota: v.nota, docFoto: v.docFoto, docEndereco: v.docEndereco, status: cod ? v.status : undefined, obs: v.obs },
        cliente: { ...v.cliente } };
    }
    async function salvar() {
      const c = v.cliente;
      if (!c.codigo && !c.nome.trim()) return aviso(msgTopo, 'Falta o cliente: busque um cadastrado ou escreva o nome do cliente novo.');
      if (!v.entrega && v.status !== 'cancelado') return aviso(msgTopo, 'Falta a data de ' + (v.tipo === 'retirada' ? 'retirada.' : 'entrega.'));
      const resumo = [(c.nome || c.codigo) + (c.telefone ? ' · ' + c.telefone : ''), (v.tipo === 'retirada' ? 'Retirada ' : 'Entrega ') + dataBR(v.entrega) + ' · recolha ' + dataBR(v.recolha),
        [v.chopeiras.join(', '), v.levar].filter(Boolean).join(' + ') || 'O que levar: (vazio)', 'Valor: ' + (v.valor ? 'R$ ' + v.valor : '—') + (v.pago ? ' · PAGO' : '') + (v.nota === 'sim' ? ' · com nota' : ''),
        'Documento: ' + (DOCS.find(d => d[0] === v.docFoto) || [0, '—'])[1] + ' · Comprovante: ' + (DOCS.find(d => d[0] === v.docEndereco) || [0, '—'])[1]];
      const caixa = h('div', { class: 'aviso-app' }, h('div', { class: 'aviso-app-cx' }, h('b', {}, cod ? 'Salvar as mudanças do ' + cod + '?' : 'Salvar o pedido novo?'),
        h('ul', { class: 'resumo' }, resumo.map(x => h('li', {}, x))),
        h('button', { class: 'btn principal', onclick: async e => {
          e.target.disabled = true; e.target.textContent = 'Salvando…';
          const r = await api('pedido', montar());
          caixa.remove();
          if (!r.ok) return aviso(msgTopo, r.erro || 'Não consegui salvar. Tente de novo.');
          apagarLS(CHAVE);
          raiz.replaceChildren(faixaDemo(), h('h1', {}, cod ? 'Pedido salvo' : 'Pedido criado'),
            h('div', { class: 'msg ok' }, (cod ? r.codigo + ' atualizado.' : 'Pedido ' + r.codigo + ' criado para o cliente ' + r.cliente + '.') + (r.demo ? ' (demonstração: nada foi gravado)' : '')),
            h('div', { class: 'cartoes' }, h('a', { href: '/delivery/pedidos/' }, h('b', {}, 'Ver os pedidos'), h('span', {}, 'Quadro com todos os pedidos')),
              h('a', { href: '/interno/pedido/' }, h('b', {}, '+ Cadastrar outro'), h('span', {}, 'Novo pedido em branco')),
              h('a', { href: '/interno/pedido/?codigo=' + encodeURIComponent(r.codigo) }, h('b', {}, '✏️ Abrir ' + r.codigo), h('span', {}, 'Conferir ou mudar de novo'))));
          scrollTo(0, 0);
        } }, 'Sim, salvar'),
        h('button', { class: 'btn secundario', onclick: () => caixa.remove() }, 'Voltar e conferir')));
      document.body.append(caixa);
    }
    raiz.replaceChildren(faixaDemo(), h('h1', {}, cod ? 'Editar ' + cod : 'Novo pedido'),
      h('p', { class: 'sub' }, cod ? 'Mude o que precisar e toque em Salvar. Cada mudança fica no histórico.' : 'Cadastro feito pelo atendente. O cliente não pede sozinho pelo site.'),
      msgTopo, form,
      h('div', { class: 'enviar-fixo' }, h('button', { class: 'btn principal', onclick: salvar }, cod ? '💾 Salvar mudanças' : '💾 Salvar pedido')));
    if (rasc && rasc.v) {
      aviso(msgTopo, '');
      msgTopo.replaceChildren(h('div', { class: 'msg ok' }, 'Continuando o rascunho das ' + horaBR(rasc.em) + '. ',
        h('button', { type: 'button', class: 'link', onclick: () => { apagarLS(CHAVE); location.reload(); } }, 'Começar do zero')));
      v = Object.assign(JSON.parse(JSON.stringify(vazio)), rasc.v);
    }
    desenhar();
  }
  const dataHora = iso => { try { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch { return iso; } };

  // ---------- Relatórios (§12) ----------
  async function telaRelatorios() {
    const segunda = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
    const mais = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const PERIODOS = [['semana', 'Esta semana'], ['semana-passada', 'Semana passada'], ['mes', 'Este mês'], ['mes-passado', 'Mês passado'], ['tudo', 'Tudo']];
    function faixa(p) {
      const h0 = new Date();
      if (p === 'semana') return [isoLocal(segunda(h0)), isoLocal(mais(segunda(h0), 6))];
      if (p === 'semana-passada') return [isoLocal(mais(segunda(h0), -7)), isoLocal(mais(segunda(h0), -1))];
      if (p === 'mes') return [isoLocal(new Date(h0.getFullYear(), h0.getMonth(), 1)), isoLocal(new Date(h0.getFullYear(), h0.getMonth() + 1, 0))];
      if (p === 'mes-passado') return [isoLocal(new Date(h0.getFullYear(), h0.getMonth() - 1, 1)), isoLocal(new Date(h0.getFullYear(), h0.getMonth(), 0))];
      return ['', ''];
    }
    const hj = isoLocal(new Date());
    const TIPOS = [['todos', 'Todos', () => true], ['a-entregar', 'A entregar', p => ['a-entregar', 'nao-entregue'].includes(p.status)],
      ['entregues', 'Entregues', p => ['entregue', 'recolhido'].includes(p.status)], ['a-recolher', 'A recolher', p => p.status === 'entregue'],
      ['atrasada', 'Recolha atrasada', p => p.status === 'entregue' && !!p.recolha && p.recolha < hj], ['recolhidos', 'Recolhidos', p => p.status === 'recolhido'],
      ['pagos', 'Pagos', p => p.pago && p.status !== 'cancelado'], ['naopagos', 'Não pagos', p => !p.pago && p.status !== 'cancelado'],
      ['nota', 'Precisa de nota', p => p.nota === true && p.status !== 'cancelado'], ['cancelados', 'Cancelados', p => p.status === 'cancelado']];
    const BASES = [['qualquer', 'Entrega ou recolha'], ['entrega', 'Data de entrega'], ['recolha', 'Data de recolha']];
    let periodo = 'semana', [de, ate] = faixa('semana'), base = 'qualquer', tipo = 'todos';
    const caixa = h('div', {}, 'Carregando…');
    const campoDe = campoData(de, x => { de = x; periodo = ''; desenhar(); });
    const campoAte = campoData(ate, x => { ate = x; periodo = ''; desenhar(); });
    const chipsPer = h('div', { class: 'filtros' }), chipsBase = h('div', { class: 'filtros' }), chipsTipo = h('div', { class: 'filtros' });
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Relatórios'),
      h('div', { class: 'nao-imprimir' }, h('p', { class: 'sub' }, 'Escolha o período e o relatório. Depois gere o PDF ou baixe a planilha.'),
        h('p', { class: 'sub rotulo-filtro' }, '📅 Período'), chipsPer,
        h('div', { class: 'de-ate' }, campo('De', campoDe), campo('Até', campoAte)),
        h('p', { class: 'sub rotulo-filtro' }, 'Qual data conta'), chipsBase,
        h('p', { class: 'sub rotulo-filtro' }, '📋 Relatório'), chipsTipo),
      caixa);
    const r = await api('pedidos');
    if (!r.ok) return aviso(caixa, r.erro || 'Erro ao carregar.');
    const todos = (r.pedidos || []).slice().sort((a, b) => String(a.entrega || '9').localeCompare(String(b.entrega || '9')) || String(a.codigo).localeCompare(String(b.codigo)));
    const docTxt = p => p.documentos ? ['Foto ' + ({ sim: '✓', nao: '✗', pendente: '?' }[p.documentos.foto] || '?'), 'End. ' + ({ sim: '✓', nao: '✗', pendente: '?' }[p.documentos.endereco] || '?')].join(' · ') : '—';
    const notaTxt = p => p.nota === true ? 'Sim' : p.nota === false ? 'Não' : '—';
    const COLS = [['Pedido', p => p.codigo], ['Cliente', p => p.nomeCliente || p.cliente || ''], ['Bairro', p => p.bairro || ''], ['Entrega', p => dataBR(p.entrega)],
      ['Recolha', p => dataBR(p.recolha)], ['Situação', p => STATUS[p.status] || p.status || ''], ['Valor', p => numOk(p.valor) ? reais(p.valor) : '—'],
      ['Recebido', p => numOk(p.recebido) ? reais(p.recebido) : (p.pago && numOk(p.valor) ? reais(p.valor) : '—')], ['Falta', p => { const f = falta(p); return f == null ? '?' : f ? reais(f) : '—'; }],
      ['Pago', p => p.pago ? 'Sim' : 'Não'], ['Nota', notaTxt], ['Documentos', docTxt]];
    let lista = [];
    function filtrar() {
      const fn = TIPOS.find(t => t[0] === tipo)[2];
      return todos.filter(p => {
        if (!fn(p)) return false;
        if (!de && !ate) return true;
        const datas = base === 'entrega' ? [p.entrega] : base === 'recolha' ? [p.recolha] : [p.entrega, p.recolha];
        return datas.some(d => d && (!de || d >= de) && (!ate || d <= ate));
      });
    }
    function desenhar() {
      chipsPer.replaceChildren(...PERIODOS.map(([k, t]) => h('button', { class: k === periodo ? 'sel' : '', onclick: () => { periodo = k; [de, ate] = faixa(k); campoDe.definir(de); campoAte.definir(ate); desenhar(); } }, t)));
      chipsBase.replaceChildren(...BASES.map(([k, t]) => h('button', { class: k === base ? 'sel' : '', onclick: () => { base = k; desenhar(); } }, t)));
      chipsTipo.replaceChildren(...TIPOS.map(([k, t]) => h('button', { class: k === tipo ? 'sel' : '', onclick: () => { tipo = k; desenhar(); } }, t)));
      lista = filtrar();
      const validos = lista.filter(p => p.status !== 'cancelado');
      const soma = f => validos.reduce((t, p) => t + (f(p) || 0), 0);
      const total = soma(p => numOk(p.valor) ? p.valor : 0);
      const recebido = soma(p => numOk(p.recebido) ? p.recebido : (p.pago && numOk(p.valor) ? p.valor : 0));
      const aReceber = soma(p => falta(p) || 0);
      const semValor = validos.filter(p => !p.pago && falta(p) == null).length;
      const titulo = (TIPOS.find(t => t[0] === tipo) || [])[1] + ' · ' + (de || ate ? (de ? dataBR(de) : '…') + ' a ' + (ate ? dataBR(ate) : '…') + ' (' + (BASES.find(b => b[0] === base) || [])[1].toLowerCase() + ')' : 'todo o período');
      caixa.replaceChildren(
        h('div', { class: 'rel-cab' }, h('b', {}, 'Chopp BH · Relatório de pedidos'), h('div', {}, titulo), h('small', {}, 'Gerado em ' + dataHora(new Date().toISOString()))),
        h('div', { class: 'rel-resumo' }, [['Pedidos', String(validos.length) + (lista.length > validos.length ? ' (+' + (lista.length - validos.length) + ' cancel.)' : '')], ['Valor total', reais(total)], ['Recebido', reais(recebido)], ['A receber', reais(aReceber) + (semValor ? ' + ' + semValor + ' sem valor' : '')]]
          .map(([k, x]) => h('div', {}, h('small', {}, k), h('b', {}, x)))),
        h('div', { class: 'linha-botoes nao-imprimir', style: 'margin:10px 0' },
          h('button', { class: 'btn secundario', onclick: () => print() }, '🖨️ Gerar PDF'),
          h('button', { class: 'btn secundario', onclick: baixarPlanilha }, '📊 Baixar planilha')),
        lista.length ? h('div', { class: 'rel-rolar' }, h('table', { class: 'rel-tabela' },
          h('thead', {}, h('tr', {}, COLS.map(c => h('th', {}, c[0])))),
          h('tbody', {}, lista.map(p => h('tr', { class: p.status }, COLS.map(c => h('td', {}, c[1](p)))))))) : h('p', { class: 'sub' }, 'Nenhum pedido neste relatório.'),
        h('p', { class: 'ajuda nao-imprimir', style: 'margin-top:8px' }, 'PDF: na janela de impressão, escolha "Salvar como PDF". No celular, a tabela rola para o lado.'));
    }
    function baixarPlanilha() {
      const esc = x => { const s = String(x ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const linhas = [COLS.map(c => c[0]).join(';')].concat(lista.map(p => COLS.map(c => esc(c[1](p))).join(';')));
      const blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = h('a', { href: URL.createObjectURL(blob), download: 'relatorio-pedidos-' + (de || 'inicio') + '-a-' + (ate || 'hoje') + '.csv' });
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    desenhar();
  }

  // ---------- Inventário com número de patrimônio (§14) ----------
  async function telaInventario() {
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Inventário'), h('p', { class: 'sub' }, 'Carregando…'));
    const [ri, rp] = await Promise.all([api('patrimonio'), api('pedidos')]);
    if (!ri.ok) return raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Inventário'), h('div', { class: 'msg erro' }, ri.erro || 'Erro ao carregar.'));
    const itens = ri.itens || [], pedidos = rp.ok ? rp.pedidos || [] : [];
    let cat = 'todos', busca = '';
    const msg = h('div'), lista = h('div'), resumo = h('div', { class: 'rel-resumo' }), chips = h('div', { class: 'filtros nao-imprimir' });
    const campoBusca = h('input', { type: 'text', placeholder: 'Buscar: número, marca, descrição…', class: 'nao-imprimir' });
    campoBusca.addEventListener('input', () => { busca = campoBusca.value.trim().toLowerCase(); desenhar(); });
    const local = it => {
      if (it.categoria === 'chopeira' && it.situacao !== 'baixado') { const o = ondeEsta(it.numero, pedidos); if (o) return o; }
      return { cls: it.situacao, txt: (SITUACOES.find(s => s[0] === it.situacao) || [0, it.situacao || 'Depósito'])[1] };
    };
    function desenhar() {
      const usadas = CATEGORIAS.filter(c => itens.some(i => i.categoria === c[0]));
      chips.replaceChildren(...[['todos', 'Tudo']].concat(usadas.map(c => [c[0], c[1]])).map(([k, t]) => h('button', { class: k === cat ? 'sel' : '', onclick: () => { cat = k; desenhar(); } }, t)));
      const vis = itens.filter(i => (cat === 'todos' || i.categoria === cat) && (!busca || [i.numero, i.descricao, i.marca, i.voltagem, i.obs].join(' ').toLowerCase().includes(busca)));
      const ch = itens.filter(i => i.categoria === 'chopeira' && i.situacao !== 'baixado').map(local);
      resumo.replaceChildren(...[['Itens', String(itens.filter(i => i.situacao !== 'baixado').length)], ['Chopeiras na rua', String(ch.filter(x => x.cls === 'rua').length)],
        ['Reservadas', String(ch.filter(x => x.cls === 'reservada').length)], ['No depósito', String(ch.filter(x => x.cls === 'deposito').length)]].map(([k, x]) => h('div', {}, h('small', {}, k), h('b', {}, x))));
      lista.replaceChildren(vis.length ? '' : h('p', { class: 'sub' }, 'Nada encontrado.'), ...vis.map(it => {
        const o = local(it);
        return h('div', { class: 'item-inv ' + o.cls },
          h('div', { class: 'cab' }, h('span', { class: 'cod' }, it.numero), h('span', { class: 'etq ' + o.cls }, o.txt)),
          h('div', { class: 'info' }, h('b', {}, it.descricao)),
          h('div', { class: 'info' }, [it.marca, it.voltagem, it.torneiras ? it.torneiras + (it.torneiras > 1 ? ' torneiras' : ' torneira') : ''].filter(Boolean).join(' · ')),
          it.obs ? h('div', { class: 'info' }, '📝 ' + it.obs) : '',
          h('div', { class: 'acoes nao-imprimir' }, h('button', { class: 'btn secundario pequeno', onclick: () => formulario(it) }, '✏️ Editar')));
      }));
    }
    function formulario(it) {
      const e = it ? { ...it } : { categoria: cat !== 'todos' ? cat : 'chopeira', descricao: '', marca: '', voltagem: '', torneiras: null, situacao: 'deposito', obs: '' };
      const corpo = h('div');
      const desenhaForm = () => corpo.replaceChildren(
        it ? h('p', {}, 'Número de patrimônio: ', h('b', {}, it.numero)) : h('p', { class: 'ajuda' }, 'O número sai sozinho ao salvar (sigla da categoria + próximo número).'),
        campo('Categoria', escolha(CATEGORIAS.map(c => [c[0], c[1] + ' (' + c[2] + ')']), () => e.categoria, x => { if (!it && x) { e.categoria = x; desenhaForm(); } })),
        campo('Descrição', entrada(() => e.descricao, x => { e.descricao = x; }, { placeholder: 'Ex.: Cilindro de CO₂ 9 kg, alumínio' })),
        campo('Marca / modelo', entrada(() => e.marca, x => { e.marca = x; })),
        e.categoria === 'chopeira' ? [campo('Voltagem', escolha([['110 V', '110 V'], ['220 V', '220 V'], ['bivolt', 'Bivolt']], () => e.voltagem, x => { e.voltagem = x || ''; }, { desmarcar: true })),
          campo('Torneiras', escolha([[1, '1'], [2, '2'], [3, '3'], [4, '4']], () => e.torneiras, x => { e.torneiras = x; }, { desmarcar: true }))] : '',
        campo('Situação', escolha(SITUACOES, () => e.situacao, x => { e.situacao = x || 'deposito'; }), 'Chopeira em pedido entregue aparece sozinha como "Na rua". Item que saiu de vez: "Baixado" (não se apaga).'),
        campo('Observação', entrada(() => e.obs, x => { e.obs = x; }, { multi: true })));
      desenhaForm();
      const m = h('div');
      const caixa = h('div', { class: 'aviso-app' }, h('div', { class: 'aviso-app-cx' }, h('b', {}, it ? 'Editar ' + it.numero : 'Novo item do inventário'), corpo, m,
        h('button', { class: 'btn principal', onclick: async ev => {
          if (!e.descricao.trim()) return aviso(m, 'Escreva a descrição.');
          ev.target.disabled = true;
          const r = await api('patrimonio', { item: { numero: it ? it.numero : undefined, categoria: e.categoria, descricao: e.descricao, marca: e.marca, voltagem: e.voltagem, torneiras: e.torneiras, situacao: e.situacao, obs: e.obs } });
          ev.target.disabled = false;
          if (!r.ok) return aviso(m, r.erro || 'Não consegui salvar.');
          caixa.remove();
          if (r.demo) return aviso(msg, 'Demonstração: ' + r.numero + ' seria salvo (nada foi gravado).', 'ok');
          telaInventario();
        } }, 'Salvar'),
        h('button', { class: 'btn secundario', onclick: () => caixa.remove() }, 'Cancelar')));
      document.body.append(caixa);
    }
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Inventário'),
      h('p', { class: 'sub' }, 'Tudo o que a empresa tem, com número de patrimônio. Onde está cada chopeira vem dos pedidos.'),
      h('div', { class: 'rel-cab so-imprimir' }, h('b', {}, 'Chopp BH · Inventário'), h('small', {}, 'Gerado em ' + dataHora(new Date().toISOString()))),
      msg, resumo,
      h('div', { class: 'linha-botoes nao-imprimir', style: 'margin:10px 0' },
        h('button', { class: 'btn principal', onclick: () => formulario(null) }, '+ Novo item'),
        h('button', { class: 'btn secundario', onclick: () => print() }, '🖨️ PDF')),
      campoBusca, h('div', { style: 'height:8px' }), chips, lista);
    desenhar();
  }

  // ---------- v1.9: períodos (relatório financeiro) ----------
  function faixaPeriodo(p) {
    const segunda = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
    const mais = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const h0 = new Date();
    if (p === 'semana') return [isoLocal(segunda(h0)), isoLocal(mais(segunda(h0), 6))];
    if (p === 'semana-passada') return [isoLocal(mais(segunda(h0), -7)), isoLocal(mais(segunda(h0), -1))];
    if (p === 'mes') return [isoLocal(new Date(h0.getFullYear(), h0.getMonth(), 1)), isoLocal(new Date(h0.getFullYear(), h0.getMonth() + 1, 0))];
    if (p === 'mes-passado') return [isoLocal(new Date(h0.getFullYear(), h0.getMonth() - 1, 1)), isoLocal(new Date(h0.getFullYear(), h0.getMonth(), 0))];
    if (p === 'ano') return [h0.getFullYear() + '-01-01', h0.getFullYear() + '-12-31'];
    return ['', ''];
  }
  function baixarCsv(nome, cab, linhas) {
    const esc = x => { const s = String(x ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const txt = [cab.map(esc).join(';')].concat(linhas.map(l => l.map(esc).join(';'))).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' })), download: nome });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  const valorCsv = v => Number(v || 0).toFixed(2).replace('.', ',');

  // ---------- Relatório financeiro (§16, diretor 13/12) ----------
  async function telaFinanceiro() {
    const PERIODOS = [['mes', 'Este mês'], ['mes-passado', 'Mês passado'], ['semana', 'Esta semana'], ['semana-passada', 'Semana passada'], ['ano', 'Este ano']];
    const NOME_FORMA = Object.fromEntries(FORMAS.concat([['sem', 'Sem forma informada']]));
    const ORIGEM = { delivery: 'Delivery', beertruck: 'Beer Truck', geral: 'Geral' };
    let periodo = 'mes', [de, ate] = faixaPeriodo('mes');
    const caixa = h('div', {}, 'Carregando…');
    const campoDe = campoData(de, x => { de = x; periodo = ''; carregar(); });
    const campoAte = campoData(ate, x => { ate = x; periodo = ''; carregar(); });
    const chipsPer = h('div', { class: 'filtros' });
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Financeiro'),
      h('div', { class: 'nao-imprimir' }, h('p', { class: 'sub' }, 'Entradas, saídas e o que falta receber no período. Depois gere o PDF ou baixe a planilha.'),
        h('p', { class: 'sub rotulo-filtro' }, '📅 Período'), chipsPer, h('div', { class: 'de-ate' }, campo('De', campoDe), campo('Até', campoAte))),
      caixa);
    const rp = await api('pedidos');
    if (!rp.ok) return aviso(caixa, rp.erro || 'Erro ao carregar os pedidos.');
    const pedidos = (rp.pedidos || []).filter(p => p.status !== 'cancelado');
    const primeiro = n => String(n || '').trim().split(/\s+/)[0] || '';
    const rotPed = p => p.codigo + (p.nomeCliente ? ' (' + primeiro(p.nomeCliente) + ')' : '');
    let movs = [], fin = null;
    async function carregar() {
      chipsPer.replaceChildren(...PERIODOS.map(([k, t]) => h('button', { class: k === periodo ? 'sel' : '', onclick: () => { periodo = k; [de, ate] = faixaPeriodo(k); campoDe.definir(de); campoAte.definir(ate); carregar(); } }, t)));
      if (!de || !ate) return aviso(caixa, 'Escolha a data De e a data Até.');
      caixa.replaceChildren(h('p', { class: 'sub' }, 'Carregando…'));
      fin = await api('financeiro?de=' + de + '&ate=' + ate);
      if (!fin.ok) return aviso(caixa, fin.erro || 'Erro ao carregar o financeiro.');
      desenhar();
    }
    function desenhar() {
      const dentro = d => d && d >= de && d <= ate;
      movs = [];
      // Delivery: cada recebimento com data; o que foi recebido sem data (cadastro) conta no dia da entrega.
      for (const p of pedidos) {
        const recs = p.recebimentos || [];
        for (const r of recs) if (dentro(String(r.em || '').slice(0, 10))) movs.push({ dia: String(r.em).slice(0, 10), tipo: 'entrada', grupo: 'Delivery', forma: r.forma || 'sem', desc: 'Pedido ' + rotPed(p) + ' · recebido na ' + (r.ficha || 'ficha'), valor: Number(r.valor) || 0 });
        const totalRec = numOk(p.recebido) ? p.recebido : (p.pago && numOk(p.valor) ? p.valor : 0);
        const resto = Math.round((totalRec - recs.reduce((t, r) => t + (Number(r.valor) || 0), 0)) * 100) / 100;
        const diaResto = p.entrega || p.recolha;
        if (resto > 0 && dentro(diaResto)) movs.push({ dia: diaResto, tipo: 'entrada', grupo: 'Delivery', forma: p.formaPagamento || 'sem', desc: 'Pedido ' + rotPed(p) + ' · recebido antes ou sem data (conta no dia da entrega)', valor: resto });
        const c = p.consignado;
        if (c && numOk(c.cobrado) && c.cobrado > 0 && dentro(String(c.cobradoEm || '').slice(0, 10))) movs.push({ dia: String(c.cobradoEm).slice(0, 10), tipo: 'entrada', grupo: 'Consignado', forma: 'sem', desc: 'Consignado do pedido ' + rotPed(p), valor: c.cobrado });
        if (c && numOk(c.devolvido) && c.devolvido > 0 && dentro(String(c.devolvidoEm || '').slice(0, 10))) movs.push({ dia: String(c.devolvidoEm).slice(0, 10), tipo: 'saida', grupo: 'Devolução de consignado', forma: 'sem', desc: 'Devolução do consignado do pedido ' + rotPed(p), valor: c.devolvido });
      }
      for (const c of fin.caixas || []) {
        const apurado = Math.round((c.saida - c.entrada) * 100) / 100;
        movs.push({ dia: c.dia, tipo: apurado >= 0 ? 'entrada' : 'saida', grupo: 'Beer Truck (caixa)', forma: 'dinheiro', desc: 'Caixa ' + (c.praca || '') + ': saída ' + reais(c.saida) + ' − entrada ' + reais(c.entrada), valor: Math.abs(apurado) });
        if (c.despesas > 0) movs.push({ dia: c.dia, tipo: 'saida', grupo: 'Beer Truck (vaga e limpeza)', forma: 'dinheiro', desc: 'Caixa ' + (c.praca || '') + ': vaga ' + reais(c.vaga) + ' + limpeza ' + reais(c.limpeza), valor: c.despesas });
      }
      for (const r of fin.recibos || []) movs.push({ dia: r.dia, tipo: 'saida', grupo: 'Recibos · ' + (ORIGEM[r.origem] || r.origem || '?'), forma: 'sem', desc: r.descricao || 'Recibo', valor: r.valor });
      movs.sort((a, b) => a.dia.localeCompare(b.dia) || a.tipo.localeCompare(b.tipo));
      const soma = l => Math.round(l.reduce((t, m) => t + m.valor, 0) * 100) / 100;
      const ent = movs.filter(m => m.tipo === 'entrada'), sai = movs.filter(m => m.tipo === 'saida');
      const tE = soma(ent), tS = soma(sai), res = Math.round((tE - tS) * 100) / 100;
      const doPeriodo = pedidos.filter(p => dentro(p.entrega));
      const vendido = doPeriodo.reduce((t, p) => t + (numOk(p.valor) ? p.valor : 0), 0);
      const aReceber = doPeriodo.reduce((t, p) => t + (falta(p) || 0), 0);
      const semValor = doPeriodo.filter(p => !p.pago && falta(p) == null).length;
      const agrupar = (l, chave) => { const g = {}; for (const m of l) g[chave(m)] = (g[chave(m)] || 0) + m.valor; return Object.entries(g).sort((a, b) => b[1] - a[1]); };
      const tabelaResumo = (titulo, linhas, total) => h('div', { class: 'bloco fin-bloco' }, h('b', {}, titulo),
        h('table', { class: 'fin-resumo' }, h('tbody', {}, linhas.length ? linhas.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, reais(v)))) : h('tr', {}, h('td', {}, 'Nada no período'), h('td', {}, '')),
          h('tr', { class: 'total' }, h('td', {}, 'Total'), h('td', { class: 'num' }, reais(total))))));
      const nomeEnt = m => m.grupo === 'Delivery' ? 'Delivery · ' + (NOME_FORMA[m.forma] || m.forma) : m.grupo;
      caixa.replaceChildren(
        h('div', { class: 'rel-cab' }, h('b', {}, 'Chopp BH · Relatório financeiro'), h('div', {}, dataBR(de) + ' a ' + dataBR(ate)), h('small', {}, 'Gerado em ' + dataHora(new Date().toISOString()))),
        h('div', { class: 'rel-resumo' }, [['Entradas', reais(tE)], ['Saídas', reais(tS)], ['Resultado', reais(res)], ['A receber', reais(aReceber) + (semValor ? ' + ' + semValor + ' sem valor' : '')]]
          .map(([k, x]) => h('div', { class: k === 'Resultado' ? (res >= 0 ? 'positivo' : 'negativo') : '' }, h('small', {}, k), h('b', {}, x)))),
        h('p', { class: 'ajuda' }, 'Pedidos com entrega no período: ', h('b', {}, String(doPeriodo.length)), ' · valor vendido ', h('b', {}, reais(vendido)), '. Cancelados não contam.'),
        h('div', { class: 'linha-botoes nao-imprimir', style: 'margin:10px 0' },
          h('button', { class: 'btn secundario', onclick: () => print() }, '🖨️ Gerar PDF'),
          h('button', { class: 'btn secundario', onclick: () => baixarCsv('financeiro-' + de + '-a-' + ate + '.csv', ['Data', 'Tipo', 'Origem', 'Forma', 'Descrição', 'Valor'],
            movs.map(m => [dataBR(m.dia), m.tipo === 'entrada' ? 'Entrada' : 'Saída', m.grupo, NOME_FORMA[m.forma] || m.forma, m.desc, (m.tipo === 'saida' ? '-' : '') + valorCsv(m.valor)])) }, '📊 Baixar planilha')),
        h('div', { class: 'fin-grade' }, tabelaResumo('💵 Entradas', agrupar(ent, nomeEnt), tE), tabelaResumo('💸 Saídas', agrupar(sai, m => m.grupo), tS)),
        h('h2', { class: 'grupo' }, 'Movimentos do período'),
        movs.length ? h('div', { class: 'rel-rolar' }, h('table', { class: 'rel-tabela fin-mov' },
          h('thead', {}, h('tr', {}, ['Data', 'Tipo', 'Origem', 'Descrição', 'Valor'].map(c => h('th', {}, c)))),
          h('tbody', {}, movs.map(m => h('tr', { class: m.tipo }, h('td', {}, dataBR(m.dia)), h('td', {}, m.tipo === 'entrada' ? 'Entrada' : 'Saída'),
            h('td', {}, m.grupo === 'Delivery' ? 'Delivery · ' + (NOME_FORMA[m.forma] || m.forma) : m.grupo), h('td', {}, m.desc), h('td', { class: 'num' }, (m.tipo === 'saida' ? '− ' : '') + reais(m.valor))))))) : h('p', { class: 'sub' }, 'Nenhum movimento no período.'),
        h('p', { class: 'ajuda', style: 'margin-top:8px' }, 'Como a conta é feita: Delivery = o que os entregadores receberam (com a data da ficha) mais o que já estava pago no cadastro (conta no dia da entrega). Beer Truck = saída do caixa menos a entrada (troco). Saídas = recibos de despesas, vaga e limpeza e devoluções de consignado. A receber = o que falta dos pedidos com entrega no período.'));
    }
    carregar();
  }

  // ---------- Administração de acessos (§15, só o administrador principal) ----------
  async function telaAcessos() {
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Acessos'), h('p', { class: 'sub' }, 'Carregando…'));
    const r = await api('usuarios');
    const MSG_GH = { recusado: 'Essa conta do GitHub não é a do usuário master. Acesso negado.', expirou: 'O login com GitHub demorou demais. Tente de novo.',
      falhou: 'O GitHub não confirmou o login. Tente de novo.', desligado: 'O login com GitHub ainda não foi ligado na Vercel.', 'sem-login': 'Entre no sistema primeiro.' };
    const gh = new URLSearchParams(location.search).get('github');
    if (gh) history.replaceState(null, '', location.pathname);
    if (r.master) return raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Acessos'),
      h('p', { class: 'sub' }, 'Esta parte é só do usuário master. Além do login do sistema, confirme com a sua conta do GitHub.'),
      gh && MSG_GH[gh] ? h('div', { class: 'msg erro' }, MSG_GH[gh]) : '',
      r.oauth ? h('a', { class: 'btn principal', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none', href: '/api/usuarios?github=entrar' }, '🔒 Entrar com GitHub') : h('div', { class: 'msg erro' }, r.erro),
      h('p', { class: 'ajuda', style: 'margin-top:10px' }, 'Só a conta do GitHub do diretor é aceita. A liberação vale por 2 horas neste aparelho.'));
    if (!r.ok) return raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Acessos'), h('div', { class: 'msg erro' }, r.erro || 'Erro ao carregar.'));
    const AREAS = r.areas || {}, usuarios = r.usuarios || [];
    const msg = h('div');
    const semAcento = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '');
    function chipsAreas(sel) {
      const caixa = h('div', { class: 'areas-sel' });
      const desenha = () => caixa.replaceChildren(...Object.entries(AREAS).map(([k, t]) => h('button', { type: 'button', class: sel.has(k) ? 'sel' : '', onclick: () => { sel.has(k) ? sel.delete(k) : sel.add(k); desenha(); } }, (sel.has(k) ? '☑ ' : '☐ ') + t)));
      desenha(); return caixa;
    }
    function modal(titulo, conteudo, botoes) {
      const cx = h('div', { class: 'aviso-app' }, h('div', { class: 'aviso-app-cx' }, h('b', {}, titulo), ...conteudo, ...botoes(() => cx.remove())));
      document.body.append(cx); return cx;
    }
    function mostrarSenha(nome, usuario, senha) {
      modal('Senha provisória de ' + nome, [
        h('p', {}, 'Usuário: ', h('b', {}, usuario)),
        h('div', { class: 'senha-prov' }, senha),
        h('p', { class: 'ajuda' }, 'Anote e passe para a pessoa (de preferência pessoalmente ou por mensagem que some). No primeiro acesso o sistema obriga a trocar. Esta senha não aparece de novo.')],
        fechar => [h('button', { class: 'btn secundario', onclick: async ev => { try { await navigator.clipboard.writeText(senha); ev.target.textContent = 'Copiada ✓'; } catch { ev.target.textContent = 'Não deu para copiar: anote'; } } }, '📋 Copiar senha'),
          h('button', { class: 'btn principal', onclick: () => { fechar(); telaAcessos(); } }, 'Já anotei')]);
    }
    async function enviar(corpo, m, botao) {
      botao.disabled = true;
      const x = await api('usuarios', corpo);
      botao.disabled = false;
      if (!x.ok) { aviso(m, x.erro || 'Não consegui salvar.'); return null; }
      return x;
    }
    function formulario(u) {
      const e = { nome: u ? u.nome : '', usuario: u ? u.usuario : '', areas: new Set(u ? u.areas.filter(a => a in AREAS) : []) };
      let usuarioMexido = !!u;
      const m = h('div');
      const cUsuario = entrada(() => e.usuario, x => { e.usuario = x.trim().toLowerCase(); usuarioMexido = true; }, { autocomplete: 'off', autocapitalize: 'none', placeholder: 'Ex.: maicon' });
      const cNome = entrada(() => e.nome, x => { e.nome = x; if (!usuarioMexido) { e.usuario = semAcento(x.trim().split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z0-9]/g, ''); cUsuario.value = e.usuario; } }, { placeholder: 'Nome da pessoa' });
      modal(u ? 'Editar acesso de ' + u.nome : 'Novo usuário', [
        campo('Nome', cNome),
        u ? h('p', {}, 'Usuário: ', h('b', {}, u.usuario)) : campo('Usuário (para entrar)', cUsuario, 'Letras minúsculas, sem espaço e sem acento.'),
        campo('O que a pessoa pode usar', chipsAreas(e.areas), 'Marque só o necessário. Acessos e administração ficam só com você.'),
        u ? '' : h('p', { class: 'ajuda' }, 'Ao salvar, o sistema cria uma senha provisória e mostra só uma vez.'), m],
        fechar => [h('button', { class: 'btn principal', onclick: async ev => {
          if (!e.nome.trim()) return aviso(m, 'Escreva o nome.');
          if (!e.areas.size) return aviso(m, 'Marque pelo menos uma área.');
          const x = await enviar(u ? { acao: 'editar', usuario: u.usuario, nome: e.nome, areas: [...e.areas] } : { acao: 'criar', nome: e.nome, usuario: e.usuario, areas: [...e.areas] }, m, ev.target);
          if (!x) return;
          fechar();
          if (x.senha) return mostrarSenha(e.nome, e.usuario, x.senha);
          if (x.demo) return aviso(msg, 'Demonstração: nada foi gravado.', 'ok');
          telaAcessos();
        } }, u ? 'Salvar' : 'Criar usuário'), h('button', { class: 'btn secundario', onclick: fechar }, 'Cancelar')]);
    }
    function confirmar(texto, ajuda, rotulo, corpo, depois) {
      const m = h('div');
      modal(texto, [h('p', { class: 'ajuda' }, ajuda), m], fechar => [h('button', { class: 'btn principal', onclick: async ev => {
        const x = await enviar(corpo, m, ev.target); if (!x) return; fechar(); depois(x);
      } }, rotulo), h('button', { class: 'btn secundario', onclick: fechar }, 'Cancelar')]);
    }
    const situacao = u => u.admin ? ['admin', 'Administrador principal'] : u.bloqueado ? ['bloqueado', 'Bloqueado'] : u.provisoria && !u.temSenha ? ['provisoria', 'Falta trocar a senha'] : ['ativo', 'Ativo'];
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'Acessos'),
      h('p', { class: 'sub' }, 'Quem entra no sistema e o que cada um pode usar. Só você (administrador principal) vê esta página.'),
      msg,
      h('div', { class: 'linha-botoes', style: 'margin:6px 0 12px' }, h('button', { class: 'btn principal', onclick: () => formulario(null) }, '+ Novo usuário')),
      ...usuarios.map(u => {
        const [cls, txt] = situacao(u);
        return h('div', { class: 'item-inv usuario ' + cls },
          h('div', { class: 'cab' }, h('span', { class: 'cod' }, u.nome || u.usuario), h('span', { class: 'etq ' + cls }, txt)),
          h('div', { class: 'info' }, 'Usuário: ', h('b', {}, u.usuario)),
          h('div', { class: 'info' }, u.admin ? 'Tudo, inclusive acessos (só se altera na planilha do Drive).' : u.areas.map(a => AREAS[a] || a).join(' · ') || 'Nenhuma área'),
          u.admin || u.usuario === EU.usuario ? '' : h('div', { class: 'acoes linha-botoes' },
            h('button', { class: 'btn secundario pequeno', onclick: () => formulario(u) }, '✏️ Editar'),
            h('button', { class: 'btn secundario pequeno', onclick: () => confirmar('Gerar nova senha para ' + u.nome + '?', 'A senha atual deixa de valer. A pessoa entra com a nova senha provisória e troca no primeiro acesso.', 'Gerar nova senha',
              { acao: 'senha', usuario: u.usuario }, x => x.senha ? mostrarSenha(u.nome, u.usuario, x.senha) : telaAcessos()) }, '🔑 Nova senha'),
            h('button', { class: 'btn secundario pequeno', onclick: () => confirmar((u.bloqueado ? 'Desbloquear ' : 'Bloquear ') + u.nome + '?', u.bloqueado ? 'A pessoa volta a conseguir entrar.' : 'A pessoa não consegue mais entrar. Se ela estiver com o sistema aberto, sai em até 12 horas. Nada é apagado.',
              u.bloqueado ? 'Desbloquear' : 'Bloquear', { acao: 'editar', usuario: u.usuario, bloqueado: !u.bloqueado }, x => x.demo ? aviso(msg, 'Demonstração: nada foi gravado.', 'ok') : telaAcessos()) }, u.bloqueado ? '✅ Desbloquear' : '🚫 Bloquear')));
      }),
      h('p', { class: 'ajuda', style: 'margin-top:12px' }, 'Mudança de áreas vale a partir do próximo login da pessoa. Senhas não aparecem aqui: o sistema guarda só um código embaralhado.'));
  }

  // ================= v1.10 (diretor, 14/12): pedidos da SACRAPACKS — SISTEMA-INTERNO.md §17 =================
  // Mesmo login; dados separados: clientes na planilha "Clientes SACRAPACKS" (Drive), pedidos em sacrapacks/pedidos/ (GitHub).
  const SPK_PRODUTOS = [['growler-ambar', 'Growler PET 1 L âmbar'], ['growler-cristal', 'Growler PET 1 L cristal'], ['copo', 'Copo descartável'], ['tampa', 'Tampa'], ['keg-30', 'Keg PET 30 L'], ['outro', 'Outro']];
  const SPK_UNID = [['un', 'Unidade'], ['fardo', 'Fardo'], ['caixa', 'Caixa'], ['milheiro', 'Milheiro']];
  const SPK_STATUS = [['orcamento', 'Orçamento'], ['confirmado', 'Confirmado'], ['producao', 'Em produção'], ['entregue', 'Entregue'], ['cancelado', 'Cancelado']];
  const SPK_FORMAS = [['pix', 'Pix'], ['boleto', 'Boleto'], ['transferencia', 'Transferência'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão'], ['outro', 'Outro']];
  const rot = (lista, v) => (lista.find(x => x[0] === v) || [0, v || '—'])[1];
  const nBR = s => { if (s === '' || s == null) return 0; const n = typeof s === 'number' ? s : Number(String(s).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const cent = v => Math.round(nBR(v) * 100);
  const vBR = n => n == null || n === '' ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
  const spkReceber = p => p.status === 'cancelado' ? 0 : (p.parcelas && p.parcelas.length ? p.parcelas.filter(x => !x.pago).reduce((s, x) => s + cent(x.valor), 0) / 100 : (p.status === 'orcamento' ? 0 : (p.total || 0)));

  async function telaSacrapacks() {
    const q = new URLSearchParams(location.search);
    const cod = q.get('codigo') || '';
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'SACRAPACKS · pedidos'), h('p', { class: 'sub' }, 'Carregando…'));
    const r = await api('pedido?empresa=sacrapacks');
    if (!r.ok) return raiz.replaceChildren(faixaDemo(), h('h1', {}, 'SACRAPACKS · pedidos'), h('div', { class: 'msg erro' }, r.erro || 'Não consegui carregar.'));
    if (cod || q.get('novo')) return spkFormulario(r, cod);
    // Lista
    let filtro = 'abertos';
    const corpo = h('div');
    function desenhar() {
      const lista = r.pedidos.filter(p => filtro === 'todos' || (filtro === 'abertos' ? !['entregue', 'cancelado'].includes(p.status) || spkReceber(p) > 0 : p.status === filtro))
        .sort((a, b) => String(b.codigo).localeCompare(String(a.codigo)));
      const validos = r.pedidos.filter(p => !['cancelado', 'orcamento'].includes(p.status));
      const vendido = validos.reduce((s, p) => s + cent(p.total), 0) / 100;
      const receber = r.pedidos.reduce((s, p) => s + cent(spkReceber(p)), 0) / 100;
      const orc = r.pedidos.filter(p => p.status === 'orcamento').reduce((s, p) => s + cent(p.total), 0) / 100;
      corpo.replaceChildren(
        h('div', { class: 'spk-resumo' }, h('div', {}, h('small', {}, 'Vendido'), h('b', {}, reais(vendido))),
          h('div', { class: receber > 0 ? 'alerta' : '' }, h('small', {}, 'A receber'), h('b', {}, reais(receber))),
          h('div', {}, h('small', {}, 'Em orçamento'), h('b', {}, reais(orc)))),
        campo('Mostrar', escolha([['abertos', 'Em aberto'], ['todos', 'Todos'], ...SPK_STATUS], () => filtro, x => { filtro = x || 'abertos'; desenhar(); })),
        lista.length ? h('div', { class: 'spk-lista' }, lista.map(p => {
          const falta = spkReceber(p);
          const prox = (p.parcelas || []).filter(x => !x.pago).sort((a, b) => String(a.data).localeCompare(String(b.data)))[0];
          return h('a', { class: 'spk-card', href: '?codigo=' + encodeURIComponent(p.codigo) },
            h('div', { class: 'spk-topo' }, h('b', {}, p.codigo), h('span', { class: 'etq ' + (p.status === 'cancelado' ? 'bloqueado' : p.status === 'entregue' ? 'ativo' : 'provisoria') }, rot(SPK_STATUS, p.status))),
            h('div', {}, (p.nomeCliente || p.cliente || '—') + (p.cidade ? ' · ' + p.cidade : '')),
            h('small', {}, (p.itens || []).map(i => String(i.qtd).replace('.', ',') + ' ' + rot(SPK_UNID, i.unidade).toLowerCase() + ' · ' + rot(SPK_PRODUTOS, i.produto) + (i.gravado ? ' (gravado)' : '')).join(' + ')),
            h('div', { class: 'spk-valores' }, h('span', {}, 'Total ' + reais(p.total)), p.entrega ? h('span', {}, 'Entrega ' + dataBR(p.entrega)) : '',
              falta > 0 ? h('span', { class: 'saida' }, 'Falta ' + reais(falta) + (prox && prox.data ? ' · próxima ' + dataBR(prox.data) : '')) : p.status !== 'orcamento' && p.status !== 'cancelado' ? h('span', { class: 'entrada' }, 'Pago') : ''));
        })) : h('p', { class: 'sub' }, 'Nenhum pedido aqui.'));
    }
    raiz.replaceChildren(faixaDemo(), h('h1', {}, 'SACRAPACKS · pedidos'),
      h('p', { class: 'sub' }, 'Growlers, copos, tampas e kegs. Separado da Chopp BH: clientes numa planilha só da SACRAPACKS, números numa pasta própria.'),
      r.erroClientes ? h('div', { class: 'msg erro' }, r.erroClientes) : '',
      h('a', { class: 'btn principal', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none;margin-bottom:14px', href: '?novo=1' }, '➕ Novo pedido SACRAPACKS'),
      corpo);
    desenhar();
  }

  function spkFormulario(r, cod) {
    const clientes = r.clientes || [];
    const atual = cod ? r.pedidos.find(p => p.codigo === cod) : null;
    if (cod && !atual) return raiz.replaceChildren(faixaDemo(), h('h1', {}, cod), h('div', { class: 'msg erro' }, 'Pedido não encontrado.'), h('a', { href: '/interno/sacrapacks/' }, '← Voltar'));
    const CHAVE = chaveRasc('spk', cod || 'novo');
    const cliVazio = { codigo: '', nome: '', contato: '', telefone: '', email: '', documento: '', endereco: '', bairro: '', cidade: '', obs: '', alterado: false };
    const itemVazio = () => ({ produto: 'growler-ambar', gravado: false, qtd: '', unidade: 'fardo', preco: '', descricao: '' });
    let v = { cliente: { ...cliVazio }, itens: [itemVazio()], status: 'orcamento', entrega: '', cidade: '', bairro: '', frete: '', desconto: '', parcelas: [], formaPagamento: null, nota: null, obs: '' };
    if (atual) {
      const c = clientes.find(x => x.codigo === atual.cliente) || { codigo: atual.cliente || '' };
      v = { cliente: { ...cliVazio, ...c, alterado: false }, itens: (atual.itens || []).map(i => ({ ...i, qtd: vBR(i.qtd), preco: vBR(i.preco) })),
        status: atual.status, entrega: atual.entrega || '', cidade: atual.cidade || '', bairro: atual.bairro || '', frete: vBR(atual.frete || ''), desconto: vBR(atual.desconto || ''),
        parcelas: (atual.parcelas || []).map(x => ({ data: x.data || '', valor: vBR(x.valor), pago: !!x.pago })), formaPagamento: atual.formaPagamento || null,
        nota: atual.nota === true ? 'sim' : atual.nota === false ? 'nao' : null, obs: atual.obs || '' };
      if (!v.itens.length) v.itens = [itemVazio()];
    }
    const rasc = lerLS(CHAVE);
    if (rasc && rasc.v) v = rasc.v;
    const msgTopo = h('div'), form = h('div');
    let tR; const mudou = () => { clearTimeout(tR); tR = setTimeout(() => gravarLS(CHAVE, { em: Date.now(), v }), 500); };
    const totalCent = () => Math.max(v.itens.reduce((s, i) => s + Math.round(nBR(i.qtd) * nBR(i.preco) * 100), 0) + cent(v.frete) - cent(v.desconto), 0);
    const somaParc = () => v.parcelas.reduce((s, x) => s + cent(x.valor), 0);
    const totalEl = h('b'), parcEl = h('div', { class: 'ajuda' });
    function atualizarTotais() {
      totalEl.textContent = reais(totalCent() / 100);
      const d = somaParc() - totalCent();
      parcEl.textContent = !v.parcelas.length ? 'Sem parcelas: o total fica todo a receber depois de confirmado.' : d === 0 ? '✅ As parcelas fecham com o total.' : '⚠️ As parcelas somam ' + reais(somaParc() / 100) + (d > 0 ? ' (sobram ' : ' (faltam ') + reais(Math.abs(d) / 100) + ').';
      parcEl.className = 'ajuda' + (v.parcelas.length && d !== 0 ? ' alerta' : '');
    }
    function desenhar() {
      const cli = v.cliente;
      const setCli = k => x => { cli[k] = x; if (cli.codigo) cli.alterado = true; mudou(); };
      const busca = h('input', { type: 'text', placeholder: 'Buscar empresa, contato ou telefone…', autocomplete: 'off' });
      const achados = h('div', { class: 'achados' });
      busca.addEventListener('input', () => {
        const t = busca.value.trim().toLowerCase(), d = soDig(t);
        const lista = t.length < 2 ? [] : clientes.filter(c => (c.nome + ' ' + (c.contato || '')).toLowerCase().includes(t) || (d.length >= 4 && soDig(c.telefone).includes(d)) || c.codigo.toLowerCase() === t).slice(0, 6);
        achados.replaceChildren(...lista.map(c => h('button', { type: 'button', class: 'achado', onclick: () => { v.cliente = { ...cliVazio, ...c, alterado: false }; if (!v.cidade) v.cidade = c.cidade || ''; if (!v.bairro) v.bairro = c.bairro || ''; mudou(); desenhar(); } },
          h('b', {}, c.nome), h('small', {}, [c.codigo, c.contato, c.telefone, c.cidade].filter(Boolean).join(' · ')))));
      });
      const bCli = h('div', { class: 'bloco' }, h('h2', {}, '1. Cliente'),
        r.erroClientes ? h('div', { class: 'msg erro' }, r.erroClientes) : '',
        h('div', { class: 'campo' }, busca, achados),
        h('p', { class: 'sub', style: 'margin:0 0 10px' }, cli.codigo ? ['Cliente: ', h('b', {}, cli.codigo), cli.alterado ? ' · as mudanças vão para a planilha' : '', ' · ',
          h('button', { type: 'button', class: 'link', onclick: () => { v.cliente = { ...cliVazio }; mudou(); desenhar(); } }, 'trocar por cliente novo')] : 'Cliente novo: o código SPK-C sai ao salvar.'),
        campo('Empresa ou nome', entrada(() => cli.nome, setCli('nome'), { autocomplete: 'off' })),
        campo('Pessoa de contato', entrada(() => cli.contato, setCli('contato'))),
        campo('Telefone / WhatsApp', entrada(() => cli.telefone, setCli('telefone'), { inputmode: 'tel' })),
        campo('E-mail', entrada(() => cli.email, setCli('email'), { inputmode: 'email' })),
        campo('CNPJ ou CPF', entrada(() => cli.documento, setCli('documento'), { inputmode: 'numeric' }), 'Só se for emitir nota.'),
        campo('Endereço', entrada(() => cli.endereco, setCli('endereco'))),
        campo('Bairro', entrada(() => cli.bairro, setCli('bairro'))),
        campo('Cidade', entrada(() => cli.cidade, setCli('cidade'))),
        h('p', { class: 'ajuda' }, '🔒 Dados do cliente vão só para a planilha "Clientes SACRAPACKS" do Drive. Nunca para o GitHub.'));
      const bItens = h('div', { class: 'bloco' }, h('h2', {}, '2. Itens'),
        ...v.itens.map((it, n) => {
          const sub = h('b', {}, reais(nBR(it.qtd) * nBR(it.preco)));
          const recalc = () => { sub.textContent = reais(nBR(it.qtd) * nBR(it.preco)); atualizarTotais(); };
          return h('div', { class: 'spk-item' }, h('div', { class: 'spk-topo' }, h('b', {}, 'Item ' + (n + 1)),
            v.itens.length > 1 ? h('button', { type: 'button', class: 'link', onclick: () => { v.itens.splice(n, 1); mudou(); desenhar(); } }, 'remover') : ''),
            campo('Produto', escolha(SPK_PRODUTOS, () => it.produto, x => { it.produto = x || 'outro'; mudou(); })),
            campo('Liso ou gravado?', escolha([[false, 'Liso (sem logo)'], [true, 'Gravado (com logo)']], () => it.gravado, x => { it.gravado = !!x; mudou(); })),
            campo('Unidade', escolha(SPK_UNID, () => it.unidade, x => { it.unidade = x || 'un'; mudou(); })),
            h('div', { class: 'spk-duas' }, campo('Quantidade', entrada(() => it.qtd, x => { it.qtd = x; mudou(); recalc(); }, { inputmode: 'decimal' })),
              campo('Preço da unidade (R$)', entrada(() => it.preco, x => { it.preco = x; mudou(); recalc(); }, { inputmode: 'decimal', placeholder: '0,00' }))),
            campo('Detalhe (opcional)', entrada(() => it.descricao, x => { it.descricao = x; mudou(); }, { placeholder: 'Ex.: copo 400 ml, logo 1 cor' })),
            h('p', { class: 'sub', style: 'margin:0' }, 'Subtotal: ', sub));
        }),
        h('button', { type: 'button', class: 'btn secundario', onclick: () => { v.itens.push(itemVazio()); mudou(); desenhar(); } }, '+ Outro item'));
      const bEnt = h('div', { class: 'bloco' }, h('h2', {}, '3. Entrega'),
        campo('Data da entrega', campoData(v.entrega, x => { v.entrega = x; mudou(); }), 'Pode deixar em branco se ainda não sabe.'),
        campo('Cidade da entrega', entrada(() => v.cidade, x => { v.cidade = x; mudou(); })),
        campo('Bairro da entrega', entrada(() => v.bairro, x => { v.bairro = x; mudou(); })),
        campo('Frete (R$)', entrada(() => v.frete, x => { v.frete = x; mudou(); atualizarTotais(); }, { inputmode: 'decimal', placeholder: '0,00' })));
      const bPag = h('div', { class: 'bloco' }, h('h2', {}, '4. Pagamento'),
        campo('Desconto (R$)', entrada(() => v.desconto, x => { v.desconto = x; mudou(); atualizarTotais(); }, { inputmode: 'decimal', placeholder: '0,00' }), 'Ex.: 5% na 1ª compra no Pix.'),
        h('p', { class: 'spk-total' }, 'Total do pedido: ', totalEl),
        campo('Forma de pagamento', escolha(SPK_FORMAS, () => v.formaPagamento, x => { v.formaPagamento = x; mudou(); }, { desmarcar: true })),
        h('div', { class: 'campo' }, h('span', { class: 'rot' }, 'Parcelas'),
          ...v.parcelas.map((x, n) => h('div', { class: 'spk-parc' },
            h('div', { class: 'spk-topo' }, h('b', {}, (n + 1) + 'ª parcela'), h('button', { type: 'button', class: 'link', onclick: () => { v.parcelas.splice(n, 1); mudou(); desenhar(); } }, 'remover')),
            campo('Data', campoData(x.data, d => { x.data = d; mudou(); })),
            campo('Valor (R$)', entrada(() => x.valor, d => { x.valor = d; mudou(); atualizarTotais(); }, { inputmode: 'decimal' })),
            escolha([[true, '✅ Paga'], [false, 'A receber']], () => x.pago, d => { x.pago = !!d; mudou(); }))),
          h('div', { class: 'linha-botoes' },
            h('button', { type: 'button', class: 'btn secundario', onclick: () => { v.parcelas.push({ data: '', valor: '', pago: false }); mudou(); desenhar(); } }, '+ Parcela'),
            h('button', { type: 'button', class: 'btn secundario', onclick: () => {
              const n = Math.max(v.parcelas.length, 1), t = totalCent(), base = Math.floor(t / n);
              if (!v.parcelas.length) v.parcelas.push({ data: v.entrega || '', valor: '', pago: false });
              v.parcelas.forEach((x, k) => { x.valor = vBR((k === n - 1 ? t - base * (n - 1) : base) / 100); });
              mudou(); desenhar();
            } }, 'Dividir o total igual')),
          parcEl),
        campo('Nota fiscal?', escolha([['sim', 'Sim'], ['nao', 'Não']], () => v.nota, x => { v.nota = x; mudou(); }, { desmarcar: true })));
      const bSit = h('div', { class: 'bloco' }, h('h2', {}, '5. Situação e observações'),
        campo('Situação', escolha(SPK_STATUS, () => v.status, x => { v.status = x || 'orcamento'; mudou(); })),
        campo('Observações', entrada(() => v.obs, x => { v.obs = x; mudou(); }, { multi: true })));
      form.replaceChildren(bCli, bItens, bEnt, bPag, bSit,
        atual && atual.historico ? h('details', { class: 'bloco' }, h('summary', {}, 'Histórico deste pedido'), h('ul', { class: 'hist' }, atual.historico.map(x => h('li', {}, dataHora(x.em) + ' · ' + x.por + ' · ' + x.acao)))) : '');
      atualizarTotais();
    }
    async function salvar() {
      const c = v.cliente;
      if (!c.codigo && !c.nome.trim()) return aviso(msgTopo, 'Falta o cliente: busque um cadastrado ou escreva o nome da empresa.');
      if (!v.itens.some(i => nBR(i.qtd) > 0)) return aviso(msgTopo, 'Coloque pelo menos um item com quantidade.');
      if (v.parcelas.length && somaParc() !== totalCent()) return aviso(msgTopo, 'As parcelas não fecham com o total. Use "Dividir o total igual" ou ajuste os valores.');
      const corpo = { pedido: { codigo: cod || undefined, itens: v.itens.map(i => ({ ...i, qtd: nBR(i.qtd), preco: nBR(i.preco) })), status: v.status, entrega: v.entrega,
        cidade: v.cidade || c.cidade, bairro: v.bairro || c.bairro, frete: nBR(v.frete), desconto: nBR(v.desconto),
        parcelas: v.parcelas.map(x => ({ data: x.data, valor: nBR(x.valor), pago: x.pago })), formaPagamento: v.formaPagamento, nota: v.nota, obs: v.obs }, cliente: { ...c } };
      const resumo = [(c.nome || c.codigo) + (c.cidade ? ' · ' + c.cidade : ''),
        v.itens.filter(i => nBR(i.qtd) > 0).map(i => i.qtd + ' ' + rot(SPK_UNID, i.unidade).toLowerCase() + ' · ' + rot(SPK_PRODUTOS, i.produto) + (i.gravado ? ' (gravado)' : '')).join(' + '),
        'Total ' + reais(totalCent() / 100) + (v.parcelas.length ? ' em ' + v.parcelas.length + ' parcela(s)' : ''), 'Situação: ' + rot(SPK_STATUS, v.status)];
      const caixa = h('div', { class: 'aviso-app' }, h('div', { class: 'aviso-app-cx' }, h('b', {}, cod ? 'Salvar as mudanças do ' + cod + '?' : 'Salvar o pedido SACRAPACKS?'),
        h('ul', { class: 'resumo' }, resumo.map(x => h('li', {}, x))),
        h('button', { class: 'btn principal', onclick: async e => {
          e.target.disabled = true; e.target.textContent = 'Salvando…';
          const rr = await api('pedido?empresa=sacrapacks', corpo);
          caixa.remove();
          if (!rr.ok) return aviso(msgTopo, rr.erro || 'Não consegui salvar. Tente de novo.');
          try { localStorage.removeItem(CHAVE); } catch {}
          raiz.replaceChildren(faixaDemo(), h('h1', {}, cod ? 'Pedido salvo' : 'Pedido criado'),
            h('div', { class: 'msg ok' }, (cod ? rr.codigo + ' atualizado.' : 'Pedido ' + rr.codigo + ' criado para o cliente ' + rr.cliente + '.') + (rr.demo ? ' (demonstração: nada foi gravado)' : '')),
            h('div', { class: 'cartoes' }, h('a', { href: '/interno/sacrapacks/' }, h('b', {}, 'Ver os pedidos'), h('span', {}, 'Lista da SACRAPACKS')),
              h('a', { href: '/interno/sacrapacks/?novo=1' }, h('b', {}, '+ Cadastrar outro'), h('span', {}, 'Pedido em branco')),
              h('a', { href: '/interno/sacrapacks/?codigo=' + encodeURIComponent(rr.codigo) }, h('b', {}, '✏️ Abrir ' + rr.codigo), h('span', {}, 'Conferir ou mudar'))));
          scrollTo(0, 0);
        } }, 'Sim, salvar'),
        h('button', { class: 'btn secundario', onclick: () => caixa.remove() }, 'Voltar e conferir')));
      document.body.append(caixa);
    }
    raiz.replaceChildren(faixaDemo(), h('a', { href: '/interno/sacrapacks/', class: 'voltar' }, '← Pedidos SACRAPACKS'), h('h1', {}, cod ? 'Editar ' + cod : 'Novo pedido SACRAPACKS'),
      msgTopo, rasc && rasc.v ? h('div', { class: 'msg ok' }, 'Continuando o rascunho das ' + horaBR(rasc.em) + '. ', h('button', { type: 'button', class: 'link', onclick: () => { try { localStorage.removeItem(CHAVE); } catch {} location.reload(); } }, 'Começar do zero')) : '',
      form, h('div', { class: 'enviar-fixo' }, h('button', { class: 'btn principal', onclick: salvar }, cod ? '💾 Salvar mudanças' : '💾 Salvar pedido')));
    desenhar();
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
  const AREA_PAGINA = { inicio: '*', tutorial: '*', rota: 'delivery', pedidos: 'delivery', entrega: 'delivery', recolha: 'delivery', 'estoque-semanal': 'delivery', 'menu-beertruck': 'beertruck', caixa: 'beertruck', 'estoque-praca': 'beertruck', recibo: 'recibos', inventario: 'inventario', 'pedido-editar': 'pedidos', relatorios: 'relatorios', financeiro: 'financeiro', acessos: 'admin', sacrapacks: 'admin' };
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
    if (pagina === 'pedido-editar') return telaPedidoEditar();
    if (pagina === 'relatorios') return telaRelatorios();
    if (pagina === 'financeiro') return telaFinanceiro();
    if (pagina === 'acessos') return telaAcessos();
    if (pagina === 'sacrapacks') return telaSacrapacks();
    if (FICHAS[pagina]) return telaFicha(FICHAS[pagina]);
  })();
})();

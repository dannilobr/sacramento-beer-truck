// GET /api/clima  -> tempo agora e nas próximas horas em Belo Horizonte, para o entregador se prevenir (diretor, 11/12).
// Fonte gratuita: MET Norway (api.met.no, licença CC BY 4.0, uso comercial permitido com crédito). Sem chave e sem cadastro.
// Guarda a resposta por 15 minutos para não chamar a fonte a cada tela aberta.
const L = require('./_lib');

const URL_MET = 'https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=-19.92&lon=-43.94';
let guardado = null, guardadoEm = 0;

const hBR = iso => new Date(new Date(iso).getTime() - 3 * 3600e3); // horário de Brasília (UTC-3)
const diaBR = iso => hBR(iso).toISOString().slice(0, 10);

async function buscar() {
  if (guardado && Date.now() - guardadoEm < 15 * 60e3) return guardado;
  const r = await fetch(URL_MET, { headers: { 'User-Agent': 'choppbh-sistema-interno/1.0 https://www.choppbh.com.br' } });
  if (!r.ok) throw new Error('met.no ' + r.status);
  const serie = (await r.json()).properties.timeseries;
  const agora = Date.now();
  const futuras = serie.filter(x => new Date(x.time).getTime() >= agora - 3600e3);
  const atual = futuras[0];
  const hoje = diaBR(new Date(agora).toISOString());
  const doDia = serie.filter(x => diaBR(x.time) === hoje && x.data.next_1_hours);
  const temps = doDia.map(x => x.data.instant.details.air_temperature);
  const proximas = futuras.slice(0, 12).filter(x => x.data.next_1_hours);
  const chuva = proximas.filter(x => (x.data.next_1_hours.details.precipitation_amount || 0) >= 0.3);
  const simb = x => (x.data.next_1_hours || x.data.next_6_hours || {}).summary?.symbol_code || '';
  guardado = {
    agora: {
      temp: Math.round(atual.data.instant.details.air_temperature),
      sensacao: atual.data.instant.details.apparent_air_temperature != null ? Math.round(atual.data.instant.details.apparent_air_temperature) : null,
      simbolo: simb(atual),
    },
    hoje: temps.length ? { max: Math.round(Math.max(...temps)), min: Math.round(Math.min(...temps)) } : null,
    uvMax: Math.max(0, ...doDia.map(x => x.data.instant.details.ultraviolet_index_clear_sky || 0)),
    chuva: chuva.length ? {
      aPartirDe: hBR(chuva[0].time).toISOString().slice(11, 13) + 'h',
      mm: Math.round(chuva.reduce((t, x) => t + x.data.next_1_hours.details.precipitation_amount, 0) * 10) / 10,
      trovoada: chuva.some(x => /thunder/.test(simb(x))),
    } : null,
    horas: proximas.slice(0, 8).map(x => ({ h: hBR(x.time).toISOString().slice(11, 13) + 'h', temp: Math.round(x.data.instant.details.air_temperature),
      simbolo: simb(x), mm: Math.round((x.data.next_1_hours.details.precipitation_amount || 0) * 10) / 10 })),
    fonte: 'MET Norway',
  };
  guardadoEm = Date.now();
  return guardado;
}

module.exports = async (req, res) => {
  const s = L.sessao(req);
  if (!s) return L.responder(res, 401, { erro: 'Faça o login.' });
  try {
    return L.responder(res, 200, { ok: true, ...(await buscar()) });
  } catch (e) {
    console.error('clima', e.message);
    return L.responder(res, 502, { erro: 'Previsão do tempo indisponível agora.' });
  }
};

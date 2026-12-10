// Recebe o pedido de orçamento do site sacrapacks.com.br.
// 1) Envia e-mail para contato@sacrapacks.com.br (Resend) com o logo em anexo.
// 2) Grava o orçamento no GitHub (dannilobr/sacramento-ia, sacrapacks/orcamentos/AAAA-MM/).
//    No GitHub NÃO entram dados pessoais (nome do contato, WhatsApp, e-mail): eles vão só no e-mail (LGPD, D-018).
// Variáveis de ambiente na Vercel (nunca no Git): GITHUB_TOKEN (token fino, só Contents do sacramento-ia), RESEND_API_KEY.
const OWNER = 'dannilobr', REPO = 'sacramento-ia', BRANCH = 'main';
const DESTINO = 'contato@sacrapacks.com.br', REMETENTE = 'Site SACRAPACKS <orcamento@sacrapacks.com.br>';
const MAX = 3 * 1024 * 1024;
const TIPOS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'application/pdf': 'pdf' };
const PRODUTOS = ['Growler PET 1 L com pescoço', 'Growler PET 1 L sem pescoço', 'Copo 400 ml', 'Tampa com lacre', 'Keg PET 30 L', 'Outro'];

const limpa = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function gravaGitHub(caminho, base64, msg) {
  const r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${caminho}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'sacrapacks-site' },
    body: JSON.stringify({ message: msg, content: base64, branch: BRANCH }),
  });
  if (!r.ok) throw new Error('github ' + r.status);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  if (b.site_url) return res.status(200).json({ ok: true, id: 'ok' }); // armadilha para robôs

  const d = {
    empresa: limpa(b.empresa, 120), cnpj: limpa(b.cnpj, 20), cidade: limpa(b.cidade, 80),
    contato: limpa(b.contato, 80), whatsapp: limpa(b.whatsapp, 30), email: limpa(b.email, 120),
    produto: limpa(b.produto, 60), acabamento: b.acabamento === 'serigrafado' ? 'serigrafado (com logo)' : 'liso (sem logo)',
    cor: limpa(b.cor, 40), quantidade: limpa(b.quantidade, 20), prazo: limpa(b.prazo, 40), mensagem: limpa(b.mensagem, 1500),
  };
  if (!d.empresa || !d.contato || !(d.whatsapp || d.email) || !PRODUTOS.includes(d.produto) || !d.quantidade || b.lgpd !== true)
    return res.status(400).json({ ok: false, erro: 'Preencha os campos obrigatórios e aceite o aviso de privacidade.' });
  if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return res.status(400).json({ ok: false, erro: 'E-mail inválido.' });

  let arq = null;
  if (b.arquivo && b.arquivo.data) {
    const m = /^data:([a-z/]+);base64,([A-Za-z0-9+/=]+)$/.exec(b.arquivo.data);
    if (!m || !TIPOS[m[1]]) return res.status(400).json({ ok: false, erro: 'O arquivo do logo deve ser PNG, JPG ou PDF.' });
    const tam = Buffer.from(m[2], 'base64').length;
    if (tam > MAX) return res.status(400).json({ ok: false, erro: 'O arquivo do logo deve ter no máximo 3 MB.' });
    arq = { ext: TIPOS[m[1]], b64: m[2], tam };
  }
  if (d.acabamento.startsWith('serigrafado') && !arq)
    return res.status(400).json({ ok: false, erro: 'Para serigrafado, envie o logo (imagem em boa resolução com fundo branco).' });

  const agora = new Date();
  const dia = agora.toISOString().slice(0, 10);
  const id = 'ORC-' + dia.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const pasta = `sacrapacks/orcamentos/${dia.slice(0, 7)}/`;
  const nomeArq = arq ? `${id}_logo.${arq.ext}` : null;
  const resultado = { email: false, github: false };

  // 1) E-mail
  try {
    const linhas = [['Código', id], ['Empresa', d.empresa], ['CNPJ', d.cnpj], ['Cidade', d.cidade], ['Contato', d.contato], ['WhatsApp', d.whatsapp], ['E-mail', d.email],
      ['Produto', d.produto], ['Acabamento', d.acabamento], ['Cor', d.cor], ['Quantidade', d.quantidade], ['Prazo desejado', d.prazo], ['Mensagem', d.mensagem], ['Logo', nomeArq || 'não enviado']];
    const html = `<h2>Novo pedido de orçamento · ${esc(id)}</h2><table cellpadding="6" style="border-collapse:collapse">${linhas.map(([k, v]) => `<tr><td style="border:1px solid #ccc"><b>${esc(k)}</b></td><td style="border:1px solid #ccc">${esc(v || '-')}</td></tr>`).join('')}</table><p>Enviado pelo site em ${esc(agora.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }))}.</p>`;
    const corpo = { from: REMETENTE, to: [DESTINO], subject: `Orçamento ${id} · ${d.empresa} · ${d.produto}`, html };
    if (d.email) corpo.reply_to = d.email;
    if (arq) corpo.attachments = [{ filename: nomeArq, content: arq.b64 }];
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    resultado.email = r.ok;
    if (!r.ok) console.error('resend', r.status);
  } catch (e) { console.error('email', e.message); }

  // 2) GitHub (sem dados pessoais)
  try {
    const reg = { id, data: agora.toISOString(), origem: 'site', status: 'novo', empresa: d.empresa, cnpj: d.cnpj, cidade: d.cidade,
      produto: d.produto, acabamento: d.acabamento, cor: d.cor, quantidade: d.quantidade, prazo: d.prazo, mensagem: d.mensagem,
      logo: nomeArq ? pasta + nomeArq : null, contato: 'no e-mail de contato@ (dado pessoal fora do Git)' };
    if (arq) await gravaGitHub(pasta + nomeArq, arq.b64, `Orçamento ${id}: logo do cliente`);
    await gravaGitHub(pasta + id + '.json', Buffer.from(JSON.stringify(reg, null, 2) + '\n').toString('base64'), `Orçamento ${id} (${d.empresa}) pelo site`);
    resultado.github = true;
  } catch (e) { console.error('github', e.message); }

  if (!resultado.email && !resultado.github) return res.status(502).json({ ok: false, erro: 'Não conseguimos registrar agora. Fale com a gente pelo WhatsApp.' });
  return res.status(200).json({ ok: true, id });
};

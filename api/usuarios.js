// /api/usuarios  -> administração de acessos (SÓ o usuário master: área "admin" + login com o GitHub do diretor, v1.9). SISTEMA-INTERNO.md §15 (diretor, 13/12).
//   GET                                   -> lista os usuários (nome, usuário, áreas, bloqueado). Nunca devolve senha nem hash.
//   POST { acao: 'criar', nome, usuario, areas }      -> cria com senha provisória gerada aqui (mostrada UMA vez ao diretor)
//   POST { acao: 'editar', usuario, nome, areas, bloqueado } -> muda nome, áreas ou bloqueio
//   POST { acao: 'senha', usuario }                   -> gera nova senha provisória (a antiga deixa de valer)
// Na planilha só vai o HASH da senha provisória (scrypt). Ninguém dá "admin" pelo site: só na planilha, pelo diretor.
const L = require('./_lib');

const USUARIOS_DEMO = [
  { nome: 'Diretor (exemplo)', usuario: 'diretor', areas: ['admin'], admin: true, bloqueado: false, provisoria: false, temSenha: true },
  { nome: 'Entregador (exemplo)', usuario: 'entregador', areas: ['delivery'], admin: false, bloqueado: false, provisoria: false, temSenha: true },
  { nome: 'Atendente (exemplo)', usuario: 'atendente', areas: ['pedidos', 'relatorios'], admin: false, bloqueado: false, provisoria: true, temSenha: false },
];

const limparAreas = a => [...new Set((Array.isArray(a) ? a : String(a || '').split(/[,\s]+/)).map(x => String(x).trim().toLowerCase()).filter(x => x in L.AREAS))];
const limparNome = n => String(n || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 60);

module.exports = async (req, res) => {
  const s = L.sessao(req);
  if (!s || !s.a.includes('admin')) return L.responder(res, 401, { erro: 'Só o administrador principal mexe nos acessos.' });
  if (s.t) return L.responder(res, 403, { erro: 'Troque a senha provisória primeiro.', trocar: true });
  if (!L.masterOk(req)) return L.responder(res, 403, { master: true, oauth: L.OAUTH_PRONTO,
    erro: L.OAUTH_PRONTO ? 'Confirme que é você: entre com a sua conta do GitHub.' : 'O login com GitHub ainda não foi ligado na Vercel. Avise o Narcelio.' });

  if (req.method === 'GET') {
    if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, areas: L.AREAS, usuarios: USUARIOS_DEMO });
    try {
      const { usuarios } = await L.ponte('listarUsuarios');
      return L.responder(res, 200, { ok: true, areas: L.AREAS, usuarios });
    } catch (e) {
      console.error('listarUsuarios', e.message);
      const velha = /desconhecida/.test(e.message);
      return L.responder(res, 502, { erro: velha ? 'A ponte do Drive ainda não tem a administração de acessos (falta a versão 7).' : 'Não consegui ler os usuários agora.' });
    }
  }

  if (!L.exigirPost(req, res)) return;
  const b = req.body || {};
  const acao = String(b.acao || '');
  const usuario = String(b.usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) return L.responder(res, 400, { erro: 'Usuário: de 3 a 30 letras minúsculas, números, ponto ou traço (sem espaço e sem acento).' });
  if (usuario === s.u) return L.responder(res, 400, { erro: 'Você não pode mudar o seu próprio acesso por aqui.' });

  let dados, senha = null;
  if (acao === 'criar') {
    const nome = limparNome(b.nome), areas = limparAreas(b.areas);
    if (!nome) return L.responder(res, 400, { erro: 'Escreva o nome da pessoa.' });
    if (!areas.length) return L.responder(res, 400, { erro: 'Marque pelo menos uma área.' });
    senha = L.senhaProvisoria();
    dados = { novo: true, nome, usuario, areas: areas.join(', '), provisoria: L.gerarHash(senha) };
  } else if (acao === 'editar') {
    dados = { usuario };
    if (b.nome !== undefined) { dados.nome = limparNome(b.nome); if (!dados.nome) return L.responder(res, 400, { erro: 'Escreva o nome da pessoa.' }); }
    if (b.areas !== undefined) { const a = limparAreas(b.areas); if (!a.length) return L.responder(res, 400, { erro: 'Marque pelo menos uma área (ou bloqueie o usuário).' }); dados.areas = a.join(', '); }
    if (b.bloqueado !== undefined) dados.bloqueado = !!b.bloqueado;
  } else if (acao === 'senha') {
    senha = L.senhaProvisoria();
    dados = { usuario, provisoria: L.gerarHash(senha) };
  } else return L.responder(res, 400, { erro: 'Ação desconhecida.' });

  if (L.DEMO) return L.responder(res, 200, { ok: true, demo: true, senha });
  try {
    await L.ponte('salvarUsuario', { dados });
    console.log('usuarios', JSON.stringify({ acao, usuario, por: s.u })); // registro sem senha
    return L.responder(res, 200, { ok: true, senha });
  } catch (e) {
    console.error('salvarUsuario', e.message);
    const m = e.message.replace(/^ponte: /, '');
    if (/já existe|não encontrado|administrador/.test(m)) return L.responder(res, 400, { erro: m.charAt(0).toUpperCase() + m.slice(1) + '.' });
    const velha = /desconhecida/.test(m);
    return L.responder(res, 502, { erro: velha ? 'A ponte do Drive ainda não tem a administração de acessos (falta a versão 7).' : 'Não consegui salvar agora. Tente de novo.' });
  }
};

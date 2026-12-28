/* Challenge 52 — conta e sincronização (Supabase)

   Login por e-mail e senha no Supabase Auth. O progresso vai inteiro numa linha da tabela
   `progresso` (uma por usuário), protegida por RLS: cada pessoa só lê e grava a própria linha.
   Fala direto com a API REST do Supabase, sem SDK. A estrutura do banco está em
   supabase/schema.sql.

   O app continua funcionando sem conta e sem internet. O localStorage é a cópia local; a
   sincronização baixa a versão da conta, junta com a local (mergeDB, em app.js) e envia o
   resultado. Carrega ANTES do app.js: aqui só há declarações; app.js chama contaInicio().

   Endereço e chave do projeto ficam em config.js. Sem eles, nada de conta aparece na interface. */
const SUPA_URL = String((window.C52_SUPABASE||{}).url || '').replace(/\/+$/, '');
const SUPA_KEY = String((window.C52_SUPABASE||{}).key || '');
const contaAtiva = () => !!(SUPA_URL && SUPA_KEY);
const AUTHKEY = 'c52.auth';

let sessao = lerSessao();
/* estado da sincronização: off | enviando | ok | pendente (sem internet) | erro */
let sync = { estado: 'off', quando: 0, erro: '' };
let syncTimer = null, sincronizando = null, maisUma = false;

function lerSessao(){
  try{ const s=JSON.parse(localStorage.getItem(AUTHKEY)); return s && s.access_token && s.refresh_token ? s : null; }
  catch(e){ return null; }
}
function gravarSessao(s){
  sessao=s;
  try{ s ? localStorage.setItem(AUTHKEY, JSON.stringify(s)) : localStorage.removeItem(AUTHKEY); }catch(e){}
}
const sessaoDe = (r, user) => ({
  access_token: r.access_token, refresh_token: r.refresh_token,
  expires_at: Number(r.expires_at) || Math.floor(Date.now()/1000) + Number(r.expires_in || 3600),
  user: { id: (user||r.user||{}).id || '', email: (user||r.user||{}).email || '' },
});
const logado = () => contaAtiva() && !!sessao;
const voltarPara = () => location.origin + location.pathname;

/* ── API ── */
async function api(caminho, { metodo='GET', corpo, token, prefer } = {}){
  const h = { apikey: SUPA_KEY, 'Content-Type': 'application/json' };
  if(token) h.Authorization = 'Bearer ' + token;
  if(prefer) h.Prefer = prefer;
  let r;
  try{ r = await fetch(SUPA_URL + caminho, { method: metodo, headers: h,
    body: corpo===undefined ? undefined : JSON.stringify(corpo) }); }
  catch(e){ const err=new Error('rede'); err.rede=true; throw err; }
  const txt = await r.text(); let j=null;
  try{ j = txt ? JSON.parse(txt) : null; }catch(e){}
  if(!r.ok){
    const err = new Error((j && (j.msg || j.message || j.error_description || j.error)) || ('HTTP ' + r.status));
    err.status = r.status; err.code = j && (j.error_code || j.code || j.error);
    throw err;
  }
  return j;
}

/* Token válido, renovando se faltar menos de 1 min. Renovação recusada = sessão encerrada. */
let renovando = null;
async function tokenValido(){
  if(!sessao) return null;
  if(sessao.expires_at - 60 > Date.now()/1000) return sessao.access_token;
  if(!renovando) renovando = (async()=>{
    try{
      const r = await api('/auth/v1/token?grant_type=refresh_token', { metodo:'POST',
        corpo:{ refresh_token: sessao.refresh_token } });
      gravarSessao(sessaoDe(r, r.user || sessao.user));
    }catch(e){
      if(e.rede) throw e;
      gravarSessao(null); marcarSync('off'); aoMudarConta();
      toast(L('Sessão encerrada','Signed out'), L('Entre de novo para continuar sincronizando.','Sign in again to keep syncing.'), 'conta');
    }finally{ renovando = null; }
  })();
  await renovando;
  return sessao ? sessao.access_token : null;
}
async function garantirUsuario(){
  if(sessao && sessao.user && sessao.user.id) return true;
  const t = await tokenValido(); if(!t) return false;
  const u = await api('/auth/v1/user', { token: t });
  gravarSessao({ ...sessao, user: { id: u.id, email: u.email } });
  return true;
}

/* ── conta ── */
async function entrar(email, senha){
  const r = await api('/auth/v1/token?grant_type=password', { metodo:'POST', corpo:{ email, password: senha } });
  gravarSessao(sessaoDe(r));
  await primeiraSincronizacao();
}
/* 'entrou' quando o projeto não exige confirmação; 'confirmar' quando o link vai por e-mail */
async function criarConta(email, senha){
  const r = await api('/auth/v1/signup?redirect_to=' + encodeURIComponent(voltarPara()),
    { metodo:'POST', corpo:{ email, password: senha } });
  if(r && r.access_token){ gravarSessao(sessaoDe(r)); await primeiraSincronizacao(); return 'entrou'; }
  return 'confirmar';
}
const reenviarConfirmacao = email => api('/auth/v1/resend?redirect_to=' + encodeURIComponent(voltarPara()),
  { metodo:'POST', corpo:{ type:'signup', email } });
const pedirNovaSenha = email => api('/auth/v1/recover?redirect_to=' + encodeURIComponent(voltarPara()),
  { metodo:'POST', corpo:{ email } });
/* Confere a senha atual entrando de novo com ela. Além de provar que é o dono da conta, renova
   a sessão: o Supabase pode exigir login recente para trocar a senha. */
async function confirmarSenhaAtual(senha){
  const r = await api('/auth/v1/token?grant_type=password', { metodo:'POST',
    corpo:{ email: sessao.user.email, password: senha } });
  gravarSessao(sessaoDe(r, r.user || sessao.user));
}
async function definirSenha(senha){
  const t = await tokenValido(); if(!t) throw new Error(L('Sessão encerrada','Signed out'));
  await api('/auth/v1/user', { metodo:'PUT', token: t, corpo:{ password: senha } });
}
/* Sair: a conta guarda tudo; este navegador fica vazio (computador compartilhado). Tema e
   idioma ficam, são do aparelho. */
async function sair(){
  try{ const t = await tokenValido(); if(t) await api('/auth/v1/logout', { metodo:'POST', token: t }); }catch(e){}
  gravarSessao(null); clearTimeout(syncTimer); marcarSync('off');
  const novo = emptyDB();
  for(const k of ['theme','lang','sound','keys']) novo[k] = DB[k];
  DB = novo; lembrarSalvo(); save({ sync:false }); syncS();
}
async function apagarConta(){
  const t = await tokenValido(); if(!t) throw new Error(L('Sessão encerrada','Signed out'));
  await api('/rest/v1/rpc/apagar_conta', { metodo:'POST', token: t, corpo:{} });
  gravarSessao(null); clearTimeout(syncTimer); marcarSync('off');
}

/* ── sincronização ── */
async function baixar(t){
  const r = await api('/rest/v1/progresso?select=dados&user_id=eq.' + encodeURIComponent(sessao.user.id), { token: t });
  return r && r[0] ? r[0].dados : null;
}
function paraEnviar(db){ const { migrated, corrompido, ...resto } = db; return resto; }
async function enviar(t, dados){
  await api('/rest/v1/progresso', { metodo:'POST', token: t,
    prefer: 'resolution=merge-duplicates,return=minimal',
    corpo: { user_id: sessao.user.id, dados, atualizado_em: new Date().toISOString() } });
}
/* Troca o DB pelo resultado da junção, só se mudou alguma coisa (redesenhar à toa tiraria o
   foco de quem está digitando). Grava sem carimbar: cada desafio já traz o upd certo. */
function aplicarDB(novo){
  if(JSON.stringify(novo) === JSON.stringify(paraEnviar(DB))) return false;
  DB = novo; lembrarSalvo(); save({ marcar:false, sync:false }); syncS();
  traduzirEstatico(); buildChrome(); applyTheme();
  if(!naPaginaConta()) route();
  return true;
}
async function sincronizar(){
  if(!logado()) return;
  if(sincronizando){ maisUma = true; return sincronizando; }
  clearTimeout(syncTimer);
  sincronizando = (async()=>{
    marcarSync('enviando');
    try{
      flushNotes();
      if(!await garantirUsuario()) return;
      const t = await tokenValido(); if(!t) return;
      const remoto = await baixar(t);
      if(remoto) aplicarDB(mergeDB(DB, remoto));
      await enviar(t, paraEnviar(DB));
      marcarSync('ok');
    }catch(e){
      marcarSync(e.rede ? 'pendente' : 'erro', e.message);
    }finally{
      sincronizando = null;
      if(maisUma){ maisUma = false; agendarEnvio(500); }
    }
  })();
  return sincronizando;
}
/* Chamado pelo save() do app: junta várias gravações seguidas num envio só. */
function agendarEnvio(ms = 2500){
  if(!logado()) return;
  clearTimeout(syncTimer);
  if(sync.estado !== 'enviando') marcarSync(navigator.onLine === false ? 'pendente' : 'aguardando');
  syncTimer = setTimeout(sincronizar, ms);
}
/* Primeiro login neste navegador: se ele tem desafios que a conta não tem, pergunta se junta.
   Não juntar baixa um backup antes de limpar, para nada se perder por um toque errado. */
async function primeiraSincronizacao(){
  if(!await garantirUsuario()) return;
  const t = await tokenValido(); if(!t) return;
  const remoto = await baixar(t);
  const soAqui = Object.keys(DB.challenges).filter(id => !remoto || !remoto.challenges || !(id in remoto.challenges));
  if(remoto && soAqui.length){
    const n = soAqui.length;
    const juntar = await askSheet({
      title: L('Juntar os desafios deste navegador?','Merge this browser’s challenges?'),
      message: L(`Este navegador tem ${n} desafio${n>1?'s':''} que não ${n>1?'estão':'está'} na sua conta. `+
                 `Juntar envia para a conta. Não juntar baixa um backup e deixa aqui só os desafios da conta.`,
                 `This browser has ${n} challenge${n>1?'s':''} that ${n>1?'are':'is'} not in your account. `+
                 `Merge sends ${n>1?'them':'it'} to the account. Don’t merge downloads a backup and keeps only the account’s challenges here.`),
      confirm: L('Juntar à conta','Merge into account'), cancel: L('Não juntar','Don’t merge') });
    if(!juntar){
      exportarDB('backup-antes-de-entrar');
      const so = emptyDB(); for(const k of ['theme','lang','sound','keys']) so[k] = DB[k];
      DB = so; lembrarSalvo(); save({ sync:false }); syncS();
    }
  }
  await sincronizar();
}

function marcarSync(estado, erro=''){
  sync = { estado, quando: estado==='ok' ? Date.now() : sync.quando, erro };
  const el = document.getElementById('syncStatus');
  if(el){ el.innerHTML = statusSyncHtml(); }
  typeof atualizarRodape === 'function' && atualizarRodape();
}
function statusSyncHtml(){
  const hora = t => new Date(t).toLocaleTimeString(loc(), { hour:'2-digit', minute:'2-digit' });
  const [icone, txt] = {
    enviando:   ['sync',     L('Sincronizando…','Syncing…')],
    aguardando: ['sync',     L('Mudanças a enviar…','Changes waiting to sync…')],
    ok:         ['nuvemOk',  L('Sincronizado às ','Synced at ') + (sync.quando ? hora(sync.quando) : '')],
    pendente:   ['nuvemOff', L('Sem conexão. As mudanças vão quando a internet voltar.','Offline. Changes will sync when you’re back online.')],
    erro:       ['nuvemOff', L('Não foi possível sincronizar: ','Could not sync: ') + sync.erro],
  }[sync.estado] || ['nuvemOff', L('Ainda não sincronizado','Not synced yet')];
  return `${ic(icone,16)}<span>${esc(txt)}</span>`;
}

/* ── retorno dos links de e-mail (confirmação e nova senha) ──
   O Supabase volta para o site com os tokens no hash (#access_token=…&type=recovery), que é
   o mesmo lugar do roteador. Lê, guarda e limpa o endereço ANTES da primeira rota. */
function contaInicio(){
  if(!contaAtiva()) return;
  const h = location.hash;
  if(/access_token=|error_description=/.test(h)){
    const p = new URLSearchParams(h.replace(/^#\/?/, ''));
    history.replaceState(null, '', location.pathname + location.search + '#/painel');
    if(p.get('error_description')){
      setTimeout(()=>toast(L('Link inválido','Invalid link'),
        L('O link expirou ou já foi usado. Peça outro.','The link expired or was already used. Request a new one.'), 'mail'), 600);
    } else {
      gravarSessao(sessaoDe({ access_token:p.get('access_token'), refresh_token:p.get('refresh_token'),
        expires_at:p.get('expires_at'), expires_in:p.get('expires_in') }, {}));
      const tipo = p.get('type');
      (async()=>{
        try{ await garantirUsuario(); }
        catch(e){ gravarSessao(null); return; }
        if(tipo === 'recovery'){
          abrirConta('novaSenha');
          await primeiraSincronizacao().catch(()=>{});
          buildChrome();
          return;
        }
        toast(L('E-mail confirmado','Email confirmed'), L('Conectado como ','Signed in as ') + sessao.user.email, 'nuvemOk');
        await primeiraSincronizacao().catch(()=>{});
        aoMudarConta();
        executarIntencao();
      })();
    }
  } else if(sessao){
    setTimeout(sincronizar, 0);
  }
  addEventListener('online', ()=>{ if(logado()) sincronizar(); });
  // ao voltar para a aba, pega o que outro aparelho mandou (no máximo a cada 30 s)
  document.addEventListener('visibilitychange', ()=>{
    if(!document.hidden && logado() && !sincronizando && Date.now() - sync.quando > 30000) sincronizar();
  });
}
function aoMudarConta(){ buildChrome(); route(); }

/* ── interface ── */
/* Tela inicial: entrar (sem conta) ou quem está conectado. */
function contaInicial(){
  if(!contaAtiva()) return '';
  if(!sessao) return `<button class="btn btn--neutral btn--lg" id="contaEntrar">${ic('conta')} ${L('Entrar','Sign in')}</button>`;
  return '';
}
function contaInicialNota(){
  if(!logado()) return '';
  return `<p class="t-sm caption conta__nota">${L('Conectado como','Signed in as')} <strong>${esc(sessao.user.email||'')}</strong> ·
    <button class="linkbtn" id="contaSairIni">${L('Sair','Sign out')}</button></p>`;
}
function ligarContaInicial(){
  const e = $('#contaEntrar'); e && e.addEventListener('click', ()=>abrirConta('entrar'));
  const s = $('#contaSairIni'); s && s.addEventListener('click', confirmarSair);
}

/* Ajustes: card da conta. */
function cardConta(){
  if(!contaAtiva()) return '';
  const corpo = !sessao
    ? `<p class="m-0 t-sm caption">${L('Com uma conta, seus desafios ficam salvos na nuvem e sincronizam entre aparelhos. Sem conta, eles ficam só neste navegador.',
        'With an account, your challenges are saved in the cloud and sync across devices. Without one, they stay only in this browser.')}</p>
       <div class="actions" style="margin-top:14px">
         <button class="btn btn--secondary" id="contaEntrar">${ic('conta',18)} ${L('Entrar','Sign in')}</button>
         <button class="btn btn--neutral" id="contaCriar">${L('Criar conta','Create account')}</button>
       </div>`
    : `<p class="m-0">${esc(sessao.user.email||'')}</p>
       <p class="t-sm caption conta__status" id="syncStatus" role="status">${statusSyncHtml()}</p>
       <div class="actions" style="margin-top:14px">
         <button class="btn btn--secondary" id="contaSync">${ic('sync',18)} ${L('Sincronizar agora','Sync now')}</button>
         <a class="btn btn--neutral" href="#/alterar-senha">${L('Alterar senha','Change password')}</a>
         <button class="btn btn--neutral" id="contaSair">${ic('sair',18)} ${L('Sair','Sign out')}</button>
       </div>
       <div class="dados__zerar">
         <button class="btn btn--alert" id="contaApagar">${ic('trash',18)} ${L('Apagar conta','Delete account')}</button>
         <p class="t-sm caption" style="margin:8px 0 0">${L('Apaga a conta e o progresso salvo nela. Os desafios deste navegador continuam aqui.',
           'Deletes the account and the progress saved in it. The challenges in this browser stay here.')}</p>
       </div>`;
  return `<section class="card rv">
    <div class="gap-10 card__head row">
      <span class="avatar avatar--md">${ic('conta')}</span>
      <div><h2 class="h-xs">${L('Conta','Account')}</h2>
        <p class="m-0 t-xs caption">${sessao ? L('Sincronização entre aparelhos','Sync across devices') : L('Opcional','Optional')}</p></div>
    </div>
    <div class="card__body">${corpo}</div>
  </section>`;
}
function ligarCardConta(){
  ligarContaInicial();
  const c = $('#contaCriar'); c && c.addEventListener('click', ()=>abrirConta('criar'));
  const s = $('#contaSync'); s && s.addEventListener('click', ()=>sincronizar());
  const o = $('#contaSair'); o && o.addEventListener('click', confirmarSair);
  const a = $('#contaApagar'); a && a.addEventListener('click', confirmarApagarConta);
}
async function confirmarSair(){
  await sincronizar();
  const naoFoi = sync.estado === 'pendente' || sync.estado === 'erro';
  const ok = await askSheet({
    title: L('Sair da conta?','Sign out?'),
    message: naoFoi
      ? L('Algumas mudanças ainda não foram enviadas para a conta e vão se perder neste navegador. Exporte em Dados antes, se quiser guardá-las.',
          'Some changes have not reached your account yet and will be lost in this browser. Export them under Data first if you want to keep them.')
      : L('Seus desafios continuam salvos na conta. Este navegador fica vazio até você entrar de novo.',
          'Your challenges stay saved in your account. This browser stays empty until you sign in again.'),
    confirm: L('Sair','Sign out'), destructive: naoFoi });
  if(!ok) return;
  await sair();
  toast(L('Você saiu da conta','You signed out'), L('Seus desafios estão salvos na conta.','Your challenges are saved in your account.'), 'sair');
  aoMudarConta();
}
async function confirmarApagarConta(){
  const ok = await askSheet({
    title: L('Apagar sua conta?','Delete your account?'),
    message: L('A conta e todo o progresso salvo nela serão apagados de vez. Os desafios deste navegador continuam aqui, sem sincronizar.',
               'The account and all progress saved in it will be permanently deleted. The challenges in this browser stay here, without syncing.'),
    confirm: L('Apagar conta','Delete account'), destructive: true });
  if(!ok) return;
  try{ await apagarConta(); }
  catch(e){ toast(L('Não foi possível apagar a conta','Could not delete the account'), msgErro(e), 'conta'); return; }
  toast(L('Conta apagada','Account deleted'), L('Os desafios deste navegador continuam aqui.','The challenges in this browser are still here.'), 'trash');
  aoMudarConta();
}

/* ── janela de entrar / criar conta / nova senha ── */
let contaModo = 'entrar';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function msgErro(e){
  if(e.rede) return L('Sem conexão com a internet.','No internet connection.');
  const c = String(e.code || ''), m = String(e.message || '');
  if(c==='invalid_credentials' || c==='invalid_grant' || /invalid login/i.test(m)) return L('E-mail ou senha incorretos.','Incorrect email or password.');
  if(c==='email_not_confirmed' || /not confirmed/i.test(m)) return L('Confirme seu e-mail pelo link que enviamos antes de entrar.','Confirm your email using the link we sent before signing in.');
  if(c==='user_already_exists' || /already registered/i.test(m)) return L('Já existe uma conta com este e-mail.','An account with this email already exists.');
  if(c==='weak_password' || /password/i.test(m) && /least|weak|short/i.test(m)) return L('Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.','Weak password. Use at least 8 characters, mixing letters and numbers.');
  if(c==='same_password') return L('A nova senha precisa ser diferente da atual.','The new password must be different from the current one.');
  if(/rate limit/i.test(c+m) || e.status===429) return L('Muitas tentativas. Espere alguns minutos e tente de novo.','Too many attempts. Wait a few minutes and try again.');
  return m || L('Algo deu errado. Tente de novo.','Something went wrong. Try again.');
}
/* ── páginas da conta ──
   Cada passo tem endereço próprio (#/entrar, #/criar-conta, #/recuperar-senha, #/nova-senha):
   o botão Voltar do navegador funciona e o link pode ser aberto direto. */
const ROTA_CONTA = { 'entrar':'entrar', 'criar-conta':'criar', 'recuperar-senha':'esqueci', 'nova-senha':'novaSenha',
  'alterar-senha':'trocar' };
const HASH_CONTA = { entrar:'#/entrar', criar:'#/criar-conta', esqueci:'#/recuperar-senha', novaSenha:'#/nova-senha',
  trocar:'#/alterar-senha' };
let contaEmailMemo = '';   // o e-mail digitado vai junto de uma página da conta para a outra
let contaInfo = null;      // {modo:'confirme'|'enviado', email, rota}: aviso mostrado no lugar do formulário
const rotaAtual = () => (location.hash || '').replace(/^#\//, '').split('/')[0];
/* Modo da página para a rota, ou null se a rota não é da conta (ou não faz sentido agora). */
function modoConta(rota){
  if(!contaAtiva()) return null;
  const m = ROTA_CONTA[rota];
  if(!m) return null;
  if((m === 'novaSenha' || m === 'trocar') && !logado()) return 'entrar';
  if((m === 'entrar' || m === 'criar') && logado()) return null;   // já conectado: vai para o painel
  return m;
}
const naPaginaConta = () => !!modoConta(rotaAtual());
function abrirConta(modo = 'entrar', email){
  if(email !== undefined) contaEmailMemo = email;
  contaInfo = null;
  const h = HASH_CONTA[modo];
  if(location.hash === h) route(); else location.hash = h;
}
/* Depois de entrar, criar conta ou trocar a senha. */
function sairDaPaginaConta(destino = '#/painel'){
  contaInfo = null; buildChrome();
  if(location.hash === destino) route(); else location.hash = destino;
  executarIntencao();
}

/* ── conta obrigatória para quem começa agora ──
   Começar o desafio (ou importar) num navegador sem desafios exige conta. Quem já tem
   desafios neste navegador continua usando sem conta. A intenção fica guardada para seguir
   depois do login, inclusive quando ele termina pelo link de confirmação do e-mail. */
const INTENCAO = 'c52.depois';
function intencao(){
  try{ const i = JSON.parse(localStorage.getItem(INTENCAO));
    return i && Date.now() - i.t < 864e5 ? i.acao : ''; }   // vale por 1 dia
  catch(e){ return ''; }
}
function exigirConta(acao){
  if(!contaAtiva() || logado() || Object.keys(DB.challenges).length) return false;
  try{ localStorage.setItem(INTENCAO, JSON.stringify({ acao, t: Date.now() })); }catch(e){}
  abrirConta('criar');
  return true;
}
function executarIntencao(){
  const acao = intencao();
  try{ localStorage.removeItem(INTENCAO); }catch(e){}
  // a conta pode já ter desafios: aí não há o que começar
  if(acao === 'comecar' && !S) setTimeout(openOnboard, 350);
  if(acao === 'importar' && !S) setTimeout(()=>toast(L('Conta pronta','Account ready'),
    L('Agora clique em Importar progresso para trazer seu arquivo.','Now click Import progress to bring in your file.'), 'upload'), 350);
}
function viewConta(modo){
  return `<section class="conta-pg rv">
    <a class="btn btn--ghost conta-pg__voltar" href="${modo==='trocar' ? '#/ajustes' : '#/painel'}">${ic('left',18)} ${L('Voltar','Back')}</a>
    <div class="card conta-pg__card">
      <div class="card__body">
        <h1 class="h-sm conta-pg__titulo" id="contaTitle"></h1>
        <p class="t-sm caption conta-pg__sub" id="contaSub"></p>
        <div id="contaBody"></div>
      </div>
    </div>
  </section>`;
}
function bindConta(modo){
  const rota = rotaAtual();
  if(contaInfo && contaInfo.rota === rota) contaModo = contaInfo.modo;
  else { contaInfo = null; contaModo = modo; }
  pintarConta(contaInfo ? contaInfo.email : contaEmailMemo);
  document.title = $('#contaTitle').textContent + ' · Challenge 52';
  const foco = $('#contaBody .conta__ok-link') || $('#contaAtual') || (contaModo === 'novaSenha' ? $('#contaSenha')
    : ($('#contaEmail') && $('#contaEmail').value ? $('#contaSenha') : $('#contaEmail')));
  foco && foco.focus({ preventScroll: true });
}
function mostrarAviso(modo, email){
  contaInfo = { modo, email, rota: rotaAtual() };
  contaModo = modo; pintarConta(email);
  $('#contaBody .conta__ok-link')?.focus();
}
function pintarConta(email = ''){
  const m = contaModo;
  const TIT = {
    entrar:    [L('Entrar','Sign in'), intencao()
                  ? L('Entre na sua conta para começar o desafio','Sign in to your account to start the challenge')
                  : L('Para sincronizar seus desafios entre aparelhos','To sync your challenges across devices')],
    criar:     [L('Criar conta','Create account'), intencao()
                  ? L('Para começar o desafio, crie sua conta. Seu progresso fica salvo na nuvem e sincroniza entre aparelhos.',
                      'To start the challenge, create your account. Your progress is saved in the cloud and syncs across devices.')
                  : L('Seus desafios ficam salvos na nuvem e sincronizam entre aparelhos','Your challenges are saved in the cloud and sync across devices')],
    esqueci:   [L('Recuperar senha','Reset password'), L('Enviamos um link para criar uma senha nova','We’ll send a link to create a new password')],
    novaSenha: [L('Nova senha','New password'), L('Escolha a senha que vai usar daqui em diante','Choose the password you’ll use from now on')],
    trocar:    [L('Alterar senha','Change password'), L('Confirme a senha atual e escolha uma nova','Confirm your current password and choose a new one')],
    confirme:  [L('Confirme seu e-mail','Confirm your email'), ''],
    enviado:   [L('Confira seu e-mail','Check your email'), ''],
  }[m];
  $('#contaTitle').textContent = TIT[0];
  $('#contaSub').textContent = TIT[1];
  $('#contaSub').hidden = !TIT[1];
  document.title = TIT[0] + ' · Challenge 52';
  const body = $('#contaBody');

  if(m==='confirme' || m==='enviado'){
    body.innerHTML = `<div class="conta__aviso">${ic('mail',28)}
      <p class="m-0">${m==='confirme'
        ? L(`Enviamos um link de confirmação para <strong>${esc(email)}</strong>. Abra o link neste aparelho para ativar a conta.`,
            `We sent a confirmation link to <strong>${esc(email)}</strong>. Open it on this device to activate your account.`)
        : L(`Se existir uma conta com <strong>${esc(email)}</strong>, enviamos um link para criar uma senha nova.`,
            `If an account exists for <strong>${esc(email)}</strong>, we sent a link to create a new password.`)}</p>
      <p class="t-sm caption m-0">${L('Não chegou? Veja a caixa de spam. O link vale por 1 hora.','Didn’t arrive? Check your spam folder. The link is valid for 1 hour.')}</p>
    </div>
    <div class="actions conta__acoes">
      ${m==='confirme'?`<button class="btn btn--neutral" id="contaReenviar">${L('Reenviar link','Resend link')}</button>`:''}
      ${m==='enviado'?`<a class="btn btn--neutral" href="#/entrar">${L('Voltar para entrar','Back to sign in')}</a>`:''}
      <a class="btn conta__ok-link" href="#/painel">${L('Entendi','Got it')}</a>
    </div>`;
    const r = $('#contaReenviar');
    r && r.addEventListener('click', async()=>{
      r.disabled = true;
      try{ await reenviarConfirmacao(email); toast(L('Link reenviado','Link resent'), email, 'mail'); }
      catch(e){ toast(L('Não foi possível reenviar','Could not resend'), msgErro(e), 'mail'); }
      setTimeout(()=>{ r.disabled = false; }, 30000);   // o Supabase limita envios por e-mail
    });
    return;
  }

  const pedeEmail = m !== 'novaSenha' && m !== 'trocar', pedeSenha = m !== 'esqueci';
  const senhaNova = m==='criar' || m==='novaSenha' || m==='trocar';
  const BOTAO = { entrar:L('Entrar','Sign in'), criar:L('Criar conta','Create account'),
    esqueci:L('Enviar link','Send link'), novaSenha:L('Salvar senha','Save password'),
    trocar:L('Alterar senha','Change password') }[m];
  const verBtn = id => `<button type="button" class="iconbtn senha__ver" data-para="${id}" aria-pressed="false"
          aria-label="${L('Mostrar senha','Show password')}">${ic('olho',20)}</button>`;
  body.innerHTML = `<form id="contaForm" class="conta__form" novalidate>
    ${!pedeEmail && sessao ? `<input type="email" autocomplete="username" value="${esc(sessao.user.email||'')}" hidden>` : ''}
    ${m==='trocar'?`<div class="field">
      <label for="contaAtual">${L('Senha atual','Current password')}</label>
      <div class="senha">
        <input class="input" id="contaAtual" type="password" required autocomplete="current-password">
        ${verBtn('contaAtual')}
      </div>
    </div>`:''}
    ${pedeEmail?`<div class="field">
      <label for="contaEmail">${L('E-mail','Email')}</label>
      <input class="input" id="contaEmail" type="email" autocomplete="email" inputmode="email"
        autocapitalize="none" spellcheck="false" required value="${esc(email)}">
    </div>`:''}
    ${pedeSenha?`<div class="field">
      <label for="contaSenha">${senhaNova?L('Senha nova','New password'):L('Senha','Password')}</label>
      <div class="senha">
        <input class="input" id="contaSenha" type="password" required
          autocomplete="${senhaNova?'new-password':'current-password'}" ${senhaNova?'minlength="8" aria-describedby="contaSenhaDica"':''}>
        ${verBtn('contaSenha')}
      </div>
      ${senhaNova?`<span class="hint" id="contaSenhaDica">${L('Pelo menos 8 caracteres.','At least 8 characters.')}</span>`:''}
    </div>`:''}
    <p class="conta__erro" id="contaErro" role="alert"></p>
    <button class="btn btn--lg conta__ok" type="submit">${BOTAO}</button>
    <p class="conta__links t-sm">
      ${m==='entrar'?`<a class="linkbtn" href="#/recuperar-senha" data-modo>${L('Esqueci a senha','Forgot password')}</a>
        <span>${L('Não tem conta?','No account?')} <a class="linkbtn" href="#/criar-conta" data-modo>${L('Criar conta','Create account')}</a></span>`:''}
      ${m==='criar'?`<span>${L('Já tem conta?','Already have an account?')} <a class="linkbtn" href="#/entrar" data-modo>${L('Entrar','Sign in')}</a></span>`:''}
      ${m==='esqueci'?`<a class="linkbtn" href="#/entrar" data-modo>${L('Voltar para entrar','Back to sign in')}</a>`:''}
    </p>
  </form>`;

  // o link navega sozinho; aqui só guarda o e-mail para a próxima página
  $$('[data-modo]', body).forEach(b=>b.addEventListener('click', ()=>{
    if($('#contaEmail')) contaEmailMemo = $('#contaEmail').value.trim();
  }));
  $$('.senha__ver', body).forEach(ver=>ver.addEventListener('click', ()=>{
    const senha = document.getElementById(ver.dataset.para);
    const mostra = senha.type === 'password';
    senha.type = mostra ? 'text' : 'password';
    ver.setAttribute('aria-pressed', String(mostra));
    ver.setAttribute('aria-label', mostra ? L('Ocultar senha','Hide password') : L('Mostrar senha','Show password'));
    ver.innerHTML = ic(mostra ? 'olhoOff' : 'olho', 20);
  }));

  const form = $('#contaForm'), erro = $('#contaErro'), ok = $('.conta__ok', form);
  const falha = (txt, campo) => {
    erro.textContent = txt;
    $$('.input', form).forEach(i=>i.removeAttribute('aria-invalid'));
    if(campo){ campo.setAttribute('aria-invalid','true'); campo.focus(); }
  };
  form.addEventListener('submit', async ev=>{
    ev.preventDefault();
    const em = $('#contaEmail'), se = $('#contaSenha'), at = $('#contaAtual');
    const vEmail = em ? em.value.trim() : '', vSenha = se ? se.value : '', vAtual = at ? at.value : '';
    if(em && !EMAIL_RE.test(vEmail)) return falha(L('Digite um e-mail válido, como nome@exemplo.com.','Enter a valid email, like name@example.com.'), em);
    if(at && !vAtual) return falha(L('Digite a senha atual.','Enter your current password.'), at);
    if(se && !vSenha) return falha(L('Digite a senha.','Enter your password.'), se);
    if(se && senhaNova && vSenha.length < 8) return falha(L('A senha precisa de pelo menos 8 caracteres.','The password needs at least 8 characters.'), se);
    if(at && vSenha === vAtual) return falha(L('A nova senha precisa ser diferente da atual.','The new password must be different from the current one.'), se);
    falha('');
    const rotulo = ok.textContent;
    ok.disabled = true; ok.textContent = L('Aguarde…','Please wait…');
    try{
      if(m==='entrar'){
        await entrar(vEmail, vSenha);
        contaEmailMemo = '';
        toast(L('Conectado','Signed in'), vEmail, 'nuvemOk'); sairDaPaginaConta();
      } else if(m==='criar'){
        const r = await criarConta(vEmail, vSenha);
        if(r==='entrou'){ contaEmailMemo=''; toast(L('Conta criada','Account created'), vEmail, 'nuvemOk'); sairDaPaginaConta(); }
        else mostrarAviso('confirme', vEmail);
      } else if(m==='esqueci'){
        await pedirNovaSenha(vEmail);
        mostrarAviso('enviado', vEmail);
      } else if(m==='trocar'){
        try{ await confirmarSenhaAtual(vAtual); }
        catch(e){
          ok.disabled = false; ok.textContent = rotulo;
          if(e.rede) return falha(msgErro(e));
          return falha(L('Senha atual incorreta.','Incorrect current password.'), at);
        }
        await definirSenha(vSenha);
        sairDaPaginaConta('#/ajustes');
        toast(L('Senha alterada','Password changed'), L('Use a senha nova da próxima vez que entrar.','Use the new password next time you sign in.'), 'conta');
      } else if(m==='novaSenha'){
        await definirSenha(vSenha);
        sairDaPaginaConta();
        toast(L('Senha alterada','Password changed'), L('Use a senha nova da próxima vez que entrar.','Use the new password next time you sign in.'), 'conta');
      }
    }catch(e){
      ok.disabled = false; ok.textContent = rotulo;
      falha(msgErro(e), m==='entrar' ? se : null);
    }
  });
}

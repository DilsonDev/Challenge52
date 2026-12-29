// Testes da lógica do Challenge 52 — sem navegador e sem dependências.
// Rodar a partir da pasta challenge52:   node --test tests/
//
// Carrega data.js e app.js num contexto `vm` com um DOM falso que aceita qualquer leitura ou
// chamada. Assim o app inicializa como no navegador, e as funções de lógica (metas, XP,
// patente, sequência, normalização do estado) ficam acessíveis pelo escopo global do contexto.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = f => readFileSync(join(RAIZ, f), 'utf8');

/* ── DOM falso ── */
function elementoFalso() {
  const alvo = function () { return proxy; };
  const proxy = new Proxy(alvo, {
    get(_, k) {
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'then') return undefined;                 // não é uma Promise
      if (k === 'style') return {};
      if (k === 'dataset') return {};
      if (k === 'classList') return { add() {}, remove() {}, toggle() {}, contains: () => false };
      if (k === 'querySelectorAll') return () => [];
      if (k === 'children' || k === 'childNodes') return [];
      if (k === 'isConnected') return false;
      return proxy;
    },
    set: () => true,
    apply: () => proxy,
  });
  return proxy;
}

function criarApp(inicial = {}, { supabase, fetch } = {}) {
  const armazenamento = new Map(Object.entries(inicial));
  const localStorage = {
    getItem: k => (armazenamento.has(k) ? armazenamento.get(k) : null),
    setItem: (k, v) => { armazenamento.set(k, String(v)); },
    removeItem: k => { armazenamento.delete(k); },
    clear: () => armazenamento.clear(),
  };
  const ctx = {
    console, Intl, Date, Math, JSON, Promise, Event: class { constructor(t) { this.type = t; } },
    DOMException: class extends Error {},
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0,
    localStorage, location: { hash: '' }, history: { replaceState() {} },
    navigator: { userAgent: 'node' },
    innerWidth: 1024, innerHeight: 768,
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    scrollTo() {}, scrollY: 0, scrollX: 0, devicePixelRatio: 1,
  };
  ctx.document = {
    querySelector: () => elementoFalso(),
    querySelectorAll: () => [],
    getElementById: () => elementoFalso(),
    createElement: () => elementoFalso(),
    addEventListener() {},
    documentElement: elementoFalso(),
    body: elementoFalso(),
    hidden: false,
  };
  ctx.window = ctx;
  if (supabase) ctx.C52_SUPABASE = supabase;
  if (fetch) ctx.fetch = fetch;
  vm.createContext(ctx);
  vm.runInContext(ler('data.js'), ctx, { filename: 'data.js' });
  vm.runInContext(ler('data-en.js'), ctx, { filename: 'data-en.js' });
  vm.runInContext(ler('conta.js'), ctx, { filename: 'conta.js' });
  vm.runInContext(ler('app.js'), ctx, { filename: 'app.js' });
  // `const`/`let` do app ficam no escopo global do contexto, acessível por outro script nele
  const js = codigo => vm.runInContext(codigo, ctx);
  return { ctx, js, armazenamento };
}

/* Abre um desafio novo e limpo no nível indicado. */
function comDesafio(js, nivel = 'STANDARD', inicio = '') {
  js(`DB = emptyDB(); syncS();
      createChallenge({ name: 'Teste', level: '${nivel}', startDate: '${inicio}' }); syncS();`);
}
/* Bate a meta de todas as semanas da lista. */
const completar = (js, semanas) =>
  js(`${JSON.stringify(semanas)}.forEach(n => week(n).ex.forEach((e, i) => { S.counts[n+':'+i] = target(week(n), i); }));`);

/* ═══════════════ dados ═══════════════ */

test('dados: 52 semanas, 12 meses, metas nos 4 níveis', () => {
  const { js } = criarApp();
  assert.equal(js('WEEKS.length'), 52);
  assert.equal(js('MONTHS.length'), 12);
  assert.deepEqual([...js('WEEKS.map(w => w.n)')], Array.from({ length: 52 }, (_, i) => i + 1));
  js('WEEKS').forEach(w => {
    assert.ok(w.month >= 1 && w.month <= 12, `semana ${w.n}: mês ${w.month}`);
    assert.ok(w.ex.length > 0, `semana ${w.n} sem exercício`);
    w.ex.forEach(e => assert.equal(e.t.length, 4, `semana ${w.n}, ${e.name}: metas`));
  });
});

test('dados: totais do ano batem com o PDF (5.671 / 2.871 / 1.456 / 677)', () => {
  const { js } = criarApp();
  assert.deepEqual([...js('LEVEL_TOTALS')], [5671, 2871, 1456, 677]);
});

test('dados: cada página de prompt existe, com miniatura', () => {
  const { js } = criarApp();
  const imgs = js('WEEKS.flatMap(w => w.imgs)');
  assert.equal(imgs.length, 131);
  imgs.forEach(f => {
    assert.ok(existsSync(join(RAIZ, 'prompts', f)), `falta prompts/${f}`);
    assert.ok(existsSync(join(RAIZ, 'prompts', 'thumbs', f)), `falta prompts/thumbs/${f}`);
    assert.ok(existsSync(join(RAIZ, 'prompts', 'thumbs640', f)), `falta prompts/thumbs640/${f}`);
  });
});

/* ═══════════════ XP e patente ═══════════════ */

test('patente: 13 degraus e cada mês concluído sobe exatamente um', () => {
  const { js } = criarApp();
  comDesafio(js);
  assert.equal(js('RANKS.length'), 13);
  assert.equal(js('rankLadder().length'), 13);
  assert.equal(js('rank().i'), 0);
  for (let m = 1; m <= 12; m++) {
    completar(js, js(`WEEKS.filter(w => w.month === ${m}).map(w => w.n)`));
    assert.equal(js('rank().i'), m, `após o mês ${m}`);
  }
  assert.equal(js('rank().name'), 'Ilustrador C52');
  assert.equal(js('rank().next'), null);
  assert.equal(js('xp()'), js('rank().max'));
});

test('XP: o excedente da meta não conta', () => {
  const { js } = criarApp();
  comDesafio(js);
  js(`S.counts['1:0'] = target(week(1), 0)`);
  const naMeta = js('xp()');
  js(`S.counts['1:0'] = target(week(1), 0) * 3`);
  assert.equal(js('xp()'), naMeta);
});

/* ═══════════════ sequência e datas ═══════════════ */

test('sequência: conta dias seguidos até hoje, ou até ontem', () => {
  const { js } = criarApp();
  comDesafio(js);
  const dia = n => js(`(() => { const d = new Date(); d.setDate(d.getDate() - ${n}); return iso(d); })()`);

  js(`S.log = { '${dia(0)}': 3, '${dia(1)}': 1, '${dia(2)}': 5 }`);
  assert.deepEqual({ ...js('streak()') }, { cur: 3, best: 3 });

  // hoje ainda sem registro: a sequência de ontem continua valendo
  js(`S.log = { '${dia(1)}': 1, '${dia(2)}': 1 }`);
  assert.equal(js('streak().cur'), 2);

  // buraco de um dia quebra a sequência atual, mas a melhor fica
  js(`S.log = { '${dia(0)}': 1, '${dia(2)}': 1, '${dia(3)}': 1, '${dia(4)}': 1 }`);
  assert.deepEqual({ ...js('streak()') }, { cur: 1, best: 3 });

  // dia com zero não conta
  js(`S.log = { '${dia(0)}': 0 }`);
  assert.equal(js('streak().cur'), 0);
});

test('cronograma: semana N começa 7×(N−1) dias após o início', () => {
  const { js } = criarApp();
  comDesafio(js, 'STANDARD', '2026-01-05');
  assert.equal(js('iso(weekDates(1).a)'), '2026-01-05');
  assert.equal(js('iso(weekDates(2).a)'), '2026-01-12');
  assert.equal(js('iso(weekDates(52).b)'), '2027-01-03');
  comDesafio(js);
  assert.equal(js('weekDates(1)'), null);
});

/* ═══════════════ registro ═══════════════ */

test('registro: limite de 3× a meta, nunca negativo, log do dia acompanha', () => {
  const { js } = criarApp();
  comDesafio(js);
  const t = js('target(week(1), 0)');
  assert.equal(js('bump(1, 0, 5)'), 5);
  assert.equal(js('bump(1, 0, -9)'), -5);
  assert.equal(js(`S.counts['1:0']`), 0);
  assert.equal(js('S.log[today()]'), undefined, 'dia zerado sai do log');
  assert.equal(js(`bump(1, 0, ${t * 10})`), t * 3);
  assert.equal(js('bump(1, 0, 1)'), 0, 'no limite não registra');
  assert.equal(js('S.log[today()]'), t * 3);
});

test('desfazer: devolve somando ao atual, sem passar do limite', () => {
  const { js } = criarApp();
  comDesafio(js);
  const t = js('target(week(1), 0)');
  js(`S.counts['1:0'] = 2; devolver(S, '1:0', 5)`);
  assert.equal(js(`S.counts['1:0']`), 7);
  js(`S.counts['1:0'] = ${t * 3 - 1}; devolver(S, '1:0', 5)`);
  assert.equal(js(`S.counts['1:0']`), t * 3, 'o que é novo respeita o limite');
});

test('desfazer: o que foi removido volta inteiro, mesmo acima do limite', () => {
  const { js } = criarApp();
  comDesafio(js);
  const t = js('target(week(1), 0)');
  js(`delete S.counts['1:0']; devolver(S, '1:0', ${t * 5})`);
  assert.equal(js(`S.counts['1:0']`), t * 5);
});

test('desfazer: recusa quando o desafio foi apagado ou substituído', () => {
  const { js } = criarApp();
  comDesafio(js);
  js(`globalThis.__velho = S; DB = normDB({ v: 2, challenges: { x: { name: 'Outro' } }, active: 'x' }); syncS()`);
  assert.equal(js('podeDesfazer(__velho)'), false);
  assert.equal(js('podeDesfazer(S)'), true);
});

test('registro: contagem acima do limite (nível trocado) não é cortada por um clique', () => {
  const { js } = criarApp();
  comDesafio(js, 'HARDCORE');
  js(`S.counts['1:0'] = 400; S.log[today()] = 400; S.level = 'LIGHT'`);
  assert.ok(js('target(week(1), 0) * 3') < 400);
  assert.equal(js('bump(1, 0, 1)'), 0, '+1 no limite não registra nem corta');
  assert.equal(js(`S.counts['1:0']`), 400);
  assert.equal(js('bump(1, 0, -1)'), -1, 'remover tira só 1');
  assert.equal(js(`S.counts['1:0']`), 399);
  assert.equal(js('S.log[today()]'), 399);
});

test('conquistas: as ganhas hoje saem se a correção desfaz a condição; as antigas ficam', () => {
  const { js } = criarApp();
  comDesafio(js);
  const t = js('target(week(1), 1)');
  js(`bump(1, 1, ${t * 3})`);                         // engano: digita demais
  assert.ok(js('S.badges.primeiro') && js('S.badges.maratona'), 'liberou primeiro traço e maratona');
  js(`bump(1, 1, ${-(t * 3 - 1)})`);                   // corrige para 1
  assert.equal(js('S.badges.maratona'), undefined, 'maratona de engano sai');
  assert.ok(js('S.badges.primeiro'), 'o que ainda vale fica');
  js(`S.badges.cem = '2020-01-01'; revisarConquistas()`);
  assert.equal(js('S.badges.cem'), '2020-01-01', 'conquista de outro dia não é revista');
});

test('troca de nível: calcula o impacto sem alterar o desafio', () => {
  const { js } = criarApp();
  comDesafio(js, 'LIGHT');
  completar(js, [1, 2, 3]);
  const imp = js(`impactoNivel('HARDCORE')`);
  assert.equal(imp.perdeSemanas, 3);
  assert.equal(js('S.level'), 'LIGHT', 'simular não pode trocar o nível');
  js(`S.level = 'HARDCORE'`);
  assert.equal(js(`impactoNivel('LIGHT').ganhaSemanas`), 3);
});

test('withChallenge: restaura o desafio ativo mesmo com erro', () => {
  const { js } = criarApp();
  comDesafio(js);
  js(`globalThis.__antes = S`);
  assert.throws(() => js(`withChallenge(newChallenge('Outro'), () => { throw new Error('x'); })`));
  assert.equal(js('S === __antes'), true);
});

/* ═══════════════ estado salvo ═══════════════ */

test('normDB: estado válido passa intacto', () => {
  const { js } = criarApp();
  comDesafio(js, 'HEAVY', '2026-02-02');
  js(`S.counts = { '1:0': 12, '2:1': 3 }; S.log = { '2026-02-02': 15 };
      S.notes = { 1: 'linhas leves' }; S.badges = { first: '2026-02-02' }`);
  const antes = js('JSON.stringify(DB)');
  assert.equal(js('JSON.stringify(normDB(JSON.parse(JSON.stringify(DB))))'), antes);
});

test('normDB: estado corrompido vira estado usável', () => {
  const { js } = criarApp();
  for (const ruim of ['null', '[]', '"texto"', '{ "challenges": null }', '{ "challenges": [] }']) {
    const db = js(`normDB(${ruim})`);
    assert.equal(db.v, 2, ruim);
    assert.equal(typeof db.challenges, 'object', ruim);
  }
  const db = js(`normDB({ v: 2, active: 'fantasma', challenges: { a: {
      id: 'a', name: 'A', level: 'INEXISTENTE',
      counts: { '1:0': '12abc', '1:0x': 4, '99:0': 3, '1:99': 3, '2:0': -4, '3:0': 2.7, '4:0': '7' },
      log: { 'ontem': 3, '2026-01-01': 'x' }, notes: { 1: 'ok', 2: { mau: 1 } }, badges: { b: 5 } } } })`);
  const c = db.challenges.a;
  assert.equal(db.active, '', 'active inexistente é descartado');
  assert.equal(c.level, 'STANDARD');
  assert.deepEqual({ ...c.counts }, { '3:0': 2, '4:0': 7 });
  assert.deepEqual(Object.keys(c.log), []);
  assert.deepEqual({ ...c.notes }, { 1: 'ok' });
  assert.deepEqual({ ...c.badges }, {});
});

test('importação: arquivo antigo vira desafio novo; formato estranho é recusado', async () => {
  const { js } = criarApp();
  comDesafio(js);
  const idAtual = js('S.id');
  await js(`importarObjeto({ id: '${idAtual}', level: 'LIGHT', counts: { '1:0': 3 } }, () => true)`);
  assert.equal(js('challengeList().length'), 2, 'não pode sobrescrever o desafio existente');
  await assert.rejects(() => js(`importarObjeto({ foo: 1 }, () => true)`));
});

/* ═══════════════ segurança e robustez dos dados ═══════════════ */

test('id de desafio: aspas e símbolos não entram no HTML; vira id novo e seguro', () => {
  const { js } = criarApp();
  const db = js(`normDB({ v: 2, active: 'x" onmouseover="alert(1)', challenges: {
      'x" onmouseover="alert(1)': { id: 'x" onmouseover="alert(1)', name: 'A' } } })`);
  const ids = Object.keys(db.challenges);
  assert.equal(ids.length, 1);
  assert.match(ids[0], /^[\w-]{1,40}$/);
  assert.equal(db.active, ids[0], 'o active acompanha o id trocado');
});

test('active com nome de propriedade do protótipo não derruba o app', () => {
  const salvo = JSON.stringify({ v: 2, active: 'toString', challenges: { a: { id: 'a', name: 'A' } } });
  const { js } = criarApp({ 'c52.db.v2': salvo });
  assert.equal(js('DB.active'), '');
  assert.equal(js('S'), null);
  assert.equal(js(`temDesafio(DB, 'constructor')`), false);
  assert.equal(js(`temDesafio(DB, 'a')`), true);
});

test('ids duplicados: os dois desafios sobrevivem', () => {
  const { js } = criarApp();
  const db = js(`normDB({ v: 2, active: 'b', challenges: {
      a: { id: 'x', name: 'A', counts: { '1:0': 5 } },
      b: { id: 'x', name: 'B' } } })`);
  const nomes = Object.values(db.challenges).map(c => c.name).sort();
  assert.deepEqual(nomes, ['A', 'B']);
  assert.equal(db.challenges[db.active].name, 'B', 'o active "b" (chave) segue o desafio B, com id novo');
});

test('importação: arquivo sem nenhum desafio válido é recusado e não apaga nada', async () => {
  const { js } = criarApp();
  comDesafio(js);
  for (const ruim of ['{ challenges: {} }', '{ challenges: { a: 5 } }', '{ challenges: [] }']) {
    await assert.rejects(() => js(`importarObjeto(${ruim}, () => true)`), ruim);
    assert.equal(js('challengeList().length'), 1, ruim);
  }
});

test('carregamento: JSON corrompido é guardado e o formato antigo não volta no lugar', () => {
  const v1 = JSON.stringify({ level: 'LIGHT', counts: { '1:0': 9 } });
  const { js, armazenamento } = criarApp({ 'c52.db.v2': '{quebrado', 'c52.state.v1': v1 });
  assert.equal(js('challengeList().length'), 0, 'não ressuscita o v1');
  assert.equal(armazenamento.get('c52.db.v2.corrupt'), '{quebrado', 'cópia do texto bruto');
});

test('migração v1: notas sem contagens migram, e o som desligado continua desligado', () => {
  const v1 = JSON.stringify({ level: 'HEAVY', notes: { 3: 'luz de cima' }, sound: false, keys: false });
  const { js } = criarApp({ 'c52.state.v1': v1 });
  assert.equal(js('challengeList().length'), 1);
  assert.equal(js('S.notes[3]'), 'luz de cima');
  assert.equal(js('S.level'), 'HEAVY');
  assert.equal(js('DB.sound'), false);
  assert.equal(js('DB.keys'), false);
});

test('nome só com espaços vira o nome padrão', () => {
  const { js } = criarApp();
  js(`DB = emptyDB(); syncS(); createChallenge({ name: '   ', level: 'STANDARD', startDate: '' })`);
  assert.equal(js('S.name'), 'Challenge 52');
});

/* ═══════════════ cronômetro ═══════════════ */

test('cronômetro: o +1 cai no exercício fixado no Iniciar, não na tela aberta', () => {
  const { js } = criarApp();
  comDesafio(js);
  js(`timerCtx = { week: 22 }; tAlvo = { dono: S, wn: 20, i: 0 }; concluirVoltas(1)`);
  assert.equal(js(`S.counts['20:0']`), 1);
  assert.equal(js(`S.counts['22:0']`), undefined);
  assert.equal(js('S.timerUses'), 1);
});

test('cronômetro: alvo inexistente não lança erro nem registra', () => {
  const { js } = criarApp();
  comDesafio(js);
  js(`tAlvo = { dono: S, wn: 3, i: 7 }`);
  assert.doesNotThrow(() => js('concluirVoltas(1)'));
  assert.equal(js('tAlvo'), null, 'alvo inválido é descartado');
  assert.deepEqual({ ...js('S.counts') }, {});
});

test('cronômetro: desafio apagado durante a contagem não recebe registro', () => {
  const { js } = criarApp();
  comDesafio(js);
  js(`globalThis.__velho = S; tAlvo = { dono: S, wn: 1, i: 0 }; deleteChallenge(S.id); concluirVoltas(1)`);
  assert.equal(js(`__velho.counts['1:0']`), undefined);
});

test('cronômetro: o tempo vem do relógio — 25 min continuam certos com a aba parada', () => {
  const { js } = criarApp();
  js(`tFim = Date.now() + 25 * 60e3`);
  assert.equal(js('restanteTimer()'), 1500);
  js(`tFim = Date.now() - 5000`);
  assert.equal(js('restanteTimer()'), 0, 'atrasado não fica negativo');
});

/* ═══════════════ datas e textos ═══════════════ */

test('cronograma: a semana vira à meia-noite e os dias restantes contam hoje', () => {
  const { js } = criarApp();
  const dia = n => js(`iso(new Date(Date.now() + (${n}) * 864e5))`);
  comDesafio(js, 'STANDARD', dia(0));
  assert.equal(js('weekDates(1).active'), true, 'começa hoje: ativa desde já');
  assert.equal(js('weekDates(1).diasRest'), 7);
  comDesafio(js, 'STANDARD', dia(-1));
  assert.equal(js('weekDates(1).diasRest'), 6, '2º dia: faltam 6 contando hoje');
  comDesafio(js, 'STANDARD', dia(-7));
  assert.equal(js('weekDates(1).active'), false, 'no 8º dia a semana 1 já acabou');
  assert.equal(js('weekDates(2).active'), true);
});

test('texto do exercício: depois da meta mostra o extra, nunca "Faltam" negativo', () => {
  const { js } = criarApp();
  assert.equal(js('exHint(40, 50)'), 'Faltam 10');
  assert.equal(js('exHint(50, 50)'), 'Meta batida');
  assert.equal(js('exHint(60, 50)'), 'Meta batida · +10 extra');
});

/* ═══════════════ CSS ═══════════════ */

test('idioma: inglês traduz rótulos e conteúdo; a escolha sobrevive à normalização', () => {
  const { js } = criarApp();
  comDesafio(js);
  assert.equal(js('lang()'), 'pt');                        // sem navigator.language: português
  assert.equal(js('exHint(40, 50)'), 'Faltam 10');
  js(`DB.lang = 'en'`);
  assert.equal(js('exHint(40, 50)'), '10 to go');
  assert.equal(js('exHint(60, 50)'), 'Goal met · +10 extra');
  assert.equal(js('rank().name'), 'Scribbler');
  assert.equal(js('wTitle(week(1))'), 'Boxes and cylinders');   // título corrigido em data-en.js
  assert.equal(js('exName(week(1).ex[0])'), 'Boxes');
  assert.ok(js('wDesc(week(1))').startsWith('Drawing'), 'descrição da semana em inglês');
  assert.equal(js(`normDB({ lang:'en', challenges:{} }).lang`), 'en');
  assert.equal(js(`normDB({ lang:'fr', challenges:{} }).lang`), '');
  // toda semana e todo mês têm descrição em inglês
  assert.equal(js('WEEKS.filter(w=>!EN.weeks[w.n]).length'), 0);
  assert.equal(js('MONTHS.filter(m=>!EN.months[m.n]).length'), 0);
});

/* ═══════════════ conta e sincronização ═══════════════ */

test('sincronização: só o desafio alterado ganha carimbo novo', () => {
  const { js } = criarApp();
  comDesafio(js);
  js(`createChallenge({ name: 'Outro', level: 'LIGHT' })`);
  const [a, b] = js('challengeList().map(c => c.id)');
  js(`DB.challenges['${a}'].upd = 1; DB.challenges['${b}'].upd = 1; lembrarSalvo();`);
  js(`DB.challenges['${b}'].counts['1:0'] = 5; save();`);
  assert.equal(js(`DB.challenges['${a}'].upd`), 1);
  assert.ok(js(`DB.challenges['${b}'].upd`) > 1);
});

test('sincronização: a versão mais recente de cada desafio vence; apagado não volta', () => {
  const { js } = criarApp();
  const c = (id, upd, n) => ({ id, name: id, level: 'STANDARD', counts: { '1:0': n }, upd });
  const local  = { v: 2, active: 'a', theme: 'dark', challenges: { a: c('a', 100, 1), b: c('b', 300, 3), d: c('d', 50, 9) }, apagados: {} };
  const remoto = { v: 2, active: 'b', theme: 'light', challenges: { a: c('a', 200, 2), b: c('b', 100, 1), x: c('x', 10, 7), d: c('d', 50, 9) },
                   apagados: { d: 60 } };
  const r = js(`mergeDB(${JSON.stringify(local)}, ${JSON.stringify(remoto)})`);
  assert.equal(r.challenges.a.counts['1:0'], 2, 'a: conta mais recente');
  assert.equal(r.challenges.b.counts['1:0'], 3, 'b: local mais recente');
  assert.equal(r.challenges.x.counts['1:0'], 7, 'x: só na conta, entra');
  assert.equal(r.challenges.d, undefined, 'd: apagado depois da última alteração');
  assert.equal(r.theme, 'dark', 'preferência do aparelho');
  assert.equal(r.active, 'a');
  // desafio alterado DEPOIS de apagado em outro aparelho continua
  const r2 = js(`mergeDB(${JSON.stringify({ ...local, challenges: { d: c('d', 90, 1) } })}, ${JSON.stringify(remoto)})`);
  assert.equal(r2.challenges.d.counts['1:0'], 1);
});

test('sincronização: aparelho novo recebe desafios e preferências da conta', () => {
  const { js } = criarApp();
  const remoto = { v: 2, active: 'a', theme: 'dark', lang: 'en',
    challenges: { a: { id: 'a', name: 'A', level: 'LIGHT', counts: { '1:0': 4 }, upd: 5 } } };
  const r = js(`mergeDB(emptyDB(), ${JSON.stringify(remoto)})`);
  assert.equal(r.active, 'a');
  assert.equal(r.theme, 'dark');
  assert.equal(r.lang, 'en');
});

test('sincronização: baixa, junta e envia para a conta (servidor simulado)', async () => {
  let linha = { dados: { v: 2, active: 'r', challenges: {
    r: { id: 'r', name: 'Do celular', level: 'STANDARD', counts: { '1:0': 12 }, upd: Date.now() + 1000 } } } };
  const chamadas = [];
  const fetch = async (url, op = {}) => {
    chamadas.push(`${op.method || 'GET'} ${url.replace('https://x.supabase.co', '')}`);
    const resp = (status, corpo) => ({ ok: status < 300, status, text: async () => corpo === undefined ? '' : JSON.stringify(corpo) });
    if (url.includes('/auth/v1/token?grant_type=password'))
      return resp(200, { access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'a@b.co' } });
    if (url.includes('/rest/v1/progresso?select')) {
      assert.equal(op.headers.Authorization, 'Bearer t');
      return resp(200, linha ? [linha] : []);
    }
    if (url.endsWith('/rest/v1/progresso') && op.method === 'POST') {
      const b = JSON.parse(op.body); assert.equal(b.user_id, 'u1'); linha = { dados: b.dados }; return resp(201);
    }
    return resp(404, { message: 'rota inesperada ' + url });
  };
  const { js } = criarApp({}, { supabase: { url: 'https://x.supabase.co/', key: 'pk' }, fetch });
  // navegador vazio entra: recebe o desafio da conta sem perguntar nada
  await js(`entrar('a@b.co', 'senha-de-teste')`);
  assert.equal(js('logado()'), true);
  assert.equal(js('S && S.name'), 'Do celular');
  assert.equal(js('sync.estado'), 'ok');
  // registra aqui e sincroniza: a conta recebe o registro
  js(`S.counts['1:1'] = 3; save();`);
  await js('sincronizar()');
  assert.equal(linha.dados.challenges.r.counts['1:1'], 3);
  assert.deepEqual(chamadas.filter(c => c.startsWith('POST /auth')), ['POST /auth/v1/token?grant_type=password']);
});

test('sincronização: sem internet fica pendente e não perde nada', async () => {
  const fetch = async () => { throw new TypeError('Failed to fetch'); };
  const { js } = criarApp({ 'c52.auth': JSON.stringify({ access_token: 't', refresh_token: 'r',
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1', email: 'a@b.co' } }) },
    { supabase: { url: 'https://x.supabase.co', key: 'pk' }, fetch });
  comDesafio(js);
  js(`S.counts['1:0'] = 2; save();`);
  await js('sincronizar()');
  assert.equal(js('sync.estado'), 'pendente');
  assert.equal(js(`S.counts['1:0']`), 2);
  assert.equal(js('logado()'), true, 'sem internet não derruba a sessão');
});

test('conta obrigatória: novo usuário vai para criar conta; quem já tem desafio não', () => {
  const { js } = criarApp({}, { supabase: { url: 'https://x.supabase.co', key: 'pk' }, fetch: async () => { throw new TypeError('x'); } });
  assert.equal(js('exigirConta("comecar")'), true, 'sem conta e sem desafios: exige');
  assert.equal(js('intencao()'), 'comecar');
  comDesafio(js);
  assert.equal(js('exigirConta("comecar")'), false, 'já tem desafio neste navegador');
  const sem = criarApp().js;
  assert.equal(sem('exigirConta("comecar")'), false, 'sem config.js, app continua sem conta');
});

test('alterar senha: confere a senha atual antes de trocar', async () => {
  const chamadas = [];
  const fetch = async (url, op = {}) => {
    const resp = (status, corpo) => ({ ok: status < 300, status, text: async () => corpo === undefined ? '' : JSON.stringify(corpo) });
    chamadas.push(`${op.method || 'GET'} ${url.replace('https://x.supabase.co', '')}`);
    if (url.includes('grant_type=password')) {
      const b = JSON.parse(op.body);
      assert.equal(b.email, 'a@b.co', 'usa o e-mail da sessão');
      return b.password === 'certa-123'
        ? resp(200, { access_token: 't2', refresh_token: 'r2', expires_in: 3600, user: { id: 'u1', email: 'a@b.co' } })
        : resp(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (url.endsWith('/auth/v1/user') && op.method === 'PUT') {
      assert.equal(op.headers.Authorization, 'Bearer t2', 'troca com a sessão renovada');
      return resp(200, { id: 'u1' });
    }
    return resp(404, {});
  };
  const { js } = criarApp({ 'c52.auth': JSON.stringify({ access_token: 't', refresh_token: 'r',
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1', email: 'a@b.co' } }) },
    { supabase: { url: 'https://x.supabase.co', key: 'pk' }, fetch });
  assert.equal(js('modoConta("alterar-senha")'), 'trocar');
  await assert.rejects(js(`confirmarSenhaAtual('errada')`));
  await js(`confirmarSenhaAtual('certa-123').then(() => definirSenha('nova-senha-456'))`);
  assert.ok(chamadas.includes('PUT /auth/v1/user'));
  const sem = criarApp({}, { supabase: { url: 'https://x.supabase.co', key: 'pk' }, fetch }).js;
  assert.equal(sem('modoConta("alterar-senha")'), 'entrar', 'sem login vai para entrar');
});

test('perfil de artista: o desafio só tem as semanas do perfil', () => {
  const { js } = criarApp();
  js(`DB = emptyDB(); createChallenge({ name: 'P', level: 'STANDARD', startDate: '2026-01-05', perfis: ['personagens'] }); syncS();`);
  assert.equal(js('S.perfis.join()'), 'personagens');
  assert.equal(js('TOT()'), 24);
  assert.equal(js('WK()[TOT()-1].n'), 53, 'termina no objetivo final do perfil');
  assert.equal(js('perfilDoFinal(53).id'), 'personagens');
  assert.equal(js('rotuloMes(mesDe(13))'), 'Projeto final');
  assert.equal(js('nowWeek()'), 5, 'a primeira semana do perfil');
  assert.equal(js('naTrilha(1)'), false);
  assert.equal(js('vizinha(26, 1)'), 34, 'a próxima pula para a semana seguinte do perfil');
  // cronograma pela posição no perfil: a semana 7 é a segunda
  assert.equal(js('iso(weekDates(7).a)'), '2026-01-12');
  // patente: um degrau por mês do perfil, e o último é sempre o nome final
  const rk = js('rank()');
  assert.equal(rk.n, js('MES().length') + 1);
  assert.equal(js('rankLadder().length'), rk.n);
  // conquistas presas a meses fora do perfil somem (mês 12, semana 1)
  const ids = js('badgesAtivos().map(b=>b.id).join()').split(',');
  assert.ok(!ids.includes('cor') && !ids.includes('w1') && ids.includes('anatomia'));
  // dois perfis: união sem repetir semanas; "completo" volta às 52
  js(`S.perfis = alternarPerfil(S.perfis, 'criaturas')`);
  assert.equal(js('TOT()'), 30, 'união sem repetir, com os dois objetivos finais');
  // um registro no projeto final conta como qualquer semana
  js(`bump(53, 2, 1)`);
  assert.equal(js('weekRaw(week(53))'), 1);
  // não há mais "completo": tirar o último perfil devolve lista vazia, que o app recusa
  assert.equal(js(`alternarPerfil(['pintura'], 'pintura').length`), 0);
});

test('perfil de artista: desafios antigos e backups ficam com as 52 semanas', () => {
  const { js } = criarApp();
  assert.equal(js(`normChallenge({ name: 'Antigo', level: 'LIGHT' }).perfis.length`), 0);
  assert.equal(js(`normChallenge({ perfis: ['pintura', 'inexistente', 'pintura'] }).perfis.join()`), 'pintura');
});

test('grade de estudos: visitante vê as 52 semanas e as metas dos 4 níveis, sem desafio', () => {
  const { js } = criarApp();
  assert.equal(js('S'), null);
  const grade = js('viewGrade()');
  assert.equal((grade.match(/href="#\/semana\/\d+"/g) || []).length, 52);
  const sem = js('viewSemanaGrade(1)');
  assert.match(sem, /Hardcore[\s\S]*Light/);
  assert.match(sem, /data-img="0"/, 'tem as páginas de material');
  assert.match(js('viewSemanaGrade(99)'), /Semana não encontrada/);
});

test('sincronização: sem config.js preenchido, nada de conta', () => {
  const { js } = criarApp();
  assert.equal(js('contaAtiva()'), false);
  assert.equal(js('cardConta()'), '');
  assert.equal(js('contaInicial()'), '');
});

test('CSS: toda var(--x) usada está definida', () => {
  const css = ler('styles.css');
  const js = ler('app.js');
  const definidas = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  // propriedades por elemento, definidas no style="" pelo JS (atraso, direção do confete, posição no grid de atividade…)
  ['--i', '--dx', '--dy', '--r', '--d', '--c', '--w', '--cols'].forEach(v => definidas.add(v));
  js.match(/['"](--[\w-]+)['"]/g)?.forEach(v => definidas.add(v.slice(1, -1)));   // FX_COLORS etc.
  const usadas = [...(css + js).matchAll(/var\((--[\w-]+)/g)].map(m => m[1]);
  const orfas = [...new Set(usadas.filter(v => !definidas.has(v)))];
  assert.deepEqual(orfas, [], 'variáveis sem definição: ' + orfas.join(', '));
});

test('prompts: miniaturas existem para todas as páginas e nada sobra', () => {
  const paginas = readdirSync(join(RAIZ, 'prompts')).filter(f => f.endsWith('.jpg')).sort();
  const miniaturas = readdirSync(join(RAIZ, 'prompts', 'thumbs')).filter(f => f.endsWith('.jpg')).sort();
  assert.deepEqual(miniaturas, paginas);
  const m640 = readdirSync(join(RAIZ, 'prompts', 'thumbs640')).filter(f => f.endsWith('.jpg')).sort();
  assert.deepEqual(m640, paginas);
});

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

function criarApp() {
  const armazenamento = new Map();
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
  vm.createContext(ctx);
  vm.runInContext(ler('data.js'), ctx, { filename: 'data.js' });
  vm.runInContext(ler('app.js'), ctx, { filename: 'app.js' });
  // `const`/`let` do app ficam no escopo global do contexto, acessível por outro script nele
  const js = codigo => vm.runInContext(codigo, ctx);
  return { ctx, js };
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
  js(`devolver(S, '1:0', ${t * 5})`);
  assert.equal(js(`S.counts['1:0']`), t * 3);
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

/* ═══════════════ CSS ═══════════════ */

test('CSS: toda var(--x) usada está definida', () => {
  const css = ler('styles.css');
  const js = ler('app.js');
  const definidas = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  // propriedades por elemento, definidas no style="" pelo JS (atraso, direção do confete…)
  ['--i', '--dx', '--dy', '--r', '--d', '--c'].forEach(v => definidas.add(v));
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

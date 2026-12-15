/* Estado de exemplo para as explorações de layout.
   Não lê nem grava os dados do app: é um desafio fictício, nível Standard, na semana 7,
   com as semanas 1–6 concluídas e a 7 em andamento. Os títulos e metas vêm do data.js real. */
(() => {
  const D = window.C52_DATA, W = D.weeks, M = D.months, NIVEL = 2;   // 0 Hardcore … 3 Light
  const ATUAL = 7;
  const counts = {};
  W.forEach(w => w.ex.forEach((e, i) => {
    const t = e.t[NIVEL] || 1;
    if (w.n < ATUAL) counts[w.n + ':' + i] = t;
    else if (w.n === ATUAL) counts[w.n + ':' + i] = Math.round(t * [0.72, 0.3, 0.15][i % 3]);
  }));

  const alvo  = (w, i) => w.ex[i].t[NIVEL] || 1;
  const feito = (w, i) => Math.min(counts[w.n + ':' + i] || 0, alvo(w, i));
  const semana = n => W.find(w => w.n === n);
  const metaSemana  = w => w.ex.reduce((a, _, i) => a + alvo(w, i), 0);
  const feitoSemana = w => w.ex.reduce((a, _, i) => a + feito(w, i), 0);
  const pctSemana   = w => feitoSemana(w) / metaSemana(w);
  const semanaFeita = n => pctSemana(semana(n)) >= 1;
  const doMes  = m => W.filter(w => w.month === m);
  const pctMes = m => { const ws = doMes(m); return ws.reduce((a, w) => a + feitoSemana(w), 0) / ws.reduce((a, w) => a + metaSemana(w), 0); };
  const mesFeito = m => doMes(m).every(w => semanaFeita(w.n));

  // atividade dos últimos 42 dias, determinística (mesma imagem a cada carga)
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const dias = Array.from({ length: 42 }, (_, k) => (k > 32 ? Math.round(2 + rnd() * 9) : rnd() < .78 ? Math.round(rnd() * 12) : 0));

  window.AMOSTRA = {
    W, M, ATUAL, nivel: 'Standard',
    semana, alvo, feito, metaSemana, feitoSemana, pctSemana, semanaFeita, doMes, pctMes, mesFeito,
    total: () => W.reduce((a, w) => a + feitoSemana(w), 0),
    metaTotal: () => W.reduce((a, w) => a + metaSemana(w), 0),
    semanasFeitas: () => W.filter(w => semanaFeita(w.n)).length,
    sequencia: 9, melhor: 14, patente: 'Construtor de caixas', proxPatente: 'Observador',
    dias,
    paginas: w => w.imgs.map(f => '../prompts/thumbs640/' + f),
    pad: n => String(n).padStart(2, '0'),
    nf: v => v.toLocaleString('pt-BR'),
    pc: v => Math.round(v * 100),
    esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
  };
})();

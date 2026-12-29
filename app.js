/* Challenge 52 — Diário de Treino
   UI segundo as Apple Human Interface Guidelines (tokens em styles.css).
   Estado 100% local (localStorage), sem dependências. Testes de lógica: tests/logic.test.mjs */

const DATA   = window.C52_DATA;
const WEEKS  = DATA.weeks;
const MONTHS = DATA.months;
const KEY    = 'c52.db.v2';
const OLDKEY = 'c52.state.v1';   // formato antigo (um único desafio) — migrado no load()
const CORRUPTKEY = KEY+'.corrupt'; // cópia do texto salvo quando ele não pode ser lido

/* ═══════════════════ idioma ═══════════════════
   Português é o idioma original; inglês cobre a interface e o conteúdo das semanas (data-en.js).
   L('texto pt', 'text en') escolhe na hora de desenhar: trocar de idioma é só redesenhar.
   Sem escolha salva, segue o navegador (pt* → português, qualquer outro → inglês). */
const EN = window.C52_EN || { months:{}, weeks:{}, titles:{ months:{}, weeks:{} } };
function lang(){
  let d=''; try{ d=DB.lang; }catch(e){}            // DB ainda não existe durante o load()
  if(d==='pt' || d==='en') return d;
  const nav=String((typeof navigator!=='undefined' && navigator.language) || 'pt').toLowerCase();
  return nav.startsWith('pt') ? 'pt' : 'en';
}
const L   = (pt, en) => lang()==='en' ? en : pt;
const loc = () => L('pt-BR','en-US');
/* conteúdo do material: título e texto de mês e semana, nome do exercício */
const mTitle = m => L(m.title, (EN.titles.months||{})[m.n] || m.en);
const mDesc  = m => L(m.desc,  EN.months[m.n] || m.descEn || m.desc);
const wTitle = w => L(w.title, (EN.titles.weeks||{})[w.n] || w.en);
const wDesc  = w => L(w.desc,  EN.weeks[w.n] || w.descEn || w.desc);
const exName = e => L(e.name, e.en);

const LEVELS = [
  { id:'HARDCORE', label:'Hardcore', desc:'Volume máximo. Para quem quer virar a chave em um ano.',
    descEn:'Maximum volume. For anyone ready to go all in for a year.' },
  { id:'HEAVY',    label:'Heavy',    desc:'Pesado, mas sustentável com prática diária consistente.',
    descEn:'Demanding, but sustainable with consistent daily practice.' },
  { id:'STANDARD', label:'Standard', desc:'O caminho padrão do desafio. Equilibra com trabalho e vida.',
    descEn:'The standard path of the challenge. Fits around work and life.' },
  { id:'LIGHT',    label:'Light',    desc:'Volume mínimo. Prioriza constância acima de quantidade.',
    descEn:'Minimum volume. Puts consistency ahead of quantity.' },
];
const lvDesc = l => L(l.desc, l.descEn);
/* Duração de cada gesto nas semanas do mês 5 (o primeiro exercício de cada uma é o cronometrado).
   A semana 29 (gesto de animais) não fixa tempo. */
const GESTURE_SECS = { 19:30, 20:60, 21:120, 22:300 };
const fmtSecs = s => s<60 ? s+'s' : (s/60)+' min';
/* Total de desenhos do ano por nível — calculado uma vez (era repetido em 4 telas). */
const LEVEL_TOTALS = LEVELS.map((l,i)=>WEEKS.reduce((a,w)=>a+w.ex.reduce((b,e)=>b+(e.t[i]||1),0),0));

/* Perfil de artista: o que a pessoa quer aprender a desenhar. O desafio passa a ter só as
   semanas dos perfis escolhidos (pode escolher mais de um). Lista vazia = ilustração completa,
   as 52 semanas — é o que vale para desafios criados antes dos perfis. As semanas mantêm o
   número original (bate com as páginas de prompt "WEEK 23"). */
/* Projetos finais dos perfis (não estão no material original). Cada perfil termina num
   objetivo: Pintura usa a semana 52 do material; os outros, as semanas 53–56 abaixo, num
   "mês 13". Metas por nível, na ordem de LEVELS: Hardcore, Heavy, Standard, Light. */
const MES_FINAL = { n:13, title:'Projeto final', en:'Final project', first:53, last:56,
  desc:'O fechamento do seu perfil: um projeto seu que junta o que você estudou nas semanas anteriores.',
  descEn:'The close of your profile: a project of your own that brings together what you studied in the previous weeks.' };
const FINAIS = [
  { n:53, month:13, title:'Projeto final: personagem original', en:'Final project: original character', imgs:[],
    desc:'A última semana do perfil é para criar um personagem seu com o que você estudou. Comece com miniaturas de silhueta '+
      'para achar um shape forte e fácil de reconhecer. Escolha a melhor ideia e desenvolva poses e expressões, com atenção ao '+
      'gesto, à construção e à anatomia. Termine com uma ilustração do personagem em pose, com roupa e cabelo resolvidos.',
    descEn:'The last week of the profile is for creating a character of your own with what you studied. Start with silhouette '+
      'thumbnails to find a strong, readable shape. Pick the best idea and develop poses and expressions, paying attention to '+
      'gesture, construction and anatomy. Finish with an illustration of the character in a pose, with clothing and hair resolved.',
    ex:[ { name:'Miniaturas de silhueta do personagem', en:'Character silhouette thumbnails', t:[30,20,10,5] },
         { name:'Poses e expressões do personagem', en:'Character poses and expressions', t:[10,6,4,2] },
         { name:'Ilustração final do personagem', en:'Final character illustration', t:[1,1,1,1] } ] },
  { n:54, month:13, title:'Projeto final: criatura original', en:'Final project: original creature', imgs:[],
    desc:'Crie uma criatura sua, misturando o que você estudou de animais reais. Comece com miniaturas de silhueta, combine partes '+
      'de animais diferentes e teste proporções. Resolva a construção e a anatomia da melhor ideia em estudos de pose e termine '+
      'com uma ilustração da criatura no ambiente dela.',
    descEn:'Create a creature of your own, mixing what you studied from real animals. Start with silhouette thumbnails, combine parts '+
      'of different animals and test proportions. Work out the construction and anatomy of the best idea in pose studies and finish '+
      'with an illustration of the creature in its environment.',
    ex:[ { name:'Miniaturas de silhueta da criatura', en:'Creature silhouette thumbnails', t:[30,20,10,5] },
         { name:'Estudos de construção e anatomia da criatura', en:'Creature construction and anatomy studies', t:[10,6,4,2] },
         { name:'Ilustração final da criatura', en:'Final creature illustration', t:[1,1,1,1] } ] },
  { n:55, month:13, title:'Projeto final: cenário completo', en:'Final project: finished environment', imgs:[],
    desc:'Crie um cenário seu do começo ao fim. Comece com miniaturas de composição em poucos valores para decidir o enquadramento '+
      'e o ponto focal. Na melhor ideia, resolva em estudos a perspectiva e os elementos principais: arquitetura, natureza e '+
      'texturas. Termine com a ilustração do cenário, com profundidade e leitura clara.',
    descEn:'Create an environment of your own from start to finish. Start with composition thumbnails in a few values to settle the '+
      'framing and the focal point. On the best idea, work out the perspective and the main elements in studies: architecture, '+
      'nature and textures. Finish with the environment illustration, with depth and a clear read.',
    ex:[ { name:'Miniaturas de composição do cenário', en:'Environment composition thumbnails', t:[30,20,10,5] },
         { name:'Estudos de perspectiva e elementos do cenário', en:'Environment perspective and element studies', t:[10,6,4,2] },
         { name:'Ilustração final do cenário', en:'Final environment illustration', t:[1,1,1,1] } ] },
  { n:56, month:13, title:'Projeto final: design de prop ou veículo', en:'Final project: prop or vehicle design', imgs:[],
    desc:'Crie o design de um objeto ou veículo seu. Comece com miniaturas de silhueta para explorar formas diferentes. Na melhor '+
      'ideia, faça uma folha de design com vistas em perspectiva e detalhes de função e material. Termine com uma ilustração do '+
      'objeto ou veículo em uso ou no ambiente dele.',
    descEn:'Design an object or vehicle of your own. Start with silhouette thumbnails to explore different forms. On the best idea, '+
      'make a design sheet with perspective views and details of function and material. Finish with an illustration of the object '+
      'or vehicle in use or in its environment.',
    ex:[ { name:'Miniaturas de silhueta do design', en:'Design silhouette thumbnails', t:[30,20,10,5] },
         { name:'Folha de design: vistas e detalhes', en:'Design sheet: views and details', t:[6,4,3,2] },
         { name:'Ilustração final do prop ou veículo', en:'Final prop or vehicle illustration', t:[1,1,1,1] } ] },
];
const TODAS = WEEKS.concat(FINAIS);
const MESES_TODOS = MONTHS.concat([MES_FINAL]);
const mesDe = n => MESES_TODOS.find(m=>m.n===n);
const rotuloMes = m => m.n===MES_FINAL.n ? mTitle(m) : `${L('Mês','Month')} ${m.n} · ${mTitle(m)}`;

/* Perfil de artista: o que a pessoa quer aprender a desenhar. O desafio tem só as semanas dos
   perfis escolhidos (um ou mais) e termina no objetivo final de cada um. Lista vazia só existe
   em desafios criados antes dos perfis: esses seguem com as 52 semanas do material. */
const PERFIS = [
  { id:'personagens', ic:'pessoa', pt:'Personagens', en:'Characters', final:53,
    d:'Figura humana, rostos, gesto, anatomia, roupas e cabelo.',
    de:'Human figure, faces, gesture, anatomy, clothing and hair.',
    obj:'criar um personagem original.', objEn:'create an original character.',
    w:[5,7,8,9,10,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,34,36,43,53] },
  { id:'criaturas', ic:'paw', pt:'Animais e criaturas', en:'Animals and creatures', final:54,
    d:'Construção, forma, gesto e anatomia de animais, e textura de pelo.',
    de:'Animal construction, form, gesture and anatomy, plus fur texture.',
    obj:'criar uma criatura original.', objEn:'create an original creature.',
    w:[5,7,10,14,15,16,27,28,29,30,31,36,54] },
  { id:'cenarios', ic:'paisagem', pt:'Cenários e ambientes', en:'Environments', final:55,
    d:'Perspectiva, texturas, natureza, arquitetura e composição.',
    de:'Perspective, textures, nature, architecture and composition.',
    obj:'criar um cenário completo.', objEn:'create a finished environment.',
    w:[1,2,3,4,6,9,37,38,39,40,41,42,43,44,55] },
  { id:'objetos', ic:'objeto', pt:'Objetos, veículos e props', en:'Props and vehicles', final:56,
    d:'Construção em perspectiva, comida, ferramentas, armas, armaduras e veículos.',
    de:'Construction in perspective, food, tools, weapons, armor and vehicles.',
    obj:'criar o design de um prop ou veículo.', objEn:'design a prop or vehicle.',
    w:[1,2,3,4,6,7,12,32,33,34,35,56] },
  { id:'pintura', ic:'paleta', pt:'Pintura: valor e cor', en:'Painting: value and color', final:52,
    d:'Shapes de valor, composição, pintura em escala de cinza e em cor.',
    de:'Value shapes, composition, grayscale and color painting.',
    obj:'pintar uma ilustração final colorida.', objEn:'paint a finished color illustration.',
    w:[11,44,45,46,47,48,49,50,51,52] },
];
const perfilNome = p => L(p.pt, p.en);
const perfilObj  = p => L(p.obj, p.objEn);
const normPerfis = v => Array.isArray(v) ? PERFIS.map(p=>p.id).filter(id=>v.includes(id)) : [];
const semanasDe = perfis => {
  const ps=normPerfis(perfis); if(!ps.length) return WEEKS;
  const set=new Set(PERFIS.filter(p=>ps.includes(p.id)).flatMap(p=>p.w));
  return TODAS.filter(w=>set.has(w.n));
};
const mesesDe = ws => MESES_TODOS.filter(m=>ws.some(w=>w.month===m.n));
const totaisDe = ws => LEVELS.map((l,i)=>ws.reduce((a,w)=>a+w.ex.reduce((b,e)=>b+(e.t[i]||1),0),0));
const nomePerfis = perfis => { const ps=normPerfis(perfis);
  return ps.length ? PERFIS.filter(p=>ps.includes(p.id)).map(perfilNome).join(', ') : L('Desafio original (52 semanas)','Original challenge (52 weeks)'); };
/* Semanas e meses do desafio ativo (sem desafio: todas). Memo pela lista de perfis. */
let memoTrilha={k:null,ws:WEEKS,ms:MONTHS};
function trilha(){
  const k = S ? normPerfis(S.perfis).join(',') : '';
  if(k!==memoTrilha.k){ const ws=semanasDe(k?k.split(','):[]); memoTrilha={k, ws, ms:mesesDe(ws)}; }
  return memoTrilha;
}
const WK  = () => trilha().ws;
const MES = () => trilha().ms;
const TOT = () => WK().length;
const completo = () => !S || !normPerfis(S.perfis).length;     // desafio anterior aos perfis
/* Perfil (do desafio ativo) cujo objetivo final é a semana n. */
const perfilDoFinal = n => S ? PERFIS.find(p=>p.final===Number(n) && normPerfis(S.perfis).includes(p.id)) || null : null;
const posSemana = n => WK().findIndex(w=>w.n===Number(n));     // -1: fora do perfil
const naTrilha  = n => posSemana(n)>=0;
const vizinha   = (n,d) => { const i=posSemana(n); const w=i<0?null:WK()[i+d]; return w?w.n:null; };

/* Uma patente inicial + uma por mês concluído = 13. Precisa casar com rankLadder(),
   senão a última fica inalcançável. O fechamento do mês 12 é o fim do desafio,
   então a patente dele é a final. */
const RANKS = [
  'Rabiscador','Construtor de caixas','Olho calibrado','Designer de shapes','Escultor de formas',
  'Caçador de gesto','Anatomista','Naturalista','Arquivista visual','Texturista','Cenógrafo',
  'Mestre dos valores','Ilustrador C52'
];
const RANKS_EN = [
  'Scribbler','Box Builder','Calibrated Eye','Shape Designer','Form Sculptor',
  'Gesture Hunter','Anatomist','Naturalist','Visual Archivist','Texturist','Set Designer',
  'Master of Values','C52 Illustrator'
];
const rankName = i => i==null || !RANKS[i] ? null : L(RANKS[i], RANKS_EN[i]);

const NAV = [
  ['painel','Painel','Dashboard','gauge'], ['mapa','Mapa','Map','map'],
  ['conquistas','Conquistas','Achievements','trophy'], ['guia','Guia','Guide','book'],
  ['ajustes','Ajustes','Settings','settings'],
];

/* Conquistas que valem para o perfil do desafio ativo (a do mês 6 não existe sem anatomia). */
const badgesAtivos = () => BADGES.filter(b=>!b.aplica || b.aplica());
const BADGES = [
  { id:'primeiro',  i:'✏️', n:'Primeiro traço',      d:'Registrou o primeiro desenho.',                  ne:'First Stroke', de:'Logged your first drawing.',
    f:s=>total()>=1 },
  { id:'cem',       i:'💯', n:'Cem',                 d:'100 desenhos registrados.',                      ne:'One Hundred', de:'100 drawings logged.',
    f:s=>total()>=100 },
  { id:'quinhentos',i:'🗿', n:'Quinhentos',          d:'500 desenhos registrados.',                      ne:'Five Hundred', de:'500 drawings logged.',
    f:s=>total()>=500 },
  { id:'mil',       i:'🏔️', n:'Mil',                 d:'1.000 desenhos registrados.',                    ne:'One Thousand', de:'1,000 drawings logged.',
    f:s=>total()>=1000 },
  { id:'w1',        i:'📦', n:'Caixa fechada',       d:'Concluiu a Semana 1 inteira.',                   ne:'Box Closed', de:'Completed all of Week 1.',
    f:s=>weekDone(1), aplica:()=>naTrilha(1) },
  { id:'mes1',      i:'🧱', n:'Fundação',            d:'Concluiu um mês completo.',                      ne:'Foundation', de:'Completed a full month.',
    f:s=>MES().some(m=>monthDone(m.n)) },
  { id:'metade',    i:'🌗', n:'Meio caminho',        d:'Metade das semanas concluída.',                  ne:'Halfway There', de:'Half of the weeks completed.',
    f:s=>doneWeeks()>=Math.ceil(TOT()/2) },
  { id:'gesto',     i:'🤸', n:'Gesto no sangue',     d:'Concluiu o mês 5 (Gesto).',                      ne:'Gesture in the Blood', de:'Completed month 5 (Gesture).',
    f:s=>monthDone(5), aplica:()=>MES().some(m=>m.n===5) },
  { id:'anatomia',  i:'🦴', n:'Sob a pele',          d:'Concluiu o mês 6 (Anatomia).',                   ne:'Under the Skin', de:'Completed month 6 (Anatomy).',
    f:s=>monthDone(6), aplica:()=>MES().some(m=>m.n===6) },
  { id:'cor',       i:'🎨', n:'Cromatista',          d:'Concluiu o mês 12 (Cor).',                       ne:'Colorist', de:'Completed month 12 (Color).',
    f:s=>monthDone(12), aplica:()=>MES().some(m=>m.n===12) },
  { id:'c52',       i:'🏆', n:'Challenge 52',        d:'Concluiu todas as semanas do desafio.',         ne:'Challenge 52', de:'Completed every week of the challenge.',
    f:s=>doneWeeks()===TOT() },
  { id:'streak3',   i:'🔥', n:'Três dias',           d:'3 dias seguidos desenhando.',                    ne:'Three Days', de:'3 days of drawing in a row.',
    f:s=>streak().best>=3 },
  { id:'streak7',   i:'🔥', n:'Uma semana inteira',  d:'7 dias seguidos desenhando.',                    ne:'A Whole Week', de:'7 days of drawing in a row.',
    f:s=>streak().best>=7 },
  { id:'streak30',  i:'🌋', n:'Trinta dias',         d:'30 dias seguidos desenhando.',                   ne:'Thirty Days', de:'30 days of drawing in a row.',
    f:s=>streak().best>=30 },
  { id:'maratona',  i:'⚡', n:'Maratona',            d:'50+ desenhos em um único dia.',                  ne:'Marathon', de:'50+ drawings in a single day.',
    f:s=>Object.values(s.log).some(v=>v>=50) },
  { id:'timer10',   i:'⏱️', n:'Contra o relógio',    d:'Usou o cronômetro 10 vezes.',                    ne:'Against the Clock', de:'Used the timer 10 times.',
    f:s=>(s.timerUses||0)>=10 },
  { id:'timer50',   i:'⌛', n:'Fiel ao cronômetro',  d:'Usou o cronômetro 50 vezes.',                    ne:'Timer Devotee', de:'Used the timer 50 times.',
    f:s=>(s.timerUses||0)>=50 },
  { id:'notas',     i:'📝', n:'Diarista',            d:'Anotou reflexões em 10 semanas.',                ne:'Journal Keeper', de:'Wrote reflections in 10 weeks.',
    f:s=>Object.values(s.notes).filter(t=>t&&t.trim().length>20).length>=10 },
  { id:'hardcore',  i:'💀', n:'Hardcore de verdade', d:'Concluiu uma semana inteira no nível Hardcore.', ne:'Truly Hardcore', de:'Completed a full week on Hardcore.',
    f:s=>s.level==='HARDCORE' && doneWeeks()>=1 },
  { id:'roleta',    i:'🎲', n:'Sorte é treino',      d:'Girou a roleta 20 vezes.',                       ne:'Luck Is Practice', de:'Spun the wheel 20 times.',
    f:s=>(s.spins||0)>=20 },
];
const bN = b => L(b.n, b.ne), bD = b => L(b.d, b.de);

/* ═══════════════════ ícones (inline SVG, stroke currentColor) ═══════════════════ */
const ICONS = {
  layers:'<path d="M12 3 3 7.5l9 4.5 9-4.5Z"/><path d="m3 12.5 9 4.5 9-4.5"/><path d="m3 17.5 9 4.5 9-4.5"/>',
  gauge:'<path d="M12 14l4-4"/><path d="M3.4 19a10 10 0 1 1 17.2 0"/>',
  map:'<path d="M9 3 3 5.5v15L9 18l6 3 6-2.5v-15L15 6Z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
  trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 6H4.5v1A3.5 3.5 0 0 0 8 10.5"/><path d="M17 6h2.5v1A3.5 3.5 0 0 1 16 10.5"/><path d="M12 14v4"/><path d="M8.5 21h7"/>',
  book:'<path d="M4 5a2.5 2.5 0 0 1 2.5-2.5H20v16H6.5A2.5 2.5 0 0 0 4 21Z"/><path d="M9 7h7"/><path d="M9 11h5"/>',
  settings:'<path d="M4 6h9"/><path d="M17.5 6H20"/><circle cx="15.2" cy="6" r="2.2"/><path d="M4 12h4.5"/><path d="M13 12h7"/><circle cx="10.8" cy="12" r="2.2"/><path d="M4 18h8"/><path d="M16.5 18H20"/><circle cx="14.2" cy="18" r="2.2"/>',
  timer:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2 2"/><path d="M9.5 2.5h5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.2 5.2l1.8 1.8M17 17l1.8 1.8M5.2 18.8 7 17M17 7l1.8-1.8"/>',
  moon:'<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8Z"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.6" cy="8.6" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.4" cy="15.4" r="1.3" fill="currentColor" stroke="none"/>',
  left:'<path d="M15 18l-6-6 6-6"/>',
  right:'<path d="M9 6l6 6-6 6"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  check:'<path d="M20 6.5 9.5 17 4 11.5"/>',
  plus:'<path d="M12 5.5v13M5.5 12h13"/>',
  minus:'<path d="M5.5 12h13"/>',
  flame:'<path d="M12 22a7 7 0 0 0 7-7c0-5-4-6-4-10 0 0-3 1-3 5 0-1-1-3-3-3 1 3-4 4-4 8a7 7 0 0 0 7 7Z"/>',
  download:'<path d="M12 3.5v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4 20.5h16"/>',
  upload:'<path d="M12 20.5v-11"/><path d="M7.5 13.5 12 9l4.5 4.5"/><path d="M4 3.5h16"/>',
  trash:'<path d="M4 7h16"/><path d="M10 4h4"/><path d="m6.5 7 .9 13h9.2l.9-13"/>',
  target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  image:'<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.7" cy="9.7" r="1.6"/><path d="M21 15.5 16 10.5l-8.5 9"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 2.5V5M16 2.5V5M3.5 10h17"/>',
  pencil:'<path d="M4 20h4L18.5 9.5l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  arrow:'<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  reset:'<path d="M5.5 8.5A7.5 7.5 0 1 1 4.5 12"/><path d="M5 4v4.5h4.5"/>',
  translate:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z"/>',
  pessoa:'<circle cx="12" cy="7" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  paw:'<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M8 17c0-3 2-5 4.5-5S17 14 17 17c0 2-2 3-4.5 2.2C10 20 8 19 8 17z"/>',
  paisagem:'<path d="M3 19l6-9 4 6 3-4 5 7z"/><circle cx="17" cy="6" r="2"/>',
  objeto:'<path d="M12 3l4 7H8z"/><circle cx="7" cy="17" r="3.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  paleta:'<path d="M12 3a9 9 0 0 0 0 18c1.2 0 2-.8 2-1.8 0-1.2-1-1.6-1-2.7 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
  conta:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5a6.5 6.5 0 0 1 11 0"/>',
  nuvemOk:'<path d="M7 18h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 18Z"/><path d="m9.5 13.5 2 2 3.5-3.5"/>',
  nuvemOff:'<path d="M7 18h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 18Z"/><path d="M4 4l16 16"/>',
  sync:'<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
  sair:'<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="m15 16 4-4-4-4"/><path d="M19 12H9"/>',
  olho:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  olhoOff:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
};
/* Ícones: Material Symbols Rounded (a família de ícones do Material 3), subconjunto carregado
   do Google Fonts no index.html. O SVG de antes vai junto, escondido, como reserva: sem
   internet a fonte não chega e o ícone viraria a palavra da ligadura ("delete"). Se a fonte
   não carregar, `html.sem-icones` mostra o SVG no lugar. Nomes em MS, desenho em ICONS. */
const MS = {
  layers:'stacks', gauge:'dashboard', map:'map', trophy:'trophy', book:'menu_book', settings:'tune',
  timer:'timer', sun:'light_mode', moon:'dark_mode', dice:'casino', left:'chevron_left',
  right:'chevron_right', x:'close', check:'check', plus:'add', minus:'remove',
  flame:'local_fire_department', download:'download', upload:'upload', trash:'delete',
  target:'adjust', image:'image', calendar:'calendar_month', pencil:'edit', chart:'bar_chart',
  arrow:'arrow_forward', down:'expand_more', undo:'undo', reset:'restart_alt', translate:'language',
  conta:'account_circle', nuvemOk:'cloud_done', nuvemOff:'cloud_off', sync:'sync', sair:'logout',
  olho:'visibility', olhoOff:'visibility_off', mail:'mail',
  pessoa:'person', paw:'pets', paisagem:'landscape', objeto:'category', paleta:'palette',
};
const ic = (n, s=20) => `<span class="ic" style="--ic:${s}px" aria-hidden="true"><i class="ms">${MS[n]||''}</i><svg
  width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
  stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg></span>`;
if(document.fonts && document.fonts.load){
  // font-display:block segura o texto da ligadura por até 3 s; passado isso sem a fonte, reserva
  const marcar=()=>{ try{ if(!document.fonts.check('24px "Material Symbols Rounded"'))
    document.documentElement.classList.add('sem-icones'); }catch(e){} };
  document.fonts.load('24px "Material Symbols Rounded"','add').then(marcar, marcar);
  setTimeout(marcar, 3500);
}

/* ═══════════════════ estado ═══════════════════
   DB guarda vários desafios; S aponta sempre para o ativo (ou null se não houver nenhum). */
const iso   = d => new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const today = () => iso(new Date());

const newChallenge = (name='Challenge 52', level='STANDARD', startDate='', perfis=[]) => ({
  id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
  name, level, startDate, perfis:normPerfis(perfis), createdAt:today(), ord:Date.now(),
  counts:{}, log:{}, notes:{}, badges:{}, timerUses:0, spins:0
});
const emptyDB = () => ({ v:2, active:'', theme:'', lang:'', sound:true, keys:true, challenges:{}, apagados:{} });

/* ── Normalização ──
   Todo dado que entra (localStorage, migração, importação) passa por aqui. Um desafio
   sem `counts`, ou com contador em texto, derrubava o app na abertura (tela em branco)
   ou mostrava NaN. Dado válido atravessa sem nenhuma alteração.
   Declaradas com `function` para estarem disponíveis quando load() roda, logo abaixo. */
const ID_RE = /^[\w-]{1,40}$/;
/* Busca de desafio só nas chaves próprias: `challenges['toString']` achava a função do
   protótipo, e um `active` assim deixava o app em branco para sempre. */
const temDesafio = (db, id) => typeof id==='string' && Object.prototype.hasOwnProperty.call(db.challenges, id);
function toCount(v){ const n=Math.floor(Number(v)); return Number.isFinite(n) && n>0 ? n : 0; }
function plain(o){ return o && typeof o==='object' && !Array.isArray(o) ? o : {}; }
function normChallenge(c, idFallback){
  const base=newChallenge(); c=plain(c);
  const counts={};
  for(const [k,v] of Object.entries(plain(c.counts))){
    const m=/^(\d+):(\d+)$/.exec(k); if(!m) continue;
    const w=TODAS.find(x=>x.n===Number(m[1]));
    if(!w || Number(m[2])>=w.ex.length) continue;        // semana ou exercício inexistente
    const n=toCount(v); if(n) counts[k]=n;
  }
  const log={};
  for(const [k,v] of Object.entries(plain(c.log))){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const n=toCount(v); if(n) log[k]=n;
  }
  const strings = o => Object.fromEntries(Object.entries(plain(o)).filter(([,v])=>typeof v==='string'));
  // O id vai para atributos HTML (data-act, data-del) e vira chave de objeto: só letras,
  // números, _ e -. Um backup adulterado com aspas no id injetava atributos na página.
  const idOk = v => typeof v==='string' && ID_RE.test(v);
  return {
    id:        idOk(c.id) ? c.id : (idOk(idFallback) ? idFallback : base.id),
    name:      typeof c.name==='string' && c.name.trim() ? c.name.trim().slice(0,60) : 'Challenge 52',
    level:     LEVELS.some(l=>l.id===c.level) ? c.level : 'STANDARD',
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(c.startDate||'') ? c.startDate : '',
    perfis:    normPerfis(c.perfis),
    createdAt: typeof c.createdAt==='string' ? c.createdAt : base.createdAt,
    ord:       Number.isFinite(c.ord) ? c.ord : 0,
    counts, log, notes:strings(c.notes), badges:strings(c.badges),
    timerUses: toCount(c.timerUses), spins: toCount(c.spins),
    // última alteração (ms). Na sincronização, a versão mais recente de cada desafio vence.
    upd:       Number.isFinite(c.upd) && c.upd>0 ? c.upd : 0,
  };
}
function normDB(raw){
  const db=emptyDB(); raw=plain(raw);
  db.theme = raw.theme==='dark'||raw.theme==='light' ? raw.theme : '';
  db.sound = raw.sound!==false;
  db.keys  = raw.keys!==false;
  db.lang  = raw.lang==='pt'||raw.lang==='en' ? raw.lang : '';
  // desafios apagados (id → quando), para outro aparelho não trazê-los de volta
  for(const [id,t] of Object.entries(plain(raw.apagados)))
    if(ID_RE.test(id) && Number.isFinite(t) && t>0) db.apagados[id]=t;
  const idPorOrigem=Object.create(null);    // chave ou id original → id final (sem protótipo)
  for(const [id,c] of Object.entries(plain(raw.challenges))){
    if(!c || typeof c!=='object' || Array.isArray(c)) continue;
    const n=normChallenge(c,id);
    // dois desafios com o mesmo id: o segundo sobrescrevia o primeiro sem aviso
    if(temDesafio(db, n.id)) n.id=newChallenge().id+Object.keys(db.challenges).length;
    db.challenges[n.id]=n;
    for(const k of [id, c.id]) if(typeof k==='string' && !(k in idPorOrigem)) idPorOrigem[k]=n.id;
  }
  const alvo = typeof raw.active==='string' && Object.prototype.hasOwnProperty.call(idPorOrigem, raw.active)
    ? idPorOrigem[raw.active] : '';
  db.active = temDesafio(db, alvo) ? alvo : '';
  return db;
}

/* Se o navegador recusar a gravação (cota cheia, armazenamento bloqueado), avisa uma vez.
   Antes o erro era engolido e a pessoa achava que tinha salvado. Declarada antes do load():
   a migração chama save() já aqui, e a variável ainda inexistente derrubava o app. */
let avisouFalhaSalvar=false;
let ultimoSalvo=new Map();                   // id → JSON do desafio (sem upd) na última gravação
const semUpd = c => { const {upd, ...resto}=c; return JSON.stringify(resto); };
let DB = load();
let S  = null;
syncS();
lembrarSalvo();                              // o que veio do disco não conta como alteração
if(DB.migrated){ delete DB.migrated; save(); }   // grava o formato novo já no primeiro carregamento
/* Avisa depois que a interface existir (toast() mora mais abaixo). */
if(DB.corrompido){ delete DB.corrompido;
  setTimeout(()=>toast(L('Dados salvos ilegíveis','Saved data unreadable'),
    L('Uma cópia do texto foi guardada neste navegador ('+CORRUPTKEY+'). Importe um backup em Ajustes, se tiver.',
      'A copy of the text was kept in this browser ('+CORRUPTKEY+'). Import a backup in Settings, if you have one.'),'download'),600); }

function syncS(){ S = temDesafio(DB, DB.active) ? DB.challenges[DB.active] : null; }

function load(){
  let texto=null;
  try{ texto=localStorage.getItem(KEY); }catch(e){}
  if(texto!==null){
    try{
      const raw=JSON.parse(texto);
      if(raw && raw.v===2 && raw.challenges) return normDB(raw);
    }catch(e){}
    /* Dado salvo e ilegível: guarda o texto bruto antes que o primeiro save() o apague, e
       NÃO cai na migração — o formato antigo, que fica no navegador depois de migrado,
       voltava no lugar dos desafios atuais como se fosse o estado vigente. */
    try{ localStorage.setItem(CORRUPTKEY, texto); }catch(e){}
    const db=emptyDB(); db.corrompido=true; return db;
  }
  try{ // migra o formato antigo de desafio único
    const old=JSON.parse(localStorage.getItem(OLDKEY));
    // migra qualquer conteúdo, não só contagens: notas, nível e data também são da pessoa
    const tem = o => Object.keys(plain(o)).length>0;
    if(old && typeof old==='object' && (tem(old.counts) || tem(old.notes) || old.startDate || old.level)){
      const c=normChallenge(Object.assign(newChallenge('Meu Challenge 52', old.level, old.startDate), old,
        { name:'Meu Challenge 52' }));
      c.id=newChallenge().id;
      const db=normDB({ active:c.id, theme:old.theme, sound:old.sound, keys:old.keys, challenges:{[c.id]:c} });
      db.migrated=true;
      return db;
    }
  }catch(e){}
  return emptyDB();
}
/* Marca `upd` nos desafios que mudaram desde a última gravação. Comparar o conteúdo aqui, num
   ponto só, evita espalhar "marcar alterado" por cada clique, nota e reset do app. */
function lembrarSalvo(){ ultimoSalvo=new Map(Object.values(DB.challenges).map(c=>[c.id, semUpd(c)])); }
function marcarAlterados(){
  const agora=Date.now(), vistos=new Map();
  for(const c of Object.values(DB.challenges)){
    const j=semUpd(c);
    if(ultimoSalvo.get(c.id)!==j) c.upd=Math.max(agora, (c.upd||0)+1);
    vistos.set(c.id, j);
  }
  ultimoSalvo=vistos;
}
/* `opts.marcar:false` grava sem carimbar (dados vindos da sincronização já têm o upd certo);
   `opts.sync:false` não agenda envio para a conta. */
function save(opts={}){
  if(opts.marcar!==false) marcarAlterados();
  try{
    localStorage.setItem(KEY, JSON.stringify(DB)); avisouFalhaSalvar=false;
    if(opts.sync!==false && typeof agendarEnvio==='function') agendarEnvio();
    return true;
  }
  catch(e){
    if(!avisouFalhaSalvar){
      avisouFalhaSalvar=true;
      setTimeout(()=>toast(L('Não foi possível salvar','Could not save'),
        L('O navegador recusou a gravação. Exporte seus dados em Ajustes para não perdê-los.',
          'The browser refused to save. Export your data in Settings so you don\'t lose it.'),'download'),0);
    }
    return false;
  }
}

/* Mede outro desafio reaproveitando as funções que leem S, e SEMPRE restaura S —
   mesmo se algo lançar erro no meio. */
function withChallenge(c, fn){
  const prev=S; S=c;
  try{ return fn(); } finally{ S=prev; }
}

/* Junta o estado deste navegador com o da conta. Cada desafio vem inteiro do lado em que foi
   alterado por último (upd); um desafio apagado depois da última alteração fica apagado.
   Preferências (tema, idioma, sons, atalhos) e o desafio aberto são deste aparelho; num
   aparelho novo, sem desafios nem preferências, vêm da conta. Limite conhecido: o mesmo desafio
   alterado em dois aparelhos sem internet fica com a versão mais recente, inteira. */
function mergeDB(local, remoto){
  const A=normDB(local), B=normDB(remoto), out=emptyDB();
  const novo = !Object.keys(A.challenges).length && !A.theme && !A.lang;
  const base = novo ? B : A;
  for(const k of ['theme','lang','sound','keys']) out[k]=base[k];
  out.apagados={...B.apagados};
  for(const [id,t] of Object.entries(A.apagados)) out.apagados[id]=Math.max(t, out.apagados[id]||0);
  for(const id of new Set([...Object.keys(A.challenges), ...Object.keys(B.challenges)])){
    const a=A.challenges[id], b=B.challenges[id];
    const c = !a ? b : !b ? a : (b.upd>a.upd ? b : a);
    if(out.apagados[id] && out.apagados[id]>=c.upd) continue;
    out.challenges[id]=c;
  }
  out.active = temDesafio(out, base.active) ? base.active : '';
  return out;
}

const challengeList = () => Object.values(DB.challenges)   // ordem de criação
  .sort((a,b)=>(a.ord||0)-(b.ord||0) || (a.createdAt||'').localeCompare(b.createdAt||''));

function createChallenge({name,level,startDate,perfis}){
  // nome só com espaços virava "" — um desafio sem nome na lista
  const c=newChallenge((name||'').trim().slice(0,60) || 'Challenge 52', level, startDate, perfis);
  DB.challenges[c.id]=c; DB.active=c.id; save(); syncS();
  return c;
}
function activateChallenge(id){
  if(!temDesafio(DB,id)) return;
  DB.active=id; save(); syncS();
  toast(L('Desafio ativo','Active challenge'), DB.challenges[id].name);
}
function leaveChallenge(){                 // sai sem apagar: volta à tela inicial
  const nome = S ? S.name : '';
  DB.active=''; save(); syncS();
  toast(L('Você saiu do desafio','You left the challenge'),
    L(nome+' continua salvo em Meus desafios.', nome+' is still saved in My challenges.'));
}
function deleteChallenge(id){
  if(!temDesafio(DB,id)) return;
  const c=DB.challenges[id];
  delete DB.challenges[id];
  DB.apagados[id]=Date.now();
  if(DB.active===id) DB.active=Object.keys(DB.challenges)[0]||'';
  save(); syncS();
  toast(L('Desafio apagado','Challenge deleted'), c.name);
}

/* ═══════════════════ derivados ═══════════════════ */
const lvIdx  = () => Math.max(0, LEVELS.findIndex(l=>l.id===(S?S.level:'STANDARD')));
const week   = n  => TODAS.find(w=>w.n===Number(n));
const target = (w,i) => w.ex[i].t[lvIdx()] || 1;
const got    = (w,i) => (S ? S.counts[w.n+':'+i] : 0) || 0;

function weekTotals(w){
  let done=0, goal=0;
  w.ex.forEach((_,i)=>{ done+=Math.min(got(w,i), target(w,i)); goal+=target(w,i); });
  return { done, goal, pct: goal ? done/goal : 0 };
}
const weekRaw   = w => w.ex.reduce((a,_,i)=>a+got(w,i),0);   // inclui o que passou da meta
const weekDone  = n => { const w=week(n); return w.ex.every((_,i)=>got(w,i)>=target(w,i)); };
const monthDone = n => { const ws=WK().filter(w=>w.month===n); return ws.length>0 && ws.every(w=>weekDone(w.n)); };
const doneWeeks = () => WK().filter(w=>weekDone(w.n)).length;
const total     = () => S ? Object.values(S.counts).reduce((a,b)=>a+b,0) : 0;
const grandGoal = () => WK().reduce((a,w)=>a+weekTotals(w).goal,0);
const grandDone = () => WK().reduce((a,w)=>a+weekTotals(w).done,0);
const nowWeek   = () => (WK().find(w=>!weekDone(w.n)) || WK()[TOT()-1]).n;
const monthPct  = n => { const ws=WK().filter(w=>w.month===n);
  const d=ws.reduce((a,x)=>a+weekTotals(x).done,0), t=ws.reduce((a,x)=>a+weekTotals(x).goal,0);
  return t?d/t:0; };

function xp(){
  let v = 0;
  WK().forEach(w=>{
    w.ex.forEach((_,i)=> v += Math.min(got(w,i),target(w,i)) / target(w,i) * 100 );
    if (weekDone(w.n)) v += 200;
  });
  MES().forEach(m=>{ if (monthDone(m.n)) v += 600; });
  return Math.round(v);
}
const weekMaxXP = w => 100*w.ex.length + 200;
function rankLadder(){
  let acc=0; const out=[0];
  MES().forEach(m=>{
    acc += WK().filter(w=>w.month===m.n).reduce((a,w)=>a+weekMaxXP(w),0) + 600;
    out.push(acc);
  });
  return out;
}
function rank(){
  const L=rankLadder(), v=xp();
  let i=0; while(i<L.length-1 && v>=L[i+1]) i++;
  const from=L[i], to=L[Math.min(i+1,L.length-1)];
  const k=L.length-1, nome = j => j>k ? null : rankName(Math.round(j*(RANKS.length-1)/k));
  return { i, n:L.length, name:nome(i), next:nome(i+1), from, to,
           pct: to>from ? (v-from)/(to-from) : 1, xp:v, max:L[k] };
}
function streak(){
  if(!S) return { cur:0, best:0 };
  const days = Object.keys(S.log).filter(d=>S.log[d]>0).sort();
  if(!days.length) return { cur:0, best:0 };
  const set = new Set(days);
  let best=0, run=0, prev=null;
  days.forEach(d=>{
    run = (prev && (Date.parse(d)-Date.parse(prev))===864e5) ? run+1 : 1;
    best=Math.max(best,run); prev=d;
  });
  let cur=0, cursor=new Date();
  if(!set.has(iso(cursor))) cursor.setDate(cursor.getDate()-1);
  while(set.has(iso(cursor))){ cur++; cursor.setDate(cursor.getDate()-1); }
  return { cur, best };
}
function weekDates(n){
  const pos=posSemana(n);
  if(!S || !S.startDate || pos<0) return null;
  const a = new Date(S.startDate+'T12:00:00'); a.setDate(a.getDate()+pos*7);   // posição no perfil
  const b = new Date(a); b.setDate(b.getDate()+6);
  const f = d => d.toLocaleDateString(loc(),{day:'2-digit',month:'short'});
  // compara datas de calendário, não instantes: a e b estão ao meio-dia, e a janela antiga
  // ficava 12h deslocada (a semana só começava ao meio-dia e a anterior durava até lá)
  const hoje=today();
  return { a, b, label:f(a)+' – '+f(b), active: hoje>=iso(a) && hoje<=iso(b),
           diasRest: Math.round((Date.parse(iso(b))-Date.parse(hoje))/864e5)+1 };
}

/* ═══════════════════ mutações ═══════════════════ */
function bump(wn, i, delta){
  if(!S) return 0;                      // pode não haver desafio ativo (ex.: cronômetro em segundo plano)
  const w = week(wn), k = wn+':'+i;
  const before = S.counts[k] || 0;
  /* O limite (3× a meta) só segura o que ENTRA. Uma contagem já acima dele — depois de baixar
     de nível ou importar — ficava cortada no limite a qualquer clique: +1 em 400 virava 150. */
  const cap    = target(w,i)*3;
  const after  = delta>0 ? Math.min(before+delta, Math.max(cap, before)) : Math.max(0, before+delta);
  const real   = after - before;
  if(!real) return 0;
  const rankBefore = rank().i;
  S.counts[k] = after;
  const t = today();
  S.log[t] = Math.max(0, (S.log[t]||0) + real);
  if(!S.log[t]) delete S.log[t];
  if(real<0) revisarConquistas();             // correção de digitação não deixa conquista de brinde
  save(); checkBadges();
  const rk = rank();
  if(rk.i > rankBefore) setTimeout(()=>{          // depois do re-render da tela
    confetti(innerWidth/2, innerHeight*0.28, 70);
    chime('big');
    toast(L('Nova patente: ','New rank: ')+rk.name, L('Patente ','Rank ')+(rk.i+1)+L(' de ',' of ')+rk.n+' · '+nf(rk.xp)+' XP', 'trophy');
  }, 560);
  return real;
}
function resetExercise(wn, i){          // zera só este exercício; o histórico de dias fica intacto
  delete S.counts[wn+':'+i];
  revisarConquistas();
  save();
}
/* Conquista ganha HOJE cuja condição deixou de valer sai de novo. Digitar 999 por engano
   liberava "Maratona" e "Caixa fechada" para sempre, mesmo depois de corrigir ou desfazer.
   As de dias anteriores são marcos já vividos e ficam. Não salva: quem chama salva. */
function revisarConquistas(){
  if(!S) return;
  const hoje=today();
  badgesAtivos().forEach(b=>{ if(S.badges[b.id]===hoje && !b.f(S)) delete S.badges[b.id]; });
}
function checkBadges(silent){
  if(!S) return;
  const novas=[];
  badgesAtivos().forEach(b=>{ if(!S.badges[b.id] && b.f(S)){ S.badges[b.id]=today(); novas.push(b); } });
  if(!novas.length) return;
  save();
  if(silent) return;
  if(novas.length<=2) novas.forEach(b=>toast(L('Conquista desbloqueada','Achievement unlocked'), b.i+' '+bN(b)));
  else toast(novas.length+L(' conquistas desbloqueadas',' achievements unlocked'), novas.map(b=>b.i+' '+bN(b)).join(' · '));
  setTimeout(()=>{ confetti(innerWidth-120, innerHeight-120, 22); chime(); }, 120);
}

/* ═══════════════════ helpers UI ═══════════════════ */
const $  = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pc  = v => Math.round(v*100);
/* Estado vazio no padrão ContentUnavailableView do iOS: diz o que falta e o próximo passo.
   O título é <p>, não heading, para não quebrar a hierarquia h1 → h2 → h3 da tela. */
const vazio = ({icone, titulo, texto, acao='', attrs=''}) => `<div class="empty" ${attrs}>
    <span class="empty__ico" aria-hidden="true">${ic(icone,26)}</span>
    <p class="empty__t">${titulo}</p>
    <p class="empty__d">${texto}</p>
    ${acao?`<div class="actions actions--cta empty__acao">${acao}</div>`:''}
  </div>`;
const nf  = v => v.toLocaleString(loc());

function ring(pctv, size=152, sw=12){
  const r=(size-sw)/2, c=2*Math.PI*r, p=Math.max(0,Math.min(1,pctv));
  /* Indicador circular do M3: a trilha começa depois de um intervalo de 4px após o progresso.
     As pontas redondas avançam sw/2 de cada lado, por isso o intervalo no traço é 4 + sw. */
  const gap = p>0 && p<1 ? 4+sw : 0, ativo=c*p;
  const trilha = p>=1 ? 0 : Math.max(0, c-ativo-2*gap);
  const cx=size/2, rot=`transform="rotate(-90 ${cx} ${cx})"`;
  // decorativo: o percentual sempre aparece como texto junto ao anel
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    ${trilha?`<circle class="bg" cx="${cx}" cy="${cx}" r="${r}" stroke-width="${sw}" ${rot}
      stroke-dasharray="${trilha.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-(ativo+gap)).toFixed(1)}"/>`:''}
    ${p>0?`<circle class="fg" cx="${cx}" cy="${cx}" r="${r}" stroke-width="${sw}" ${rot}
      stroke-dasharray="${ativo.toFixed(1)} ${c.toFixed(1)}"/>`:''}</svg>`;
}
/* Barra de progresso. Com `label` vira progressbar nomeada; sem label é decorativa
   (o valor já está em texto ao lado) e sai da árvore de acessibilidade, para não
   duplicar a mesma informação no leitor de tela. */
const bar = (v, cls='', h='', label='') => {
  const pct=pc(v);
  const aria = label
    ? `role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"
       aria-valuetext="${esc(label)}" aria-label="${esc(label)}"`
    : 'aria-hidden="true"';
  return `<div class="track ${h}" ${aria}><div class="fill ${cls}" style="width:${pct}%"></div></div>`;
};

/* Notificação. Com `acao` ({label, onClick}) ganha um botão, como o "Desfazer" depois de
   zerar. Fica mais tempo quando tem ação e pausa enquanto o ponteiro ou o foco estão nela
   (WCAG 2.2.1), para ninguém perder o botão por estar lendo. Retorna o botão da ação. */
function toast(kicker, txt, icon='trophy', acao=null){
  const el=document.createElement('div');
  el.className='toast';
  el.innerHTML=`<span class="toast__ico">${ic(icon,20)}</span>
    <span class="toast__txt"><b>${esc(kicker)}</b><span>${esc(txt)}</span></span>`;
  let btn=null, fechado=false;
  const fechar=()=>{
    if(fechado) return; fechado=true; clearTimeout(tmr);
    if(el.contains(document.activeElement)) $('#app').focus({preventScroll:true});
    el.classList.add('toast--out');          // snackbar do M3 sai com fade curto (CSS)
    setTimeout(()=>el.remove(), reduceMotion()?0:220);
  };
  if(acao){
    btn=document.createElement('button');
    btn.className='toast__acao';
    btn.innerHTML=(acao.icone?ic(acao.icone,18):'')+'<span>'+esc(acao.label)+'</span>';
    btn.addEventListener('click',()=>{ fechar(); acao.onClick(); });
    el.appendChild(btn);
  }
  $('#toasts').appendChild(el);
  let resta = acao ? 7000 : 4400, t0=Date.now(), tmr=setTimeout(fechar, resta), pausado=false;
  const pausa=()=>{ if(pausado) return; pausado=true; clearTimeout(tmr); resta-=Date.now()-t0; };
  const segue=()=>{
    if(fechado || !pausado) return;
    if(el.matches(':hover') || el.contains(document.activeElement)) return;   // ainda em uso
    pausado=false; t0=Date.now(); tmr=setTimeout(fechar, Math.max(1500,resta));
  };
  el.addEventListener('mouseenter',pausa); el.addEventListener('mouseleave',segue);
  el.addEventListener('focusin',pausa);    el.addEventListener('focusout',segue);
  return btn;
}
/* ═══════════════════ modais: foco e contexto ═══════════════════
   `inert` no resto da página tira o fundo da ordem de tabulação — assim o
   aria-modal="true" passa a ser verdade, sem precisar de trap manual. */
const SHELL = () => [$('#app'), $('.topbar'), $('.foot'), $('#tabbar')].filter(Boolean);
/* Pilha: um alerta pode abrir por cima de outra janela (ex.: apagar desafio a partir de
   "Meus desafios"). Só o topo fica interativo; cada janela lembra quem a abriu. */
const pilhaModais=[];
const modalTopo = () => pilhaModais[pilhaModais.length-1] || null;

function openModal(sel, focusSel){
  const m=$(sel); if(!m || !m.hidden) return m;
  m._volta=document.activeElement;
  pilhaModais.forEach(x=>{ x.inert=true; });
  pilhaModais.push(m);
  m.hidden=false; m.inert=false;
  SHELL().forEach(el=>{ el.inert=true; });
  const alvo = (focusSel && $(focusSel, m))
    || m.querySelector('input:not([type=hidden]),select,textarea')
    || m.querySelector('button:not([data-close])')
    || m.querySelector('[data-close]');
  alvo && alvo.focus();
  return m;
}
function closeModal(m){
  m = typeof m==='string' ? $(m) : m;
  if(!m || m.hidden) return;
  m.hidden=true;
  const i=pilhaModais.indexOf(m); if(i>=0) pilhaModais.splice(i,1);
  const topo=modalTopo();
  if(topo) topo.inert=false; else SHELL().forEach(el=>{ el.inert=false; });
  const volta=m._volta; m._volta=null;
  if(volta && volta.isConnected && volta.focus) volta.focus();
  m.dispatchEvent(new Event('modal-closed'));
}
/* Troca uma janela por outra mantendo o gatilho original como retorno de foco. */
function swapModal(deSel, paraSel, focusSel){
  const de=$(deSel), volta=de && de._volta;
  if(de){ de._volta=null; closeModal(de); }
  openModal(paraSel, focusSel);
  $(paraSel)._volta=volta;
}

/* Alerta no padrão do iOS. Resolve true/false. Em ação destrutiva, o foco inicial vai
   para "Cancelar": Enter por reflexo não apaga nada. Esc e clique fora = cancelar. */
function askSheet({title, message, confirm='OK', cancel=L('Cancelar','Cancel'), destructive=false}){
  return new Promise(resolve=>{
    const m=$('#alertModal'), ok=$('#alertOk'), no=$('#alertCancel');
    $('#alertTitle').textContent=title;
    $('#alertMsg').textContent=message;
    ok.textContent=confirm; no.textContent=cancel;
    ok.classList.toggle('alert__btn--destructive', destructive);
    let feito=false;
    const fim=v=>{
      if(feito) return; feito=true;
      m.removeEventListener('modal-closed', aoFechar);
      ok.onclick=no.onclick=null;
      closeModal(m); resolve(v);
    };
    const aoFechar=()=>fim(false);
    ok.onclick=()=>fim(true); no.onclick=()=>fim(false);
    m.addEventListener('modal-closed', aoFechar);
    openModal('#alertModal', destructive ? '#alertCancel' : '#alertOk');
  });
}

/* Gravação pendente do caderno (debounce de 400ms). route() e o fechamento da aba a
   executam na hora, para nada digitado ficar só na tela. */
let notesFlush=null;
function flushNotes(){ if(notesFlush){ const f=notesFlush; notesFlush=null; f(); } }
addEventListener('pagehide', flushNotes);
// no iOS o pagehide nem sempre chega ao fechar pelo seletor de apps; ficar oculta chega
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) flushNotes(); });
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) flushNotes(); });

/* anuncia uma mudança pontual para leitor de tela (o <main> não é live region) */
function announce(txt){
  const el=$('#srStatus'); if(!el||!txt) return;
  el.textContent='';                       // força releitura mesmo se o texto repetir
  setTimeout(()=>{ el.textContent=txt; }, 60);
}

/* ═══════════════════ motion / delight ═══════════════════ */
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Tokens definidos em styles.css (--fx-1…6). Se algum dia um deles sumir, o fallback
   impede o confete de voltar a sair transparente sem ninguém perceber. */
const FX_COLORS = ['--fx-1','--fx-2','--fx-3','--fx-4','--fx-5','--fx-6'];
const FX_FALLBACK = '#007AFF';

/* explosão de confete a partir de um ponto (ou do centro de um elemento) */
function confetti(x, y, count=26){
  if(reduceMotion()) return;
  const host=$('#fx'), cs=getComputedStyle(document.documentElement);
  for(let i=0;i<count;i++){
    const p=document.createElement('i'), a=Math.random()*Math.PI*2, v=90+Math.random()*230;
    p.className='confetti';
    p.style.left=x+'px'; p.style.top=y+'px';
    p.style.setProperty('--dx', Math.cos(a)*v+'px');
    p.style.setProperty('--dy', (Math.sin(a)*v-150)+'px');
    p.style.setProperty('--r', (Math.random()*720-360)+'deg');
    p.style.setProperty('--d', (820+Math.random()*520)+'ms');
    p.style.background=cs.getPropertyValue(FX_COLORS[i%FX_COLORS.length]).trim() || FX_FALLBACK;
    if(i%3===0) p.style.borderRadius='50%';
    if(i%5===0){ p.style.width='6px'; p.style.height='14px'; }
    host.appendChild(p);
    setTimeout(()=>p.remove(), 1500);
  }
}
const confettiFrom = (el, count) => {
  if(!el) return;
  const r=el.getBoundingClientRect();
  confetti(r.left+r.width/2, r.top+r.height/2, count);
};

/* rótulo flutuante tipo "+5" saindo de um elemento */
function floatDelta(el, text, kind){
  if(reduceMotion()||!el) return;
  const r=el.getBoundingClientRect(), s=document.createElement('span');
  s.className='fxdelta'+(kind?' fxdelta--'+kind:'');
  s.textContent=text;
  s.style.left=(r.left+r.width/2)+'px';
  s.style.top=(r.top+r.height/2)+'px';
  $('#fx').appendChild(s);
  setTimeout(()=>s.remove(), 1000);
}

/* números que sobem até o valor final */
function countUp(el, to, dur=750){
  if(!el) return;
  if(reduceMotion()||to<=0){ el.textContent=nf(to); return; }
  const t0=performance.now();
  const step=now=>{
    const p=Math.min(1,(now-t0)/dur), e=1-Math.pow(1-p,3);
    el.textContent=nf(Math.round(to*e));
    if(p<1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* anel de progresso desenhando do zero */
function animateRing(host){
  const c=$('.ring .fg',host||document); if(!c) return;
  const target=c.getAttribute('stroke-dasharray');
  if(reduceMotion()) return;
  const total=target.split(' ')[1];
  c.setAttribute('stroke-dasharray','0 '+total);
  requestAnimationFrame(()=>requestAnimationFrame(()=>c.setAttribute('stroke-dasharray',target)));
}

/* Um único AudioContext para o app inteiro. Antes cada som criava um novo e nunca o
   fechava: num cronômetro em loop eram dezenas, e o navegador limita quantos coexistem. */
let audioCtx=null;
function audio(){
  if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==='suspended') audioCtx.resume();
  return audioCtx;
}

/* som suave de conquista (respeita o interruptor em Ajustes) */
function chime(kind='goal'){
  if(DB.sound===false) return;
  try{
    const A=audio();
    const notes = kind==='big' ? [523.25,659.25,783.99,1046.5] : [659.25,987.77];
    notes.forEach((f,i)=>{
      const o=A.createOscillator(), g=A.createGain(), t=A.currentTime+i*0.09;
      o.type='sine'; o.frequency.value=f;
      g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.09,t+.02);
      g.gain.exponentialRampToValueAtTime(.0001,t+.42);
      o.connect(g); g.connect(A.destination); o.start(t); o.stop(t+.45);
    });
  }catch(e){}
}

function beep(times=3){
  if(DB.sound===false) return;
  try{
    const A=audio();
    for(let i=0;i<times;i++){
      const o=A.createOscillator(), g=A.createGain(), t=A.currentTime+i*0.22;
      o.type='sine'; o.frequency.value=i===times-1?1180:880;
      g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.2,t+.012);
      g.gain.exponentialRampToValueAtTime(.0001,t+.18);
      o.connect(g); g.connect(A.destination); o.start(t); o.stop(t+.2);
    }
  }catch(e){}
}
/* ═══════════════════ view · sem desafio (primeira vez) ═══════════════════ */
function viewEmpty(){
  const tot = LEVEL_TOTALS;
  const antigos = challengeList().length;
  return `<div class="stack">
  <section class="card rv"><div class="card__body">
    <img class="heroart" src="assets/hero-fundamentos.webp" width="1600" height="485"
      alt="${L('Ilustração: caderno de fundamentos, estudo de anatomia, as 52 semanas em círculo, as páginas de prompt e um artista desenhando em tablet.',
              'Illustration: a fundamentals sketchbook, an anatomy study, the 52 weeks in a circle, the prompt pages and an artist drawing on a tablet.')}">
    <h1 class="h-2xl">${L('Um ano de fundamentos','A year of fundamentals')}</h1>
    <p class="lede lede--full">${L(`52 semanas de exercício, 12 meses temáticos e 131 páginas de prompt do material
      original. Você escolhe o nível de compromisso; o app cuida das metas, do progresso e das conquistas.`,
      `52 weeks of exercises, 12 themed months and 131 prompt pages from the original material.
      You choose your commitment level; the app takes care of goals, progress and achievements.`)}</p>
    <div class="stats" style="margin-top:26px">
      <div class="stat"><b>52</b><span>${L('Semanas','Weeks')}</span></div>
      <div class="stat"><b>12</b><span>${L('Meses temáticos','Themed months')}</span></div>
      <div class="stat"><b>131</b><span>${L('Páginas de prompt','Prompt pages')}</span></div>
      <div class="stat"><b>4</b><span>${L(`Níveis, de ${nf(tot[3])} a ${nf(tot[0])} desenhos`,`Levels, from ${nf(tot[3])} to ${nf(tot[0])} drawings`)}</span></div>
    </div>
    <div class="actions actions--cta" style="margin-top:26px">
      ${antigos?`<button class="btn btn--neutral btn--lg" id="emptyOpen">${ic('layers')} ${L('Meus desafios','My challenges')}</button>`:''}
      ${typeof contaInicial==='function' ? contaInicial() : ''}
      <a class="btn btn--neutral btn--lg" href="#/grade">${ic('map')} ${L('Ver a grade de estudos','See the study plan')}</a>
      <button class="btn btn--neutral btn--lg" id="emptyImport">${ic('upload')} ${L('Importar progresso','Import progress')}</button>
      <button class="btn btn--lg" id="startBtn">${ic('plus')} ${L('Começar o desafio','Start the challenge')}</button>
    </div>
    <p class="t-sm caption empty-import__dica">${L(`Já usa o app em outro navegador ou computador? Lá, vá em
      Ajustes → Exportar e importe o arquivo aqui.`,
      `Already using the app in another browser or computer? There, go to Settings → Export and import the file here.`)}</p>
    ${typeof contaInicialNota==='function' ? contaInicialNota() : ''}
  </div></section>

  <div class="grid-half">
    <section class="card rv" style="--i:1"><div class="card__body">
      <span class="avatar avatar--md">${ic('target')}</span>
      <h2 class="h-xs" style="margin:12px 0 6px">${L('Como funciona','How it works')}</h2>
      <p class="m-0 t-sm caption">${L(`Cada semana traz exercícios com meta de volume. Você registra
        o que desenhou, consulta as páginas de prompt originais e anota o que observou. O progresso fica
        salvo neste navegador.`,
        `Each week has exercises with a volume goal. You log what you drew, check the original prompt
        pages and note what you observed. Progress is saved in this browser.`)}</p>
    </div></section>
    <section class="card rv" style="--i:2"><div class="card__body">
      <span class="avatar avatar--md avatar--accent">${ic('layers')}</span>
      <h2 class="h-xs" style="margin:12px 0 6px">${L('Vários desafios','Multiple challenges')}</h2>
      <p class="m-0 t-sm caption">${L(`Você pode manter mais de um desafio aberto ao mesmo tempo —
        um em Standard e outro em Light, por exemplo — e alternar entre eles quando quiser.`,
        `You can keep more than one challenge open at the same time — one on Standard and another
        on Light, for example — and switch between them whenever you like.`)}</p>
    </div></section>
  </div>
  </div>`;
}
function bindEmpty(){
  const b=$('#startBtn'); b && b.addEventListener('click',openOnboard);
  const o=$('#emptyOpen'); o && o.addEventListener('click',openChallenges);
  const im=$('#emptyImport'); im && im.addEventListener('click',escolherImportacao);
  typeof ligarContaInicial==='function' && ligarContaInicial();
}

/* ═══════════════════ onboarding ═══════════════════ */
let ob={step:1,name:'',perfis:[],level:'STANDARD',startDate:''};
const OB_PASSOS=4;
const OB_TITLES=()=>L(['Dê um nome ao desafio','O que você quer aprender a desenhar?','Escolha o nível de compromisso','Quando você começa?'],
  ['Name your challenge','What do you want to learn to draw?','Choose your commitment level','When do you start?']);
/* Cards de perfil: usados no onboarding e em Ajustes. Escolha múltipla, pelo menos um. */
const plural = (n, um, varios) => n===1 ? um : varios;
function resumoPerfis(ps, erro){
  if(!ps.length) return `<p class="t-sm perfis__resumo ${erro?'conta__erro':'caption'}" aria-live="polite">${erro
    ? L('Escolha pelo menos um perfil para continuar.','Pick at least one profile to continue.')
    : L('Escolha um ou mais perfis. Cada um termina num objetivo final.','Pick one or more profiles. Each one ends in a final goal.')}</p>`;
  const ws=semanasDe(ps), nm=mesesDe(ws).length;
  return `<p class="t-sm caption perfis__resumo" aria-live="polite">${L(
    `Seu desafio: <strong class="txt-label">${ps.length} ${plural(ps.length,'perfil','perfis')} · ${ws.length} semanas</strong> em ${nm} meses, `+
      `com ${ps.length} ${plural(ps.length,'objetivo final','objetivos finais')}. Dá para trocar depois em Ajustes.`,
    `Your challenge: <strong class="txt-label">${ps.length} ${plural(ps.length,'profile','profiles')} · ${ws.length} weeks</strong> across ${nm} months, `+
      `with ${ps.length} final ${plural(ps.length,'goal','goals')}. You can change this later in Settings.`)}</p>`;
}
function cardsPerfil(sel, attr, erro){
  const ps=normPerfis(sel);
  return `<div class="perfis" role="group" aria-label="${L('Perfil de artista','Artist profile')}">
    ${PERFIS.map(p=>{ const on=ps.includes(p.id);
      return `<button type="button" class="lvl perfil ${on?'lvl--on':''}" ${attr}="${p.id}" role="checkbox" aria-checked="${on}">
      <div class="between"><span class="row" style="gap:10px"><span class="avatar avatar--sm ${on?'':'avatar--neutral'}">${ic(p.ic,16)}</span>
        <strong class="h-xs">${esc(perfilNome(p))}</strong></span><span class="lvl__dot"></span></div>
      <p class="m-0 t-sm caption">${esc(L(p.d,p.de))}</p>
      <p class="m-0 t-sm perfil__obj">${ic('target',16)}<span><strong class="txt-label">${L('Objetivo final:','Final goal:')}</strong> ${esc(perfilObj(p))}</span></p>
      <span class="pill pill--neutral">${p.w.length} ${L('semanas','weeks')}</span></button>`; }).join('')}
  </div>
  ${resumoPerfis(ps, erro)}`;
}
function alternarPerfil(lista, id){
  const ps=normPerfis(lista);
  return ps.includes(id) ? ps.filter(x=>x!==id) : normPerfis([...ps,id]);
}

function openOnboard(){
  if(typeof exigirConta==='function' && exigirConta('comecar')) return;   // novo usuário: conta antes
  ob={step:1, name:'Challenge 52'+(challengeList().length?' #'+(challengeList().length+1):''),
      perfis:[], level:'STANDARD', startDate:today()};
  paintOnboard();
  // vindo de "Meus desafios": troca a janela e mantém o gatilho original como retorno de foco
  if(!$('#challengesModal').hidden) swapModal('#challengesModal','#onboardModal','#obName');
  else openModal('#onboardModal','#obName');
}
function paintOnboard(dir){
  const obWs = semanasDe(ob.perfis), tot = totaisDe(obWs), dias = obWs.length*7;
  $('#obStep').textContent=L('Passo '+ob.step+' de '+OB_PASSOS,'Step '+ob.step+' of '+OB_PASSOS);
  $('#obTitle').textContent=OB_TITLES()[ob.step-1];
  $('#obBar').style.width=(ob.step/OB_PASSOS*100)+'%';
  $('#obBack').hidden = ob.step===1;          // hidden, não visibility: no mobile ocuparia meia largura
  $('#obBack').textContent = L('Voltar','Back');
  $('#obNext').textContent = ob.step===OB_PASSOS ? L('Começar o desafio','Start the challenge') : L('Continuar','Continue');
  const body=$('#obBody');
  if(dir && !reduceMotion()){
    body.classList.remove('ob-in','ob-back'); void body.offsetWidth;
    body.classList.add(dir==='back'?'ob-back':'ob-in');
  }

  if(ob.step===1){
    body.innerHTML=`<div class="field">
      <label for="obName">${L('Nome do desafio','Challenge name')}</label>
      <input class="input" id="obName" maxlength="60" value="${esc(ob.name)}" placeholder="Challenge 52">
      <span class="hint">${L('Serve para você diferenciar desafios — “Challenge 52 digital”, “segunda volta”, etc.',
        'Helps you tell challenges apart — “Digital Challenge 52”, “second round”, etc.')}</span>
    </div>`;
    const i=$('#obName');
    i.addEventListener('input',()=>{ ob.name=i.value; });
    i.addEventListener('keydown',e=>{ if(e.key==='Enter') $('#obNext').click(); });
    setTimeout(()=>{ i.focus(); i.select(); },60);
  }

  if(ob.step===2){
    body.innerHTML=cardsPerfil(ob.perfis,'data-obperfil',ob.erroPerfil);
    $$('[data-obperfil]',body).forEach(b=>b.addEventListener('click',()=>{
      ob.perfis=alternarPerfil(ob.perfis,b.dataset.obperfil); ob.erroPerfil=false; paintOnboard();
      const f=$(`[data-obperfil="${b.dataset.obperfil}"]`,body); f && f.focus();
    }));
  }

  if(ob.step===3){
    body.innerHTML=`<div class="oblevels" role="radiogroup" aria-label="${L('Nível de compromisso','Commitment level')}">
      ${LEVELS.map((l,i)=>`<button class="lvl ${ob.level===l.id?'lvl--on':''}" data-oblvl="${l.id}"
        role="radio" aria-checked="${ob.level===l.id}">
        <div class="between"><strong class="h-xs">${l.label}</strong><span class="lvl__dot"></span></div>
        <div class="gap-6 row">
          <span class="pill pill--neutral">${nf(tot[i])} ${L('desenhos','drawings')}</span>
          <span class="pill pill--neutral">~${Math.ceil(tot[i]/dias)}/${L('dia','day')}</span>
        </div>
        <p class="m-0 t-sm caption">${esc(lvDesc(l))}</p></button>`).join('')}
    </div>
    <p class="t-sm caption" style="margin:14px 0 0">${L(`Pode trocar depois em Ajustes — as metas se recalculam
      e o que você já registrou é preservado.`,`You can change it later in Settings — goals are recalculated
      and everything you have logged is kept.`)}</p>`;
    $$('[data-oblvl]',body).forEach(b=>b.addEventListener('click',()=>{ ob.level=b.dataset.oblvl; paintOnboard(); }));
  }

  if(ob.step===4){
    const i=LEVELS.findIndex(l=>l.id===ob.level);
    body.innerHTML=`<div class="field" style="margin-bottom:18px">
      <label for="obDate">${L('Data de início da semana 1','Week 1 start date')}</label>
      <input class="input" type="date" id="obDate" value="${esc(ob.startDate)}">
      <span class="hint">${L('Opcional. Com data, cada semana mostra seu intervalo e o painel calcula a meta diária.',
        'Optional. With a date, each week shows its date range and the dashboard works out a daily goal.')}</span>
    </div>
    <dl class="obsum">
      <div><dt>${L('Nome','Name')}</dt><dd>${esc((ob.name||'').trim()||'Challenge 52')}</dd></div>
      <div><dt>${plural(normPerfis(ob.perfis).length,L('Perfil','Profile'),L('Perfis','Profiles'))}</dt><dd>${esc(nomePerfis(ob.perfis))}</dd></div>
      <div><dt>${plural(normPerfis(ob.perfis).length,L('Objetivo final','Final goal'),L('Objetivos finais','Final goals'))}</dt>
        <dd>${PERFIS.filter(p=>normPerfis(ob.perfis).includes(p.id)).map(p=>esc(perfilObj(p).replace(/\.$/,''))).join('; ')}</dd></div>
      <div><dt>${L('Nível','Level')}</dt><dd>${LEVELS[i].label}</dd></div>
      <div><dt>${L('Volume total','Total volume')}</dt><dd>${nf(tot[i])} ${L('desenhos','drawings')} · ~${Math.ceil(tot[i]/dias)}/${L('dia','day')}</dd></div>
      <div><dt>${L('Duração','Duration')}</dt><dd>${L(`${obWs.length} semanas · ${mesesDe(obWs).length} meses`,`${obWs.length} weeks · ${mesesDe(obWs).length} months`)}</dd></div>
    </dl>`;
    const d=$('#obDate'); d.addEventListener('change',()=>{ ob.startDate=d.value; });
  }
}
function obNext(){
  if(ob.step===2 && !normPerfis(ob.perfis).length){        // perfil é obrigatório
    ob.erroPerfil=true; paintOnboard(); const f=$('[data-obperfil]'); f && f.focus(); return;
  }
  if(ob.step<OB_PASSOS){ ob.step++; paintOnboard('fwd'); return; }
  const c=createChallenge(ob);
  closeModal('#onboardModal');
  buildChrome(); applyTheme();
  location.hash='#/painel'; route();
  confetti(innerWidth/2, innerHeight*0.3, 54);
  chime('big');
  toast(L('Desafio criado','Challenge created'), c.name+L(' · nível ',' · level ')+LEVELS[lvIdx()].label, 'layers');
}

/* ═══════════════════ meus desafios ═══════════════════ */
function openChallenges(){ paintChallenges($('#chList')); openModal('#challengesModal'); }

/* Apagar desafio: um só lugar (antes o mesmo código, com o mesmo confirm, existia em dois). */
async function apagarDesafio(id){
  if(!temDesafio(DB,id)) return false;
  const c=DB.challenges[id];
  const n=Object.values(c.counts).reduce((a,x)=>a+x,0);
  const ok=await askSheet({
    title:L(`Apagar “${c.name}”?`,`Delete “${c.name}”?`),
    message:L(`${nf(n)} desenho${n===1?'':'s'} registrado${n===1?'':'s'}, anotações e conquistas deste desafio `+
              `serão apagados. Os outros desafios não são afetados.`,
              `${nf(n)} logged drawing${n===1?'':'s'}, notes and achievements of this challenge will be deleted. `+
              `Your other challenges are not affected.`),
    confirm:L('Apagar','Delete'), destructive:true });
  if(!ok) return false;
  deleteChallenge(id);
  return true;
}

/* Desenha a lista de desafios em `el` — a janela "Meus desafios" ou a página Ajustes — e liga
   as ações ali mesmo. Antes Ajustes desenhava na janela escondida e copiava o HTML de lá. */
function paintChallenges(el){
  const naJanela = el.id==='chList';
  const list=challengeList();
  if(!list.length){
    el.innerHTML=vazio({ icone:'layers', titulo:L('Nenhum desafio','No challenges'),
      texto:L('Crie um desafio para escolher o nível e começar a registrar seus desenhos.',
              'Create a challenge to choose your level and start logging your drawings.') });
    return;
  }
  el.innerHTML=`<div class="chlist">${list.map(c=>{
    const {d,g,wn,dw,tw}=withChallenge(c, ()=>({ d:grandDone(), g:grandGoal(), wn:nowWeek(), dw:doneWeeks(), tw:TOT() }));
    const on=c.id===DB.active, p=g?d/g:0;
    return `<div class="chrow ${on?'chrow--on':''}">
      <span class="chrow__ring">${ring(p,42,5)}<span>${pc(p)}%</span></span>
      <div class="chrow__i">
        <b>${esc(c.name)}</b>
        <div class="chrow__meta">
          ${on?`<span class="pill pill--primary">${L('Ativo','Active')}</span>`:''}
          <span class="pill pill--neutral">${LEVELS[Math.max(0,LEVELS.findIndex(l=>l.id===c.level))].label}</span>
          <span class="pill pill--neutral">${L(`semana ${wn} · ${dw}/${tw} fechadas`,`week ${wn} · ${dw}/${tw} done`)}</span>
        </div>
      </div>
      <div class="gap-6 actions chrow__acoes">
        ${on?`<button class="btn btn--contorno btn--sm" data-leave="1" aria-label="${L('Sair de','Leave')} ${esc(c.name)}">${L('Sair','Leave')}</button>`
            :`<button class="btn btn--secondary btn--sm" data-act="${esc(c.id)}" aria-label="${L('Ativar','Activate')} ${esc(c.name)}">${L('Ativar','Activate')}</button>`}
        <button class="btn btn--ghost btn--sm btn--icon is-destructive" data-del="${esc(c.id)}"
          title="${L('Apagar desafio','Delete challenge')}" aria-label="${L('Apagar','Delete')} ${esc(c.name)}">${ic('trash',16)}</button>
      </div>
    </div>`;
  }).join('')}</div>`;

  // na janela: fecha e volta ao painel. Em Ajustes: ativar fica na página; sair vai ao painel.
  $$('[data-act]',el).forEach(b=>b.addEventListener('click',()=>{
    activateChallenge(b.dataset.act);
    if(naJanela){ closeModal('#challengesModal'); location.hash='#/painel'; }
    buildChrome(); route();
  }));
  $$('[data-leave]',el).forEach(b=>b.addEventListener('click',()=>{
    leaveChallenge();
    if(naJanela) closeModal('#challengesModal');
    buildChrome(); location.hash='#/painel'; route();
  }));
  $$('[data-del]',el).forEach(b=>b.addEventListener('click',async()=>{
    if(!await apagarDesafio(b.dataset.del)) return;
    buildChrome(); route();
    if(!naJanela) return;                       // em Ajustes, route() já redesenhou a lista
    if(!S) closeModal('#challengesModal');
    else { paintChallenges(el); $('button',el)?.focus(); }   // foco não fica órfão na linha apagada
  }));
}

/* ═══════════════════ view · painel ═══════════════════ */
function viewPainel(){
  const g={done:grandDone(), goal:grandGoal()}, p=g.goal?g.done/g.goal:0;
  const rk=rank(), st=streak(), wn=nowWeek(), w=week(wn), wt=weekTotals(w), m=mesDe(w.month);
  const dates=weekDates(wn), restante=wt.goal-wt.done;
  const diasRest = dates && dates.active ? Math.max(1, dates.diasRest) : 7;   // hoje conta
  const perDay = Math.max(1, Math.ceil(restante/diasRest));
  const concluido = doneWeeks()===TOT();

  /* Título = onde você está (era o slogan fixo "Um ano de fundamentos" a cada visita).
     Patente saiu daqui: tem card próprio logo abaixo. Com as 52 semanas feitas, o hero
     vira o encerramento em vez de "Continuar semana 52". */
  const heroTexto = concluido
    ? `<h1 class="h-2xl hero__title">${L('Challenge 52 concluído','Challenge 52 complete')}</h1>
       <p class="lede">${L(`${nf(total())} desenhos em ${TOT()} semanas. Patente final: ${esc(rk.name)}.`,
                           `${nf(total())} drawings in ${TOT()} weeks. Final rank: ${esc(rk.name)}.`)}</p>
       <div class="actions actions--cta" style="margin-top:22px">
         <button class="btn btn--neutral btn--lg" id="heroNovo">${ic('plus')} ${L('Começar outro desafio','Start another challenge')}</button>
         <a class="btn btn--lg" href="#/conquistas">${ic('trophy')} ${L('Ver conquistas','See achievements')}</a>
       </div>`
    : `<h1 class="h-2xl hero__title">${completo() ? L(`Semana ${wn} de 52`,`Week ${wn} of 52`) : L(`Semana ${wn}`,`Week ${wn}`)}</h1>
       <p class="lede">${esc(rotuloMes(m))}${completo()?'':
         ' · '+L(`${posSemana(wn)+1}ª de ${TOT()} no seu perfil`,`${posSemana(wn)+1} of ${TOT()} in your profile`)}</p>
       <div class="actions actions--cta" style="margin-top:22px">
         <a class="btn btn--neutral btn--lg" href="#/mapa">${ic('map')} ${L('Ver mapa','See map')}</a>
         <a class="btn btn--lg" href="#/semana/${wn}">${L('Continuar semana','Continue week')} ${wn} ${ic('arrow')}</a>
       </div>`;

  return `<div class="stack">

  <section class="card card--hero rv">
    <div class="card__body hero">
      <div>
        <div class="gap-6 row">
          <span class="pill pill--neutral">${ic('target',14)} ${L(`Nível ${LEVELS[lvIdx()].label}`,`${LEVELS[lvIdx()].label} level`)}</span>
        </div>
        ${heroTexto}
      </div>
      <div class="ringwrap">${ring(p)}
        <div><b class="h-md ring__pct">${pc(p)}%</b>
          <span class="t-xs caption">${L('do desafio','of the challenge')}</span></div>
      </div>
    </div>
  </section>

  <section class="stats rv" style="--i:1">
    <div class="stat"><b><span data-up="${doneWeeks()}">0</span><small>/${TOT()}</small></b><span>${L('Semanas fechadas','Weeks done')}</span></div>
    <div class="stat"><b data-up="${total()}">0</b><span>${L('Desenhos registrados','Drawings logged')}</span></div>
    <div class="stat ${st.cur>0?'stat--hl':''}"><b data-up="${st.cur}">0</b><span>${L('Dias em sequência','Day streak')}</span></div>
    <div class="stat"><b data-up="${st.best}">0</b><span>${L('Melhor sequência','Best streak')}</span></div>
    <div class="stat"><b data-up="${rk.xp}">0</b><span>${L('XP acumulado','Total XP')}</span></div>
  </section>

  <section class="card rv" style="--i:2"><div class="card__body">
    <div class="between" style="margin-bottom:10px">
      <div class="row" style="gap:8px">
        <span class="pill pill--neutral">${L('Patente','Rank')} ${rk.i+1}/${rk.n}</span>
        <strong class="h-xs">${esc(rk.name)}</strong>
      </div>
      <span class="t-sm caption">${rk.next
        ? L(`Próxima: <strong class="txt-label">${esc(rk.next)}</strong> — faltam ${nf(rk.to-rk.xp)} XP`,
            `Next: <strong class="txt-label">${esc(rk.next)}</strong> — ${nf(rk.to-rk.xp)} XP to go`)
        : L('Patente máxima alcançada','Highest rank reached')}</span>
    </div>
    <div class="track track--lg" role="progressbar" aria-valuenow="${pc(rk.pct)}"
      aria-valuemin="0" aria-valuemax="100" aria-label="${L('Progresso até a próxima patente','Progress to the next rank')}"
      aria-valuetext="${L(`${pc(rk.pct)}% da patente ${esc(rk.name)}${rk.next?', próxima: '+esc(rk.next):''}`,
                          `${pc(rk.pct)}% of rank ${esc(rk.name)}${rk.next?', next: '+esc(rk.next):''}`)}">
      <div class="fill rankbar-shine" style="width:${pc(rk.pct)}%"></div></div>
  </div></section>

  <div class="grid-2">
    <section class="card rv" style="--i:3">
      <div class="card__head between">
        <h2 class="m-0 eyebrow">${L('Continuar de onde parou','Pick up where you left off')}</h2>
        ${dates?`<span class="pill pill--neutral">${ic('calendar',14)} ${esc(dates.label)}</span>`:''}
      </div>
      <div class="card__body">
        <div class="row" style="gap:14px;align-items:flex-start">
          <span class="avatar avatar--xl avatar--sq">${String(wn).padStart(2,'0')}</span>
          <div style="flex:1;min-width:0">
            <h2 class="h-sm">${esc(wTitle(w))}</h2>
          </div>
        </div>
        <div class="stack" style="gap:12px;margin-top:20px">
          ${w.ex.map((e,i)=>{const t=target(w,i),c=Math.min(got(w,i),t);return `
            <div>
              <div class="between" style="margin-bottom:5px">
                <span class="t-sm">${esc(exName(e))}</span>
                <span class="t-sm caption num">${c}/${t}</span>
              </div>${bar(c/t, c>=t?'fill--success':'')}
            </div>`;}).join('')}
        </div>
      </div>
      <div class="card__foot between card__foot--cta">
        <span class="t-sm">${restante>0
          ? L(`Faltam <strong>${restante}</strong> desenhos · cerca de <strong>${perDay}/dia</strong>`,
              `<strong>${restante}</strong> drawings to go · about <strong>${perDay}/day</strong>`)
          : L('Semana completa. Bom trabalho.','Week complete. Nice work.')}</span>
        <a class="btn btn--sm" href="#/semana/${wn}">${L('Abrir semana','Open week')} ${ic('arrow',16)}</a>
      </div>
    </section>

    <div class="stack">
      <section class="card rv" style="--i:4">
        <div class="card__head between">
          <h2 class="m-0 eyebrow">${L('Últimos 6 meses','Last 6 months')}</h2>
          ${st.cur>0?`<span class="pill pill--warning"><span class="flicker">${ic('flame',14)}</span> ${st.cur} ${L('dia','day')}${st.cur>1?'s':''}</span>`:''}
        </div>
        <div class="card__body">
          ${heatmapOuVazio(wn)}
        </div>
      </section>

      <section class="card card--accent rv" style="--i:5"><div class="card__body">
        <div class="gap-10 row">
          <span class="avatar avatar--md avatar--accent">${ic('dice')}</span>
          <div><h2 class="h-xs">${L('Roleta de aquecimento','Warm-up wheel')}</h2>
            <p class="m-0 t-xs caption">${L('Uma missão curta entre os exercícios em aberto','A short mission from your open exercises')}</p></div>
        </div>
        <p class="h-xs roleta__out" id="roletaOut">${L('Gire para receber uma missão.','Spin to get a mission.')}</p>
        <div class="actions actions--cta" style="margin-top:14px">
          <button class="btn btn--secondary btn--sm" id="roletaBtn">${ic('dice',16)} ${L('Girar','Spin')}</button>
        </div>
      </div></section>
    </div>
  </div>

  <section class="rv" style="--i:6">
    <div class="between between--cta" style="margin-bottom:14px">
      <div><p class="eyebrow">${L('A jornada','The journey')}</p><h2 class="h-sm">${L(`${MES().length} meses temáticos`,`${MES().length} themed months`)}</h2></div>
      <a class="btn btn--ghost btn--sm" href="#/mapa">${L('Ver todas as semanas','See all weeks')} ${ic('arrow',16)}</a>
    </div>
    <div class="cardgrid">
      ${MES().map(mm=>{
        const p2=monthPct(mm.n), done=monthDone(mm.n), nws=WK().filter(w=>w.month===mm.n).length;
        return `<a class="wk ${done?'wk--done':''}" href="#/mapa" data-jump="m${mm.n}">
          <div class="wk__top">
            <span class="avatar avatar--sm ${done?'avatar--success':''}">${String(mm.n).padStart(2,'0')}</span>
            ${done?`<span class="pill pill--success">${ic('check',14)}</span>`:`<span class="t-xs caption num">${pc(p2)}%</span>`}
          </div>
          <div class="wk__t">${esc(mTitle(mm))}</div>
          ${bar(p2, done?'fill--success':'', 'track--sm')}
          <div class="wk__foot"><span>${completo() ? `${L('Semanas','Weeks')} ${mm.first}–${mm.last}` : L(`${nws} semana${nws>1?'s':''}`,`${nws} week${nws>1?'s':''}`)}</span></div></a>`;
      }).join('')}
    </div>
  </section>
  </div>`;
}

/* Sem nenhum dia com registro nos 6 meses, 188 quadrados cinza não dizem nada: mostra o que falta. */
function heatmapOuVazio(wn){
  const desde=new Date(); desde.setDate(desde.getDate()-188);
  const recente=Object.entries(S.log).some(([k,v])=>v>0 && k>=iso(desde));
  if(!recente) return vazio({ icone:'calendar',
    titulo: total() ? L('Nenhum registro nos últimos 6 meses','Nothing logged in the last 6 months')
                    : L('Nenhum dia registrado','No days logged'),
    texto: L(`Cada dia em que você registra desenhos acende um quadrado aqui. Comece pela semana ${wn}.`,
             `Each day you log drawings lights up a square here. Start with week ${wn}.`) });
  return `${heatmap()}
    <div class="heatfoot">
      <span class="t-xs caption">${L('Um quadrado por dia. Toque para ampliar.','One square per day. Tap to expand.')}</span>
      ${heatKey()}
    </div>`;
}
/* Os últimos ~6 meses em semanas completas (domingo a sábado), até hoje. Base do grid do
   painel e da janela de detalhes. */
function heatData(){
  const end=new Date(); end.setHours(12,0,0,0);
  const start=new Date(end); start.setDate(start.getDate()-181);
  start.setDate(start.getDate()-start.getDay());
  const days=[]; let ativos=0, desenhos=0, melhor={v:0,k:''};
  for(let d=new Date(start); d<=end; d.setDate(d.getDate()+1)){
    const k=iso(d), v=S.log[k]||0, i=days.length;
    if(v>0){ ativos++; desenhos+=v; if(v>melhor.v) melhor={v,k}; }
    days.push({ k, v, i, w:Math.floor(i/7), d:i%7, l: v===0?0:v<5?1:v<15?2:v<35?3:4 });
  }
  return { days, cols:Math.ceil(days.length/7), ativos, desenhos, melhor, st:streak() };
}
const dataBR = (k, opt) => new Date(k+'T12:00:00').toLocaleDateString(loc(), opt);
const heatKey = () => `<span class="heatkey" aria-hidden="true">${L('menos','less')}
        <i data-l="0"></i><i data-l="1"></i><i data-l="2"></i><i data-l="3"></i><i data-l="4"></i>
      ${L('mais','more')}</span>`;
/* "3 desenhos" / "nenhum desenho" — usado nas dicas e rótulos do grid */
const desenhosTxt = v => v ? nf(v)+' '+L('desenho'+(v>1?'s':''),'drawing'+(v>1?'s':'')) : L('nenhum desenho','no drawings');

function heatmap(){
  const H=heatData();
  const cells=H.days.map(x=>`<i data-l="${x.l}" class="${x.k===today()?'today':''}" style="--c:${x.i}"
    title="${dataBR(x.k)}${x.k===today()?L(' (hoje)',' (today)'):''}: ${desenhosTxt(x.v)}"></i>`);
  // 188 células coloridas não dizem nada a quem não vê: o resumo é a alternativa textual
  const resumo = H.ativos
    ? L(`Atividade dos últimos 6 meses: ${H.ativos} dia${H.ativos>1?'s':''} com registro, `+
        `${nf(H.desenhos)} desenhos no total, melhor dia ${dataBR(H.melhor.k)} com ${H.melhor.v}. `+
        `Sequência atual de ${H.st.cur} dia${H.st.cur===1?'':'s'}, melhor de ${H.st.best}.`,
        `Activity in the last 6 months: ${H.ativos} day${H.ativos>1?'s':''} with drawings, `+
        `${nf(H.desenhos)} drawings in total, best day ${dataBR(H.melhor.k)} with ${H.melhor.v}. `+
        `Current streak of ${H.st.cur} day${H.st.cur===1?'':'s'}, best ${H.st.best}.`)
    : L('Atividade dos últimos 6 meses: nenhum registro ainda.','Activity in the last 6 months: nothing logged yet.');
  // o grid inteiro é o botão que abre os detalhes; as colunas dividem a largura do card
  return `<button type="button" class="heatbtn" id="heatOpen" aria-haspopup="dialog"
    aria-label="${esc(resumo)} ${L('Ver detalhes por dia.','See details by day.')}">
    <span class="heat" style="--cols:${H.cols}" aria-hidden="true">${cells.join('')}</span></button>`;
}

/* ── janela de detalhes: grid maior, dia selecionado, números do período e totais por mês ── */
const DIAS_SEM=()=>L(['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],['Sun','Mon','Tue','Wed','Thu','Fri','Sat']);
let heatSel=null;
function semanaDoDesafio(k){
  if(!S.startDate) return null;
  const i=Math.floor((Date.parse(k)-Date.parse(S.startDate))/864e5/7);
  return i>=0 && i<TOT() ? WK()[i].n : null;
}
function heatDia(x){
  const hoje=x.k===today(), ano=x.k.slice(0,4)!==today().slice(0,4);
  const data=dataBR(x.k,{weekday:'long', day:'numeric', month:'long', ...(ano?{year:'numeric'}:{})});
  const n=semanaDoDesafio(x.k);
  const meta=[hoje?L('Hoje','Today'):'', n?L(`Semana ${n} do desafio`,`Week ${n} of the challenge`):''].filter(Boolean).join(' · ');
  return `<div class="hday__txt">
      <p class="hday__data">${esc(data)}</p>
      <p class="hday__meta">${meta || '&nbsp;'}</p>
    </div>
    <div class="hday__n">${x.v
      ? `<b>${nf(x.v)}</b><span>${L('desenho','drawing')}${x.v>1?'s':''}</span>`
      : `<span class="hday__zero">${L('Nenhum desenho','No drawings')}</span>`}</div>
    ${n?`<a class="btn btn--contorno btn--sm hday__go" href="#/semana/${n}">${L('Abrir semana','Open week')} ${ic('arrow',16)}</a>`:''}`;
}
function heatDetail(){
  const H=heatData(), hoje=today();
  if(!heatSel || !H.days.some(x=>x.k===heatSel)) heatSel=hoje;
  // rótulos de mês na semana em que o mês começa; o primeiro some se o seguinte estiver colado
  const meses=[]; H.days.forEach(x=>{
    if(x.i===0 || x.k.endsWith('-01')) meses.push({ w:x.w, k:x.k });
  });
  if(meses.length>1 && meses[1].w-meses[0].w<3) meses.shift();
  const fmtMes = k => dataBR(k,{month:'short'}).replace('.','');
  // totais por mês do período (o primeiro mês pode estar parcial)
  const porMes={}; H.days.forEach(x=>{ const m=x.k.slice(0,7);
    (porMes[m]=porMes[m]||{v:0,dias:0}); porMes[m].v+=x.v; if(x.v) porMes[m].dias++; });
  const mesesLista=Object.entries(porMes).reverse(), maxMes=Math.max(1,...mesesLista.map(([,o])=>o.v));
  const media = H.ativos ? Math.round(H.desenhos/H.ativos) : 0;
  const sel=H.days.find(x=>x.k===heatSel);

  return `
  <div class="stats hstats">
    <div class="stat"><b>${nf(H.ativos)}</b><span>${L('Dias com registro','Days with drawings')}</span></div>
    <div class="stat"><b>${nf(H.desenhos)}</b><span>${L('Desenhos','Drawings')}</span></div>
    <div class="stat"><b>${nf(media)}</b><span>${L('Média por dia ativo','Average per active day')}</span></div>
    <div class="stat ${H.st.cur>0?'stat--hl':''}"><b>${H.st.cur}<small>/${H.st.best}</small></b><span>${L('Sequência atual / melhor','Current / best streak')}</span></div>
  </div>

  <div class="hday" id="heatDia">${heatDia(sel)}</div>

  <div class="hgridwrap">
    <div class="hgrid" id="heatGrid" role="group" aria-label="${L('Desenhos por dia. Use as setas para navegar.','Drawings per day. Use the arrow keys to move.')}"
      style="--cols:${H.cols}">
      ${DIAS_SEM().map((d,i)=>`<span class="hwd" style="--d:${i}" aria-hidden="true">${d}</span>`).join('')}
      ${meses.map(m=>`<span class="hmo" style="--w:${m.w}" aria-hidden="true">${esc(fmtMes(m.k))}</span>`).join('')}
      ${H.days.map(x=>`<button type="button" class="hcell${x.k===hoje?' today':''}${x.k===heatSel?' is-sel':''}"
        data-l="${x.l}" data-i="${x.i}" data-k="${x.k}" style="--w:${x.w};--d:${x.d}"
        tabindex="${x.k===heatSel?0:-1}"
        title="${esc(dataBR(x.k,{weekday:'short',day:'numeric',month:'short'}))}${x.k===hoje?L(' (hoje)',' (today)'):''}: ${desenhosTxt(x.v)}"
        aria-label="${esc(dataBR(x.k,{weekday:'long',day:'numeric',month:'long'}))}: ${desenhosTxt(x.v)}${x.k===hoje?L(', hoje',', today'):''}"><span>${Number(x.k.slice(8))}</span></button>`).join('')}
    </div>
    <div class="between hgrid__foot">
      <span class="t-xs caption hlegenda">${L('Passe o mouse ou toque em um dia para ver a data','Hover or tap a day to see its date')} <span class="hlegenda__hoje" aria-hidden="true"></span> ${L('Hoje','Today')}</span>
      ${heatKey()}
    </div>
  </div>

  <h3 class="hmes__t">${L('Por mês','By month')}</h3>
  <ul class="hmes">
    ${mesesLista.map(([m,o])=>`<li>
      <span class="hmes__nome">${esc(dataBR(m+'-15',{month:'long', year:'numeric'}))}</span>
      ${bar(o.v/maxMes,'','track--sm')}
      <span class="hmes__v">${o.v?L(`<b>${nf(o.v)}</b> em ${o.dias} dia${o.dias>1?'s':''}`,`<b>${nf(o.v)}</b> in ${o.dias} day${o.dias>1?'s':''}`):'—'}</span>
    </li>`).join('')}
  </ul>`;
}
function openHeat(){
  heatSel=today();
  $('#heatBody').innerHTML=heatDetail();
  bindHeat();
  openModal('#heatModal','#heatGrid .is-sel');
  const sel=$('#heatGrid .is-sel'); sel && sel.scrollIntoView({block:'nearest', inline:'nearest'});
}
function bindHeat(){
  const g=$('#heatGrid'); if(!g) return;
  const cells=$$('.hcell',g);
  const escolher=(b, foco=true)=>{
    cells.forEach(c=>{ c.classList.toggle('is-sel',c===b); c.tabIndex = c===b ? 0 : -1; });
    heatSel=b.dataset.k;
    const H=heatData(), x=H.days.find(d=>d.k===heatSel);
    $('#heatDia').innerHTML=heatDia(x); ligarIrSemana();
    if(foco) b.focus();
  };
  const ligarIrSemana=()=>{ const a=$('#heatDia .hday__go'); a && a.addEventListener('click',()=>closeModal('#heatModal')); };
  ligarIrSemana();
  g.addEventListener('click',e=>{ const b=e.target.closest('.hcell'); b && escolher(b); });
  g.addEventListener('keydown',e=>{
    const b=e.target.closest('.hcell'); if(!b) return;
    // no layout largo as colunas são semanas; no estreito (celular) as linhas são semanas
    const largo=getComputedStyle(g).getPropertyValue('--largo').trim()==='1';
    const passo={ ArrowLeft: largo?-7:-1, ArrowRight: largo?7:1, ArrowUp: largo?-1:-7, ArrowDown: largo?1:7 }[e.key];
    let i=Number(b.dataset.i);
    if(passo!==undefined) i+=passo;
    else if(e.key==='Home') i=0;
    else if(e.key==='End') i=cells.length-1;
    else return;
    e.preventDefault();
    const alvo=cells[Math.max(0,Math.min(cells.length-1,i))];
    escolher(alvo); alvo.scrollIntoView({block:'nearest', inline:'nearest'});
  });
}

/* ═══════════════════ view · mapa ═══════════════════ */
function viewMapa(){
  return `<div class="stack">
  <header class="pagehead rv">
    <p class="eyebrow">${L('Mapa do desafio','Challenge map')}</p>
    <h1 class="h-xl">${L(`${TOT()} semanas, ${MES().length} territórios`,`${TOT()} weeks, ${MES().length} territories`)}</h1>
    <p class="lede lede--full">${L(`${doneWeeks()} de ${TOT()} semanas concluídas. Abra qualquer semana para ver as metas e o material.`,
      `${doneWeeks()} of ${TOT()} weeks completed. Open any week to see its goals and material.`)}${completo()?'':
      ' '+L(`Perfil: ${esc(nomePerfis(S.perfis))}.`,`Profile: ${esc(nomePerfis(S.perfis))}.`)}</p>
    <div class="segmented segmented--fill" id="filters" style="margin-top:18px" role="radiogroup" aria-label="${L('Filtrar semanas','Filter weeks')}">
      <button data-f="all" role="radio" aria-checked="true">${L('Todas','All')}</button>
      <button data-f="open" role="radio" aria-checked="false">${L('Em aberto','Open')}</button>
      <button data-f="done" role="radio" aria-checked="false">${L('Concluídas','Completed')}</button>
    </div>
  </header>

  ${vazio({ icone:'check', titulo:L('Nenhuma semana concluída','No weeks completed'),
      texto:L(`Uma semana conta como concluída quando todas as metas dela são batidas no nível `+
              `${LEVELS[lvIdx()].label}. A próxima é a semana ${nowWeek()}.`,
              `A week counts as completed when all its goals are met on the ${LEVELS[lvIdx()].label} level. `+
              `The next one is week ${nowWeek()}.`),
      acao:`<a class="btn" href="#/semana/${nowWeek()}">${L('Abrir semana','Open week')} ${nowWeek()} ${ic('arrow',18)}</a>`,
      attrs:'data-vazio="done" hidden' })}
  ${vazio({ icone:'trophy', titulo:L('Nenhuma semana em aberto','No open weeks'),
      texto:L('Você concluiu todas as semanas do desafio.','You completed every week of the challenge.'),
      acao:`<a class="btn" href="#/conquistas">${L('Ver conquistas','See achievements')} ${ic('arrow',18)}</a>`,
      attrs:'data-vazio="open" hidden' })}

  ${MES().map((m,mi)=>{
    const ws=WK().filter(w=>w.month===m.n), p=monthPct(m.n), done=monthDone(m.n);
    return `<section class="monthsec rv" id="m${m.n}" style="--i:${1+mi*0.3}">
      <div class="monthsec__head">
        <div class="between">
          <div class="row" style="gap:12px">
            <span class="avatar avatar--lg avatar--sq ${done?'avatar--success':''}">${String(m.n).padStart(2,'0')}</span>
            <div>
              <h2 class="h-sm">${esc(mTitle(m))}</h2>
              <p class="m-0 t-sm caption">${completo() ? L(`${esc(m.en)} · semanas ${m.first}–${m.last}`,`Weeks ${m.first}–${m.last}`)
                : L(`${esc(m.en)} · semana${ws.length>1?'s':''} ${ws.map(w=>w.n).join(', ')}`,`Week${ws.length>1?'s':''} ${ws.map(w=>w.n).join(', ')}`)}</p>
            </div>
          </div>
          <div class="gap-10 row monthsec__prog">
            ${done?`<span class="pill pill--success">${ic('check',14)} ${L('Mês completo','Month complete')}</span>`
                  :`<span class="pill pill--primary">${pc(p)}%</span>`}
            <div class="monthsec__bar">${bar(p, done?'fill--success':'', 'track--sm')}</div>
          </div>
        </div>
        <p class="t-sm caption" style="margin:12px 0 0">${esc(mDesc(m))}</p>
      </div>
      <div>
        <div class="cardgrid">
        ${ws.map(w=>{
          const wt=weekTotals(w), done2=weekDone(w.n), now=w.n===nowWeek();
          return `<a class="wk ${done2?'wk--done':''} ${now&&!done2?'wk--now':''}" href="#/semana/${w.n}"
            data-state="${done2?'done':'open'}"
            aria-label="${L(`Semana ${w.n}: ${esc(wTitle(w))}. ${wt.done} de ${wt.goal}${done2?', concluída':now?', semana atual':''}`,
                            `Week ${w.n}: ${esc(wTitle(w))}. ${wt.done} of ${wt.goal}${done2?', completed':now?', current week':''}`)}">
            <div class="wk__top">
              <span class="avatar avatar--sm ${done2?'avatar--success':''}">${String(w.n).padStart(2,'0')}</span>
              ${now&&!done2?`<span class="pill pill--primary">${L('Agora','Now')}</span>`:''}
            </div>
            <div class="wk__t">${esc(wTitle(w))}</div>
            ${bar(wt.pct, done2?'fill--success':'', 'track--sm')}
            <div class="wk__foot">
              <span class="num">${wt.done}/${wt.goal}</span>
              ${done2?`<span class="txt-green">${ic('check',16)}</span>`:`<span class="num">${pc(wt.pct)}%</span>`}
            </div></a>`;
        }).join('')}
        </div>
      </div>
    </section>`;
  }).join('')}
  </div>`;
}

/* ═══════════════════ view · semana ═══════════════════ */
/* Texto abaixo da barra do exercício. Um lugar só: a atualização parcial escrevia
   "Faltam -10" depois da meta batida, enquanto o desenho completo dizia "+10 extra". */
const exHint = (c,t) => c>=t ? (c>t ? L(`Meta batida · +${nf(c-t)} extra`,`Goal met · +${nf(c-t)} extra`) : L('Meta batida','Goal met'))
  : L(`Faltam ${nf(t-c)}`,`${nf(t-c)} to go`);
const exLabel = (e,c,t) => esc(L(`${exName(e)}: ${c} de ${t}. Editar quantidade`,`${exName(e)}: ${c} of ${t}. Edit amount`));
function viewSemana(n){
  const w=week(n);
  if(!w){                                   // antes: só o título, sem saída
    const atual=nowWeek();
    return `<div class="stack"><h1 class="h-lg">${L('Semana não encontrada','Week not found')}</h1>
      ${vazio({ icone:'map', titulo:L('Este endereço não leva a nenhuma semana','This address does not lead to any week'),
        texto:L('O desafio tem as semanas 1 a 52.','The challenge has weeks 1 to 52.'),
        acao:`<a class="btn btn--neutral" href="#/mapa">${ic('map',18)} ${L('Ver mapa','See map')}</a>
              <a class="btn" href="#/semana/${atual}">${L('Ir para a semana','Go to week')} ${atual} ${ic('arrow',18)}</a>` })}</div>`;
  }
  if(!naTrilha(w.n)){
    const atual=nowWeek();
    return `<div class="stack"><h1 class="h-lg">${L('Semana','Week')} ${w.n} · ${esc(wTitle(w))}</h1>
      ${vazio({ icone:'map', titulo:L('Esta semana não faz parte do seu perfil','This week is not part of your profile'),
        texto:L(`Seu desafio tem as semanas de ${esc(nomePerfis(S.perfis))}. Para incluir outras, mude o perfil em Ajustes.`,
                `Your challenge has the weeks for ${esc(nomePerfis(S.perfis))}. To include others, change the profile in Settings.`),
        acao:`<a class="btn btn--neutral" href="#/ajustes">${ic('settings',18)} ${L('Ajustes','Settings')}</a>
              <a class="btn" href="#/semana/${atual}">${L('Ir para a semana','Go to week')} ${atual} ${ic('arrow',18)}</a>` })}</div>`;
  }
  const m=mesDe(w.month), wt=weekTotals(w), done=weekDone(w.n), dates=weekDates(w.n);
  const prev=vizinha(w.n,-1), next=vizinha(w.n,1), fin=perfilDoFinal(w.n);
  const gesture=[19,20,21,22,29].includes(w.n);
  const tempoGesto=GESTURE_SECS[w.n];

  return `<div class="stack">

  <div class="between rv">
    <div class="gap-6 row">
      ${fin?`<span class="pill pill--primary">${ic('target',14)} ${L('Objetivo final','Final goal')} · ${esc(perfilNome(fin))}</span>`:''}
      ${m.n===MES_FINAL.n?'':`<span class="pill pill--accent">${esc(rotuloMes(m))}</span>`}
      ${dates?`<span class="pill pill--neutral">${ic('calendar',14)} ${esc(dates.label)}</span>`:''}
    </div>
    <div class="gap-6 actions semnav">
      <a class="btn btn--ghost btn--sm semnav__mapa" href="#/mapa">${ic('map',16)} ${L('Mapa','Map')}</a>
      <span class="t-sm caption num" style="margin:0 4px">${posSemana(w.n)+1} / ${TOT()}</span>
      <a class="btn btn--neutral btn--sm btn--icon" href="#/semana/${prev||w.n}"
         ${prev?'':'aria-disabled="true" style="opacity:.4;pointer-events:none"'} aria-label="${L('Semana anterior','Previous week')}">${ic('left',16)}</a>
      <a class="btn btn--neutral btn--sm btn--icon" href="#/semana/${next||w.n}"
         ${next?'':'aria-disabled="true" style="opacity:.4;pointer-events:none"'} aria-label="${L('Próxima semana','Next week')}">${ic('right',16)}</a>
    </div>
  </div>

  <section class="card rv" style="--i:1">
    <div class="card__body">
      <div class="row" style="gap:16px;align-items:flex-start">
        <span class="avatar avatar--xl avatar--sq ${done?'avatar--success':''}"
          style="font-size:24px">${String(w.n).padStart(2,'0')}</span>
        <div style="flex:1;min-width:0">
          <div class="row" style="gap:8px;margin-bottom:6px">
            <p class="m-0 eyebrow">${L('Semana','Week')} ${w.n}</p>
            ${done?`<span class="pill pill--success">${ic('check',14)} ${L('Concluída','Completed')}</span>`:''}
            ${gesture?`<button class="pill pill--action" id="gestureTimer"
              aria-label="${L(`Abrir o cronômetro${tempoGesto?' de '+fmtSecs(tempoGesto):''} para ${esc(exName(w.ex[0]))}`,
                              `Open the${tempoGesto?' '+fmtSecs(tempoGesto):''} timer for ${esc(exName(w.ex[0]))}`)}">
              ${ic('timer',14)} ${L('Cronômetro','Timer')}${tempoGesto?' · '+fmtSecs(tempoGesto):''}</button>`:''}
          </div>
          <h1 class="h-lg">${esc(wTitle(w))}</h1>
        </div>
      </div>
      <p class="t-lg" style="margin:20px 0 0">${esc(wDesc(w))}</p>
    </div>
    <div class="card__foot between">
      <span class="t-sm">${L('Progresso da semana no nível','Week progress on the')} <strong>${LEVELS[lvIdx()].label}</strong>${L('',' level')}</span>
      <div class="row" style="gap:12px;flex:1;justify-content:flex-end;max-width:340px">
        <div style="flex:1;min-width:120px" data-wkbar>${bar(wt.pct, done?'fill--success':'')}</div>
        <span class="t-sm num" style="font-weight:600" data-wktxt>${wt.done}/${wt.goal}</span>
      </div>
    </div>
  </section>

  <section>
    <div class="between rv" style="--i:2;margin-bottom:12px">
      <h2 class="m-0 eyebrow">${L('Metas de volume','Volume goals')}</h2>
      <div class="actions">
        <button class="btn btn--alert btn--sm" id="resetWeek" ${weekRaw(w)?'':'disabled'}
          title="${L('Apaga os contadores desta semana. O histórico de dias não muda.','Clears this week’s counters. Your daily history doesn’t change.')}">
          ${ic('reset',18)} ${L('Zerar semana','Reset week')} ${w.n}</button>
      </div>
    </div>
    <div class="stack" style="gap:12px">
    ${w.ex.map((e,i)=>{
      const t=target(w,i), c=got(w,i), full=c>=t;
      return `<article class="ex ${full?'ex--full':''} rv" data-ex="${i}" style="--i:${3+i}">
        <div class="between" style="align-items:flex-start">
          <div style="min-width:0">
            <h3 class="h-xs">${esc(exName(e))}</h3>
            ${lang()==='pt'?`<p class="t-sm caption" style="margin:2px 0 0">${esc(e.en)}</p>`:''}
          </div>
          <div class="row" style="gap:10px;align-items:center;flex-shrink:0">
            <span class="ex__count"><button class="ex__num" data-num data-edit
              aria-label="${exLabel(e,c,t)}"
              title="${L('Toque para digitar a quantidade','Tap to type the amount')}">${c}</button><small>/${t}</small></span>
            <button class="btn btn--ghost btn--sm btn--icon is-destructive" data-resetex="1" ${c?'':'disabled'}
              title="${L('Zerar','Reset')} ${esc(exName(e))}" aria-label="${L('Zerar','Reset')} ${esc(exName(e))}">${ic('reset',18)}</button>
          </div>
        </div>
        <div style="margin:16px 0 14px">${bar(Math.min(c/t,1), full?'fill--success':'', 'track--lg')}</div>
        <div class="between">
          <span class="t-sm caption" data-hint>${exHint(c,t)}</span>
          <div class="gap-10 actions ex__acoes">
            <div class="joined" role="group" aria-label="${L('Registrar desenhos de','Log drawings for')} ${esc(exName(e))}">
              <button class="btn btn--sm btn--icon" data-d="-1" ${c?'':'disabled'}
                aria-label="${L(`Remover 1 de ${esc(exName(e))}`,`Remove 1 from ${esc(exName(e))}`)}">${ic('minus',17)}</button>
              ${[1,5,10].map(d=>`<button class="btn btn--sm" data-d="${d}" aria-label="${L(`Adicionar ${d} a ${esc(exName(e))}`,`Add ${d} to ${esc(exName(e))}`)}">+${d}</button>`).join('')}
            </div>
            ${full?'':`<button class="btn btn--success btn--sm" data-goal="1"
              aria-label="${L('Completar a meta de','Complete the goal for')} ${esc(exName(e))}">${ic('check',16)} ${L('Completar','Complete')}</button>`}
          </div>
        </div>
      </article>`;
    }).join('')}
    </div>
  </section>

  ${w.imgs.length?`  <section class="card rv"><div class="card__head between">
      <div class="gap-10 row">
        <span class="avatar avatar--md avatar--neutral">${ic('image')}</span>
        <div><h2 class="h-xs">${L('Material de estudo','Study material')}</h2>
          <p class="m-0 t-xs caption">${L('Páginas originais de prompt e exemplos, em inglês','Original prompt pages and examples')}</p></div>
      </div>
      <span class="pill pill--neutral">${w.imgs.length} ${L('páginas','pages')}</span>
    </div>
    <div class="card__body"><div class="prompts">
      ${w.imgs.map((f,i)=>`<figure class="m-0 prompt" data-img="${i}" role="button" tabindex="0"
        aria-label="${L('Abrir página','Open page')} ${i+1}">
        <img src="prompts/thumbs/${f}"
          srcset="prompts/thumbs/${f} 320w, prompts/thumbs640/${f} 640w, prompts/${f} 1188w"
          sizes="(max-width:400px) 90vw, (max-width:833px) 45vw, 200px"
          width="320" height="388" decoding="async" loading="lazy"
          alt="${L(`Página de prompt ${i+1} da semana ${w.n}`,`Prompt page ${i+1} of week ${w.n}`)}">
        <figcaption>${L(`Página ${i+1} de ${w.imgs.length}`,`Page ${i+1} of ${w.imgs.length}`)}</figcaption></figure>`).join('')}
    </div></div>
  </section>`:''}

  <section class="card rv"><div class="card__body">
    <div class="field">
      <div class="between">
        <h2 class="m-0 h-xs"><label for="notes" class="row"
          style="gap:8px;font:inherit;font-weight:600">${ic('pencil',18)} ${L('Caderno da semana','Week notebook')}</label></h2>
        <span class="t-xs caption" id="notesSaved"></span>
      </div>
      <textarea class="textarea" id="notes"
        placeholder="${L('O que funcionou, o que travou, o que repetir na próxima vez…','What worked, what got stuck, what to repeat next time…')}">${esc(S.notes[w.n]||'')}</textarea>
      <span class="hint">${L('Salvo automaticamente neste navegador.','Saved automatically in this browser.')}</span>
    </div>
  </div></section>

  <nav class="actions actions--cta rv" aria-label="${L('Outras semanas','Other weeks')}">
    ${prev?`<a class="btn btn--neutral" href="#/semana/${prev}">${ic('left',18)} ${L('Semana','Week')} ${prev}</a>`:''}
    ${next?`<a class="btn btn--neutral" href="#/semana/${next}">${L('Semana','Week')} ${next} ${ic('right',18)}</a>`:''}
  </nav>
  </div>`;
}

/* ═══════════════════ grade de estudos (visitante) ═══════════════════ */
/* Quem ainda não tem desafio vê a grade inteira, só para leitura, sem login: meses, semanas,
   metas de cada nível e as páginas de material. É para decidir se quer fazer o desafio. */
/* A lista de exercícios só aparece no card quando acrescenta algo ao título da semana. */
const normTxt = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const exDiferente = w => { const tit=normTxt(wTitle(w)); return !w.ex.every(e=>tit.includes(normTxt(exName(e)))); };
const ctaComecar = () => `<button class="btn" data-comecar>${ic('plus',18)} ${L('Começar o desafio','Start the challenge')}</button>`;
function viewGrade(){
  const tot=LEVELS.map((_,li)=>WEEKS.reduce((s,w)=>s+w.ex.reduce((a,e)=>a+(e.t[li]||0),0),0));
  return `<div class="stack">
  <a class="btn btn--ghost grade__voltar" href="#/painel">${ic('left',18)} ${L('Início','Home')}</a>
  <header class="pagehead rv">
    <p class="eyebrow">${L('Grade de estudos','Study plan')}</p>
    <h1 class="h-xl">${L('52 semanas, 12 meses','52 weeks, 12 months')}</h1>
    <p class="lede lede--full">${L(`Cada semana tem exercícios com meta de volume e páginas de prompt do material original. `+
      `Você escolhe o nível ao começar: de ${nf(tot[3])} desenhos no ano (Light) a ${nf(tot[0])} (Hardcore). Abra uma semana para ver os detalhes.`,
      `Each week has exercises with a volume goal and prompt pages from the original material. `+
      `You pick the level when you start: from ${nf(tot[3])} drawings a year (Light) to ${nf(tot[0])} (Hardcore). Open a week to see the details.`)}</p>
    <div class="actions" style="margin-top:18px">${ctaComecar()}</div>
  </header>
  ${MONTHS.map((m,mi)=>{
    const ws=WEEKS.filter(w=>w.month===m.n);
    return `<section class="monthsec rv" id="m${m.n}" style="--i:${1+mi*0.3}">
      <div class="monthsec__head">
        <div class="row" style="gap:12px">
          <span class="avatar avatar--lg avatar--sq">${String(m.n).padStart(2,'0')}</span>
          <div>
            <h2 class="h-sm">${esc(mTitle(m))}</h2>
            <p class="m-0 t-sm caption">${L(`${esc(m.en)} · semanas ${m.first}–${m.last}`,`Weeks ${m.first}–${m.last}`)}</p>
          </div>
        </div>
        <p class="t-sm caption" style="margin:12px 0 0">${esc(mDesc(m))}</p>
      </div>
      <div class="cardgrid">
      ${ws.map(w=>`<a class="wk" href="#/semana/${w.n}"
          aria-label="${L(`Semana ${w.n}: ${esc(wTitle(w))}`,`Week ${w.n}: ${esc(wTitle(w))}`)}">
          <div class="wk__top"><span class="avatar avatar--sm">${String(w.n).padStart(2,'0')}</span></div>
          <div class="wk__t">${esc(wTitle(w))}</div>
          ${exDiferente(w)?`<p class="m-0 t-xs caption grade__ex">${w.ex.map(e=>esc(exName(e))).join(' · ')}</p>`:''}
        </a>`).join('')}
      </div>
    </section>`;
  }).join('')}
  <div class="actions actions--cta rv">${ctaComecar()}</div>
  </div>`;
}
function viewSemanaGrade(n){
  const w=week(n);
  if(!w) return `<div class="stack">${vazio({ icone:'map', titulo:L('Semana não encontrada','Week not found'),
    texto:L('O desafio tem as semanas 1 a 52.','The challenge has weeks 1 to 52.'),
    acao:`<a class="btn" href="#/grade">${ic('map',18)} ${L('Ver a grade','See the plan')}</a>` })}</div>`;
  const m=MONTHS[w.month-1], prev=w.n>1?w.n-1:null, next=w.n<52?w.n+1:null;
  const somas=LEVELS.map((_,li)=>w.ex.reduce((a,e)=>a+(e.t[li]||0),0));
  return `<div class="stack">
  <div class="between rv">
    <span class="pill pill--accent">${L('Mês','Month')} ${m.n} · ${esc(mTitle(m))}</span>
    <div class="gap-6 actions semnav">
      <a class="btn btn--ghost btn--sm semnav__mapa" href="#/grade">${ic('map',16)} ${L('Grade','Plan')}</a>
      <span class="t-sm caption num" style="margin:0 4px">${w.n} / 52</span>
      <a class="btn btn--neutral btn--sm btn--icon" href="#/semana/${prev||1}"
         ${prev?'':'aria-disabled="true" style="opacity:.4;pointer-events:none"'} aria-label="${L('Semana anterior','Previous week')}">${ic('left',16)}</a>
      <a class="btn btn--neutral btn--sm btn--icon" href="#/semana/${next||52}"
         ${next?'':'aria-disabled="true" style="opacity:.4;pointer-events:none"'} aria-label="${L('Próxima semana','Next week')}">${ic('right',16)}</a>
    </div>
  </div>

  <section class="card rv" style="--i:1"><div class="card__body">
    <div class="row" style="gap:16px;align-items:flex-start">
      <span class="avatar avatar--xl avatar--sq" style="font-size:24px">${String(w.n).padStart(2,'0')}</span>
      <div style="flex:1;min-width:0">
        <p class="m-0 eyebrow" style="margin-bottom:6px">${L('Semana','Week')} ${w.n}</p>
        <h1 class="h-lg">${esc(wTitle(w))}</h1>
      </div>
    </div>
    <p class="t-lg" style="margin:20px 0 0">${esc(wDesc(w))}</p>
  </div></section>

  <section class="rv" style="--i:2">
    <h2 class="eyebrow" style="margin:0 0 12px">${L('Metas de volume por nível','Volume goals by level')}</h2>
    <div class="tblwrap" role="region" aria-label="${L('Metas de volume por nível','Volume goals by level')}" tabindex="0"><table class="tbl">
      <thead><tr><th>${L('Exercício','Exercise')}</th>${LEVELS.map(l=>`<th class="r">${l.label}</th>`).join('')}</tr></thead>
      <tbody>
      ${w.ex.map(e=>`<tr><td>${esc(exName(e))}${lang()==='pt'?`<div class="t-xs caption">${esc(e.en)}</div>`:''}</td>
        ${LEVELS.map((_,li)=>`<td class="r num">${nf(e.t[li]||0)}</td>`).join('')}</tr>`).join('')}
      <tr class="grade__total"><td>${L('Total da semana','Week total')}</td>${somas.map(s=>`<td class="r num">${nf(s)}</td>`).join('')}</tr>
      </tbody></table></div>
  </section>

  <section class="card rv"><div class="card__head between">
      <div class="gap-10 row">
        <span class="avatar avatar--md avatar--neutral">${ic('image')}</span>
        <div><h2 class="h-xs">${L('Material de estudo','Study material')}</h2>
          <p class="m-0 t-xs caption">${L('Páginas originais de prompt e exemplos, em inglês','Original prompt pages and examples')}</p></div>
      </div>
      <span class="pill pill--neutral">${w.imgs.length} ${L('páginas','pages')}</span>
    </div>
    <div class="card__body"><div class="prompts">
      ${w.imgs.map((f,i)=>`<figure class="m-0 prompt" data-img="${i}" role="button" tabindex="0"
        aria-label="${L('Abrir página','Open page')} ${i+1}">
        <img src="prompts/thumbs/${f}"
          srcset="prompts/thumbs/${f} 320w, prompts/thumbs640/${f} 640w, prompts/${f} 1188w"
          sizes="(max-width:400px) 90vw, (max-width:833px) 45vw, 200px"
          width="320" height="388" decoding="async" loading="lazy"
          alt="${L(`Página de prompt ${i+1} da semana ${w.n}`,`Prompt page ${i+1} of week ${w.n}`)}">
        <figcaption>${L(`Página ${i+1} de ${w.imgs.length}`,`Page ${i+1} of ${w.imgs.length}`)}</figcaption></figure>`).join('')}
    </div></div>
  </section>

  <section class="card card--hero rv"><div class="card__body grade__cta">
    <div>
      <h2 class="h-sm">${L('Quer fazer o desafio?','Want to take the challenge?')}</h2>
      <p class="m-0 t-sm">${L('O app acompanha suas metas, seu progresso e suas conquistas nas 52 semanas.',
        'The app tracks your goals, progress and achievements across the 52 weeks.')}</p>
    </div>
    ${ctaComecar()}
  </div></section>

  <nav class="actions actions--cta rv" aria-label="${L('Outras semanas','Other weeks')}">
    ${prev?`<a class="btn btn--neutral" href="#/semana/${prev}">${ic('left',18)} ${L('Semana','Week')} ${prev}</a>`:''}
    ${next?`<a class="btn btn--neutral" href="#/semana/${next}">${L('Semana','Week')} ${next} ${ic('right',18)}</a>`:''}
  </nav>
  </div>`;
}
function bindGrade(n){
  $$('[data-comecar]').forEach(b=>b.addEventListener('click',openOnboard));
  const w=n?week(n):null; if(!w) return;
  $$('[data-img]').forEach(b=>{
    const open=()=>openLb(w, Number(b.dataset.img));
    b.addEventListener('click',open);
    b.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); open(); } });
  });
}

/* ═══════════════════ view · conquistas ═══════════════════ */
function viewConquistas(){
  const BG=badgesAtivos(), unlocked=BG.filter(b=>S.badges[b.id]).length, st=streak(), rk=rank();
  return `<div class="stack">
  <header class="pagehead rv">
    <p class="eyebrow">${L('Conquistas','Achievements')}</p>
    <h1 class="h-xl">${L(`${unlocked} de ${BG.length} desbloqueadas`,`${unlocked} of ${BG.length} unlocked`)}</h1>
    <p class="lede lede--full">${L('Marcos de volume, constância e progressão pelo desafio.','Milestones of volume, consistency and progress through the challenge.')}</p>
  </header>

  <section class="stats rv" style="--i:1">
    <div class="stat stat--hl"><b data-up="${rk.xp}">0</b><span>${L('XP total','Total XP')}</span></div>
    <div class="stat stat--texto"><b>${esc(rk.name)}</b><span>${L('Patente','Rank')} ${rk.i+1}/${rk.n}</span></div>
    <div class="stat"><b data-up="${st.best}">0</b><span>${L('Melhor sequência','Best streak')}</span></div>
    <div class="stat"><b data-up="${S.timerUses||0}">0</b><span>${L('Usos do cronômetro','Timer uses')}</span></div>
    <div class="stat"><b data-up="${S.spins||0}">0</b><span>${L('Giros da roleta','Wheel spins')}</span></div>
  </section>

  ${unlocked ? '' : `<div class="rv" style="--i:1.5">${vazio({ icone:'trophy', titulo:L('Nenhuma conquista ainda','No achievements yet'),
      texto:L('A primeira, Primeiro traço, sai com o primeiro desenho registrado. As outras estão logo abaixo.',
              'The first one, First Stroke, unlocks with your first logged drawing. The others are listed below.'),
      acao:`<a class="btn" href="#/semana/${nowWeek()}">${L('Abrir semana','Open week')} ${nowWeek()} ${ic('arrow',18)}</a>` })}</div>`}

  <div class="badges">
    ${BG.map((b,i)=>{const got2=S.badges[b.id];
      return `<article class="badge ${got2?'badge--got':'badge--locked'} rv" style="--i:${2+i*0.2}">
        <span class="badge__ico" aria-hidden="true">${b.i}</span>
        <div style="min-width:0"><b>${esc(bN(b))}</b><p>${esc(bD(b))}</p>
          ${got2?`<p class="t-xs badge__quando">
            ${L('Obtida em','Earned on')} ${new Date(got2+'T12:00:00').toLocaleDateString(loc())}</p>`
            :`<p class="t-xs badge__quando badge__quando--falta">${ic('target',13)} ${L('Ainda bloqueada','Still locked')}</p>`}</div>
      </article>`;}).join('')}
  </div>

  <section class="rv">
    <div class="between" style="margin-bottom:12px">
      <div><p class="eyebrow">${L('Detalhe','Detail')}</p><h2 class="h-sm">${L('Progresso semana a semana','Week-by-week progress')}</h2></div>
      <span class="pill pill--neutral">${L(`Nível ${LEVELS[lvIdx()].label}`,`${LEVELS[lvIdx()].label} level`)}</span>
    </div>
    <div class="tblwrap" role="region" aria-label="${L('Progresso semana a semana','Week-by-week progress')}" tabindex="0"><table class="tbl">
      <thead><tr><th style="width:44px">#</th><th>${L('Semana','Week')}</th><th class="col-ex">${L('Exercícios','Exercises')}</th>
        <th class="r">${L('Feito','Done')}</th><th class="r">${L('Meta','Goal')}</th><th class="r" style="width:120px">${L('Progresso','Progress')}</th></tr></thead>
      <tbody>
      ${WK().map(w=>{const wt=weekTotals(w), d=weekDone(w.n);
        return `<tr>
          <td class="num caption">${String(w.n).padStart(2,'0')}</td>
          <td><a href="#/semana/${w.n}">${esc(wTitle(w))}</a></td>
          <td class="caption t-sm col-ex">${w.ex.map(e=>esc(exName(e))).join(' · ')}</td>
          <td class="r num">${wt.done}</td><td class="r num">${wt.goal}</td>
          <td><div class="row" style="gap:8px;flex-wrap:nowrap">
            ${bar(wt.pct, d?'fill--success':'', 'track--sm')}
            <span class="t-xs num caption" style="min-width:34px;text-align:right">${pc(wt.pct)}%</span>
          </div></td></tr>`;}).join('')}
      </tbody></table></div>
  </section>
  </div>`;
}

/* ═══════════════════ view · guia ═══════════════════ */
function viewGuia(){
  const tot = LEVEL_TOTALS;
  const termos = L([
    ['shape','Forma bidimensional — a silhueta chapada, o desenho do contorno. Mantido em inglês porque no método é um conceito técnico distinto.'],
    ['forma','O volume tridimensional. Tem profundidade, contorno que envolve, sobreposição, luz e sombra.'],
    ['wireframe','A estrutura subjacente do volume, desenhada com linhas de contorno que atravessam a forma.'],
    ['construção','Manipular formas primitivas — cortar, extrudar, sobrepor — para montar um assunto complexo com estrutura sólida.'],
    ['gesto','Sentir a pose em vez de copiá-la. Energia e movimento antes de precisão anatômica.'],
    ['linhas de valor','Linhas que descrevem a massa de sombra e ajudam a sugerir forma e textura sem detalhar em excesso.'],
  ],[
    ['shape','The flat, two-dimensional shape — the silhouette, the outline. In the method it is a technical concept distinct from form.'],
    ['form','The three-dimensional volume. It has depth, wrapping contours, overlaps, light and shadow.'],
    ['wireframe','The underlying structure of the volume, drawn with contour lines that run across the form.'],
    ['construction','Manipulating primitive forms — cutting, extruding, overlapping — to build a complex subject with solid structure.'],
    ['gesture','Feeling the pose instead of copying it. Energy and movement before anatomical accuracy.'],
    ['value lines','Lines that describe the mass of shadow and help suggest form and texture without overdetailing.'],
  ]);
  return `<div class="stack">
  <header class="pagehead rv">
    <p class="eyebrow">${L('Guia','Guide')}</p>
    <h1 class="h-xl">${L('Como o desafio funciona','How the challenge works')}</h1>
    <p class="lede lede--full">${L(`Um ano de fundamentos em 12 meses temáticos e 52 semanas de exercício. Cada semana tem
      exercícios definidos e uma meta de volume que muda conforme o nível de compromisso escolhido.`,
      `A year of fundamentals in 12 themed months and 52 weeks of exercises. Each week has set exercises
      and a volume goal that depends on the commitment level you choose.`)}</p>
  </header>

  <div class="grid-half">
    <section class="card rv" style="--i:1">
      <div class="gap-10 card__head row">
        <span class="avatar avatar--md">${ic('chart')}</span>
        <h2 class="h-xs">${L('A progressão','The progression')}</h2>
      </div>
      <div class="card__body">
        <p class="m-0">${L(`Os meses vão do <strong>concreto ao expressivo</strong>: perspectiva e construção,
          coordenação visual, shapes, forma, gesto, anatomia, animais, biblioteca visual, texturas, ambientes,
          valores e cor. Cada mês reaproveita as ferramentas do anterior — não pule etapas por tédio,
          pule por domínio.`,`The months go from the <strong>concrete to the expressive</strong>: perspective and
          construction, visual coordination, shapes, form, gesture, anatomy, animals, visual library, textures,
          environments, values and color. Each month builds on the tools of the previous one — don’t skip
          steps out of boredom, skip them out of mastery.`)}</p>
        <p style="margin:14px 0 0">${L('A semana 52 é livre: uma ilustração final colorida que amarra tudo.',
          'Week 52 is open: a final color illustration that ties everything together.')}</p>
      </div>
    </section>

    <section class="card rv" style="--i:2">
      <div class="gap-10 card__head row">
        <span class="avatar avatar--md">${ic('target')}</span>
        <h2 class="h-xs">${L('Os quatro níveis','The four levels')}</h2>
      </div>
      <div class="card__body">
        <table class="tbl" style="margin:-4px 0"><tbody>
          ${LEVELS.map((l,i)=>`<tr>
            <td style="padding-left:0"><strong>${l.label}</strong>
              ${S.level===l.id?`<span class="pill pill--primary" style="margin-left:8px">${L('Atual','Current')}</span>`:''}</td>
            <td class="r num">${nf(tot[i])} ${L('desenhos','drawings')}</td>
            <td class="r num caption" style="padding-right:0">~${Math.ceil(tot[i]/364)}/${L('dia','day')}</td></tr>`).join('')}
        </tbody></table>
        <p class="t-sm caption" style="margin:14px 0 0">${L(`Escolher Light e cumprir vale mais que escolher
          Hardcore e abandonar na semana 6. Troque de nível quando quiser em
          <a href="#/ajustes">Ajustes</a>.`,`Choosing Light and finishing is worth more than choosing Hardcore
          and quitting in week 6. Change your level any time in <a href="#/ajustes">Settings</a>.`)}</p>
      </div>
    </section>
  </div>

  <section class="rv">
    <div style="margin-bottom:12px"><p class="eyebrow">${L('Vocabulário','Vocabulary')}</p><h2 class="h-sm">${L('Terminologia do método','Terms used in the method')}</h2></div>
    <div class="badges">
      ${termos.map(([t,d],i)=>`<article class="badge rv" style="--i:${i*0.2}">
        <span class="avatar avatar--sm avatar--neutral">${i+1}</span>
        <div><b>${esc(t)}</b><p>${esc(d)}</p></div></article>`).join('')}
    </div>
  </section>

  <div class="grid-half">
    <section class="card rv">
      <div class="gap-10 card__head row">
        <span class="avatar avatar--md">${ic('book')}</span><h2 class="h-xs">${L('Como usar este app','How to use this app')}</h2>
      </div>
      <div class="card__body"><ol style="margin:0;padding-left:20px;line-height:1.8">${L(`
        <li>Escolha o nível em <a href="#/ajustes">Ajustes</a> (e, se quiser, a data de início).</li>
        <li>Abra a semana atual pelo <a href="#/painel">Painel</a>.</li>
        <li>Leia a descrição e as páginas originais de prompt.</li>
        <li>Desenhe. Registre com <strong>+1 / +5 / +10</strong> conforme avança.</li>
        <li>Nas semanas de gesto, use o cronômetro — ele soma o desenho ao terminar.</li>
        <li>Anote no caderno da semana o que observou. É onde o aprendizado assenta.</li>`,`
        <li>Choose your level in <a href="#/ajustes">Settings</a> (and, if you like, a start date).</li>
        <li>Open the current week from the <a href="#/painel">Dashboard</a>.</li>
        <li>Read the description and the original prompt pages.</li>
        <li>Draw. Log with <strong>+1 / +5 / +10</strong> as you go.</li>
        <li>In the gesture weeks, use the timer — it adds the drawing when time is up.</li>
        <li>Write what you observed in the week notebook. That is where learning settles.</li>`)}
      </ol></div>
    </section>

    <section class="card rv">
      <div class="gap-10 card__head row">
        <span class="avatar avatar--md">${ic('settings')}</span><h2 class="h-xs">${L('Atalhos e detalhes','Shortcuts and details')}</h2>
      </div>
      <div class="card__body"><ul style="margin:0;padding-left:20px;line-height:1.9">${L(`
        <li><kbd>C</kbd> desafios · <kbd>G</kbd> mapa · <kbd>T</kbd> cronômetro · <kbd>D</kbd> tema ·
          <kbd>←</kbd><kbd>→</kbd> muda de semana. Os de uma letra podem ser desligados em
          <a href="#/ajustes">Ajustes</a>.</li>
        <li>Para registrar muitos de uma vez, toque no número do exercício e digite a quantidade.</li>
        <li>Passar da meta é permitido, até 3× o valor dela — o extra fica registrado.</li>
        <li>Errou o registro? A lixeira de cada exercício e o <strong>Zerar semana</strong> mostram
          <strong>Desfazer</strong> por alguns segundos. Em <a href="#/ajustes">Ajustes</a>,
          <strong>Zerar este desafio</strong> apaga o progresso do desafio inteiro.</li>
        <li>A roleta sorteia uma missão curta entre os exercícios em aberto.</li>
        <li>O mapa filtra por semanas em aberto ou concluídas.</li>
        <li>Progresso salvo neste navegador — faça <em>export</em> de vez em quando.</li>`,`
        <li><kbd>C</kbd> challenges · <kbd>G</kbd> map · <kbd>T</kbd> timer · <kbd>D</kbd> theme ·
          <kbd>←</kbd><kbd>→</kbd> change week. The single-letter ones can be turned off in
          <a href="#/ajustes">Settings</a>.</li>
        <li>To log many at once, tap the exercise number and type the amount.</li>
        <li>Going past the goal is allowed, up to 3× its value — the extra stays logged.</li>
        <li>Logged by mistake? Each exercise’s reset button and <strong>Reset week</strong> show
          <strong>Undo</strong> for a few seconds. In <a href="#/ajustes">Settings</a>,
          <strong>Reset this challenge</strong> clears the progress of the whole challenge.</li>
        <li>The wheel picks a short mission from your open exercises.</li>
        <li>The map filters by open or completed weeks.</li>
        <li>Progress is saved in this browser — <em>export</em> it every now and then.</li>`)}
      </ul></div>
    </section>
  </div>
  </div>`;
}

/* ═══════════════════ view · ajustes ═══════════════════ */
function viewAjustes(){
  const tot = totaisDe(WK()), dias = TOT()*7;
  return `<div class="stack">
  <header class="pagehead rv">
    <p class="eyebrow">${esc(S.name)}</p>
    <h1 class="h-xl">${L('Ajustes','Settings')}</h1>
    <p class="lede lede--full">${L('Desafios, nível de compromisso, cronograma, dados e preferências.','Challenges, commitment level, schedule, data and preferences.')}</p>
  </header>

  <section class="card rv">
    <div class="card__head between">
      <div class="gap-10 row">
        <span class="avatar avatar--md avatar--accent">${ic('layers')}</span>
        <div><h2 class="h-xs">${L('Desafios','Challenges')}</h2>
          <p class="m-0 t-xs caption">${L(`${challengeList().length} aberto${challengeList().length>1?'s':''} · o ativo recebe os registros`,
            `${challengeList().length} open · the active one receives your logs`)}</p></div>
      </div>
      <div class="actions actions--cta">
        <button class="btn btn--secondary btn--sm" id="newChallengeBtn">${ic('plus',16)} ${L('Novo desafio','New challenge')}</button>
      </div>
    </div>
    <div class="card__body">
      <div class="field" style="margin-bottom:18px">
        <label for="chRename">${L('Nome deste desafio','Name of this challenge')}</label>
        <input class="input" id="chRename" maxlength="60" value="${esc(S.name)}">
      </div>
      <div id="ajChList"></div>
    </div>
  </section>

  <div class="rv">
    <h2 class="h-sm" id="perfilTitulo">${L('Perfil de artista','Artist profile')}</h2>
    <p class="t-sm caption" style="margin:4px 0 0">${L(`O perfil define quais semanas fazem parte do desafio. Trocar mantém tudo o que você
      registrou; semanas que saem do perfil só deixam de aparecer.`,
      `The profile sets which weeks are part of the challenge. Changing it keeps everything you logged;
      weeks that leave the profile are just hidden.`)}</p>
  </div>
  ${completo()?`<p class="t-sm caption rv" style="margin:-8px 0 0">${L('Este desafio foi criado antes dos perfis e segue as 52 semanas do material original. Escolher um perfil limita o desafio às semanas dele.',
      'This challenge was created before profiles and follows the 52 weeks of the original material. Picking a profile limits the challenge to its weeks.')}</p>`:''}
  <div class="rv" id="ajPerfis">${cardsPerfil(S.perfis,'data-ajperfil')}</div>

  <div class="rv">
    <h2 class="h-sm" id="nivelTitulo">${L('Nível de compromisso','Commitment level')}</h2>
    <p class="t-sm caption" style="margin:4px 0 0">${L(`Trocar de nível recalcula as metas. Os registros são
      preservados; se a troca desfizer semanas concluídas, você vê o impacto antes de confirmar.`,
      `Changing level recalculates the goals. Your logs are kept; if the change undoes completed weeks,
      you see the impact before confirming.`)}</p>
  </div>
  <div class="levels" role="radiogroup" aria-labelledby="nivelTitulo">
    ${LEVELS.map((l,i)=>`<button class="lvl ${S.level===l.id?'lvl--on':''} rv" data-lvl="${l.id}"
      role="radio" aria-checked="${S.level===l.id}" style="--i:${1+i}">
      <div class="between">
        <strong class="h-xs">${l.label}</strong>
        <span class="lvl__dot"></span>
      </div>
      <div class="gap-6 row">
        <span class="pill pill--neutral">${nf(tot[i])} ${L('desenhos','drawings')}</span>
        <span class="pill pill--neutral">~${Math.ceil(tot[i]/dias)}/${L('dia','day')}</span>
      </div>
      <p class="m-0 t-sm caption">${esc(lvDesc(l))}</p>
    </button>`).join('')}
  </div>

  <div class="grid-half">
    <section class="card rv" style="--i:5">
      <div class="gap-10 card__head row">
        <span class="avatar avatar--md">${ic('calendar')}</span>
        <div><h2 class="h-xs">${L('Cronograma','Schedule')}</h2>
          <p class="m-0 t-xs caption">${L('Opcional','Optional')}</p></div>
      </div>
      <div class="card__body"><div class="field">
        <label for="startDate">${L('Data de início da semana 1','Week 1 start date')}</label>
        <input class="input" type="date" id="startDate" value="${esc(S.startDate||'')}">
        <span class="hint">${L('Com a data preenchida, cada semana mostra seu intervalo e o painel calcula a meta diária.',
          'With a date set, each week shows its date range and the dashboard works out a daily goal.')}</span>
      </div></div>
    </section>

    <section class="card rv" style="--i:6">
      <div class="gap-10 card__head row">
        <span class="avatar avatar--md">${ic('download')}</span>
        <div><h2 class="h-xs">${L('Dados','Data')}</h2>
          <p class="m-0 t-xs caption">${L('Backup e reinício','Backup and reset')}</p></div>
      </div>
      <div class="card__body">
        <!-- backup em par, de igual peso; a ação destrutiva fica separada, abaixo. Antes os três
             disputavam uma linha só e quebravam desalinhados -->
        <div class="dados__par">
          <button class="btn btn--secondary" id="exportBtn">${ic('download',18)} ${L('Exportar','Export')}</button>
          <button class="btn btn--neutral" id="importBtn">${ic('upload',18)} ${L('Importar','Import')}</button>
        </div>
        <p class="t-sm caption" style="margin:12px 0 0">${L(`Seus desafios ficam só neste navegador.
          Exportar baixa um arquivo com todos eles; Importar carrega esse arquivo de volta.`,
          `Your challenges live only in this browser. Export downloads a file with all of them;
          Import loads that file back.`)}</p>
        <div class="dados__zerar">
          <button class="btn btn--alert" id="resetBtn">${ic('reset',18)} ${L('Zerar este desafio','Reset this challenge')}</button>
          <p class="t-sm caption" style="margin:8px 0 0">${L(`Apaga o progresso de “${esc(S.name)}”.
            Os outros desafios não mudam.`,`Clears the progress of “${esc(S.name)}”. Your other challenges don’t change.`)}</p>
        </div>
      </div>
    </section>
  </div>

  ${typeof cardConta==='function' ? cardConta() : ''}

  <section class="rv">
    <h2 class="eyebrow" style="margin:0 0 8px 18px">${L('Preferências','Preferences')}</h2>
    <div class="list">
      <div class="list__row list__row--lang">
        <span class="avatar avatar--sm avatar--neutral">${ic('translate',18)}</span>
        <div style="flex:1;min-width:0">
          <div id="langLbl">Idioma · Language</div>
          <p class="t-xs caption" style="margin:1px 0 0">${L('Interface e textos das semanas','Interface and week texts')}</p>
        </div>
        <div class="segmented list__val" role="radiogroup" aria-labelledby="langLbl">
          <button data-lang="pt" role="radio" aria-checked="${lang()==='pt'}" lang="pt-BR">Português</button>
          <button data-lang="en" role="radio" aria-checked="${lang()==='en'}" lang="en">English</button>
        </div>
      </div>
      <div class="list__row">
        <span class="avatar avatar--sm avatar--neutral">${ic('timer',18)}</span>
        <div style="flex:1;min-width:0">
          <div>${L('Sons','Sounds')}</div>
          <p class="t-xs caption" style="margin:1px 0 0">${L('Apito do cronômetro e som ao bater metas','Timer beep and sound when you meet a goal')}</p>
        </div>
        <label class="switch list__val"><input type="checkbox" id="soundToggle"
          ${DB.sound===false?'':'checked'} aria-label="${L('Sons','Sounds')}"><span class="switch__track"></span></label>
      </div>
      <div class="list__row">
        <span class="avatar avatar--sm avatar--neutral" aria-hidden="true"><kbd>C</kbd></span>
        <div style="flex:1;min-width:0">
          <div>${L('Atalhos de uma tecla','Single-key shortcuts')}</div>
          <p class="t-xs caption" style="margin:1px 0 0">${L('C, T, G e D. Desligue se usa ditado por voz.','C, T, G and D. Turn off if you use voice dictation.')}</p>
        </div>
        <label class="switch list__val"><input type="checkbox" id="keysToggle"
          ${DB.keys===false?'':'checked'} aria-label="${L('Atalhos de uma tecla','Single-key shortcuts')}"><span class="switch__track"></span></label>
      </div>
    </div>
  </section>
  </div>`;
}

/* ═══════════════════ router ═══════════════════ */
let lastWeekSeen = null;                    // para dar direção ao slide entre semanas
const ROTAS = ['semana','mapa','conquistas','guia','ajustes'];
function route(){
  flushNotes();                             // nenhuma nota pendente se perde num re-render
  const h=(location.hash||'#/painel').replace(/^#\//,'').split('/');
  const app=$('#app'); let name=ROTAS.includes(h[0]) ? h[0] : h[0]==='grade' ? 'mapa' : 'painel';
  timerCtx={week:null};
  document.body.classList.toggle('no-challenge', !S);
  const mc = typeof modoConta==='function' ? modoConta(h[0]) : null;
  if(mc){                                   // entrar, criar conta, recuperar e trocar senha
    const em=$('#contaEmail'); if(em) contaEmailMemo=em.value.trim();   // troca de idioma não apaga
    app.classList.remove('same-route','slide-next','slide-prev');
    app.innerHTML=viewConta(mc); bindConta(mc);
    $$('#nav a, #tabbar a').forEach(a=>{ a.classList.remove('on'); a.setAttribute('aria-current','false'); });
    window.scrollTo({top:0,behavior:'instant'});
    lastRouteKey='conta';
    return;
  }
  if(typeof contaInfo!=='undefined') contaInfo=null;
  document.title = L('Challenge 52 · Diário de Treino','Challenge 52 · Training Log');
  if(!S && (h[0]==='grade' || h[0]==='semana')){   // sem desafio: grade de estudos só para leitura
    const n = h[0]==='semana' ? Number(h[1]) : 0;
    app.classList.remove('same-route','slide-next','slide-prev');
    app.innerHTML = n ? viewSemanaGrade(n) : viewGrade(); bindGrade(n);
    $$('#nav a, #tabbar a').forEach(a=>a.classList.remove('on'));
    window.scrollTo({top:0,behavior:'instant'});
    lastRouteKey='';
    return;
  }
  if(!S){                                   // sem desafio ativo: só a tela de início
    app.innerHTML=viewEmpty(); bindEmpty();
    $$('#nav a, #tabbar a').forEach(a=>a.classList.remove('on'));
    window.scrollTo({top:0,behavior:'instant'});
    lastRouteKey='';
    return;
  }
  // Re-render da MESMA tela (cronômetro concluiu, meta batida): preserva rolagem, foco e
  // cursor do caderno, e não repete a animação de entrada. Antes a página pulava para o
  // topo e o texto que você digitava sumia.
  const key=name+'/'+(name==='semana'?Number(h[1]):'');
  const mesmaTela = key===lastRouteKey;
  const ativo=document.activeElement;
  const caderno = mesmaTela && ativo && ativo.id==='notes'
    ? { ini:ativo.selectionStart, fim:ativo.selectionEnd } : null;
  const rolagem = window.scrollY;
  app.classList.toggle('same-route', mesmaTela);
  app.classList.remove('slide-next','slide-prev');
  if(name==='semana'){
    const n=Number(h[1]);
    if(lastWeekSeen!==null && n!==lastWeekSeen && !reduceMotion()){
      void app.offsetWidth;
      app.classList.add(n>lastWeekSeen?'slide-next':'slide-prev');
    }
    lastWeekSeen=n;
    app.innerHTML=viewSemana(h[1]); bindSemana(n);
  }
  else {
    lastWeekSeen=null;
    if(name==='mapa'){ app.innerHTML=viewMapa(); bindMapa(); }
    else if(name==='conquistas'){ app.innerHTML=viewConquistas(); bindStats(); }
    else if(name==='guia'){ app.innerHTML=viewGuia(); }
    else if(name==='ajustes'){ app.innerHTML=viewAjustes(); bindAjustes(); }
    else { name='painel'; app.innerHTML=viewPainel(); bindPainel(); }
  }
  $$('#nav a, #tabbar a').forEach(a=>{
    const on=a.dataset.route===name;
    a.classList.toggle('on', on);
    a.setAttribute('aria-current', on?'page':'false');
  });

  if(mesmaTela){
    window.scrollTo({top:rolagem,behavior:'instant'});
    const t=caderno && $('#notes');
    if(t){ t.focus({preventScroll:true}); t.setSelectionRange(caderno.ini, caderno.fim); }
    return;                                 // mesma tela: não reanuncia o título
  }
  window.scrollTo({top:0,behavior:'instant'});
  lastRouteKey=key;
  // anuncia a navegação só quando a tela realmente muda
  const h1=$('#app h1');
  if(h1) announce(h1.textContent.trim());
}
let lastRouteKey='';
const bindStats = () => $$('[data-up]').forEach(el=>countUp(el, Number(el.dataset.up)));

/* ═══════════════════ binds ═══════════════════ */
function bindPainel(){
  animateRing();
  $$('[data-up]').forEach(el=>countUp(el, Number(el.dataset.up)));

  const hn=$('#heroNovo'); hn && hn.addEventListener('click',openOnboard);
  const ho=$('#heatOpen'); ho && ho.addEventListener('click',openHeat);
  $$('[data-jump]').forEach(a=>a.addEventListener('click',()=>{
    const id=a.dataset.jump;
    setTimeout(()=>{ const el=$('#'+id); if(el) el.scrollIntoView({behavior:'smooth',block:'start'}); },90);
  }));

  const btn=$('#roletaBtn'), out=$('#roletaOut');
  btn && btn.addEventListener('click',()=>{
    const pool=[];
    WK().forEach(w=>w.ex.forEach((e,i)=>{
      const t=target(w,i), c=got(w,i);
      if(c<t) pool.push({w,e,i,falta:t-c});
    }));
    S.spins=(S.spins||0)+1; save(); checkBadges();

    const dado=$('.ic',btn), atraso=reduceMotion()?0:620;
    if(dado){ dado.classList.remove('dice-spin'); void dado.offsetWidth; dado.classList.add('dice-spin'); }
    btn.disabled=true;

    setTimeout(()=>{
      btn.disabled=false;
      if(!pool.length){ out.textContent=L('Tudo concluído. Vá desenhar o que quiser.','All done. Go draw whatever you like.'); return; }
      const p=pool[Math.floor(Math.random()*pool.length)];
      const qtd=Math.min(p.falta, [3,5,5,10,10,15][Math.floor(Math.random()*6)]);
      out.innerHTML=`${qtd}× ${esc(exName(p.e))}
        <a class="t-sm" href="#/semana/${p.w.n}" style="display:block;margin-top:6px;font-weight:600">
          ${L('Ir para a semana','Go to week')} ${p.w.n} →</a>`;
      out.classList.remove('roleta-reveal'); void out.offsetWidth; out.classList.add('roleta-reveal');
    }, atraso);
  });
}
/* O filtro escolhido sobrevive a abrir uma semana e voltar (antes voltava sempre para "Todas"). */
let filtroMapa='all';
function aplicarFiltroMapa(f){
  filtroMapa=f;
  $$('#filters button').forEach(x=>x.setAttribute('aria-checked', String(x.dataset.f===f)));
  $$('.wk[data-state]').forEach(w=>{ w.hidden = !(f==='all'||w.dataset.state===f); });
  $$('.monthsec').forEach(sec=>{ sec.hidden = !$$('.wk[data-state]',sec).some(w=>!w.hidden); });
  const nenhuma = !$$('.wk[data-state]').some(w=>!w.hidden);
  $$('[data-vazio]').forEach(v=>{ v.hidden = !(nenhuma && v.dataset.vazio===f); });
}
function bindMapa(){
  $$('#filters button').forEach(b=>b.addEventListener('click',()=>aplicarFiltroMapa(b.dataset.f)));
  if(filtroMapa!=='all') aplicarFiltroMapa(filtroMapa);
}
/* ── Ações do card de exercício ── */

/* Comemora quando um registro fecha a meta de um exercício e, se for o caso, a semana. */
function celebrarMeta(n,i,wasWeekDone){
  const w=week(n), card=$(`.ex[data-ex="${i}"]`), alvo=card && $('.ex__count',card);
  card && card.classList.add('ex--justdone');
  confettiFrom(alvo, 24);
  floatDelta(alvo, L('meta batida','goal met'), 'goal');
  chime();
  if(!wasWeekDone && weekDone(n)) setTimeout(()=>{          // fechou a semana inteira
    confetti(innerWidth/2, innerHeight*0.32, 60);
    chime('big');
    toast(L('Semana '+n+' concluída','Week '+n+' completed'), wTitle(w)+L(' — próxima!',' — on to the next!'), 'check');
  }, 420);
}

/* Cada exercício aceita até 3× a meta. Passar disso era um clique mudo. */
let ultimoAvisoLimite=0;
function avisarLimite(w,i){
  const cap=target(w,i)*3;
  announce(L(`${exName(w.ex[i])}: limite de ${cap} atingido`,`${exName(w.ex[i])}: limit of ${cap} reached`));
  if(Date.now()-ultimoAvisoLimite<3000) return;        // sem empilhar notificação a cada clique
  ultimoAvisoLimite=Date.now();
  toast(L('Limite de registro','Logging limit'), L(`${exName(w.ex[i])} aceita até ${cap} desenhos (3× a meta).`,
    `${exName(w.ex[i])} accepts up to ${cap} drawings (3× the goal).`), 'target');
}

/* Devolve desenhos a um exercício somando ao que houver agora — se a pessoa registrou mais
   depois de zerar, o "Desfazer" não apaga esse registro novo. */
function devolver(dono, k, qtd){
  const [wn,i]=k.split(':').map(Number), cap=withChallenge(dono, ()=>target(week(wn),i))*3;
  // o limite vale para o que é novo; o que foi removido volta inteiro, mesmo acima dele
  // (contagem de antes de baixar de nível)
  dono.counts[k]=Math.min(Math.max(cap, qtd), (dono.counts[k]||0)+qtd);
}
/* "Desfazer" depois de importar um backup ou apagar o desafio escrevia num objeto que já
   não estava no DB e anunciava "restaurado" sem restaurar nada. */
function podeDesfazer(dono){
  if(temDesafio(DB, dono.id) && DB.challenges[dono.id]===dono) return true;
  toast(L('Não foi possível desfazer','Could not undo'), L('O desafio foi apagado ou substituído depois disso.','The challenge was deleted or replaced since then.'), 'undo');
  return false;
}

/* Zerar com "Desfazer" no lugar de confirmação: o caminho rápido continua rápido e o
   engano tem volta. */
function zerarExercicio(n,i,viaTeclado){
  const ex=week(n).ex[i], k=n+':'+i, dono=S, antes=dono.counts[k];
  if(!antes) return;
  resetExercise(n,i); route();
  const btn=toast(L('Exercício zerado','Exercise reset'), L(`${exName(ex)}: ${nf(antes)} desenho${antes>1?'s':''} removido${antes>1?'s':''}.`,
    `${exName(ex)}: ${nf(antes)} drawing${antes>1?'s':''} removed.`),
    'trash', { label:L('Desfazer','Undo'), icone:'undo', onClick:()=>{ if(!podeDesfazer(dono)) return;
      devolver(dono,k,antes); withChallenge(dono, ()=>checkBadges(true)); save(); route();
      announce(L(`${exName(ex)}: registro restaurado`,`${exName(ex)}: log restored`)); } });
  if(viaTeclado && btn) btn.focus();
}
function zerarSemana(n,viaTeclado){
  const w=week(n), dono=S, antes={};
  w.ex.forEach((_,i)=>{ const k=n+':'+i; if(dono.counts[k]) antes[k]=dono.counts[k]; });
  const total=Object.values(antes).reduce((a,b)=>a+b,0);
  if(!total) return;
  Object.keys(antes).forEach(k=>{ delete dono.counts[k]; });
  revisarConquistas(); save(); route();
  const btn=toast(L(`Semana ${n} zerada`,`Week ${n} reset`), L(`${nf(total)} desenho${total>1?'s':''} removido${total>1?'s':''}. Anotações e histórico continuam.`,
    `${nf(total)} drawing${total>1?'s':''} removed. Notes and history stay.`),
    'trash', { label:L('Desfazer','Undo'), icone:'undo', onClick:()=>{ if(!podeDesfazer(dono)) return;
      Object.entries(antes).forEach(([k,v])=>devolver(dono,k,v));
      withChallenge(dono, ()=>checkBadges(true)); save(); route();
      announce(L(`Semana ${n}: registros restaurados`,`Week ${n}: logs restored`)); } });
  if(viaTeclado && btn) btn.focus();
}

/* Tocar no número abre um campo para digitar a quantidade. No Hardcore, registrar 73
   desenhos custava 10 cliques. Enter/sair do campo grava; Esc ou campo vazio cancelam. */
function editarQuantidade(card,n,i){
  const w=week(n), ex=w.ex[i], t=target(w,i), cap=t*3, botao=$('[data-edit]',card);
  if(!botao) return;
  const inp=document.createElement('input');
  inp.type='number'; inp.min='0'; inp.max=String(cap); inp.step='1';
  inp.inputMode='numeric'; inp.className='ex__input'; inp.value=String(got(w,i));
  inp.setAttribute('aria-label',L(`Quantidade de ${exName(ex)}, de 0 a ${cap}`,`Amount of ${exName(ex)}, from 0 to ${cap}`));
  botao.replaceWith(inp); inp.focus(); inp.select();
  let feito=false;
  const fim=gravar=>{
    if(feito) return; feito=true;
    // campo vazio = cancelar: apagar o número para redigitar e tocar fora não pode zerar
    if(gravar && inp.value.trim()!==''){
      const antes=got(w,i), pedido=toCount(inp.value), wasWeekDone=weekDone(n);
      // acima do limite: não cria desenho novo, mas também não corta o que já existe acima dele
      const alvo = pedido<=cap ? pedido : Math.max(cap, Math.min(pedido, antes));
      if(pedido>cap && alvo<pedido) avisarLimite(w,i);
      const real=bump(n,i, alvo-antes);
      route();
      const c=got(w,i);
      if(real) announce(L(`${exName(ex)}: ${c} de ${t}${c>=t?', meta batida':''}`,`${exName(ex)}: ${c} of ${t}${c>=t?', goal met':''}`));
      if(antes<t && c>=t) celebrarMeta(n,i,wasWeekDone);
      if(real<0){                                   // reduzir também tem volta
        const dono=S, k=n+':'+i;
        toast(L('Quantidade ajustada','Amount adjusted'), L(`${exName(ex)}: de ${nf(antes)} para ${nf(c)}.`,`${exName(ex)}: from ${nf(antes)} to ${nf(c)}.`), 'undo',
          { label:L('Desfazer','Undo'), icone:'undo', onClick:()=>{ if(!podeDesfazer(dono)) return;
            devolver(dono,k,-real);
            const d=today(); dono.log[d]=(dono.log[d]||0)-real;     // o dia volta a contar o que tinha
            withChallenge(dono, ()=>checkBadges(true)); save(); route(); } });
      }
    } else route();
    const novo=$(`.ex[data-ex="${i}"] [data-edit]`); novo && novo.focus({preventScroll:true});
  };
  inp.addEventListener('keydown',e=>{
    if(e.key==='Enter'){ e.preventDefault(); fim(true); }
    if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); fim(false); }
  });
  inp.addEventListener('blur',()=>fim(true));
}

function bindSemana(n){
  const w=week(n);
  if(!w) return;                            // semana inexistente: nada para ligar, e o cronômetro não aponta para ela
  $$('.ex').forEach(card=>{
    const i=Number(card.dataset.ex), t=target(w,i), ex=w.ex[i];
    card.addEventListener('click',ev=>{
      const b=ev.target.closest('[data-d],[data-goal],[data-resetex],[data-edit]'); if(!b) return;
      const viaTeclado = ev.detail===0;          // Enter/Espaço: o foco vai para "Desfazer"
      if(b.dataset.resetex!==undefined){ zerarExercicio(n,i,viaTeclado); return; }
      if(b.dataset.edit!==undefined){ editarQuantidade(card,n,i); return; }
      const wasFull=card.classList.contains('ex--full'), wasWeekDone=weekDone(n);
      const delta = b.dataset.goal ? target(w,i)-got(w,i) : Number(b.dataset.d);
      const real = bump(n,i,delta);
      if(!real){ if(delta>0) avisarLimite(w,i); return; }   // antes: clique sem efeito e sem explicação

      const c=got(w,i), num=$('[data-num]',card), isFull=c>=t;
      floatDelta(num, (real>0?'+':'')+real, real>0?null:'down');
      num.textContent=c; num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop');
      num.setAttribute('aria-label', L(`${exName(ex)}: ${c} de ${t}. Editar quantidade`,`${exName(ex)}: ${c} of ${t}. Edit amount`));
      const fill=$('.fill',card);
      fill.style.width=pc(Math.min(c/t,1))+'%';
      if(real>0){ fill.classList.remove('fill--pulse'); void fill.offsetWidth; fill.classList.add('fill--pulse'); }

      announce(L(`${exName(ex)}: ${c} de ${t}${isFull?', meta batida':''}`,`${exName(ex)}: ${c} of ${t}${isFull?', goal met':''}`));

      if(wasFull!==isFull){
        route();
        if(isFull) celebrarMeta(n,i,wasWeekDone);
        return;
      }
      const hint=$('[data-hint]',card); if(hint) hint.textContent=exHint(c,t);
      const rb=$('[data-resetex]',card); if(rb) rb.disabled=!c;
      const menos=$('[data-d="-1"]',card);
      if(menos){
        // desativar o botão em foco joga o foco para o body: passa para o +1 antes
        if(!c && document.activeElement===menos) $('[data-d="1"]',card)?.focus();
        menos.disabled=!c;
      }
      // o resto da tela que depende da contagem: progresso da semana e "Zerar semana"
      const wt=weekTotals(w), wf=$('[data-wkbar] .fill'), wx=$('[data-wktxt]');
      if(wf) wf.style.width=pc(wt.pct)+'%';
      if(wx) wx.textContent=wt.done+'/'+wt.goal;
      const rw=$('#resetWeek'); if(rw) rw.disabled=!weekRaw(w);
    });
  });
  const rw=$('#resetWeek');
  rw && rw.addEventListener('click',ev=>zerarSemana(n, ev.detail===0));
  const gt=$('#gestureTimer');
  gt && gt.addEventListener('click',()=>openTimer({ ex:0, secs:GESTURE_SECS[n] }));
  const ta=$('#notes'), lbl=$('#notesSaved'); let tmr;
  // A nota pertence ao desafio aberto quando foi escrita — se a pessoa trocar de desafio
  // antes da gravação, ela não pode cair no desafio novo.
  const dono=S;
  const gravar=()=>{
    clearTimeout(tmr); notesFlush=null;
    dono.notes[n]=ta.value; save(); checkBadges();
    if(lbl.isConnected)
      lbl.textContent=L('Salvo às ','Saved at ')+new Date().toLocaleTimeString(loc(),{hour:'2-digit',minute:'2-digit'});
  };
  ta && ta.addEventListener('input',()=>{
    clearTimeout(tmr); notesFlush=gravar; tmr=setTimeout(gravar,400);
  });
  $$('[data-img]').forEach(b=>{
    const open=()=>openLb(w, Number(b.dataset.img));
    b.addEventListener('click',open);
    b.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); open(); } });
  });
  timerCtx={ week:n };
}
function ligarPerfisAjustes(){
  $$('[data-ajperfil]').forEach(b=>b.addEventListener('click',()=>{
    const novo=alternarPerfil(S.perfis,b.dataset.ajperfil);
    if(!novo.length){                                   // não fica sem perfil
      toast(L('Pelo menos um perfil','At least one profile'), L('Escolha outro perfil antes de tirar este.','Pick another profile before removing this one.'), 'target');
      return;
    }
    S.perfis=novo; save(); checkBadges(true);
    const box=$('#ajPerfis'); box.innerHTML=cardsPerfil(S.perfis,'data-ajperfil'); ligarPerfisAjustes();
    const f=$(`[data-ajperfil="${b.dataset.ajperfil}"]`,box); f && f.focus();
    // os totais dos níveis dependem das semanas do perfil
    const tot=totaisDe(WK()), dias=TOT()*7;
    $$('[data-lvl]').forEach(x=>{ const i=LEVELS.findIndex(l=>l.id===x.dataset.lvl), pills=$$('.pill',x);
      if(pills[0]) pills[0].textContent=nf(tot[i])+' '+L('desenhos','drawings');
      if(pills[1]) pills[1].textContent='~'+Math.ceil(tot[i]/dias)+'/'+L('dia','day'); });
    announce(L(`Perfil: ${nomePerfis(S.perfis)}. ${TOT()} semanas.`,`Profile: ${nomePerfis(S.perfis)}. ${TOT()} weeks.`));
  }));
}
/* Mostra o que a troca de nível desfaz ANTES de aplicar. Subir de nível pode tirar semanas
   da lista de concluídas e baixar a patente; isso acontecia em silêncio. Sem perda, aplica direto. */
function impactoNivel(novo){
  const medir=()=>({ semanas:doneWeeks(), rk:rank() });
  const antes=medir();
  const velho=S.level;
  let depois;
  try{ S.level=novo; depois=medir(); } finally{ S.level=velho; }
  return { antes, depois,
    perdeSemanas: Math.max(0, antes.semanas-depois.semanas),
    ganhaSemanas: Math.max(0, depois.semanas-antes.semanas),
    caiPatente:   depois.rk.i < antes.rk.i };
}
async function trocarNivel(novo){
  if(!S || novo===S.level) return;
  const nome=id=>LEVELS.find(l=>l.id===id).label;
  const imp=impactoNivel(novo);
  if(imp.perdeSemanas || imp.caiPatente){
    const partes=[];
    if(imp.perdeSemanas){
      const n=imp.perdeSemanas, s=n>1;
      partes.push(L(`${n} das ${imp.antes.semanas} semanas concluídas ${s?'deixam':'deixa'} de contar como concluída${s?'s':''}`,
                    `${n} of ${imp.antes.semanas} completed week${s?'s':''} no longer count${s?'':'s'} as completed`));
    }
    if(imp.caiPatente) partes.push(L(`a patente cai de ${imp.antes.rk.name} para ${imp.depois.rk.name}`,
                                     `your rank drops from ${imp.antes.rk.name} to ${imp.depois.rk.name}`));
    const ok=await askSheet({
      title:L(`Mudar para ${nome(novo)}?`,`Switch to ${nome(novo)}?`),
      message:L(`Com as metas do ${nome(novo)}, ${partes.join(' e ')}. Nenhum desenho registrado é apagado: `+
                `voltar para o ${nome(S.level)} restaura tudo.`,
                `With the ${nome(novo)} goals, ${partes.join(' and ')}. No logged drawing is deleted: `+
                `switching back to ${nome(S.level)} restores everything.`),
      confirm:L(`Mudar para ${nome(novo)}`,`Switch to ${nome(novo)}`) });
    if(!ok) return;
  }
  S.level=novo; save(); checkBadges();
  const g=imp.ganhaSemanas;
  toast(L('Nível alterado','Level changed'), g
    ? L(`${nome(novo)}: ${g} semana${g>1?'s passam':' passa'} a contar como concluída${g>1?'s':''}.`,
        `${nome(novo)}: ${g} week${g>1?'s now count':' now counts'} as completed.`)
    : L(`Metas recalculadas para ${nome(novo)}.`,`Goals recalculated for ${nome(novo)}.`), 'target');
  route();
}

/* Baixa todos os desafios num .json. `sufixo` distingue o backup automático. */
function exportarDB(sufixo=''){
  const blob=new Blob([JSON.stringify(DB,null,1)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='challenge52'+(sufixo?'-'+sufixo:'')+'-'+today()+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
}

/* Aplica um arquivo importado ao DB. Resolve false se a pessoa cancelou; lança erro se o
   formato não for reconhecido. `confirmar(texto)` pode devolver bool ou Promise<bool>.
   Antes de substituir desafios existentes, baixa um backup deles. */
async function importarObjeto(o, confirmar=confirmarImportacao){
  if(o && o.challenges && typeof o.challenges==='object'){          // arquivo novo: todos os desafios
    // normaliza ANTES de confirmar: a contagem do aviso é a do que vai entrar de fato, e um
    // arquivo sem nenhum desafio aproveitável era aceito e trocava tudo por nada
    const novoDB=normDB(o), novos=Object.keys(novoDB.challenges).length, atuais=challengeList().length;
    if(!novos) throw new Error('nenhum desafio válido');
    if(atuais){
      if(!await confirmar({novos, atuais})) return false;
      exportarDB('backup-antes-de-importar');
    }
    // os desafios substituídos contam como apagados: a sincronização não os traz de volta
    const agora=Date.now();
    for(const id of Object.keys(DB.challenges)) if(!temDesafio(novoDB,id)) novoDB.apagados[id]=agora;
    for(const [id,t] of Object.entries(DB.apagados)) novoDB.apagados[id]=Math.max(t, novoDB.apagados[id]||0);
    DB=novoDB;
    if(!temDesafio(DB, DB.active)) DB.active=Object.keys(DB.challenges)[0]||'';
    return true;
  }
  if(o && o.counts){                                                 // arquivo antigo: um desafio
    const nomeImp=L('Desafio importado','Imported challenge');
    const novo=newChallenge(nomeImp, o.level, o.startDate);
    // id sempre novo: um `id` vindo do arquivo poderia sobrescrever um desafio existente
    const c=normChallenge(Object.assign(novo, o, { name:nomeImp, id:novo.id }));
    DB.challenges[c.id]=c; DB.active=c.id;
    return true;
  }
  throw new Error('formato não reconhecido');
}
function confirmarImportacao({novos, atuais}){
  return askSheet({
    title:L('Substituir seus desafios?','Replace your challenges?'),
    message:L(`O arquivo tem ${novos} desafio${novos>1?'s':''}. ${atuais>1?`Os ${atuais} desafios`:'O desafio'} `+
              `deste navegador ${atuais>1?'serão substituídos':'será substituído'}. `+
              `Antes, baixamos um backup ${atuais>1?'deles':'dele'} para você poder voltar.`,
              `The file has ${novos} challenge${novos>1?'s':''}. ${atuais>1?`The ${atuais} challenges`:'The challenge'} `+
              `in this browser will be replaced. First we download a backup of ${atuais>1?'them':'it'} so you can go back.`),
    confirm:L('Baixar backup e substituir','Download backup and replace'), destructive:true });
}

/* Abre o seletor de arquivo e importa um backup gerado por "Exportar". Usado em Ajustes e na
   tela inicial (quem abre o app num navegador novo ainda não tem Ajustes). */
function escolherImportacao(){
  if(typeof exigirConta==='function' && exigirConta('importar')) return;
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=()=>{ const f=inp.files[0]; if(!f) return;
    const rd=new FileReader();
    rd.onload=async()=>{
      let o;
      try{ o=JSON.parse(rd.result); }
      catch(e){ toast(L('Não foi possível importar','Could not import'),
        L('O arquivo não é um JSON válido. Use um arquivo gerado pelo botão Exportar.',
          'The file is not valid JSON. Use a file created by the Export button.'),'upload'); return; }
      try{
        if(!await importarObjeto(o)) return;
        save(); syncS(); buildChrome(); applyTheme();
        const n=challengeList().length;
        toast(L('Progresso importado','Progress imported'),
          L(`${n} desafio${n>1?'s carregados':' carregado'}.`,`${n} challenge${n>1?'s':''} loaded.`),'upload'); route();
      }catch(e){ toast(L('Não foi possível importar','Could not import'),
        L('O arquivo não tem desafios do Challenge 52. Use um arquivo gerado pelo botão Exportar.',
          'The file has no Challenge 52 challenges. Use a file created by the Export button.'),'upload'); } };
    rd.readAsText(f); };
  inp.click();
}

function bindAjustes(){
  typeof ligarCardConta==='function' && ligarCardConta();
  const host=$('#ajChList'); host && paintChallenges(host);
  $('#newChallengeBtn') && $('#newChallengeBtn').addEventListener('click',openOnboard);
  const rn=$('#chRename'), dono=S; let rtmr;   // o nome é do desafio aberto ao digitar
  // mesma gravação pendente das notas: sair da tela ou fechar a aba logo após digitar
  // perdia o nome novo
  const gravarNome=()=>{ clearTimeout(rtmr); notesFlush=null;
    dono.name=rn.value.trim().slice(0,60)||'Challenge 52'; save(); buildChrome(); };
  rn && rn.addEventListener('input',()=>{
    clearTimeout(rtmr); notesFlush=gravarNome; rtmr=setTimeout(gravarNome,400);
  });

  $$('[data-lvl]').forEach(b=>b.addEventListener('click',()=>trocarNivel(b.dataset.lvl)));
  ligarPerfisAjustes();
  $$('[data-lang]').forEach(b=>b.addEventListener('click',()=>{
    trocarIdioma(b.dataset.lang); $(`[data-lang="${b.dataset.lang}"]`)?.focus();
  }));
  const d=$('#startDate');
  d && d.addEventListener('change',()=>{ S.startDate=d.value; save();
    toast(L('Cronograma salvo','Schedule saved'),L('Datas das semanas atualizadas.','Week dates updated.'),'calendar'); });

  const snd=$('#soundToggle');
  snd && snd.addEventListener('change',()=>{
    DB.sound=snd.checked; save();
    if(snd.checked) chime();
  });
  const kt=$('#keysToggle');
  kt && kt.addEventListener('change',()=>{ DB.keys=kt.checked; save(); buildChrome(); });
  $('#exportBtn').addEventListener('click',()=>exportarDB());
  $('#importBtn').addEventListener('click',escolherImportacao);
  $('#resetBtn').addEventListener('click',async()=>{
    const ok=await askSheet({
      title:L(`Zerar “${S.name}”?`,`Reset “${S.name}”?`),
      message:L('Contadores, histórico de dias, anotações e conquistas deste desafio serão apagados. '+
                'O nível e a data de início são mantidos, e os outros desafios não são afetados.',
                'Counters, daily history, notes and achievements of this challenge will be deleted. '+
                'The level and start date are kept, and your other challenges are not affected.'),
      confirm:L('Zerar','Reset'), destructive:true });
    if(!ok) return;
    Object.assign(S,{counts:{},log:{},notes:{},badges:{},timerUses:0,spins:0});
    save(); toast(L('Progresso zerado','Progress reset'), S.name+L(' começa de novo.',' starts over.'),'trash'); route();
  });
}

/* ═══════════════════ lightbox ═══════════════════ */
let lb={imgs:[],i:0,week:null};
function openLb(w,i){ lb={imgs:w.imgs,i,week:w.n}; paintLb(); openModal('#lightbox','#lbNext'); }
function paintLb(){
  $('#lbImg').src='prompts/'+lb.imgs[lb.i];
  $('#lbCap').textContent=L(`Semana ${lb.week} · página ${lb.i+1} de ${lb.imgs.length} · use ← →`,
                            `Week ${lb.week} · page ${lb.i+1} of ${lb.imgs.length} · use ← →`);
}
function stepLb(d){ lb.i=(lb.i+d+lb.imgs.length)%lb.imgs.length; paintLb(); }

/* ═══════════════════ cronômetro ═══════════════════ */
let timerCtx={week:null}, tSecs=30, tLeft=30, tRun=null;
/* `tAlvo` = onde o +1 cai ao terminar: { dono, wn, i }, fixado no Iniciar. Antes o alvo era
   lido da tela aberta NA HORA de terminar — o +1 caía em outra semana, sumia no painel ou,
   numa semana sem aquele exercício, lançava erro a cada segundo (apito e uso de cronômetro
   em loop). `tFim` = instante do fim: o tempo vem do relógio, não da contagem de ticks, que
   atrasa com a aba em segundo plano. */
let tAlvo=null, tFim=0;
const restanteTimer = () => Math.max(0, Math.ceil((tFim-Date.now())/1000));
/* Alvo escolhido no seletor da semana aberta. undefined = seletor fora da tela (não muda nada). */
function alvoDoSeletor(){
  const sel=$('#timerTarget');
  if(!timerCtx.week || $('#timerTargetWrap').hidden || !sel) return undefined;
  return sel.value==='' ? null : { dono:S, wn:timerCtx.week, i:Number(sel.value) };
}
/* `opts` = { ex, secs } quando aberto pelo botão das semanas de gesto: já vem apontado para o
   exercício cronometrado e com a duração da semana. Chamado pelo botão da barra recebe um Event. */
function openTimer(opts){
  opts = opts && !(opts instanceof Event) ? opts : {};
  const wrap=$('#timerTargetWrap'), sel=$('#timerTarget'), nota=$('#timerAlvoNota');
  const w=timerCtx.week?week(timerCtx.week):null;
  // rodando com alvo de OUTRA semana: mostra para onde vai o +1 em vez de um seletor que mente
  const alvoFora = tRun && tAlvo && tAlvo.wn!==timerCtx.week;
  nota.hidden=!alvoFora;
  if(alvoFora){
    const ex=week(tAlvo.wn)?.ex[tAlvo.i];
    nota.textContent = ex ? L(`Ao terminar, soma +1 em Semana ${tAlvo.wn} · ${exName(ex)}.`,
                              `When time is up, adds +1 to Week ${tAlvo.wn} · ${exName(ex)}.`) : '';
    wrap.hidden=true;
  } else if(w){
    sel.innerHTML=`<option value="">${L('Não contar — apenas cronometrar','Don’t count — just time it')}</option>`+
      w.ex.map((e,i)=>`<option value="${i}">${esc(exName(e))}</option>`).join('');
    sel.value = opts.ex!=null ? String(opts.ex)
      : (tRun && tAlvo && tAlvo.wn===w.n ? String(tAlvo.i) : (w.ex.length===1 ? '0' : ''));
    wrap.hidden=false;
  } else wrap.hidden=true;
  if(opts.secs && !tRun){ tSecs=opts.secs; tLeft=opts.secs; }   // não interrompe um cronômetro rodando
  paintTimer(); openModal('#timerModal','#timerStart');
}
/* Espelha o estado do cronômetro no botão da topbar, para que rodando em segundo
   plano (modal fechado) continue visível — com o tempo restante e um ponto pulsando. */
function paintTimerChip(){
  const b=$('#btnTimer'); if(!b) return;
  if(tRun){
    const m=String(Math.floor(tLeft/60)).padStart(2,'0'), s=String(tLeft%60).padStart(2,'0');
    b.classList.add('btn--running');
    b.innerHTML=ic('timer',18)+'<span>'+m+':'+s+'</span>';
    b.setAttribute('aria-label',L(`Cronômetro rodando, ${m}:${s} restantes. Abrir cronômetro`,`Timer running, ${m}:${s} left. Open timer`));
    b.title=L(`Cronômetro rodando — ${m}:${s}`,`Timer running — ${m}:${s}`);
  }else{
    b.classList.remove('btn--running');
    b.innerHTML=ic('timer',18)+' <span>Timer</span>';
    b.setAttribute('aria-label',L('Cronômetro','Timer'));
    b.title=L('Cronômetro (T)','Timer (T)');
  }
}

const RING_C = 2*Math.PI*96;                      // circunferência do anel do cronômetro
function paintTimer(){
  paintTimerChip();
  // preset ativo em um só lugar: qualquer caminho que mude tSecs reflete aqui
  $$('#timerPresets button').forEach(b=>
    b.setAttribute('aria-checked', String(Number(b.dataset.s)===tSecs)));
  const m=String(Math.floor(tLeft/60)).padStart(2,'0'), s=String(tLeft%60).padStart(2,'0');
  const el=$('#timerClock'); el.textContent=m+':'+s;
  const ending = tLeft<=5 && !!tRun;
  el.classList.toggle('clock--end', ending);
  const ring=$('#timerRing'), fg=$('#timerRing .fg');
  if(fg){
    const frac = tSecs ? tLeft/tSecs : 0;
    fg.setAttribute('stroke-dasharray', (RING_C*frac).toFixed(1)+' '+RING_C.toFixed(1));
    ring.classList.toggle('ending', ending);
  }
  $('#timerStart').textContent = tRun?L('Pausar','Pause'):L('Iniciar','Start');
}
function tickTimer(){
  const resto=restanteTimer();
  if(resto>0){ if(resto!==tLeft){ tLeft=resto; paintTimer(); } return; }
  // Terminou. O estado do cronômetro é resolvido ANTES de qualquer efeito: se algo lançar
  // erro depois, ele não fica rodando com tempo negativo.
  let voltas=1;
  if($('#timerLoop').checked){
    // com a aba em segundo plano o tick pode chegar atrasado várias voltas de uma vez
    voltas += Math.floor((Date.now()-tFim)/(tSecs*1000));
    tFim += voltas*tSecs*1000; tLeft=restanteTimer();
  } else { clearInterval(tRun); tRun=null; tLeft=tSecs; }
  try{ concluirVoltas(voltas); } finally{ paintTimer(); }
}
function concluirVoltas(v){
  beep(3);
  const alvo=tAlvo, dono=alvo ? alvo.dono : S;
  const vivo = c => c && temDesafio(DB, c.id) && DB.challenges[c.id]===c;
  if(vivo(dono)){ dono.timerUses=(dono.timerUses||0)+v; withChallenge(dono, ()=>checkBadges()); save(); }
  if(!alvo) return;
  const w=week(alvo.wn), ex=w && w.ex[alvo.i];
  if(!ex || !vivo(alvo.dono)){
    tAlvo=null;
    toast(L('Tempo esgotado','Time’s up'), L('O exercício escolhido não existe mais; nada foi registrado.','The chosen exercise no longer exists; nothing was logged.'), 'timer');
    return;
  }
  const real=withChallenge(alvo.dono, ()=>bump(alvo.wn, alvo.i, v));
  if(real>0) toast(real>1 ? L(`+${real} registrados`,`+${real} logged`) : L('+1 registrado','+1 logged'), `${L('Semana','Week')} ${alvo.wn} · ${exName(ex)}`, 'check');
  else withChallenge(alvo.dono, ()=>avisarLimite(w, alvo.i));   // antes: "+1 registrado" sem registrar
  // comparação exata: `includes('/semana/1')` também casava com /semana/12
  if(real && S===alvo.dono && location.hash==='#/semana/'+alvo.wn) route();
}

/* ═══════════════════ chrome ═══════════════════ */
/* Textos fixos do index.html: data-t troca o conteúdo; data-t-aria, data-t-title e data-t-alt
   trocam o atributo. O português do HTML continua sendo o que aparece sem JavaScript. */
const TXT = {
  skip:['Pular para o conteúdo','Skip to content'],
  brandSub:['Diário de treino','Training log'],
  chTitle:['Meus desafios (C)','My challenges (C)'],
  themeTitle:['Tema claro/escuro (D)','Light/dark theme (D)'],
  themeAria:['Alternar tema','Toggle theme'],
  secoes:['Seções','Sections'],
  footMat:['Material: <strong>Challenge 52 — Guia + Lista de Prompts</strong>.',
           'Material: <strong>Challenge 52 — Guide + Prompt List</strong>.'],
  footKeys:['Atalhos: <span class="foot__letters"><kbd>C</kbd> desafios · <kbd>G</kbd> mapa · <kbd>T</kbd> timer · <kbd>D</kbd> tema · </span><kbd>←</kbd> <kbd>→</kbd> semanas',
            'Shortcuts: <span class="foot__letters"><kbd>C</kbd> challenges · <kbd>G</kbd> map · <kbd>T</kbd> timer · <kbd>D</kbd> theme · </span><kbd>←</kbd> <kbd>→</kbd> weeks'],
  fechar:['Fechar','Close'],
  meusDesafios:['Meus desafios','My challenges'],
  chSub:['Alterne entre eles, crie ou apague','Switch between them, create or delete'],
  novoDesafio:['Novo desafio','New challenge'],
  atividade:['Atividade','Activity'],
  heatSub:['Últimos 6 meses, dia a dia','Last 6 months, day by day'],
  timerAria:['Cronômetro de gesto','Gesture timer'],
  cronometro:['Cronômetro','Timer'],
  timerSub:['Para estudos de gesto com tempo limitado','For timed gesture studies'],
  duracao:['Duração','Duration'],
  contarEx:['Contar no exercício','Count toward exercise'],
  timerHint:['Ao zerar, o app soma +1 automaticamente e apita.','When it reaches zero, the app adds +1 automatically and beeps.'],
  loop:['Repetir em loop','Repeat in a loop'],
  zerar:['Zerar','Reset'],
  pagAnt:['Página anterior','Previous page'],
  pagProx:['Próxima página','Next page'],
  lbAlt:['Página de prompt do Challenge 52','Challenge 52 prompt page'],
};
/* Onde o progresso está salvo, no rodapé: na conta quando ela sincroniza; neste navegador sem
   conta, sem internet ou quando o envio falha. */
function atualizarRodape(){
  const el=$('#footSalvo'); if(!el) return;
  const conta = typeof logado==='function' && logado();
  const offline = (typeof navigator!=='undefined' && navigator.onLine===false) || (conta && sync.estado==='pendente');
  el.textContent = !conta ? L('Progresso salvo neste navegador.','Progress saved in this browser.')
    : offline ? L('Sem internet: progresso salvo neste navegador até a conexão voltar.','Offline: progress saved in this browser until you’re back online.')
    : sync.estado==='erro' ? L('Progresso salvo neste navegador. A sincronização com a conta falhou.','Progress saved in this browser. Syncing with your account failed.')
    : L('Progresso salvo na sua conta.','Progress saved to your account.');
}
addEventListener('online', atualizarRodape); addEventListener('offline', atualizarRodape);

function traduzirEstatico(){
  atualizarRodape();
  document.documentElement.lang = L('pt-BR','en');
  document.title = L('Challenge 52 · Diário de Treino','Challenge 52 · Training Log');
  const tx = k => TXT[k] ? L(TXT[k][0], TXT[k][1]) : null;
  $$('[data-t]').forEach(el=>{ const v=tx(el.dataset.t); if(v!=null) el.innerHTML=v; });
  [['t-aria','tAria','aria-label'],['t-title','tTitle','title'],['t-alt','tAlt','alt']].forEach(([sel,k,attr])=>
    $$(`[data-${sel}]`).forEach(el=>{ const v=tx(el.dataset[k]); if(v!=null) el.setAttribute(attr, v); }));
}
/* Troca de idioma: grava, redesenha tudo e anuncia. A tela atual se mantém (mesma rota). */
function trocarIdioma(novo){
  if(novo!=='pt' && novo!=='en') return;
  DB.lang=novo; save();
  traduzirEstatico(); buildChrome(); applyTheme(); route();
  announce(L('Idioma: português','Language: English'));
}
function buildChrome(){
  atualizarRodape();
  // toolbar (largura regular) e tab bar (compacta) — só um dos dois é exibido por vez,
  // então não há links duplicados na árvore de acessibilidade
  // trilho (largura média/expandida) e barra de navegação (compacta) do M3: ícone dentro do
  // indicador em pílula, rótulo embaixo. Só um dos dois aparece por vez.
  const item = ([r,pt,en,icon]) =>
    `<a href="#/${r}" data-route="${r}"><span class="navi">${ic(icon,24)}</span><span class="navl">${L(pt,en)}</span></a>`;
  $('#nav').innerHTML = NAV.map(item).join('');
  $('#tabbar').innerHTML = NAV.map(item).join('');
  // único ponto de troca de desafio (o destaque do painel tinha um segundo, que abria a mesma
  // janela). O nome visível abre o rótulo acessível, para o comando de voz casar (WCAG 2.5.3).
  $('#btnChallenges').innerHTML = ic('layers',18)+' <span>'+esc(S?S.name:L('Desafios','Challenges'))+'</span>';
  $('#btnChallenges').setAttribute('aria-label', S ? L(`${S.name}: desafio ativo. Trocar de desafio ou sair`,
    `${S.name}: active challenge. Switch challenge or leave`) : L('Meus desafios','My challenges'));
  // idioma: mostra o atual; o rótulo diz para qual vai
  const bl=$('#btnLang');
  bl.innerHTML = ic('translate',18)+'<span>'+L('PT','EN')+'</span>';
  bl.setAttribute('aria-label', L('Idioma: português. Mudar para inglês','Language: English. Switch to Portuguese'));
  bl.title = L('Mudar para English','Switch to Português');
  bl.setAttribute('lang', L('pt-BR','en'));
  paintTimerChip();                         // preserva o estado "rodando" ao reconstruir o chrome
  document.body.classList.toggle('keys-off', DB.keys===false);   // esconde a dica de atalhos
  $('#chX').innerHTML = ic('x',18);
  $('#obX').innerHTML = ic('x',18);
  $('#timerX').innerHTML = ic('x',18);
  $('#lbX').innerHTML = ic('x',20);
  $('#heatX').innerHTML = ic('x',18);
  $('#lbPrev').innerHTML = ic('left',24);
  $('#lbNext').innerHTML = ic('right',24);
}
function applyTheme(){
  const t = DB.theme || (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  document.documentElement.classList.toggle('dark', t==='dark');
  $('#btnTheme').innerHTML = ic(t==='dark'?'sun':'moon',18);
  // a barra do navegador (no iPhone, a faixa do relógio) acompanha o tema do app, não o do sistema
  $$('meta[name="theme-color"]').forEach(m=>{ m.removeAttribute('media'); m.content = t==='dark' ? '#1A1423' : '#FBF8FE'; });
}

$('#btnChallenges').addEventListener('click',openChallenges);
$('#btnLang').addEventListener('click',()=>trocarIdioma(L('en','pt')));
$('#chNew').addEventListener('click',openOnboard);
$('#obNext').addEventListener('click',obNext);
$('#obBack').addEventListener('click',()=>{ if(ob.step>1){ ob.step--; paintOnboard('back'); } });
$('#btnTimer').addEventListener('click',openTimer);
$('#btnTheme').addEventListener('click',()=>{
  DB.theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
  save(); applyTheme();
});
$('#timerStart').addEventListener('click',()=>{
  if(tRun){ tLeft=Math.max(1, restanteTimer()); clearInterval(tRun); tRun=null; }
  else {
    if(tLeft<=0) tLeft=tSecs;
    const a=alvoDoSeletor(); if(a!==undefined) tAlvo=a;
    tFim=Date.now()+tLeft*1000; tRun=setInterval(tickTimer,250);
  }
  paintTimer();
});
$('#timerTarget').addEventListener('change',()=>{ const a=alvoDoSeletor(); if(a!==undefined) tAlvo=a; });
$('#timerReset').addEventListener('click',()=>{ clearInterval(tRun); tRun=null; tLeft=tSecs; paintTimer(); });
$$('#timerPresets button').forEach(b=>b.addEventListener('click',()=>{
  clearInterval(tRun); tRun=null; tSecs=Number(b.dataset.s); tLeft=tSecs; paintTimer();
}));
$('#lbPrev').addEventListener('click',()=>stepLb(-1));
$('#lbNext').addEventListener('click',()=>stepLb(1));
$$('.modal').forEach(m=>{
  m.addEventListener('click',ev=>{ if(ev.target===m || ev.target.closest('[data-close]')) closeModal(m); });
});
document.addEventListener('keydown',ev=>{
  const open=modalTopo();
  if(ev.key==='Escape' && open){ closeModal(open); return; }
  if(open && open.id!=='lightbox') return;           // com janela aberta, nada de atalho por trás
  if(!$('#lightbox').hidden){
    if(ev.key==='ArrowLeft') stepLb(-1);
    if(ev.key==='ArrowRight') stepLb(1);
    return;
  }
  if(ev.target.matches && ev.target.matches('input,textarea,select')) return;
  if(ev.metaKey||ev.ctrlKey||ev.altKey) return;
  // WCAG 2.1.4: atalhos de uma tecla de caractere precisam poder ser desligados
  // (ditado por voz dispara letras soltas). As setas não entram nessa regra.
  if(DB.keys!==false){
    const k=ev.key.toLowerCase();
    if(k==='c') openChallenges();
    if(k==='t' && S) openTimer();
    if(k==='g' && S) location.hash='#/mapa';
    if(k==='d') $('#btnTheme').click();
  }
  const m=location.hash.match(/#\/semana\/(\d+)/);
  if(m){
    const n=Number(m[1]);
    const alvo = S ? vizinha(n, ev.key==='ArrowLeft'?-1:ev.key==='ArrowRight'?1:0) : null;
    if(alvo && alvo!==n && (ev.key==='ArrowLeft'||ev.key==='ArrowRight')) location.hash='#/semana/'+alvo;
  }
});
window.addEventListener('hashchange',route);
// barra superior do M3: ganha surface-container quando o conteúdo rola por baixo dela
const marcarRolagem=()=>$('.topbar')?.classList.toggle('topbar--scrolled', window.scrollY>4);
window.addEventListener('scroll', marcarRolagem, {passive:true});

/* Ripple do Material 3: nasce no ponto do toque e cobre o componente. O estado de hover,
   foco e pressão (state layer) fica no CSS; aqui só a onda. Em itens de navegação ela fica
   dentro do indicador em pílula. */
const RIPPLE_SEL = '.btn,.nav a,.tabbar a,.segmented button,.pill--action,.wk,.lvl,.iconbtn,'+
  '.prompt,.alert__btn,.toast__acao,.lb__nav,.list__row';
document.addEventListener('pointerdown',ev=>{
  if(ev.button!==0 || reduceMotion()) return;
  const el=ev.target.closest(RIPPLE_SEL); if(!el || el.disabled || el.getAttribute('aria-disabled')==='true') return;
  const host=el.querySelector(':scope > .navi') || el;
  const r=host.getBoundingClientRect();
  const x=ev.clientX-r.left, y=ev.clientY-r.top;
  const d=2*Math.hypot(Math.max(x, r.width-x), Math.max(y, r.height-y));
  const rp=document.createElement('span');
  rp.className='ripple';
  rp.style.cssText=`left:${x-d/2}px; top:${y-d/2}px; width:${d}px; height:${d}px`;
  host.appendChild(rp);
  let solto=false, cresceu=false;
  const sair=()=>{ if(!solto||!cresceu) return; rp.classList.add('ripple--out');
    setTimeout(()=>rp.remove(), 400); };
  setTimeout(()=>{ cresceu=true; sair(); }, 225);           // a onda completa antes de sumir
  const soltar=()=>{ solto=true; sair();
    ['pointerup','pointercancel','pointerleave'].forEach(t=>el.removeEventListener(t,soltar)); };
  ['pointerup','pointercancel','pointerleave'].forEach(t=>el.addEventListener(t,soltar));
}, {passive:true});
traduzirEstatico();
typeof contaInicio==='function' && contaInicio();   // antes da rota: trata o retorno dos links de e-mail
buildChrome(); applyTheme(); route(); checkBadges(true);

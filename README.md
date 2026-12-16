# Challenge 52 — Diário de Treino

App local (HTML + CSS + JS, sem dependências) para percorrer o Challenge 52: consultar o material
de estudo, registrar volume de desenho e acompanhar progresso.

Interface construída segundo as **Apple Human Interface Guidelines**:

- **Tipografia** — pilha do sistema (SF Pro nos aparelhos Apple), escala de tipo do iOS
  (Large Title 34 → Caption 11), numerais tabulares nos contadores. Sem webfont: a fonte é a do
  sistema, como o HIG manda.
- **Cor** — System Colors da Apple, com hierarquia semântica (`label`/`secondaryLabel`,
  `systemGroupedBackground`/`secondarySystemGroupedBackground`).
- **Elevação** — por material e hierarquia de fundo, não por sombra: barras usam vibrancy
  (`backdrop-filter`), cards são superfícies claras sobre o fundo agrupado, e sombra só em
  sheets e notificações flutuantes.
- **Navegação** — toolbar translúcida em largura regular, **tab bar** no rodapé em largura
  compacta (≤833px), com `safe-area-inset`.
- **Componentes** — lista agrupada com separadores hairline, segmented control (filtros e durações),
  switch do iOS, stepper unido nos contadores, sheets que sobem do rodapé com grabber no compacto.
- **Alvo de 44×44pt** em telas de toque (`pointer:coarse`). Com mouse, os controles compactos têm
  30–34px, acima dos 24px do WCAG 2.5.8.
- **Alertas** no padrão `UIAlertController`: centralizados também no iPhone, ação segura em negrito,
  destrutiva em vermelho. Substituem o `confirm()` do navegador.

### Uma divergência consciente do HIG

O `systemBlue` da Apple (`#007AFF`) dá **4,02:1** com texto branco e reprovaria WCAG 1.4.3 (AA) nos
botões de 17px. O app usa dois azuis: `--blue` para texto e ícones sobre fundo (o `#0A84FF` da Apple
no escuro, 4,66:1 sobre `#1C1C1E`) e `--blue-fill` para superfícies que recebem texto branco
(`#0071E3`, o azul do apple.com, 4,70:1 no claro; `#0A6FD8`, 4,91:1 no escuro). Verde
(`systemGreen` → `#1E7B34`) e vermelho (`#FF3B30` → `#D70015`) recebem o mesmo tratamento no claro.
Todos os contrastes foram medidos com composição de alpha, nos dois temas.

## Abrir

Duplo clique em `index.html` — funciona direto do sistema de arquivos, offline.

Se preferir servir por HTTP (recomendado se o navegador bloquear algo):

```bash
cd challenge52 && python3 -m http.server 8765
```

Depois abra `http://localhost:8765`.

## O que tem

| Tela | Para quê |
|---|---|
| **Painel** | Semana atual como título, % do desafio, XP e patente, sequência de dias, mapa de calor dos últimos 6 meses, semana atual com metas e roleta de aquecimento |
| **Mapa** | 12 meses × 52 semanas com progresso individual e filtro (em aberto / concluídas) |
| **Semana** | Descrição do exercício em PT, título original em inglês, contadores por exercício com a meta do nível escolhido (toque no número para digitar a quantidade), reset por exercício e **Zerar semana** com Desfazer, as páginas originais de prompt em tamanho cheio, caderno de anotações. Nas semanas de gesto, um botão abre o cronômetro já com a duração da semana |
| **Conquistas** | 20 conquistas + tabela de progresso das 52 semanas |
| **Guia** | Como o desafio funciona, os 4 níveis, terminologia do método, atalhos |
| **Ajustes** | Desafios (criar, ativar, renomear, apagar), nível de compromisso, data de início, export/import, zerar o desafio ativo |

### Vários desafios

Na primeira abertura, a tela inicial traz **Começar o desafio**, que abre um onboarding de 3 passos:
nome → nível de compromisso → data de início, com um resumo antes de confirmar.

Você pode manter quantos desafios quiser abertos ao mesmo tempo — um em Standard e outro em Light,
uma segunda volta no material, um foco específico. Cada desafio tem contadores, histórico de dias,
anotações, conquistas, nível e data próprios; nada vaza de um para o outro.

**Onde você vê em que desafio está:** o nome aparece no botão azul da barra superior (sempre visível,
em qualquer largura) e na primeira pílula do hero do painel. Os dois abrem **Meus desafios**.

Nesse painel (atalho <kbd>C</kbd>) você **alterna** (`Ativar`), **sai** (`Sair` — volta à tela inicial
sem apagar nada), **cria** (`Novo desafio`) e **apaga** (lixeira). A mesma lista aparece em Ajustes,
junto com o campo para renomear o desafio ativo. Apagar o último desafio também devolve a tela inicial.

### Níveis de compromisso

| Nível | Desenhos no ano | Média/dia |
|---|---:|---:|
| Hardcore | 5.671 | ~16 |
| Heavy | 2.871 | ~8 |
| Standard | 1.456 | ~4 |
| Light | 677 | ~2 |

Trocar de nível recalcula as metas e preserva os registros. Se a troca fizer semanas concluídas
deixarem de contar, ou a patente cair, um alerta mostra o impacto antes de aplicar. Sem perda, aplica
direto.

### Registrar e corrigir

- `+1 / +5 / +10` e **completar meta** para o dia a dia. Para muitos de uma vez, **toque no número**
  e digite: Enter ou sair do campo grava, Esc ou campo vazio cancelam.
- Cada exercício aceita até **3× a meta**. Passar disso mostra um aviso, em vez de um clique sem efeito.
- **Zerar exercício** e **Zerar semana** agem na hora e mostram **Desfazer** por 7 segundos (a
  notificação pausa com o mouse em cima ou o foco dentro). Desfazer soma ao que estiver registrado,
  então nada registrado depois do reset se perde. Reduzir a quantidade digitando também tem Desfazer.
- Apagar desafio, zerar o desafio inteiro e importar arquivo pedem confirmação, porque não têm volta.

### Celebrações e motion

O app comemora os momentos que valem: **bater a meta** de um exercício (confete no contador, selo
"meta batida", card pulsando em verde), **fechar uma semana** (confete grande + toast), **subir de
patente** e **desbloquear conquista**. No loop de registro, cada `+N` sobe flutuando do contador e a
barra recebe um brilho de varredura.

Outros detalhes: anel do painel desenhando do zero, números contando para cima, heatmap surgindo em
cascata, chama da sequência tremulando, dado da roleta girando antes de revelar a missão, anel de
contagem no cronômetro, slide direcional ao mudar de semana.

**Sons** (apito do cronômetro e acordes de conquista) têm interruptor em Ajustes. Tudo respeita
`prefers-reduced-motion`: com a preferência ativa, nenhuma animação roda e nenhum confete é criado.

### Acessibilidade

Auditado contra WCAG 2.1 AA. Decisões que valem registro:

- **Foco** usa `outline` (não `border-color`), porque botões plain e de ícone não têm borda para
  colorir. Anel azul de 3px com offset, branco sobre o visor de prompts.
- **Dois azuis** — `--blue` para texto/ícones e `--blue-fill` para superfícies com texto branco;
  ver a divergência medida do HIG documentada no topo.
- **Regiões de status:** `#toasts` é `role="status"`, e `#srStatus` (visualmente oculto) anuncia
  contadores, metas batidas e troca de tela. O `<main>` **não** é live region — era, e fazia o leitor
  de tela recitar a página inteira a cada re-render.
- **Modais** aplicam `inert` no resto da página, movem o foco para dentro ao abrir e devolvem ao
  gatilho ao fechar — assim o `aria-modal="true"` é verdade sem trap manual.

- **Estado em ARIA:** filtros do mapa, presets do cronômetro e cartões de nível são `radiogroup`
  com `aria-checked`.
- **Atalhos de uma tecla** (`C`, `T`, `G`, `D`) podem ser desligados em Ajustes — WCAG 2.1.4, para
  quem usa ditado por voz.
- **Barras:** só a de patente é `role="progressbar"` nomeada. As demais duplicam um número que já
  está em texto ao lado, então são `aria-hidden` — nomear todas só geraria ruído no leitor de tela.
  Os anéis SVG seguem a mesma regra.
- **Heatmap** é `role="img"` com resumo textual gerado dos dados ("N dias com registro, N desenhos,
  melhor dia…"); as 188 células ficam fora da árvore de acessibilidade.
- **Alvos de toque:** em `pointer:coarse` todos os controles crescem para 44×44 reais. Ampliar a área
  com pseudo-elemento faria vizinhos (`−1`, `+1`, `+5`) se sobreporem e roubarem o toque.
- **Skip link** e hierarquia de headings sem pulos (`h1 → h2 → h3`) em todas as telas.

### Cronômetro

Presets de 30s, 1, 2, 5, 10 e 25 minutos, com loop opcional. Nas páginas de semana ele pode ser
apontado para um exercício: ao zerar, soma +1 automaticamente. Útil nas semanas 19–22 (gesto).

Com o modal fechado ele **continua rodando**, e o botão da barra superior passa a mostrar o tempo
restante com um ponto pulsando — o tempo nunca colapsa para ícone, porque é estado ativo. Clicar
reabre o cronômetro.

### Atalhos

`C` meus desafios · `G` mapa · `T` cronômetro · `D` tema claro/escuro · `←` `→` semana anterior/próxima ·
`Esc` fecha a janela de cima. Os de uma letra podem ser desligados em Ajustes.

## Arquivos

```
index.html    estrutura, toolbar, tab bar e sheets
styles.css    tokens do HIG (cor, tipo, raio, material), componentes, light/dark
explorations/ três direções de layout estudadas (A caderno, B galeria, C risografia); a C foi
              aplicada e depois revertida para o HIG — está no histórico do git (2fe2d0c…2d74c4d)
app.js        desafios, onboarding, progresso, XP, conquistas, cronômetro, roteamento
data.js       12 meses, 52 semanas, exercícios e metas — gerado do PDF, não editar à mão
prompts/      131 páginas originais de prompt e exemplos (w01_1.jpg … w52_2.jpg), usadas no visor
prompts/thumbs/     miniaturas de 320px (31 KB em média, contra 101 KB do original)
prompts/thumbs640/  miniaturas de 640px (73 KB) — a grade usa `srcset` e o navegador escolhe pela
                    densidade da tela; em telas 3× ele pega o original para não borrar
assets/       hero-fundamentos.webp — ilustração da tela inicial
tests/        testes da lógica, sem dependências
```

Se trocar as páginas de prompt, gere as miniaturas de novo (macOS):

```bash
cd challenge52 && for w in 320 640; do d=prompts/thumbs; [ $w = 640 ] && d=prompts/thumbs640; for f in prompts/*.jpg; do sips -s format jpeg -s formatOptions 72 --resampleWidth $w "$f" --out "$d/$(basename "$f")"; done; done
```

## Testes

```bash
cd challenge52 && node --test tests/*.test.mjs
```

Carregam `data.js` e `app.js` num `vm` do Node com um DOM falso e cobrem: integridade dos dados
(totais 5.671 / 2.871 / 1.456 / 677, imagens e miniaturas), XP e patente (um degrau por mês),
sequência de dias, cronograma, limite de registro, Desfazer, impacto da troca de nível, normalização
de estado corrompido, importação e variáveis CSS sem definição. Precisa de Node 20 ou mais novo.

## Dados

Tudo fica no `localStorage` deste navegador, chave `c52.db.v2`, no formato:

```js
{ v:2, active:'<id>', theme:'light|dark', sound:true, keys:true,
  challenges:{ '<id>': { name, level, startDate, counts, log, notes, badges, timerUses, spins } } }
```

Ao carregar, o estado passa por `normDB()`: contadores fora do formato, semanas ou exercícios
inexistentes, datas inválidas e níveis desconhecidos são descartados ou corrigidos, em vez de
derrubar o app. Se o navegador recusar a gravação (cota cheia, modo privado restrito), um aviso
pede para exportar os dados.

Não há servidor nem conta. **Ajustes → Exportar** grava todos os desafios num arquivo; **Importar**
aceita esse arquivo (substitui tudo, depois de baixar um backup do que havia) ou um export antigo
de desafio único (entra como novo desafio).
Quem já usava a versão de estado único (`c52.state.v1`) é migrado automaticamente no primeiro
carregamento, virando um desafio chamado "Meu Challenge 52".

Fonte do conteúdo: `Challenge_52_Consolidado_PT_leve.pdf` (guia dos 12 meses e das 52 semanas +
lista de prompts e exemplos). As páginas de prompt permanecem em inglês, como no original.

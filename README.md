# Challenge 52 — Diário de Treino

App local (HTML + CSS + JS, sem dependências de build) para percorrer o Challenge 52: consultar o
material de estudo, registrar volume de desenho e acompanhar progresso.

Interface em **Material Design 3 Expressive** ([m3.material.io](https://m3.material.io/)). Os valores
vêm dos arquivos de tokens do Material 3 no Jetpack Compose (`androidx-main`, `material3/tokens`) e
dos tokens do `material-web`.

- **Cor** — paleta própria distribuída nos papéis do M3, claro e escuro: Mauve Shadow `#774C60`
  (primária no claro, exata, 7:1 com branco), Almond Silk `#EACDC2` (contêiner primário no claro e
  primária no escuro, exata), Midnight Violet `#372549` (texto sobre o contêiner no claro,
  contêiner no escuro, marca e matiz da secundária), Shadow Grey `#1A1423` (base dos neutros;
  fundo exato do escuro e cor do texto no claro) e Dusty Mauve `#B75D69` (matiz da terciária:
  rótulos de destaque e sequência ativa; dá 4,4:1 com branco, por isso entra escurecido no claro e
  clareado no escuro). A paleta não tem verde: metas batidas usam um verde dessaturado fora dela.
  Os tons intermediários foram gerados como no M3 (mesmo matiz, tom = L\* do CIELAB, aproximação
  do HCT). Erro: vermelho de referência do M3.
- **Tipo** — Roboto Flex pelo Google Fonts e a escala do M3 (Display, Headline, Title, Body, Label),
  com tracking por estilo.
- **Ícones** — Material Symbols Rounded, só o subconjunto usado (`icon_names=` no link). O ícone da
  seção ativa fica preenchido (`FILL 1`).
- **Forma** — escala de cantos 4 / 8 / 12 / 16 / 20 / 28 e cheia. Botões redondos que encolhem os
  cantos ao pressionar (pequeno → 8, médio → 12); cards 12–16; diálogos e folhas 28; snackbar 4.
- **Estados** — camada de estado na cor do conteúdo (hover 8%, foco 12%, pressão 12%) e ripple que
  nasce no ponto do toque.
- **Movimento** — molas do esquema Expressive convertidas em `linear()`: espacial rápida (0,6/800 →
  348ms, com ressalto), espacial padrão (0,8/380 → 412ms), espacial lenta (0,8/200 → 567ms) e efeitos
  (1/1600 → 212ms, sem ressalto). Curvas `emphasized` e `standard` nas saídas.
- **Navegação** — trilho de 96px com indicador em pílula 56×32 em largura ≥834px; barra de navegação
  no rodapé em largura compacta.
- **Componentes** — botões filled / tonal / outlined / text, grupo de botões conectado nos
  contadores, botão segmentado com ✓, switch 52×32 (alça 16 → 24 → 28), campos contornados,
  progresso linear com intervalo e ponto de parada, progresso circular com intervalo, diálogos,
  folha inferior com alça, snackbar em `inverse-surface`.
- **Alvo de 48×48** em telas de toque (`pointer:coarse`).

### Valores que não vieram dos tokens

- **Molas em CSS:** o CSS não tem mola; as curvas `linear()` foram calculadas a partir do
  amortecimento e da rigidez do token (36 pontos, até o deslocamento ficar abaixo de 0,2%).
- **Botão segmentado:** `SegmentedButtonTokens` não foi encontrado no `androidx-main`; usei os
  valores do M3 base (40px, contorno `outline`, selecionado em `secondary-container`).
- **Tamanho do indicador na barra de navegação** e **largura máxima do snackbar** não foram
  encontrados; usei 56×32 (o do trilho) e 560px.

### Sem internet

Fontes e ícones vêm do Google Fonts. Offline, o texto cai para a fonte do sistema e os ícones para os
SVG embutidos em `app.js` (classe `sem-icones`, aplicada se a fonte de ícones não carregar).

## Abrir

Duplo clique em `index.html` — funciona direto do sistema de arquivos. Offline também funciona, com a fonte do sistema e os ícones SVG de reserva.

Se preferir servir por HTTP (recomendado se o navegador bloquear algo):

```bash
cd challenge52 && python3 -m http.server 8765
```

Depois abra `http://localhost:8765`.

## Idiomas

Português e inglês. Sem escolha salva, o app segue o idioma do navegador (`pt*` abre em português,
qualquer outro em inglês). A troca fica no botão **PT/EN** da barra superior e em **Ajustes →
Idioma**, e vale para a interface, as datas e números (`pt-BR` / `en-US`) e o conteúdo das semanas.

- Os textos ficam lado a lado no código: `L('texto em português', 'text in English')`.
- As descrições de meses e semanas em inglês estão em `data-en.js`, traduzidas do `data.js`. O mesmo
  arquivo corrige cinco títulos em inglês que vieram com erro no material (ex.: semana 1, "Boxes and
  cylinder" → "Boxes and cylinders").
- As páginas de prompt são as originais, em inglês, nos dois idiomas.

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

- **Foco** usa `outline` de 3px na cor `secondary`, com offset; branco sobre o visor de prompts.
- **Contraste** — todos os pares de texto da paleta foram medidos nos dois temas e passam AA
  (menor: 4,69:1, primária sobre `primary-container` no claro).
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
styles.css    tokens do M3 (cor, tipo, forma, estado, movimento), componentes, claro/escuro
app.js        desafios, onboarding, progresso, XP, conquistas, cronômetro, roteamento
data.js       12 meses, 52 semanas, exercícios e metas — gerado do PDF, não editar à mão
data-en.js    descrições de meses e semanas em inglês e correções de títulos
config.js     endereço e chave pública do projeto no Supabase (vazios = app sem conta)
conta.js      login por e-mail e senha e sincronização com o Supabase
supabase/     schema.sql — tabela, regras de acesso (RLS) e função de apagar conta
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
de estado corrompido, importação, idioma (troca, rótulos e preferência salva), sincronização
(junção de dois aparelhos, desafio apagado, servidor simulado, falta de internet) e variáveis CSS
sem definição. Precisa de Node 20 ou mais novo.

## Dados

Tudo fica no `localStorage` deste navegador, chave `c52.db.v2`, no formato:

```js
{ v:2, active:'<id>', theme:'light|dark', lang:'pt|en', sound:true, keys:true,
  challenges:{ '<id>': { name, level, startDate, perfis, counts, log, notes, badges, timerUses, spins, upd } },
  apagados:{ '<id>': <quando foi apagado, ms> } }
```

`perfis` é o perfil de artista do desafio (`personagens`, `criaturas`, `cenarios`, `objetos`,
`pintura`, pelo menos um). O desafio passa a ter só as semanas desses perfis (lista em `PERFIS`,
em `app.js`), com patentes, conquistas e cronograma recalculados. Cada perfil termina num objetivo
final: Pintura usa a semana 52 do material; os outros, projetos finais próprios (semanas 53–56, em
`FINAIS`, num "mês 13" que não existe no material original). Lista vazia só existe em desafios
criados antes dos perfis, que seguem com as 52 semanas.

Ao carregar, o estado passa por `normDB()`: contadores fora do formato, semanas ou exercícios
inexistentes, datas inválidas e níveis desconhecidos são descartados ou corrigidos, em vez de
derrubar o app. Se o navegador recusar a gravação (cota cheia, modo privado restrito), um aviso
pede para exportar os dados.

**Ajustes → Exportar** grava todos os desafios num arquivo; **Importar**
aceita esse arquivo (substitui tudo, depois de baixar um backup do que havia) ou um export antigo
de desafio único (entra como novo desafio).

## Conta e sincronização (opcional)

Com `config.js` preenchido, aparece **Entrar** na tela inicial e o card **Conta** em Ajustes.
Login por e-mail e senha no Supabase Auth; o progresso inteiro fica numa linha da tabela
`progresso`, uma por usuário. As regras de RLS deixam cada pessoa ler e gravar só a própria linha.
O app fala direto com a API REST do Supabase, sem SDK.

- O `localStorage` continua sendo a cópia local: o app funciona sem internet e envia quando ela
  volta. Cada gravação agenda um envio (2,5 s depois da última mudança).
- Sincronizar = baixar a versão da conta, juntar com a local (`mergeDB`) e enviar o resultado.
  Cada desafio vem inteiro do lado em que foi alterado por último (`upd`). Desafio apagado
  (`apagados`) não volta, a menos que tenha sido alterado depois. Tema, idioma, sons e atalhos
  são de cada aparelho.
- Limite: o mesmo desafio alterado em dois aparelhos sem internet fica com a versão mais
  recente, inteira; os registros da outra não são somados.
- Primeiro login num navegador que já tem desafios: o app pergunta se junta à conta. Não juntar
  baixa um backup antes de limpar.
- **Sair** deixa o navegador vazio (os desafios ficam na conta). **Apagar conta** apaga o usuário
  e a linha dele; os desafios do navegador ficam.

### Configurar

1. Crie um projeto em [supabase.com](https://supabase.com).
2. **SQL Editor** → cole e rode `supabase/schema.sql`.
3. **Authentication → URL Configuration**: em *Site URL*, o endereço publicado
   (`https://dilsondev.github.io/Challenge52/`); em *Redirect URLs*, ele e o endereço local de
   teste. Os links de confirmação e de nova senha voltam para esses endereços.
4. **Project Settings → API**: copie o *Project URL* e a chave *publishable* (ou *anon public*)
   para `config.js`. Nunca a *secret* / *service_role*.
Quem já usava a versão de estado único (`c52.state.v1`) é migrado automaticamente no primeiro
carregamento, virando um desafio chamado "Meu Challenge 52".

Fonte do conteúdo: `Challenge_52_Consolidado_PT_leve.pdf` (guia dos 12 meses e das 52 semanas +
lista de prompts e exemplos). As páginas de prompt permanecem em inglês, como no original.

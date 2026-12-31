# Arquitetura da Voltio

Este documento explica como o código está organizado, por onde os dados passam e quais regras manter ao mudar algo. Para a visão geral do projeto, veja o [README](../README.md).

## Visão geral

A Voltio é uma página única, gerada com Vite e servida como arquivos estáticos. Não há backend, rotas nem chamadas de API: preços, mapa e formulários são locais e fictícios.

A ideia central é separar o que muda **a cada frame** do que muda **quando o usuário escolhe algo**. O primeiro grupo não passa pelo React.

```mermaid
flowchart LR
  scroll["Scroll (Lenis)"] --> st["ScrollTrigger"]
  mouse["Mouse"] --> gsap["GSAP"]
  st --> motion["motion.ts<br/>objeto mutável"]
  gsap --> motion
  motion -->|"useFrame lê a cada frame"| r3f["Cenas 3D"]
  st -->|"só quando o passo muda"| ui["Interface React"]
  clique["Cliques e formulários"] --> zustand["Stores Zustand"]
  zustand --> ui
  zustand --> r3f
```

## Pastas

| Pasta | Responsabilidade |
|---|---|
| `src/sections` | Uma seção da página por arquivo: conteúdo, layout e linha do tempo do scroll. `Fleet.tsx` tem duas: a vitrine 3D e o planejador |
| `src/components` | Peças reutilizáveis de interface, carrinho, navegação e a ponte com o 3D (`Product3D.tsx`) |
| `src/three` | Cenas, modelos, luzes e câmeras. É o conteúdo do arquivo carregado sob demanda |
| `src/store` | Estado global em Zustand |
| `src/lib` | Código sem interface: configuração do GSAP, scroll suave, valores por frame, contas das calculadoras, simulação da frota |

`App.tsx` monta a página nesta ordem: navegação, seções, painel do carrinho e, por último, o Canvas 3D.

## Estado

Há cinco lugares para guardar estado. A frequência de mudança e quem precisa ler definem qual usar.

| Onde | O que guarda | Muda | Persiste |
|---|---|---|---|
| `lib/motion.ts` | Scroll, mouse, raio-x, carga, vista explodida | A cada frame | Não |
| `lib/drag.ts` | Giro de cada modelo ao arrastar, com inércia | A cada frame | Não |
| `store/configurator.ts` | Cor, acabamento, potência e foco da câmera | Por clique | Não |
| `store/cart.ts` | Itens, painel aberto e visita pedida | Por clique | Só os itens, em `localStorage` (`voltio-cart`) |
| `store/playback.ts` | Pausa dos movimentos contínuos | Por clique | Não |

O que interessa a uma seção só, como os valores das calculadoras, fica em `useState` dentro dela.

A potência do configurador é lida em vários pontos: preço, CTA, tela do carregador, tempo de recarga em Veículos e prazo de retorno em Economia. Por isso é global.

## Animação e scroll

`src/lib/gsap.ts` registra os plugins e é o único lugar de onde o GSAP deve ser importado. O Lenis roda no ticker do GSAP (`src/lib/smoothScroll.ts`), para que o scroll suave e o ScrollTrigger usem o mesmo relógio.

### Quando uma seção fica fixa

Eficiência, Veículos, Frotas e Por dentro contam uma história no scroll. `sceneMode` escolhe um de três modos:

| Modo | O que fica preso | Quando |
|---|---|---|
| `pin` | A seção inteira, e os textos se revezam | 1024 × 700 px ou mais, ou 768 × 880 px ou mais |
| `sticky` | Só o 3D, com `position: sticky`; os textos rolam | Abaixo de 768 px de largura, com 480 px de altura ou mais; a partir de 768 px, com 320 px ou mais |
| `static` | Nada, e o 3D já aparece no estado final | Movimento reduzido ou tela mais baixa que isso |

O celular usa `sticky`. Nesse modo os textos têm alturas parecidas, mas os passos da animação não: `alignToSteps` converte o progresso dos textos no da animação, e `stepsToStory` faz o inverso para os botões que saltam até um veículo.

A seção recebe a classe `is-pinned` ou `is-sticky`, e o CSS usa essa classe para trocar o layout. Quando a condição deixa de valer, `gsap.matchMedia` desfaz as animações, e o código restaura a classe e os valores de `motion`.

### Como o scroll chega ao 3D

Exemplo de Veículos:

1. O ScrollTrigger informa o progresso da seção, de 0 a 1.
2. `onUpdate` converte esse número em valores com significado, como `motion.vehicles.car.xray` e `motion.vehicles.car.charge`.
3. No frame seguinte, `useFrame` lê os valores e ajusta câmera, transparência e células da bateria.
4. O texto só muda quando o progresso cruza o limite de um passo, com `setStep`.

## 3D

### Um Canvas, seis cenas

`three/Scene.tsx` cria um Canvas fixo sobre a página, sem eventos de ponteiro. Cada cena é uma `<View>` do Drei, que acompanha um elemento do DOM e desenha só dentro do retângulo dele.

| Cena | Componente | Lê de `motion` |
|---|---|---|
| Hero | `ChargerView` (`hero`) | `mouse`, `idleTime` |
| Eficiência | `ChargerView` (`spin`) | `spin`, `idleTime` |
| Por dentro | `ChargerView` (`explode`) | `explode`, `activePart` |
| Configurador | `ChargerView` (`config`) | `idleTime` (a câmera segue o foco escolhido na store) |
| Veículos | `VehicleView` | `vehicles`, `mouse`, `idleTime` |
| Frotas | `FleetView` | `fleet`, `mouse`, `idleTime` |

Todas somam o giro de `drag`. Os gestos são lidos no elemento do DOM (`useDrag`, em `Product3D.tsx`), não no Canvas.

Uma cena já montada que sai da tela não é desenhada, mas o loop do Canvas continua e os `useFrame` dela ainda rodam. Esses callbacks precisam ser baratos e não devem criar objetos a cada frame.

### Modelos

Não há arquivos `.glb`. Os modelos são geometrias do Three.js montadas em código.

- **Carregador:** seis grupos, um por peça. `EXPLODE_OFFSETS` define para onde cada um vai, na mesma ordem dos rótulos de `sections/Exploded.tsx`.
- **Veículos:** cada carroceria é uma superfície única, gerada por `buildBody` a partir de curvas (cintura, capô, teto) e das caixas de roda. As normais são calculadas na própria curva, para o reflexo correr liso.
- **Vidros, portas, faróis e filetes:** não são peças. `buildMasks` os desenha em canvas, em metros, e o shader de `createShellMaterial` os projeta na lataria. Por isso ficam rentes e nítidos.
- **Raio-x:** o mesmo material fica transparente conforme o ângulo de visão, o que mantém o contorno legível.
- **Bateria:** `BatteryPack` monta bandeja, travessas, barramentos de cobre e eletrônica. Carro e moto usam células cilíndricas; a frota usa prismáticas.
- **Luz:** `Studio.tsx` tem os painéis refletidos na pintura e o chão, com a sombra pintada uma vez em canvas.

| Arquivo de `src/three` | Conteúdo |
|---|---|
| `materials.ts` | Acabamentos compartilhados e o material da carroceria |
| `bodywork.ts` | Superfície da carroceria e máscaras |
| `geometry.ts` | Utilitários: spline, tubo, chapa, volume orgânico e junção de malhas |
| `Battery.tsx`, `Wheel.tsx`, `Studio.tsx` | Bateria e motor, rodas, estúdio |
| `Interior.tsx` | Bancos, painel, volante e carga, visíveis só no raio-x |
| `Vehicles.tsx`, `Fleet.tsx`, `Charger.tsx` | Os modelos e suas câmeras |

Peças com o mesmo material são unidas (`merge`) para gastar uma chamada de desenho. As células de cada pack são instâncias, em duas chamadas (corpo e topo), e o pack só é desenhado no raio-x.

| Veículo | Packs | Células |
|---|---:|---:|
| Carro | 1 | 384 |
| Moto | 2 | 168 |
| Van | 1 | 120 |
| Ônibus | 3 | 216 |
| Caminhão | 2 | 120 |

Em telas de toque, `cellsTouch` usa menos células, e maiores, para que continuem legíveis num modelo pequeno.

### Carregamento e falhas

```mermaid
flowchart TD
  A["Seção pede uma cena"] --> B{"Há WebGL?"}
  B -- Não --> F["Ilustração SVG"]
  B -- Sim --> N{"A até uma tela de distância?"}
  N -- Não --> F
  N -- Sim --> C["Espera o arquivo do 3D"]
  C -- Erro --> F
  C -- Pronto --> Q["Fila: uma cena por vez"]
  Q --> D["Cena 3D"]
```

O arquivo do 3D começa a baixar na abertura, junto com o Canvas. O que espera é a montagem de cada cena, que gera geometria e compila shaders na thread principal. `useNearScene`, em `lib/nearScene.ts`, cuida disso:

- **Antecedência:** a cena é montada a uma tela de distância, para estar pronta ao aparecer.
- **Fila:** monta a mais próxima primeiro e deixa quadros livres entre uma e outra.
- **Saltos:** uma seção que só passa rápido, como num clique do menu, não é montada.
- **Permanência:** depois de montada, a cena não é desfeita.

`Product3D.tsx` é a única ponte entre a interface e `src/three`. Importar `src/three` direto de uma seção, fora de `import type`, coloca o Three.js no JS inicial, que passa de 150 KB para mais de 420 KB (gzip).

## Carrinho

O `id` de um item combina potência, cor e acabamento, como `home-11-volt-fosco`. Adicionar a mesma combinação soma a quantidade, e uma combinação diferente vira outro item.

Com o painel aberto, o restante da página fica `inert` e o Lenis para. "Agendar visita técnica" esvazia o carrinho e mostra a confirmação, sem enviar nada.

Ao carregar, `store/cart.ts` confere o formato do que está no `localStorage` e descarta itens inválidos. Assim, um dado corrompido não derruba a página.

## Voltio Fleet: simulação da frota

`lib/fleetSim.ts` não depende de React. `createSim()` devolve o estado e a função `step(dt)`, e `sections/FleetMap.tsx` a chama a cada frame e desenha o SVG.

A cidade é um grafo de cruzamentos e ruas, cortado por um rio com poucas travessias. Cada veículo alterna entre três modos:

```mermaid
stateDiagram-v2
  state "Em rota" as route
  state "Indo recarregar" as toStation
  state "Carregando" as charging
  [*] --> route
  route --> toStation: bateria abaixo de 25%
  toStation --> toStation: estação lotou, nova rota
  toStation --> charging: chegou e há vaga
  charging --> route: bateria em 95%
```

- **Escolha da estação:** a mais próxima por rua (Dijkstra) entre as que têm vaga e a potência mínima do veículo, que é de 60 kW para a van e 150 kW para ônibus e caminhão.
- **Sem estação disponível:** o veículo segue como está e tenta de novo.
- **Repetível:** o gerador de números aleatórios tem semente fixa, o que facilita escrever testes.
- **Custo:** a simulação para quando o painel sai da tela ou o usuário a pausa. Enquanto roda, `FleetMap` renderiza a cada frame. É a exceção à regra de não passar frames pelo React, aceitável por ser um SVG pequeno e isolado.

## Cálculos

As contas são funções puras em `src/lib`, sem React, e as seções só mostram o resultado. As premissas aparecem na própria página, para o visitante poder conferir.

**Economia** (`lib/economy.ts`), com 11 km/L e 16 kWh/100 km:

- Gasolina por mês = km ÷ 11 × preço do litro
- Energia por mês = km × 16 ÷ 100 × tarifa
- Prazo de retorno = preço do carregador ÷ economia mensal, sem incluir a instalação

**Planejador de frota** (`lib/fleetPlan.ts`), com 92% de eficiência na recarga:

- Energia por noite = veículos × km por dia × kWh/km ÷ 0,92
- Carregadores = energia ÷ (potência × horas paradas), arredondado para cima e limitado ao número de veículos
- Pico sem gestão = veículos × potência do carregador
- Pico com gestão = energia ÷ horas paradas, limitado ao pico sem gestão

## Estilo

Cores, fontes e raios são tokens no `@theme` de `src/index.css`. O verde `volt` fica reservado para energia e ação principal.

Botões, chips, opções e sliders vêm de `Button`, `IconButton`, `Chip`, `OptionCard` e `RangeField`. Ainda há cores hexadecimais repetidas fora dos tokens, principalmente nos SVGs e materiais 3D.

## Decisões e custos

| Decisão | Ganho | Custo |
|---|---|---|
| Vite, sem Next.js | Build simples e arquivos estáticos | Sem HTML renderizado no servidor |
| Canvas único com `<View>` | Um só contexto WebGL | O Canvas cobre a página e exige cuidado com `z-index` |
| Valores por frame fora do React | Nenhum re-render por scroll no 3D | Mudanças em `motion` não aparecem no React DevTools |
| Modelos em código | Peças controláveis, nada extra para baixar | Mudar a forma exige editar curvas no código, e a geometria é gerada no aparelho |
| Cena montada perto da tela | Abertura trava menos | O custo passa para a rolagem, e um salto pode mostrar a ilustração por um instante |
| Mapa simulado | Sem chave de API nem custo | Não usa ruas nem trânsito reais |

## Regras ao mudar o código

1. Importe o GSAP de `src/lib/gsap.ts` e crie animações dentro de `useGSAP`, para que sejam desfeitas ao desmontar.
2. Use `SCENE_CONDITIONS` e `sceneMode` em toda seção presa ao scroll e confira os três modos.
3. Em movimentos contínuos do 3D, use `motion.idleTime`, não o relógio do Three.js. É o que faz o botão de pausa funcionar.
4. Toda cena 3D precisa de `label` e de uma alternativa sem WebGL.
5. Bordas de controles usam `edge`, não `line`, que não tem contraste suficiente.

### Exemplo: adicionar uma cor ao carregador

Inclua um item em `COLORS`, em `src/store/configurator.ts`:

```ts
{ id: 'cobre', name: 'Cobre', hex: '#b0683f' },
```

O configurador, o 3D, o CTA e o carrinho passam a usar a cor sem outra mudança.

## Testes, CI e deploy

Cada teste fica ao lado do arquivo que verifica, com o sufixo `.test.ts` ou `.test.tsx`, e roda no Vitest. Os que precisam de DOM pedem o jsdom na primeira linha. Os de componente importam também `src/test/matchMedia.ts`, que simula movimento reduzido para o GSAP não atrasar o resultado.

`.github/workflows/ci.yml` roda lint, testes e build em cada pull request e em cada push na `main`.

O deploy é feito na Vercel, com os cabeçalhos de segurança definidos em `vercel.json`. A CSP só aceita recursos do próprio site: ao usar fonte, script ou API de outro domínio, libere o endereço ali. Os arquivos de `/assets` têm hash no nome e ficam em cache por um ano; `index.html` e `og.jpg` são sempre revalidados.

## O que ainda não existe

- **Testes do 3D e das animações.** Hoje são conferidos no navegador, nos três modos de scroll.
- **Backend.** Se os formulários passarem a enviar dados, será preciso validar no servidor, recalcular preços, conter spam e tratar os dados conforme a LGPD.

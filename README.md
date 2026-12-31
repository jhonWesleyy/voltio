# Voltio

Landing page imersiva de uma marca fictícia de carregadores para veículos elétricos, com 3D em tempo real, configurador de produto, calculadoras e um painel de frota simulado.

![Demonstração: hero, veículos em raio-x, frotas, vista explodida, configurador e painel de frota](docs/media/demo.gif)

> Voltio é uma marca inventada. Preços, prazos e especificações do produto são fictícios, e nenhum formulário envia dados.

**Deploy:** [voltio-rust.vercel.app](https://voltio-rust.vercel.app) · **Arquitetura:** [docs/ARQUITETURA.md](docs/ARQUITETURA.md)

## O problema

Um carregador de parede é um produto difícil de vender por foto: por fora, é uma caixa. O que interessa está no que não se vê, como a energia que deixa de ser desperdiçada, onde fica a bateria e quanto a troca economiza.

O projeto usa scroll e 3D para mostrar essas coisas e, em volta disso, precisa funcionar como produto: configurar, simular, pôr no carrinho, usar no celular, pelo teclado e sem WebGL.

## O que a página faz

| Seção | O que o visitante faz | O que demonstra |
|---|---|---|
| Hero | Move o mouse para inclinar o carregador, ou arrasta para girar | 3D reagindo ao cursor e ao toque, título que se preenche como uma bateria |
| Eficiência | Rola a página e o carregador dá uma volta completa | Seção presa ao scroll com cinco textos sincronizados |
| Veículos | Vê carro e moto virarem raio-x e carregarem | Câmera, materiais e células da bateria ligados ao scroll |
| Frotas | Compara van, ônibus e caminhão | Mesma técnica com três modelos e atalhos por botão |
| Por dentro | Separa o carregador em seis peças | Vista explodida com rótulos sincronizados |
| Configurar | Escolhe cor, acabamento, potência e ângulo | Estado global refletido no 3D, no preço e no carrinho |
| Especificações | Lê os números do produto | Contadores animados |
| Economia | Informa km, gasolina e tarifa | Calculadora com o prazo de retorno do carregador configurado |
| Soluções | Compara faixas de 0 a 350 kW | Escala de potência animada |
| Voltio Fleet | Acompanha três veículos num mapa | Simulação com menor caminho (Dijkstra) e troca de rota quando a estação lota |
| Planejador de frota | Dimensiona a recarga de uma garagem | Energia, carregadores, pico de demanda e CO₂ evitado |
| CTA e carrinho | Adiciona o produto e pede a visita | Micro-interação, painel lateral e carrinho salvo no navegador |

<table>
  <tr>
    <td><img src="docs/media/veiculos.jpg" alt="Carro elétrico em raio-x com as células da bateria acesas no assoalho"></td>
    <td><img src="docs/media/vista-explodida.jpg" alt="Carregador separado em peças, ao lado da lista de rótulos"></td>
  </tr>
  <tr>
    <td><img src="docs/media/configurador.jpg" alt="Configurador com opções de cor, acabamento e potência"></td>
    <td><img src="docs/media/painel-frota.jpg" alt="Painel Voltio Fleet com mapa simulado e dados do veículo"></td>
  </tr>
</table>

## Stack

| Área | Tecnologia |
|---|---|
| Base | React 19, TypeScript, Vite |
| Animação | GSAP (ScrollTrigger, SplitText, `@gsap/react`), Lenis |
| 3D | Three.js, React Three Fiber, Drei |
| Estado | Zustand |
| Estilo | Tailwind CSS v4, com tokens em `@theme` |

Vite em vez de Next.js porque o projeto é uma única página, sem rotas nem dados de servidor. O custo é não ter HTML renderizado no servidor.

## Desafios resolvidos

### Seis cenas 3D sem seis contextos WebGL

**Problema:** hero, eficiência, veículos, frotas, vista explodida e configurador têm 3D. Um Canvas por seção abriria seis contextos, cada um com sua memória, e os navegadores limitam quantos podem existir.

**Solução:** um Canvas fixo sobre a página. Cada seção declara uma `<View>` do Drei presa a um elemento do DOM, e só o retângulo visível é desenhado.

### Scroll a cada frame sem re-render

**Problema:** guardar progresso de scroll e posição do mouse em estado do React renderizaria componentes a cada frame.

**Solução:** o GSAP escreve num objeto mutável, `src/lib/motion.ts`, e o `useFrame` lê de lá. O React só entra quando algo discreto muda, como o texto ativo.

### Seções fixas que cortavam conteúdo

**Problema:** uma seção fixa ocupa exatamente a altura da tela. Em janelas baixas, ou com zoom, parte do texto ficava inacessível.

**Solução:** cada seção escolhe um de três modos, definidos em `src/lib/gsap.ts`. Em telas largas e altas, a seção inteira fica fixa. No celular, só o 3D fica preso no topo e os textos rolam por baixo, então a animação acompanha o dedo e nada é cortado. Com movimento reduzido, ou em telas baixas demais, tudo volta ao fluxo normal, com o 3D já no estado final.

### Girar o modelo sem travar a rolagem

**Problema:** no celular não há cursor, e um gesto sobre o 3D podia disputar com a rolagem da página.

**Solução:** arrastar na horizontal gira o modelo, com inércia, e na vertical continua rolando a página (`touch-action: pan-y`). Depois de solto, o modelo volta ao ângulo da cena.

### Modelos com peças separadas, sem arquivo para baixar

**Problema:** vista explodida e raio-x exigem controlar cada peça, e modelos prontos raramente vêm separados.

**Solução:** o carregador e os cinco veículos são montados em código, com geometrias do Three.js. Explodir é mover grupos, e as células da bateria usam `InstancedMesh`. Em troca, a geometria é gerada no aparelho, quando cada cena se aproxima da tela.

### Realismo sem modelo pronto

**Problema:** caixas e cilindros pareciam brinquedo, e um modelo pronto traria um carro de marca real, com licença a respeitar.

**Solução:** cada carroceria virou uma superfície contínua gerada por curvas. Vidros, vãos de porta e faróis são desenhados em canvas e projetados na lataria pelo shader, sem peças coladas. A bateria ganhou bandeja, módulos, barramentos e centenas de células.

| Por quadro, exterior | Antes | Depois |
|---|---:|---:|
| Carro, chamadas de desenho | 73 | **30** |
| Carro, triângulos | 19 mil | 88 mil |
| Caminhão, chamadas de desenho | 97 | **45** |
| Caminhão, triângulos | 18 mil | 78 mil |

São mais triângulos e menos chamadas, porque as peças com o mesmo material foram unidas. O tempo por quadro ainda precisa ser medido num celular real.

## Performance

O 3D fica num arquivo separado, carregado com `React.lazy`. Para medir o efeito, o mesmo código foi compilado com e sem essa divisão:

| Métrica | Sem divisão | Com divisão |
|---|---:|---:|
| JS inicial (gzip) | 423 KB | **149 KB** |
| LCP, celular | 3,7 s | **2,3 s** |
| LCP, desktop | 0,79 s | **0,57 s** |
| CLS | 0 | 0 |
| Lighthouse Performance, celular | 54 | **64** |
| Lighthouse Performance, desktop | 60 | 60 |

Na versão com divisão, o 3D chegava depois, em outros 275 KB (gzip); hoje são 289 KB, e o JS inicial, 150 KB. Lighthouse também deu 100 em Acessibilidade, Boas práticas e SEO.

**Como foi medido:** Lighthouse 13.9.1, mediana de 3 execuções, servidor local com gzip, em 21/12/2026, antes da revisão dos modelos 3D. A máquina **não tinha placa de vídeo**, então o WebGL rodou na CPU e o tempo de bloqueio ficou alto demais (acima de 16 s). Isso puxa a nota de Performance para baixo, por isso ela precisa ser medida de novo no deploy, num aparelho comum.

### Cenas montadas sob demanda

Antes, as seis cenas eram montadas juntas na abertura e disputavam a thread principal com o título e o menu. Agora cada uma é montada quando chega a uma tela de distância, uma por vez e da mais próxima para a mais distante.

| Na abertura | Antes | Depois |
|---|---:|---:|
| Maior travamento, desktop | 16,5 s | **3,2 s** |
| Maior travamento, celular | 15,9 s | **3,0 s** |
| Cenas montadas | 6 | 2 |
| Dados de geometria enviados à GPU | 6 MB | 2 MB |

Mediana de 3 execuções no Chromium, em 28/12/2026, com o celular emulado e também **sem placa de vídeo**. Os segundos só servem para comparar as duas versões. O custo não some: o que era pago na abertura passa a ser pago durante a rolagem, antes de cada cena aparecer.

Outras medidas no código: `dpr` limitado a 2, menos células de bateria (e maiores) em telas de toque, sombras e ambiente calculados uma vez e simulação da frota parada fora da tela.

## Acessibilidade

- Com `prefers-reduced-motion`, não há scroll suave, seções presas nem revelações, e a vista explodida já aparece aberta.
- Um botão pausa os movimentos contínuos do hero e do 3D.
- Cada cena 3D tem descrição em texto. Sem WebGL, uma ilustração em SVG ocupa o lugar.
- Configurador com `input type="radio"` nativos, navegável por setas e com foco visível.
- O carrinho recebe o foco ao abrir, fecha com `Esc` e devolve o foco. O resto da página fica `inert`.
- Alvos de pelo menos 44 px em telas de toque.

A página passou por uma auditoria WCAG 2.1 AA, e os 18 problemas encontrados foram corrigidos. Ainda falta testar com um leitor de tela real.

## Testes

[![CI](https://github.com/jhonWesleyy/voltio/actions/workflows/ci.yml/badge.svg)](https://github.com/jhonWesleyy/voltio/actions/workflows/ci.yml)

Os testes usam Vitest e Testing Library e cobrem o que daria um resultado errado sem quebrar a página:

- **Carrinho:** quantidades, total, pedido de visita e dados inválidos no `localStorage`.
- **Calculadoras:** economia, prazo de retorno e dimensionamento da garagem.
- **Simulação da frota:** menor caminho, escolha da estação, troca de rota quando ela lota e dez minutos simulados sem vaga negativa nem bateria fora do limite.

A cada pull request, o GitHub Actions roda lint, testes e build. As cenas 3D e as animações não têm teste automático.

## Rodar localmente

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # checagem de tipos e build em dist/
npm run preview  # serve o build
npm run lint
npm test         # testes, uma vez (npm run test:watch repete ao salvar)
```

## Limitações e próximos passos

- Medir a performance de novo no site publicado, num aparelho real.
- Testar com NVDA e VoiceOver.

## Fontes dos números

- Perdas de energia: [fueleconomy.gov](https://www.fueleconomy.gov), Departamento de Energia dos EUA (DOE).
- Manutenção cerca de 40% mais barata: DOE, *Fact of the Week* 1190.
- Preço inicial da gasolina na calculadora: ANP, dezembro de 2026.
- Recarga de caminhões em megawatts (MCS): NREL.

Consumo, bateria e autonomia dos veículos são valores típicos arredondados, só para dar ordem de grandeza.

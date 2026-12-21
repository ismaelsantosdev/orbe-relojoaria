# ORBE — Relojoaria Autoral

Site conceito de uma relojoaria fictícia de João Pessoa-PB, que monta relógios autorais de tiragem curta sob encomenda.
No configurador, o relógio é um modelo 3D em tempo real que gira com o arrasto e muda de metal, mostrador, pulseira e tamanho na hora. O pedido sai formatado para o WhatsApp.

> Projeto conceito criado para portfólio — marca fictícia.

## Funcionalidades

- **Hero em banner**: foto de produto do relógio (gerada por IA) em tela cheia, com o título ao lado.
- **Relógio 3D** (Three.js) no configurador, com metal de verdade: reflexo de ambiente, aço polido e escovado, titânio, ouro rosé e cerâmica. Gira com o arrasto e os ponteiros mostram a hora real em 8 batidas por segundo.
- **Manifesto** com foto do relógio; cada metal abre o configurador já com aquela caixa.
- **Coleções** Maré, Eclipse e Meridiano, 3 modelos cada, em trilho horizontal fixado no desktop. As fotos de produto saem do mesmo modelo 3D. "Configurar" carrega o modelo no configurador.
- **Configurador**: modelo, caixa, mostrador, pulseira, tamanho (36/39/42 mm) e gravação de até 24 caracteres, que aparece no fundo da caixa enquanto você digita. Preço, prazo e parcelamento ilustrativo ao vivo.
- **Filme macro** com fotos de detalhe geradas por IA, que abre até a tela cheia com a rolagem, com botão de pausa.
- **Calibre ORB-01** com selo de reserva de marcha e foto do movimento revelada por um círculo que cresce.
- **Atelier** em marfim com o ano gigante como marca d'água, e **detalhes** em lista numerada com uma imagem por item.
- **Sob encomenda** em 4 passos, **revisão e manutenção**, **depoimentos ilustrativos** e **FAQ**.
- **Atendimento privado** nos próximos 7 dias (terça a sábado), com horários ocupados, validação e confirmação pelo WhatsApp.
- **Acessibilidade**: foco visível, rótulos ARIA, tudo operável pelo teclado. Com `prefers-reduced-motion`, a página fica estática e o filme não toca sozinho. Sem WebGL, o configurador continua funcionando sem a prévia.
- **SEO**: title e description, Open Graph e schema.org `Store` (fictício).

## Tecnologias

- HTML, CSS e JavaScript puros
- [Three.js](https://threejs.org/) 0.188, empacotado com esbuild em `js/scene.js`
- [GSAP](https://gsap.com/) 3.15 com ScrollTrigger e SplitText
- [Lenis](https://lenis.darkroom.engineering/) 1.3 para a rolagem suave
- Fonte Plus Jakarta Sans (Google Fonts, licença OFL), auto-hospedada em `assets/fonts`

As bibliotecas ficam em `assets/vendor` e `js/scene.js`, sem CDN.

## Estrutura

```
index.html
css/styles.css         tokens, capítulos e responsivo
src/scene.js           fonte do relógio 3D (modelo, materiais, voo entre slots)
js/scene.js            o mesmo, empacotado e minificado (gerado)
js/main.js             configurador, formulários, Lenis e coreografia GSAP
assets/media/          filme macro, fotos de detalhe e fotos de produto
assets/                fontes, bibliotecas, favicon e imagem de compartilhamento
```

## Como rodar

O site publicado não precisa de build. Para ver localmente:

```bash
python -m http.server 5173
# abra http://localhost:5173
```

Só se você mexer em `src/scene.js`:

```bash
npm install
npm run build
```

Para publicar no GitHub Pages: envie o repositório, abra **Settings → Pages** e escolha a branch `main`, pasta `/ (root)`.

## Antes de publicar

- Troque o número fictício de WhatsApp na constante `WHATSAPP` em `js/main.js`.
- Confira o endereço do GitHub Pages no `<link rel="canonical">` e no `og:image` do `index.html`.

---

Projeto conceito criado para portfólio — marca fictícia. Marca, modelos, calibres, preços, prazos, endereço e depoimentos foram inventados para este projeto e não representam nenhuma relojoaria real. As fotos de detalhe e do atelier foram geradas por IA.

Criado por [Ismael Santos](https://www.instagram.com/ismaelsantos.dev/).

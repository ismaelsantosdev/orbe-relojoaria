# ORBE — Relojoaria Autoral

Site conceito de uma relojoaria fictícia de João Pessoa-PB, que monta relógios autorais de tiragem curta sob encomenda.
No configurador, o relógio é um modelo 3D em tempo real que gira com o arrasto e muda de metal, mostrador, pulseira e tamanho na hora. O pedido sai formatado como mensagem de WhatsApp, numa janela de demonstração: a marca é fictícia, então nada é enviado.

> Projeto conceito criado para portfólio — marca fictícia.

## Funcionalidades

- **Hero em banner**: foto de produto do relógio (gerada por IA) em tela cheia, com o título ao lado.
- **Relógio 3D** (Three.js) no configurador, com metal de verdade: reflexo de ambiente, aço polido e escovado, titânio, ouro rosé e cerâmica. Gira com o arrasto e os ponteiros mostram a hora real em 8 batidas por segundo.
- **Manifesto** com foto do relógio; cada metal abre o configurador já com aquela caixa.
- **Coleções** Maré, Eclipse e Meridiano, 3 modelos cada, em painéis conduzidos pela rolagem no desktop e pelo dedo no celular, com barra de progresso e setas. As fotos de produto saem do mesmo modelo 3D. "Configurar" carrega o modelo no configurador.
- **Configurador**: modelo, caixa, mostrador, pulseira, tamanho (36/39/42 mm) e gravação de até 24 caracteres, que aparece no fundo da caixa enquanto você digita. Clássico e Cronógrafo têm fundo de safira com rotor à vista; o Mergulhador, fundo rosqueado. Preço com detalhamento, prazo e parcelamento ilustrativo ao vivo. Couro no Mergulhador mostra um aviso.
- **Filme macro** com fotos de detalhe geradas por IA, que abre até a tela cheia com a rolagem, com botão de pausa.
- **Calibre ORB-01** com selo de reserva de marcha e foto do movimento revelada por um círculo que cresce.
- **Atelier** em marfim com o ano gigante como marca d'água, e **detalhes** em lista numerada com uma imagem por item.
- **Sob encomenda** em 4 passos, **revisão e manutenção**, **depoimentos ilustrativos** e **FAQ**.
- **Atendimento privado** nos próximos 7 dias (terça a sábado), com feriados bloqueados, horários ocupados, resumo da escolha, validação e prévia da mensagem.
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
src/scene.js           fonte do relógio 3D (modelo, materiais, giro frente/costas)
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

- Para uma marca real, troque `openDemo(msg)` em `js/main.js` por um link `https://wa.me/<número>?text=...`.
- Preços ficam na tabela `PRICE` (e `SVC`, para a revisão) em `js/main.js`; o tamanho nunca altera o valor.
- Depois de mudar o modelo 3D, refaça as fotos de `assets/media/models` com `ORBE3D.snapshot(cfg, 1280, 1600, [-8, -18, -6])`.
- Confira o endereço do GitHub Pages no `<link rel="canonical">` e no `og:image` do `index.html`.

---

Projeto conceito criado para portfólio — marca fictícia. Marca, modelos, calibres, preços, prazos, endereço e depoimentos foram inventados para este projeto e não representam nenhuma relojoaria real. As fotos de detalhe e do atelier foram geradas por IA.

Criado por [Ismael Santos](https://www.instagram.com/ismaelsantos.dev/).

# Mapeamento técnico — Confiança Delivery (`https://www.confianca.com.br/`)

Data do mapeamento: 24/12/2026, ~15:00–15:15 (horário de Brasília).
Método: navegação real no browser (MCP Playwright), em **dois contextos isolados novos**:
- `confianca-a`: `context.cookies()` = `[]` antes do primeiro `goto` → fluxo do CEP `17511-391` + buscas.
- `confianca-b`: `context.cookies()` = `[]` antes do primeiro `goto` → CEP genérico `17500-000` em sessão limpa, depois `17511-391`, depois `17500-000` com Marília já ativo.
Sem login, sem adicionar ao carrinho. Nenhum bloqueio de Cloudflare/WAF/captcha apareceu (HTTP 200 em todas as cargas).

---

## 1. Redirecionamentos e versão do site

| Item | Observado |
|---|---|
| URL inicial | `https://www.confianca.com.br/` → **HTTP 200, sem redirecionamento** (fica na raiz, site `siteUS`). `https://confianca.com.br/` (sem www) → **301** para `https://www.confianca.com.br`. |
| Após CEP 17511-391 | Redireciona para **`https://www.confianca.com.br/marilia`** (a loja é definida pelo **prefixo de caminho**). |
| Plataforma | **Oracle Commerce Cloud (OCC / Oracle CX Commerce)** com storefront OSF em React + Chakra UI. Evidências: `<html id="oracle-cc" lang="pt-BR">`, scripts `/storefront/occ-public/esm/min/client-*.js`, APIs `/ccstore/v1/*`, `/ccstore/v1/assembler/pages/...`, `window.state = JSON.parse(decodeURI(...))`, headers `x-oracle-dms-*`. Busca Oracle Endeca/Assembler (parâmetros `Ntt`, `Ns`, `No`, `Nrpp`, `N-`). |
| Sites/lojas OCC | `siteUS` (raiz "Confianca", lista padrão `DefaultPriceListFlex`), `Confianca` = `/bauru` (`DefaultPriceListFlex`), `ConfiancaBotucatu` = `/botucatu`, **`ConfiancaEsmeralda` = `/marilia` (`DefaultPriceListEsmeralda`)**, `ConfiancaJau` = `/jau`, `ConfiancaSorocaba` = `/sorocaba`, `200001` = `/sorocaba183`. |
| Loja física Marília | `/ccstore/v1/locations`: `ConfiancaEsmeralda` "Marília", CEP da loja **17519-200**. |

### Banner de cookies
- Container: `#privacytools-banner-consent` (`div.cc-window.cc-banner ... cc-bottom`, `role="dialog"`), Privacy Tools, fixo no rodapé, `z-index: 2147483647`.
- Botões: **`#privacytools-banner-consent a.cc-btn.cc-dismiss`** (id `dm876A`, texto **"Aceitar Todos"**), `a.cc-btn.cc-deny` ("Rejeitar Todos"), `a.cc-link` ("Preferências") e um "×".
- Ordem: aparece **junto** com o modal de CEP no primeiro carregamento limpo.
- Bloqueia cliques? **Não** no fluxo de CEP: o modal de CEP fica centralizado na parte superior e `document.elementFromPoint` no centro de `#postalCode` e do botão "Buscar" retornou os próprios elementos. O banner ocupa só a faixa inferior (~y 902–995 num viewport de 913×1010). Ele **permaneceu visível durante toda a sessão** (não foi fechado) e não atrapalhou busca nem cards.

### Modal de CEP
- Abre sozinho em `/` em sessão limpa: `section.chakra-modal__content[role="dialog"]` (id dinâmico `chakra-modal-9`), overlay `.chakra-modal__overlay` (z-index 1400).
- Texto: "Bem-vindo! / Escolha a cidade onde deseja fazer suas compras / Informe seu CEP / Não sei meu CEP / Buscar / ou escolha a loja de sua preferência / Comprar em Bauru | Botucatu | Marília | Jau | Sorocaba".
- **Não tem botão de fechar** (sem X). Alternativa ao CEP: clicar direto em "Comprar em Marília".
- **A raiz `/` sempre reabre o modal**, mesmo com Marília já escolhido (testado com `localStorage.current_website = "marilia"`). As páginas `/marilia/...` não mostram o modal.

---

## 2. Passo a passo exato do CEP (17511-391)

1. `goto https://www.confianca.com.br/` → aguardar `#postalCode` visível (modal abre sozinho).
2. Clicar em `#postalCode` (`input.chakra-input`, `placeholder="00000-000"`, sem `name`) e digitar `17511391` tecla a tecla. **A máscara formata sozinha para `17511-391`** (digitando só dígitos).
3. O botão `#postalCode` → `xpath=ancestor::form` → `button[type="submit"]` (texto **"Buscar"**) começa `disabled` e habilita quando o CEP está completo.
4. Clicar em **"Buscar"**.
5. Aguardar a navegação para `https://www.confianca.com.br/marilia` e o modal sumir.

**Não há etapa intermediária**: não pede número, "entrega x retirada", nem confirmação extra. A escolha de loja é automática a partir do CEP.

### Rede ao aplicar o CEP
- `POST https://entregas.confianca.com.br/v1/shipping/intervals` com body `{"storeId":"","cep":"17511391"}` → `{"store":"ConfiancaEsmeralda","standard":[{"date":"2026-12-26","startTime":10,"endTime":12}, ...], ...}`.
- Em seguida o browser navega (document) para `GET https://www.confianca.com.br/marilia`.
- Obs.: essa API exige o contexto do browser; via `curl` o mesmo POST retornou **HTTP 401** `{"message":"the user is not authenticated"}`.

### Prova de que Marília foi aplicado
- **URL**: caminho começa com `/marilia` (a loja é o prefixo).
- **DOM**: no topo, "Comprando em:" lista `header a.chakra-button[href="https://www.confianca.com.br/marilia"]` com texto **"Marília"**; o ativo fica com **fundo branco** (`background-color: rgb(255,255,255)`, texto azul `rgb(0,75,147)`) enquanto os demais são transparentes. (A classe do ativo, `css-1lg8n9m`, é hash do Chakra/Emotion — não confiar nela; usar o estilo computado.)
- **Estado SSR**: `window.state.clientRepository.context.global.site === "ConfiancaEsmeralda"` e `...priceListGroup === "DefaultPriceListEsmeralda"`, `baseURI === "/marilia/"`.
- **localStorage**: `current_website = "marilia"` e `nameStore = "marilia"` (só gravados após escolher loja/CEP; ficaram `null` quando entrei direto por `/marilia/...` sem passar pelo modal).
- **Cookie**: `storePriceListGroupId = DefaultPriceListEsmeralda` (e cookies de visita `xvp...PRD_ConfiancaEsmeralda`). Atenção: ao voltar para `/` o cookie voltou a `DefaultPriceListFlex`, então o cookie **não** é prova confiável sozinho.
- **O CEP digitado não é persistido**: nenhum cookie/storage guarda `17511-391`. Depois, a página chama `shipping/intervals` com o CEP **da loja** (`{"storeId":"ConfiancaEsmeralda","cep":"17519-200"}`). O CEP só serve para escolher a loja.

### Persistência na busca direta
- Sim, **desde que a URL tenha o prefixo da loja**: `/marilia/search?Ntt=...` carregou com Marília ativo (header "Marília" destacado, `site = ConfiancaEsmeralda`), inclusive em sessão limpa que **nunca** informou CEP.
- `/search?Ntt=...` (sem prefixo) em sessão limpa → `siteUS`, **0 cards** e o modal de CEP por cima.

### CEP genérico 17500-000
- **Em sessão limpa (contexto b)**: digitei `17500000` → campo mostrou `17500-000` → "Buscar" → `POST https://entregas.confianca.com.br/v1/shipping/intervals` body `{"storeId":"","cep":"17500000"}` → `{"store":null,"standard":[],"express":[],"pickup":[],"standard_range":null,...}`.
  - O modal **continua aberto** e mostra `p.chakra-text.css-9x67pu`: **"Seu CEP não é atendido por nossas lojas."** e abaixo "Dica: se preferir, selecione diretamente a loja desejada ao lado".
  - URL continua `https://www.confianca.com.br/`; nenhuma loja é escolhida (`localStorage.current_website` ausente).
  - Mesmo assim, `/marilia/search?Ntt=Leite integral 1L` por URL direta carregou 31 cards de Marília **sem modal** (o prefixo da URL manda). Voltando a `/`, o modal reaparece.
- **Com 17511-391 já ativo**: abri `/` (o modal reabre), digitei `17500-000` e cliquei "Buscar" → mesma resposta `store:null` e mesma mensagem **"Seu CEP não é atendido por nossas lojas."**. `localStorage.current_website`/`nameStore` continuaram `"marilia"`. Depois `/marilia/search?Ntt=Arroz 5kg` seguiu em Marília (`site = ConfiancaEsmeralda`, `priceListGroup = DefaultPriceListEsmeralda`).

---

## 3. Rota de busca e carregamento da grade

- **Template**: `https://www.confianca.com.br/marilia/search?Ntt={query}` (espaço como `%20` ou `+`).
- Busca pelo header: `#searchInput` (`placeholder="O que você procura?"`) + Enter → gera `/marilia/search?Ntt=Banana%20Nanica&Ns=product.analytics.factorQuantitySold30d|1`.
- **Renderização**: SPA React. O HTML SSR (~4,5 MB) traz os dados em `window.state` (títulos aparecem no HTML), mas **os cards só existem no DOM após a hidratação** (botões "Comprar"/"Indisponível" não estão no HTML bruto). Medido: DOMContentLoaded ~1,2 s, cards no DOM ~2,0 s.
- **Pronto para extrair**: `section.Region.col-10 > div > div:has(> div > div > a[href*="/p/"])` com contagem > 0, **ou** o texto de vazio.
- **Sem resultados**: texto **"Não encontramos resultados para sua busca. Verifique o termo buscado e tente novamente."** (testado com `Ntt=xyzqwkjhgf123`, `totalNumRecs = 0`).
- Total de resultados: em `window.state.searchRepository.pages["/search/?Ntt=..."].results.totalNumRecs` → Banana Nanica **83**, Leite integral 1L **31**, Arroz 5kg **24**.

### Paginação
- **60 itens por página** (`recsPerPage: 60`). Banana Nanica: página 1 = 60 cards, `&page=2` = 23 cards.
- Links de paginação: `div.vertical-spacing-2 a.chakra-button` com href `/marilia/search?Ntt=Banana+Nanica&Ns=...&page=2`. `page=1` e `page=0` = primeira página.
- Offset Endeca também funciona: `&No=60` → `firstRecNum 61`, 23 cards.
- `&Nrpp=16` reduziu para 16 cards por página (funciona).

### Ordenação
Menu `button.chakra-menu__menu-button` (padrão "Mais Vendidos"). Opções (`button[role=menuitemradio]`, atributo `value`):

| Rótulo | `Ns=` |
|---|---|
| Mais Vendidos | `product.analytics.factorQuantitySold30d\|1` |
| Lançamentos | `product.creationDate\|1` |
| Mais Relevantes | `bestMatch` (no atributo) |
| Nome: A-Z | `product.displayName\|0` |
| Nome: Z-A | `product.displayName\|1` |
| Maior Preço | `sku.activePrice\|1` |
| Menor Preço | `sku.activePrice\|0` |

- **Menor preço via URL funciona**: `&Ns=sku.activePrice%7C0` em "Arroz 5kg" → Famil R$ 17,90; Patéko Tipo 1 R$ 19,90; Campeão do Sul R$ 19,90; Riviera R$ 20,89; Camil R$ 21,99... Os **indisponíveis vão para o fim**, fora da ordem de preço.
- Sem `Ns`, a ordem foi igual à de "Mais Vendidos" no rótulo, mas diferente na prática: "Banana Nanica" sem `Ns` começa por *Banana da Terra*; com `Ns=product.analytics.factorQuantitySold30d|1` começa por *Banana Nanica*.
- **Armadilha**: `&Ns=bestMatch` retornou **"Não encontramos resultados para sua busca."** (0 cards) e paginação quebrada "1 2 3 4 5 NaN". Clicando em "Mais Relevantes" no menu, a URL virou `&Ns=sku.availabilityStatus` (60 cards, rótulo do botão vazio).

### Filtros
- Lateral `section.Region.col-2` ("Filtrar por"): só **Categoria** e **Marca**. **Não há filtro "em estoque"**.
- Categoria via URL (Endeca): clicar "Mercearia" gerou `/marilia/search/mercearia/_/N-209691702?Ntt=Arroz+5kg` (22 de 24 resultados).

---

## 4. Anatomia do card de produto (DOM)

As classes `css-xxxx` são hashes do Emotion (podem mudar em deploy). Os seletores abaixo usam estrutura, atributos e texto.

- **Container do card (wrapper da grade)**: `section.Region.col-10 > div > div:has(> div > div > a[href*="/p/"])` — validado: 24/24 em "Arroz 5kg", 31/31 em "Leite integral 1L". Na home `/marilia` esse seletor retorna 0 (não pega carrosséis).
- Estrutura: `div.css-0 > div.css-1f3cjlq > div.chakra-stack` contendo `a.chakra-link[href*="/p/"]` (imagem, título, preços) + `div > button` ("Comprar" ou "Avise-me").
- Obs.: cards indisponíveis têm **2** links `/p/` (o segundo envolve "Avise-me"), por isso contar `a[href*="/p/"]` dá mais que o número de cards.

### HTML real — normal com peso de referência (Banana Prata)
```html
<div class="css-0"><div class="css-1f3cjlq"><div class="chakra-stack css-x6q3gs">
  <a rel="noreferrer" class="chakra-link" href="/marilia/p/banana-prata-1kg-aproximadamente-8-unidades/1144766">
    <div class="css-187les1"><div class="css-0"></div><button class="chakra-stack"><img alt="Botão para favoritar / desfavoritar produto" src="/file/general/osf-add-to-list.svg"></button></div>
    <div class="chakra-stack"><img width="194px" height="192px" alt="Banana Prata 1kg - Aproximadamente 8 Unidades" src="/ccstore/v1/images/?source=/file/.../products/1144766.1.jpg"></div>
    <div class="chakra-stack">
      <p class="chakra-text css-1q1xfo8">Banana Prata 1kg - Aproximadamente 8 Unidades</p>
      <div class="chakra-stack"><div class="css-1i2407o"><div class="css-uqlbgt">
        <p class="chakra-text css-1nwvb97">R$ 9,95</p>
        <p class="chakra-text css-pvkshb">R$ 9,95/KG</p>
      </div></div></div>
    </div>
  </a>
  <div class="chakra-stack"><button type="button" class="chakra-button">Comprar</button></div>
</div></div></div>
```

### HTML real — promoção (Banana Nanica, 61% off)
```html
<a rel="noreferrer" class="chakra-link" href="/marilia/p/banana-nanica-12kg-aproximadamente-8-unidades/1144758">
  <div class="css-187les1"><div class="css-0"><div class="chakra-stack">
    <img alt="Tag de desconto" src="/file/general/osf-tag-desconto.svg">
    <div class="chakra-stack"><p class="chakra-text css-uqogop">61%</p></div>
  </div></div><button ...favoritar...></button></div>
  <div class="chakra-stack"><img width="194px" alt="Banana Nanica 1,2kg - Aproximadamente 8 Unidades" ...></div>
  <div class="chakra-stack">
    <p class="chakra-text css-1q1xfo8">Banana Nanica 1,2kg - Aproximadamente 8 Unidades</p>
    <div class="chakra-stack"><div class="css-1i2407o">
      <s class="chakra-text css-5lboc1">R$ 8,37</s>
      <div class="css-uqlbgt"><p class="chakra-text css-1nwvb97">R$ 3,29</p><p class="chakra-text css-pvkshb">R$ 3,29/KG</p></div>
    </div></div>
  </div>
</a>
... <button type="button" class="chakra-button">Comprar</button>
```

### HTML real — selo de campanha "ENERGIA PREMIADA" (não altera preço)
```html
<p class="chakra-text css-1q1xfo8">Biscoito Bauducco Banana com Canela 354g</p>
<div class="css-wlpxrk"><div class="css-1jl5c80"><div class="css-9v1hjv">
  <p class="chakra-text css-eya5va">ENERGIA PREMIADA</p><p class="chakra-text css-1bidq32">CONCORRA AGORA</p>
</div></div></div>
... <p>R$ 8,59</p><p>R$ 24,27/KG</p>
```

### HTML real — indisponível (Leite Integral Fazenda Bela Vista 1L)
```html
<a rel="noreferrer" class="chakra-link" href="/marilia/p/leite-integral-fazenda-bela-vista-1l/1798049">
  ...
  <div class="chakra-stack css-1t32jno"><img width="194px" alt="Leite Integral Fazenda Bela Vista 1L" ...>
    <div class="css-12t64lf"><p class="chakra-text css-38m29">Indisponível</p></div></div>
  <div class="chakra-stack css-efp0pk"><p class="chakra-text css-1clg4dp">Leite Integral Fazenda Bela Vista 1L</p>
    ... <p>R$ 8,29</p><p>R$ 8,29/LO</p></div>
</a>
<div class="chakra-stack css-1gkslkv"><a class="chakra-link" href="/marilia/p/leite-integral-fazenda-bela-vista-1l/1798049"><button type="button" class="chakra-button css-unx2pl">Avise-me</button></a></div>
```

### Seletores dentro do card
| Campo | Seletor / regra | Exemplo real |
|---|---|---|
| a) Título | `p` do card cujo texto é igual ao `alt` de `img[width]`; ou direto o atributo `img[width][alt]` | "Banana Nanica 1,2kg - Aproximadamente 8 Unidades". (Alguns `alt` têm espaço duplo, ex.: "Arroz Campeão do Sul  5kg" — normalize espaços.) O `p` do selo de % ("61%") vem antes do título, então não pegue o primeiro `p`. |
| b) Link | `a.chakra-link[href*="/p/"]` — **href relativo** (`/marilia/p/{slug}/{id}`) | `/marilia/p/banana-nanica-12kg-aproximadamente-8-unidades/1144758` → absoluto `https://www.confianca.com.br/marilia/p/banana-nanica-12kg-aproximadamente-8-unidades/1144758` |
| c) Preço unitário (1 un/pacote) | `p` dentro de `a[href*="/p/"]` com texto `^R\$\s*[\d.,]+$` que **não** esteja em `<s>`. Em promoção, `<s>` é o preço "de" e o `p` sem risco é o vigente. | Banana Nanica: ~~R$ 8,37~~ → **R$ 3,29**; Arroz Camil 5kg **R$ 21,99** |
| d) Atacado / clube | **null** — não existe no card. Rodapé: "Para melhor atender nossos clientes, não vendemos por atacado...". Nenhum texto/imagem de "Clube" encontrado nas buscas. A API tem listas `ClubPriceList*`, mas com os mesmos valores da lista padrão nos itens vistos. | — |
| e) Preço por kg / peso variável | `p` com texto `R$ .../(KG\|LO\|L\|UN...)` = **preço de referência por unidade de medida**. O "peso da fração" aparece **no título** ("600g - Aproximadamente 6 Unidades", "1,2kg - Aproximadamente 8 Unidades"). Não há badge "Peso variável", e o card **não** mostra preço de fração separado: o preço principal já é o do pacote. | Banana Maçã 600g: **R$ 9,57** e **R$ 15,95/KG**; Leite Italac 1L: R$ 5,18 e R$ 5,18/LO |
| f) Indisponível | `p` com texto exato **"Indisponível"** sobre a imagem; botão troca "Comprar" por **"Avise-me"** | 10 indisponíveis em "Leite integral 1L", 5 em "Arroz 5kg", 3 na 1ª página de "Banana Nanica" |

Preços usam espaço normal (U+0020) entre "R$" e o valor (code points 82, 36, 32, ...).

### Exemplos reais extraídos (Marília)

**"Banana Nanica"** (83 resultados; URL direta sem `Ns`)
| Título | Preço unitário | Promo | Ref. por medida | Estoque | href |
|---|---|---|---|---|---|
| Banana Nanica 1,2kg - Aproximadamente 8 Unidades | **R$ 3,29** (de R$ 8,37, 61%) | desconto | R$ 3,29/KG | disponível | `/marilia/p/banana-nanica-12kg-aproximadamente-8-unidades/1144758` |
| Banana Prata 1kg - Aproximadamente 8 Unidades | R$ 9,95 | — | R$ 9,95/KG | disponível | `/marilia/p/banana-prata-1kg-aproximadamente-8-unidades/1144766` |
| Banana Maçã 600g - Aproximadamente 6 Unidades | R$ 9,57 | — | R$ 15,95/KG | disponível | `/marilia/p/banana-maca-600g-aproximadamente-6-unidades/1144740` |
| Banana da Terra 1kg - Aproximadamente 4 Unidades | R$ 15,98 | — | R$ 15,98/KG | disponível | `/marilia/p/banana-da-terra-1kg-aproximadamente-4-unidades/1202103` |

**"Leite integral 1L"** (31 resultados, 10 indisponíveis)
| Título | Preço unitário | Promo | Ref. | Estoque | href |
|---|---|---|---|---|---|
| Leite Longa Vida Integral Italac 1L | R$ 5,18 | — | R$ 5,18/LO | disponível | `/marilia/p/leite-longa-vida-integral-italac-1l/245267` |
| Leite Longa Vida Integral Jussara 1 Litro | R$ 4,98 | — | R$ 4,98/LO | disponível | `/marilia/p/leite-longa-vida-integral-jussara-1-litro/227250` |
| Leite Pasteurizado Integral Vovó Anízia 1L | **R$ 4,88** (de R$ 5,89, 17%) | desconto | R$ 4,88/LO | disponível | `/marilia/p/leite-pasteurizado-integral-vovo-anizia-1l/800244` |
| Leite Integral Fazenda Bela Vista 1L | R$ 8,29 | — | R$ 8,29/LO | **Indisponível** ("Avise-me") | `/marilia/p/leite-integral-fazenda-bela-vista-1l/1798049` |

**"Arroz 5kg"** (24 resultados, 5 indisponíveis)
| Título | Preço unitário | Promo | Ref. | Estoque | href |
|---|---|---|---|---|---|
| Arroz Agulhinha Tipo 1 Camil 5kg | R$ 21,99 | selo "ENERGIA PREMIADA" | R$ 4,40/KG | disponível | `/marilia/p/arroz-agulhinha-tipo-1-camil-5kg/203270` |
| Arroz Famil 5kg | R$ 17,90 | selo "ENERGIA PREMIADA" | R$ 3,58/KG | disponível | `/marilia/p/arroz-famil-5kg/1562010` |
| Arroz Empório São João 5kg | **R$ 26,19** (de R$ 27,90, 6%) | desconto | R$ 5,24/KG | disponível | `/marilia/p/arroz-agulhinha-tipo-1-emporio-sao-joao-5kg/365483` |
| Arroz Tio João Pacote 5kg | R$ 14,45 | — | — | **Indisponível** | (fim da grade) |
| Arroz Camil Seleções 5kg | R$ 25,49 | — | **R$ 25,49/KG** (incoerente p/ 5kg) | disponível | `/marilia/p/arroz-camil-sele%C3%A7%C3%B5es-5kg/1896881` |

---

## 5. Requisições de rede (API / GraphQL)

- **Não há GraphQL.** A busca **não** chama uma API JSON de resultados: os resultados vêm embutidos no HTML da página em `window.state` (chave `searchRepository.pages["/search/?Ntt=..."].results`), com `totalNumRecs`, `recsPerPage: 60` e `records[]`. Cada registro traz `attributes["product.displayName"]`, `attributes["product.route"]`, `attributes["product.repositoryId"]`, `attributes["sku.x_activeConfiancaEsmeralda"]` e, em `records[0].attributes`, `sku.activePrice`, `sku.salePrice`, `sku.listPrice`.
  - Ex.: Banana Nanica → `"sku.activePrice":["3.290000"],"sku.salePrice":["3.290000"],"sku.listPrice":["8.370000"]`, `"product.route":["/p/banana-nanica-12kg-aproximadamente-8-unidades/1144758"]`.
  - O endpoint assembler direto `GET /ccstore/v1/assembler/pages/Default/search?Ntt=...` respondeu **500** `{"errorCode":"31040","message":"Unable to perform a search at this time"}`.
- **Detalhes/preços por ID** (chamado pela página após a grade): `GET https://www.confianca.com.br/ccstore/v1/products?productIds=1202103,1144758,1144766,...`
  - Campos úteis: `displayName`, `route`, `x_ProductWeightLiteracy` (peso/volume de referência, ex. "0.6", "5.0"), `x_unitOfMeasurement` ("KG", "LO"), `childSKUs[0].listPrice`, `childSKUs[0].salePrice`, `childSKUs[0].soldAsPackage`, `childSKUs[0].x_activeConfiancaEsmeralda`.
  - **Cuidado**: essa API devolveu as listas `DefaultPriceListFlex`/`ClubPriceListFlex` (Bauru), não `DefaultPriceListEsmeralda`. Nos itens comparados Marília e Bauru tinham o mesmo preço, mas Sorocaba diferiu (ex.: Arroz Prato Fino 5kg R$ 25,69 em Sorocaba vs R$ 28,90 em Marília/Bauru). Para preço garantido de Marília, use o card renderizado ou `window.state`.
- **Estoque por loja**: `GET https://www.confianca.com.br/ccstore/v1/stockStatus?products=1144758,1824996&locationIds=ConfiancaEsmeralda` →
  `[{"productSkuInventoryStatus":{"1144758":995},"locationId":"ConfiancaEsmeralda","stockStatus":"IN_STOCK","1144758":"IN_STOCK",...},{"1824996":"OUT_OF_STOCK","productSkuInventoryStatus":{"1824996":0},"locationId":"ConfiancaEsmeralda","stockStatus":"OUT_OF_STOCK",...}]`.
  - A chamada que a própria página faz usa `fields=productSkuInventoryDetails.catRefId,...` e **não** traz status; sem `fields`, traz.
- **JSON-LD** `ItemList` na página lista só 10 itens e marcou **"InStock"** até para indisponíveis (ex.: "ARROZ ORIENTAL PICININ SEIKATSU 5kg", "Leite Integral Fazenda Bela Vista 1L") → não usar para estoque.
- **Autocomplete**: `GET /ccstore/v1/assembler/pages/Default/services/typeahead?Ntt=Ba&Ntk=TypeAhead&Nrpp=9`.
- **CEP**: `POST https://entregas.confianca.com.br/v1/shipping/intervals`.

### Teste com curl (fora do browser)
- `GET https://www.confianca.com.br/` → **200** (~5,0 MB); `GET /marilia/search?Ntt=Arroz 5kg` → **200** (~4,5 MB); `GET /ccstore/v1/products?productIds=1144758` → **200** (JSON; preços Flex).
- `POST https://entregas.confianca.com.br/v1/shipping/intervals` → **401** "the user is not authenticated".
- `https://confianca.com.br/` → 301 para www.
- Sem desafio anti-bot no browser nem no curl.

---

## 6. Gotchas / fragilidades

1. **A loja é o prefixo da URL** (`/marilia/`). Buscar em `/search?Ntt=` sem prefixo cai no site raiz (`siteUS`), sem cards e com modal de CEP. Sempre montar a busca com `/marilia/`.
2. O CEP **não fica salvo**; ele só escolhe a loja. A prova de loja é a URL + `window.state...site`/`priceListGroup` + header "Marília" com fundo branco + `localStorage.current_website`. O cookie `storePriceListGroupId` muda ao visitar `/`.
3. `/` sempre reabre o modal de CEP (sem botão de fechar), mesmo com loja escolhida.
4. `17500-000` → "Seu CEP não é atendido por nossas lojas." (API `store:null`); a loja anterior é mantida.
5. Cards são renderizados no cliente: esperar o seletor da grade, não só `domcontentloaded`.
6. Classes `css-*` são hashes Emotion: usar estrutura/atributos/texto.
7. Cards indisponíveis continuam na grade (no fim) e mantêm o preço; têm 2 links `/p/`. Detectar por "Indisponível"/"Avise-me".
8. JSON-LD marca indisponíveis como InStock.
9. `<s>` = preço antigo em promoção; o preço vigente é o `p` sem risco. O selo "61%" é um `p` antes do título.
10. "ENERGIA PREMIADA / CONCORRA AGORA" é campanha de sorteio, não preço.
11. Sem atacado e sem preço de clube visível.
12. Peso variável: o preço principal é o do pacote; o "/KG" é referência. O peso aproximado está no título. Há dados incoerentes: "Banana Nanica 1,2kg" tem `x_ProductWeightLiteracy = 1.0` e "R$ 3,29/KG"; "Arroz Camil Seleções 5kg" mostra "R$ 25,49/KG".
13. `Ns=bestMatch` via URL zera os resultados.
14. `/ccstore/v1/products` retorna lista de preço Flex (Bauru), não necessariamente a de Marília.
15. Ordenação "Menor Preço" põe indisponíveis no fim, fora da ordem.
16. Títulos/alt com espaços duplos e caracteres codificados no href (`%C3%A7`).

---

## 7. Resumo JSON

```json
{
  "id": "confianca",
  "final_origin": "https://www.confianca.com.br/ (HTTP 200, sem redirect; site raiz siteUS; sem www -> 301 para www). Após CEP 17511-391 -> https://www.confianca.com.br/marilia (site OCC ConfiancaEsmeralda, priceListGroup DefaultPriceListEsmeralda)",
  "cep_steps": [
    { "step": 1, "action": "click", "selector": "https://www.confianca.com.br/", "text": "navegar; modal 'Bem-vindo! Escolha a cidade onde deseja fazer suas compras' abre sozinho", "wait_for": "#postalCode visível" },
    { "step": 2, "action": "fill", "selector": "#postalCode", "text": "17511391 (máscara vira 17511-391)", "wait_for": "#postalCode com valor 17511-391 e botão 'Buscar' habilitado" },
    { "step": 3, "action": "click", "selector": "#postalCode >> xpath=ancestor::form >> button[type=submit]", "text": "Buscar", "wait_for": "POST entregas.confianca.com.br/v1/shipping/intervals -> store=ConfiancaEsmeralda; URL = https://www.confianca.com.br/marilia; #postalCode ausente" }
  ],
  "cep_confirmation_selector": "location.pathname começa com /marilia + header a.chakra-button[href='https://www.confianca.com.br/marilia'] com background-color rgb(255, 255, 255); window.state.clientRepository.context.global.site === 'ConfiancaEsmeralda'; localStorage.current_website === 'marilia'",
  "cep_confirmation_example": "/marilia | header 'Comprando em: ... Marília' (ativo, fundo branco) | site=ConfiancaEsmeralda, priceListGroup=DefaultPriceListEsmeralda | localStorage current_website=marilia, nameStore=marilia | cookie storePriceListGroupId=DefaultPriceListEsmeralda (instável). O CEP 17511-391 em si não é persistido.",
  "search_url_template": "https://www.confianca.com.br/marilia/search?Ntt={query} (paginação: &page={n}, 60/página; offset: &No={offset}; tamanho: &Nrpp={n}; menor preço: &Ns=sku.activePrice%7C0; mais vendidos: &Ns=product.analytics.factorQuantitySold30d%7C1)",
  "results_ready_selector": "section.Region.col-10 > div > div:has(> div > div > a[href*=\"/p/\"]) (ou texto 'Não encontramos resultados para sua busca.')",
  "card_selectors": {
    "card": "section.Region.col-10 > div > div:has(> div > div > a[href*=\"/p/\"])",
    "title": "img[width][alt] (atributo alt) dentro de a[href*=\"/p/\"]; ou o <p> do card com o mesmo texto do alt",
    "link": "a.chakra-link[href*=\"/p/\"] (href relativo, ex.: /marilia/p/banana-nanica-12kg-aproximadamente-8-unidades/1144758)",
    "unit_price": "<p> dentro de a[href*=\"/p/\"] com texto /^R\\$\\s*[\\d.,]+$/ e fora de <s> (em promoção <s> = preço antigo)",
    "wholesale_price": null,
    "kg_price": "<p> dentro de a[href*=\"/p/\"] com texto /R\\$.*\\/(KG|LO|L|UN)/ (preço de referência; peso aproximado só no título)",
    "out_of_stock": "<p> com texto exato 'Indisponível' (e botão 'Avise-me' no lugar de 'Comprar')"
  },
  "search_api_endpoint": null,
  "gotchas": [
    "Oracle Commerce Cloud (html#oracle-cc, /ccstore/v1/*), storefront React/Chakra; loja definida pelo prefixo de URL (/marilia/)",
    "/search?Ntt= sem prefixo de loja cai no site raiz siteUS, sem cards e com modal de CEP",
    "Modal de CEP sem botão de fechar; a raiz / sempre o reabre, mesmo com loja escolhida",
    "Sem etapas intermediárias no CEP (sem número, sem entrega/retirada, sem confirmar)",
    "CEP não é persistido; só define a loja. Prova: URL /marilia, window.state site=ConfiancaEsmeralda, header Marília com fundo branco, localStorage current_website=marilia",
    "17500-000: 'Seu CEP não é atendido por nossas lojas.' (shipping/intervals -> store:null); loja anterior mantida",
    "POST entregas.confianca.com.br/v1/shipping/intervals funciona no browser, mas via curl deu 401",
    "Cards renderizados no cliente após hidratação (~2 s); HTML SSR traz dados só em window.state",
    "Classes css-* são hashes Emotion; usar seletores estruturais",
    "Indisponíveis aparecem na grade (no fim) com preço e botão 'Avise-me'; têm 2 links /p/",
    "JSON-LD ItemList marca indisponíveis como InStock",
    "Sem atacado ('não vendemos por atacado') e sem preço de clube visível",
    "Peso variável: preço principal é o do pacote; '/KG' é referência; peso aproximado no título; há '/KG' incoerente (Arroz Camil Seleções 5kg = R$ 25,49/KG)",
    "Promoção: <s> preço antigo + preço vigente + selo 'NN%'; 'ENERGIA PREMIADA' é campanha, não preço",
    "&Ns=bestMatch via URL retorna 'Não encontramos resultados' e paginação 'NaN'",
    "/ccstore/v1/products?productIds= retorna listas DefaultPriceListFlex/ClubPriceListFlex (Bauru), não garantidamente Marília",
    "Estoque por loja: /ccstore/v1/stockStatus?products=...&locationIds=ConfiancaEsmeralda (sem o parâmetro fields)",
    "Menor preço via URL funciona, mas indisponíveis vão para o fim",
    "Banner de cookies (#privacytools-banner-consent, 'Aceitar Todos') fica no rodapé e não bloqueia o modal de CEP",
    "Sem bloqueio anti-bot observado (browser e curl HTTP 200)"
  ]
}
```

# Atacadão: mapeamento técnico do fluxo de consulta de preços

Levantamento feito em 24/12/2026, entre 13:54 e 14:10 (horário de Brasília), navegando no navegador real pelo MCP user-Playwright. Cada item abaixo foi observado diretamente. Quando algo não apareceu, isso está dito de forma explícita.

## 0. Sessão limpa
- Abri uma aba nova em um **contexto isolado** (`isolatedContext: atacadao-clean-1`). Um contexto isolado começa sem cookies e sem storage, então não herda nada das abas do Tauste que já estavam abertas (aba 0 em `tauste.com.br/marilia/...`).
- Antes de carregar o site, `context.cookies()` devolveu **[]**.
- Logo depois do primeiro carregamento, o próprio site gravou a regionalização padrão: cookie `regionalization={"salesChannel":"1","postalCode":"02170901","seller":"atacadaobr60"}`, ou seja, **Loja - Vila Maria (São Paulo), CEP 02170-901**. Não havia nenhum CEP de Marília nem dado do Tauste.
- Para o CEP genérico usei um segundo contexto isolado (`atacadao-generic-cep`), também com `cookiesBefore: 0`.
- Não houve bloqueio de WAF, captcha nem geobloqueio no navegador: a home respondeu HTTP 200. Cloudflare está na frente do site (headers `server: cloudflare` e cookies `cf_clearance`/`__cf_bm`), mas não desafiou o navegador. Um `curl` simples para `https://www.atacadao.com.br/` recebeu **403**, então chamadas fora do navegador podem ser barradas.

## 1. Redirecionamentos e versão do site
- URL inicial `https://www.atacadao.com.br/` → URL final **`https://www.atacadao.com.br/`** (HTTP 200, sem redirecionamento). Não houve troca para `new.atacadao.com.br`.
- `https://atacadao.com.br/` (sem www) → **301** para `https://www.atacadao.com.br/` (verificado com curl).
- Título: "Atacadão: Suas compras de supermercado online com preço de atacado! | Atacadão".
- **Plataforma:** VTEX **FastStore** sobre Next.js (Pages Router). Evidências: `<script id="__NEXT_DATA__">`, assets em `/_next/static/...`, atributos `data-fs-*` (`data-fs-product-listing`, `data-fs-search-input`, `data-fs-button`), GraphQL em `/api/graphql?operationName=ProductsQuery|ProductGalleryQuery|SearchSuggestionsQuery` e conta VTEX `atacadaobr` (assets em `atacadaobr.vtexassets.com`). Também há um BFF do grupo Carrefour (`bff-frontend-api.cloud.carrefour.com.br`).
- **Banner de cookies:** existe. É o Securiti/cookieconsent.
  - Container: `div[role="dialog"][aria-label="cookieconsent"]` (classes `cc-window ... cc-bottom cc-left`).
  - Botão para fechar: `[aria-label="cookieconsent"] a.cc-btn.cc-allow`, texto exato **"Aceitar todos"**. Também há o link "Personalizar configurações dos cookies" (`#securitiCmpCookiePrefBtn`).
  - **Não bloqueia cliques.** Fica flutuando no canto inferior esquerdo e não cobre a barra de CEP nem o modal. Ele aparece **junto com** o tooltip de regionalização, já no primeiro carregamento. Não é um modal obrigatório antes do CEP.
  - Na sessão, deixei o banner aberto durante todo o fluxo de CEP e das buscas, e o fluxo funcionou. Só cliquei em "Aceitar todos" no fim: o banner sumiu e `cookieAccepted` passou a "Essential|Analytics & Customization|Performance & Functionality|Advertising".
  - Ele cobre parte da coluna de filtros à esquerda na página de busca, mas não os cards.

## 2. Passo a passo exato do CEP (17511-391)

Estado inicial em sessão limpa: a barra mostra **"Entregue pela Loja - Vila Maria para o CEP 02170-901"** (desktop) e surge um tooltip **"Escolha uma loja ou informe seu CEP para ver ofertas da sua região"** com o botão **"Informar Localização"**.

| # | Ação | Seletor | Texto / valor | Espera |
|---|------|---------|---------------|--------|
| 1 | click | Botão do tooltip: `button` com texto "Informar Localização" (não tem atributo próprio). Alternativa estável, desktop (≥1024px): `button[data-test-id="regionalization-bar-zip-btn-desktop"]` (title "Abrir modal de regionalização"). Mobile/tablet (<1024px): `button[data-test-id="regionalization-bar-zip-btn-mobile"]` | "Informar Localização" (o CSS deixa em maiúsculas) / CEP atual | Modal "Como deseja comprar?" |
| 2 | click | `[id^="headlessui-dialog-panel"] button` com `h2` "Entrega em Casa" | "Entrega em Casa" / "Receba no endereço de sua preferência" | Aparece o campo `input#location-search` |
| 3 | fill (digitar tecla a tecla) | `input#location-search` (`name="location-search"`, `placeholder="00000-000"`, `inputmode="numeric"`, `maxlength="9"`, `type="tel"`) | `17511391` (a máscara formata para 17511-391) | Tela "Confirme seu endereço" (dispara sozinha ao completar 8 dígitos, sem Enter) |
| 4 | fill | `[id^="headlessui-dialog-panel"] input[placeholder="Ex: 6157"]` (campo "Número", sem id/name) | ex.: `100` | — |
| 5 | click | `[id^="headlessui-dialog-panel"] button` com texto "Confirmar" | "Confirmar" | Modal fecha e a barra passa a "Entregue pela Loja - Marília para o CEP 17511-391" |

**Etapas intermediárias obrigatórias:**
- **Escolher o modo de compra:** sim. O modal abre em "Como deseja comprar?", com três opções: "Entrega em Casa", "Retirada na Loja" e "Comprar direto do Atacado" (Empresas CNPJ Cadastradas). Usei "Entrega em Casa".
- **"Número":** **obrigatório**. Ao clicar em "Confirmar" sem número, apareceu em vermelho: **"Informe o número do endereço para continuar."** e o CEP **não** foi aplicado (a barra continuou em Vila Maria / 02170-901). O campo não tem `required`; a validação é feita pelo app. "Complemento" (`placeholder="Apto, bloco, referência..."`) é opcional.
- Não é preciso escolher loja nem cidade. A loja é definida pelo CEP.
- A tela de confirmação mostrou: "Confirme seu endereço — Verifique se o endereço abaixo está correto antes de continuar. — **Rua Abel Ferreira de Carvalho / Palmital / Marília - SP • 17511-391**".

**Prova de que o CEP 17511-391 foi aplicado:**
- DOM (desktop, ≥1024px): `[data-test-id="regionalization-bar-seller-delivery-by"]` = **"Entregue pela Loja - Marília"** e `[data-test-id="regionalization-bar-desktop-cep"]` = **"17511-391"**.
- DOM (mobile): `[data-test-id="regionalization-bar-mobile-cep"]` = "17511-391".
- Cookie `regionalization` = `{"salesChannel":"1","postalCode":"17511-391","seller":"atacadaobr630"}`.
- localStorage:
  - `vtex:postalCode` = `17511-391`
  - `seller` = `atacadaobr630`
  - `persist:regionalization`: string JSON duplamente serializada (redux-persist) contendo seller atacadaobr630, zipcode 17511-391, tradePolicy 1, person cpf e userLocation com state SP e city Marília
  - `vtex:shippingAddress` = `{"postalCode":"17511-391","street":"Rua Abel Ferreira de Carvalho","number":"100",...,"city":"Marília","state":"SP",...}`
  - `userLocation` = `{"state":"SP","city":"Marília"}`
  - `typeDelivery` = `DELIVERY`
- Nos cards, `button[data-testid="buy-button"]` tem `data-seller="atacadaobr630"`.
- Na rede, as chamadas GraphQL de busca levam `regionId` = `U1cjYXRhY2FkYW9icjYzMA==`, que em base64 é `SW#atacadaobr630`.

**O CEP continua ativo ao navegar por URL direta para a busca?** **Sim.** Abri `/s?q=Leite+integral+1L&sort=score_desc&page=0`, `/s?q=Arroz+5kg...`, `/s?q=Leite+integral+1L` (sem parâmetros extras) e a página de produto `/banana-nanica-quilo-1643-41985/p`. Em todas, a barra mostrou "Entregue pela Loja - Marília para o CEP 17511-391" e os botões tinham `data-seller="atacadaobr630"`.
- Ressalva: logo após um carregamento direto, por volta de 250 ms, a barra chegou a mostrar o CEP padrão **02170-901** antes de hidratar para 17511-391 (visto em 761 ms). Além disso, a primeira chamada `ProductsQuery` sai **sem região** (`region-id = U1cjdW5kZWZpbmVk` = `SW#undefined`, `channel` vazio) e voltou com **totalCount 0**. A chamada seguinte já vem com a região de Marília (totalCount 53).

**CEP genérico 17500-000:**
- Em sessão limpa (contexto isolado novo, padrão Vila Maria): depois de digitar `17500000`, o modal mostrou **`[data-testid="unavailable-step"][data-variant="region"]`** com o texto **"Ainda não atendemos essa região — No momento, nenhuma de nossas lojas atende sua região para vendas online."** e o botão **"Tentar outro CEP"**. Nada foi aplicado: a barra continuou "Entregue pela Loja - Vila Maria para o CEP 02170-901", e o cookie continuou `{"salesChannel":"1","postalCode":"02170901","seller":"atacadaobr60"}`.
- APIs chamadas: `GET https://bff-frontend-api.cloud.carrefour.com.br/api/v1/busca/cep/17500000` → **404** `{"statusCode":404,"code":"404","error":"Not Found","message":"O CEP 17500000 nao foi encontrado"}`; `GET /api/checkout/pub/regions?postalCode=17500000&sc=1&country=BRA` → `[{"id":"v2.1BB18CE648B5111D0933734ED83EC783","sellers":[]}]`; `GET /api/checkout/pub/postal-code/BRA/17500000` → `{"postalCode":"17500000","city":"","state":"",...}`.
- Com 17511-391 já ativo: a mesma mensagem "Ainda não atendemos essa região" apareceu, e **Marília continuou ativo** (barra "Entregue pela Loja - Marília para o CEP 17511-391", cookie com `atacadaobr630`). Clicar em "Tentar outro CEP" volta para "Para onde vamos entregar?".

## 3. Rota de busca e carregamento da grade
- Template: **`https://www.atacadao.com.br/s?q={query}`**. Ao buscar pela caixa, o site acrescenta `&sort=score_desc&page=0`, por exemplo `/s?q=Banana+Nanica&sort=score_desc&page=0`. `/s?q=Leite+integral+1L` sem os outros parâmetros também funcionou (200, 20 cards). Espaços viram `+`.
- Caixa de busca: `input[data-testid="store-input"]` (placeholder "O que você procura?"). Enter leva para `/s?q=...`.
- **Pronto para extrair:** `[data-fs-product-listing-results] li[data-af-element="search-result"] [data-testid="buy-button"][data-seller="atacadaobr630"]`, junto com `[data-test-id="regionalization-bar-desktop-cep"]` = "17511-391" (ou o seletor mobile equivalente).
  - Cabeçalho: `[data-testid="product-gallery"] h1` = `Você buscou por: "{termo}"`.
  - Contagem: `[data-testid="total-product-count"]` (há duas, uma para desktop e outra para mobile; no desktop vale a `div[data-fs-product-listing-results-count].hidden.lg\:block`).
  - Sem resultados: o texto começa com `oops, não encontramos resultados que correspondam a "{termo}"` (visto com "xyzzyqw123" e "pilha").
- **Paginação:** existe, via `page`. A primeira página é `page=0` (ou `page=1`, que devolveu os mesmos 20 itens). A segunda é `page=2` e a terceira é `page=3`. Os links da paginação apontam para `/s?q=Arroz+5kg&sort=score_desc&page=2` etc. São 20 produtos por página, com opção de 20/25/35/45/60 por página. "Arroz 5kg" tinha 59 resultados: 20 + 20 + 19.
- **Ordenação:** `sort=price_asc` e `sort=price_desc` são aceitos e **mudam a ordem**, mas **não ordenam de forma estritamente crescente ou decrescente** pelo preço exibido. Com `price_asc`, os primeiros foram "Farinha de Trigo Venturelli 5kg = R$ 21,49", "Biscoito de Arroz Kodilar Grande 80g = R$ 4,99", "Arroz Empório São João ... 5kg = R$ 28,49". Pode haver produtos patrocinados fixados no topo; a causa não foi confirmada. Não encontrei controle de ordenação visível na página.
- **Filtros por URL:** funcionam no formato `&{facetKey}={valor}&facets={facetKey}`. Clicar em "Mercearia" gerou `/s?q=Arroz+5kg&category-1=mercearia&facets=category-1&sort=score_desc&page=0` (53 produtos). Passar `&category-2=arroz` **sem** `facets=` **não filtrou** (continuou com 59).
- **Filtro "em estoque":** **não existe**. Os filtros disponíveis são Departamento, Categoria, Subcategoria e Marca (a API também traz a faixa de Preço).

## 4. Anatomia do card de produto
- **Container do card:** `[data-fs-product-listing-results] li[data-af-element="search-result"]` (cada `li` contém um `article`). Esse escopo exclui o autocomplete, que fica em `[data-fs-search-section]` e também usa `button[data-testid="buy-button"]`. Na busca por "Banana Nanica", todos os 4 `a[data-testid="product-link"]` da página estavam dentro da grade.

Seletores dentro do card:
- a) **Título:** `a[data-testid="product-link"]`. O texto, ou o atributo `title`, traz o título completo. Ex.: "Banana Nanica Quilo", "Leite Longa Vida Italac Com tampa Integral 1L".
- b) **Link:** o mesmo `a[data-testid="product-link"]`. O `href` é **relativo**, ex.: `/banana-nanica-quilo-1643-41985/p`. A propriedade `a.href` devolve o absoluto `https://www.atacadao.com.br/banana-nanica-quilo-1643-41985/p`. Padrão `/{slug}-{id}/p`.
- c) **Preço unitário (1 unidade):**
  - Se existir `[data-test-id="product-card-highprice"]`, o preço unitário é o `<p>` do meio dele, no formato "ou **R$ X** / cada".
  - Se não existir, o preço unitário é `p[data-test-id="product-card-lowprice"]`.
  - **Atenção:** quando há atacado, `product-card-lowprice` é o preço **de atacado**, não o unitário.
- d) **Atacado:** condição em um `div` com o texto "A partir de N unid.". O preço de atacado fica em `p[data-test-id="product-card-lowprice"]`, ao lado do badge `[data-test="discount-badge"]` (ex.: "-4%"). O unitário fica em `[data-test-id="product-card-highprice"]` ("ou R$ X / cada"). Não vi nenhum preço de "clube" nos resultados.
- e) **Peso variável:** `span` com "R$ X/kg" acima do preço, `p[data-test-id="product-card-lowprice"]` com o preço da fração (1 unidade) e `span` com "1un / Aprox. 150g". Esses spans não têm atributo próprio; identifico pelo texto (`/kg` e `Aprox.`). O card da grade **não** mostra badge "Peso variável". O badge "Peso variável" aparece só na página do produto, onde também se lê "O peso aproximado de cada unidade é 150g".
- f) **Indisponível/esgotado:** **nenhum exemplo encontrado**. Todas as buscas feitas (os 3 termos, páginas 2 e 3 de "Arroz 5kg", "panetone" com 95 resultados, "peru temperado", "bacalhau", "cerveja" com 97) mostraram só cards com botão "ADICIONAR". Aparentemente, produtos indisponíveis não aparecem na busca, mas isso não foi confirmado. A disponibilidade aparece na API da página do produto (`BrowserProductQuery`: `offers.offers[].availability = "available"`, `sellers[].commertialOffer.AvailableQuantity = 10000`). Na prática, na grade: disponível = existe `button[data-testid="buy-button"]` com texto "ADICIONAR". Seletor de indisponível: `null`.

### HTML resumido (classes e srcset removidos)

Peso variável (Banana Nanica):
```html
<li data-af-element="search-result" data-af-product-position="1" data-af-product-id="41985">
 <article><div>
  <div data-testid="store-product-card-image"><img ...></div>
  <section data-product-card-content="true" data-testid="store-product-card-content">
   <h3 title="Banana Nanica Quilo"><a title="Banana Nanica Quilo" aria-hidden="true" data-testid="product-link" href="/banana-nanica-quilo-1643-41985/p">Banana Nanica Quilo</a></h3>
   <div role="presentation"><div><div>
     <span>R$&nbsp;4,99/kg</span>
     <div><p data-test-id="product-card-lowprice">R$&nbsp;0,75</p></div>
     <span>1un / Aprox. 150g</span>
   </div></div></div>
   <div role="presentation"><button data-testid="buy-button" title="Adicionar Banana Nanica Quilo ao carrinho" data-sku="41985" data-seller="atacadaobr630">Adicionar</button></div>
  </section>
 </div></article>
</li>
```

Normal, sem atacado (Leite Italac):
```html
<h3 title="Leite Longa Vida Italac Com tampa Integral 1L"><a title="Leite Longa Vida Italac Com tampa Integral 1L" data-testid="product-link" href="/leite-longa-vida-italac-com-tampa-integral-tp-com-1l-34808-32346/p">Leite Longa Vida Italac Com tampa Integral 1L</a></h3>
<div><p data-test-id="product-card-lowprice">R$&nbsp;4,99</p></div>
<button data-testid="buy-button" data-sku="32346" data-seller="atacadaobr630">Adicionar</button>
```

Atacado (Leite Parmalat):
```html
<h3 title="Leite Longa Vida Parmalat Integral 1L"><a title="Leite Longa Vida Parmalat Integral 1L" data-testid="product-link" href="/leite-longa-vida-parmalat-integral-tp-com-1l-13851-32739/p">Leite Longa Vida Parmalat Integral 1L</a></h3>
<div>A partir de 12 unid.</div>
<div><p data-test-id="product-card-lowprice">R$&nbsp;4,95</p><div><div data-test="discount-badge"><span>-4%</span></div></div></div>
<div data-test-id="product-card-highprice"><p>ou </p><p>R$&nbsp;5,15</p><p> / cada</p></div>
<button data-testid="buy-button" data-sku="32739" data-seller="atacadaobr630">Adicionar</button>
```

Atacado (Iogurte, apareceu na busca "Banana Nanica"):
```html
<div>A partir de 3 unid.</div>
<p data-test-id="product-card-lowprice">R$&nbsp;3,59</p> <div data-test="discount-badge"><span>-10%</span></div>
<div data-test-id="product-card-highprice"><p>ou </p><p>R$&nbsp;3,99</p><p> / cada</p></div>
```

Peso variável, peça grande (Peru, busca extra "peru temperado"):
```html
<h3 title="Peru Seara Congelado Temperado Preço por quilo na peça"><a data-testid="product-link" href="/peru-seara-congelado-temperado-34307-28082/p">...</a></h3>
<span>R$&nbsp;24,98/kg</span>
<p data-test-id="product-card-lowprice">R$&nbsp;124,90</p>
<span>1un / Aprox. 5kg</span>
```

### Resultados reais (CEP 17511-391, Loja Marília, atacadaobr630)

**"Banana Nanica"**: 4 produtos encontrados
| Título | Preço unitário (1 un) | Atacado | R$/kg e fração | Estoque | href |
|---|---|---|---|---|---|
| Banana Nanica Quilo | R$ 0,75 (1 unidade de aprox. 150 g) | — | R$ 4,99/kg; "1un / Aprox. 150g" | disponível (ADICIONAR) | /banana-nanica-quilo-1643-41985/p |
| Banana Prata Quilo | R$ 1,19 | — | R$ 7,90/kg; "1un / Aprox. 150g" | disponível | /banana-prata-quilo-1646-41986/p |
| Iogurte Elegê Patrulha Canina Uva 90g | R$ 3,99 ("ou R$ 3,99 / cada") | R$ 3,59 a partir de 3 unid. (-10%) | — | disponível | /iogurte-elege-patrulha-canina-uva-18665-64472/p |

Na API, a banana vem com `measurementUnit: "kg"`, `unitMultiplier: 0.15` e `offers.price: 4.99`, que é o preço **por kg**. O preço da fração é 4,99 × 0,15 = 0,7485, que aparece como R$ 0,75.

**"Leite integral 1L"**: 53 produtos encontrados, 20 na página
| Título | Preço unitário | Atacado | href |
|---|---|---|---|
| Leite Longa Vida Italac Com tampa Integral 1L | R$ 4,99 | — | /leite-longa-vida-italac-com-tampa-integral-tp-com-1l-34808-32346/p |
| Leite Longa Vida Parmalat Integral 1L | R$ 5,15 ("ou R$ 5,15 / cada") | R$ 4,95 a partir de 12 unid. (-4%) | /leite-longa-vida-parmalat-integral-tp-com-1l-13851-32739/p |
| Leite Longa Vida Jussara Com tampa Integral 1L | R$ 5,09 | R$ 4,89 a partir de 12 unid. (-4%) | /leite-longa-vida-jussara-com-tampa-integral-67809-32447/p |

Todos disponíveis. API do Parmalat: `offers: [{price: 5.15, minQuantity: 1}, {price: 4.95, minQuantity: 12}]`.

**"Arroz 5kg"**: 59 produtos encontrados, 20 na página
| Título | Preço unitário | Atacado | href |
|---|---|---|---|
| Arroz Branco Camil Tipo 1 5kg | R$ 24,29 | R$ 23,79 a partir de 6 unid. (-2%) | /arroz-branco-camil-tipo-1-12658-13743/p |
| Arroz Branco Namorado Tipo 1 5kg | R$ 22,49 | R$ 21,99 a partir de 6 unid. (-2%) | /arroz-branco-namorado-tipo-1-5619-14443/p |
| Arroz Prato Fino Agulhinha Tipo 1 5kg | R$ 26,49 | — | /arroz-prato-fino-agulhinha-tipo-1-1105-14662/p |

Todos disponíveis.

## 5. Requisições de rede (API / GraphQL)

**Ao aplicar o CEP:**
- `GET https://bff-frontend-api.cloud.carrefour.com.br/api/v1/busca/cep/17511391` → `{"cep":"17511391","address":"Rua Abel Ferreira de Carvalho","state":"SP","district":"Palmital","city":"Marília",...}`
- `GET https://www.atacadao.com.br/api/checkout/pub/regions?postalCode=17511391&sc=1&country=BRA` → `[{"id":"v2.204F50363558023C62BD34905DEC53C2","sellers":[{"id":"atacadaobr630","name":"Marília","logo":""}]}]`
- `GET https://bff-frontend-api.cloud.carrefour.com.br/api/v1/store-info?accountName=atacadaobr630` → `[{"accountName":"atacadaobr630","storeName":"Loja - Marília","city":"Marília","uf":"SP","postalCode":"17507-395",...}]`
- Depois de "Confirmar": `POST /api/checkout/pub/orderForms/simulation?sc=1`, `POST /api/telemetry/regionalization`, `GET /api/banners/atacadaobr630`.

**Ao carregar a busca:**
- `GET https://www.atacadao.com.br/_next/data/xTdZ6AfnMWM9BuX72kuzG/pt-BR/s.json?q=...&sort=score_desc&page=0`: dados Next da página, só CMS/SEO, sem produtos.
- `GET https://www.atacadao.com.br/api/graphql?operationName=ProductGalleryQuery&variables={"first":20,"after":"0","sort":"score_desc","term":"Banana+Nanica","selectedFacets":[{"key":"channel","value":"{"salesChannel":"1","seller":"atacadaobr630","regionId":"U1cjYXRhY2FkYW9icjYzMA=="}"},{"key":"locale","value":"pt-BR"}]}`: facetas e totalCount.
- **`GET https://www.atacadao.com.br/api/graphql?operationName=ProductsQuery&variables={"first":20,"after":"0","sort":"score_desc","term":"Banana+Nanica","selectedFacets":[{"key":"region-id","value":"U1cjYXRhY2FkYW9icjYzMA=="},{"key":"channel","value":"{"salesChannel":"1","seller":"atacadaobr630","regionId":"U1cjYXRhY2FkYW9icjYzMA=="}"},{"key":"locale","value":"pt-BR"}]}`**: **é esta que traz os produtos estruturados** para a região.
  - Trecho real: `{"id":"41985","slug":"banana-nanica-quilo-1643-41985","measurementUnit":"kg","unitMultiplier":0.15,"name":"Banana Nanica Quilo","offers":{"highPrice":4.99,"lowPrice":4.99,"offers":[{"price":4.99,"listPrice":4.99,"minQuantity":1,"unitPerBox":1000,"seller":{"identifier":"atacadaobr630"}}]}}`
  - Trecho real: `{"name":"Iogurte Elegê Patrulha Canina Uva 90g","measurementUnit":"un","unitMultiplier":1,"offers":{"highPrice":3.99,"lowPrice":3.59,"offers":[{"price":3.99,"minQuantity":1,...},{"price":3.59,"minQuantity":3,...}]}}`
  - A resposta da busca **não traz** `availability` nem `AvailableQuantity`.
- Também há `ProductsQuery` com `after:"20"` (pré-carrega a próxima página) e com `term:"sku.id:..."` (recomendação/patrocinado).
- Autocomplete: `GET /api/graphql?operationName=SearchSuggestionsQuery&variables={"term":"Banana+Nanica","selectedFacets":[{"key":"channel","value":"{...atacadaobr630...}"},...]}`.

Interpretação da API:
- preço unitário = a oferta com `minQuantity == 1`
- atacado = oferta com `minQuantity > 1`, e a quantidade mínima é esse `minQuantity`
- peso variável = `measurementUnit == "kg"` e `unitMultiplier < 1`; preço por kg = `price`; preço da fração = `price × unitMultiplier`

## 6. Gotchas / fragilidades
1. **Número obrigatório** na confirmação do endereço. Sem ele, "Confirmar" mostra "Informe o número do endereço para continuar." e o CEP não é aplicado.
2. **O modal tem etapas:** "Como deseja comprar?" → "Entrega em Casa" → CEP → confirmação com Número → "Confirmar".
3. **Sessão limpa não fica sem CEP.** O site aplica sozinho a loja padrão Vila Maria, CEP 02170-901 (seller atacadaobr60). É preciso conferir que a loja mudou para Marília.
4. **Há barras de regionalização duplicadas no DOM:** uma versão mobile (`lg:hidden`) e uma desktop (`hidden lg:flex`), e os ids `data-test-id` se repetem. Use `:visible` ou filtre por visibilidade. Abaixo de 1024px de largura aparece o layout mobile. O viewport inicial desta sessão tinha 913px.
5. **Hidratação em carregamento direto:** por um instante a barra mostra 02170-901, e a primeira `ProductsQuery` sai sem região (`SW#undefined`) e volta vazia. Espere o CEP 17511-391 na barra e cards com `data-seller="atacadaobr630"`.
6. **Atacado x unitário:** com atacado, `product-card-lowprice` é o preço de atacado e o unitário fica em `product-card-highprice` ("ou R$ X / cada").
7. **Peso variável:** `product-card-lowprice` é o preço da fração (ex.: R$ 0,75 por aprox. 150 g), e o R$/kg fica em um span acima. Na API, `price` é o preço por kg.
8. **Preços usam espaço não separável** (`R$ 0,75`). Normalize antes de converter para número.
9. **Link relativo** no `href`.
10. **O autocomplete** usa `buy-button`. Restrinja a extração a `[data-fs-product-listing-results]`.
11. **Paginação:** a primeira página é `page=0` e a segunda é `page=2`.
12. **`sort=price_asc`/`price_desc`** não deixam a lista estritamente ordenada pelo preço exibido.
13. **Facetas por URL** exigem o parâmetro `facets=`.
14. **CEP genérico 17500-000** é recusado ("Ainda não atendemos essa região") e mantém a loja anterior.
15. **Cloudflare:** o navegador passou sem desafio, mas `curl` recebeu 403.
16. **IDs dinâmicos do Headless UI** (`headlessui-dialog-panel-_r_e_`): use prefixo `[id^="headlessui-dialog-panel"]`.
17. **Indisponíveis:** nenhum card indisponível foi observado; aparentemente não aparecem na busca (não confirmado).

## 7. Resumo final em JSON

```json
{
  "id": "atacadao",
  "final_origin": "https://www.atacadao.com.br",
  "cep_steps": [
    {
      "step": 1,
      "action": "click",
      "selector": "button[data-test-id=\"regionalization-bar-zip-btn-desktop\"]:visible (desktop >=1024px) | button[data-test-id=\"regionalization-bar-zip-btn-mobile\"]:visible (<1024px) | ou o botao do tooltip com texto 'Informar Localização'",
      "text": "Informar Localização",
      "wait_for": "[id^=\"headlessui-dialog-panel\"] >> text=Como deseja comprar?"
    },
    {
      "step": 2,
      "action": "click",
      "selector": "[id^=\"headlessui-dialog-panel\"] button:has-text(\"Entrega em Casa\")",
      "text": "Entrega em Casa",
      "wait_for": "input#location-search"
    },
    {
      "step": 3,
      "action": "fill",
      "selector": "input#location-search",
      "text": "17511391 (digitado tecla a tecla; a máscara vira 17511-391 e avança sozinho)",
      "wait_for": "[id^=\"headlessui-dialog-panel\"] >> text=Confirme seu endereço"
    },
    {
      "step": 4,
      "action": "fill",
      "selector": "[id^=\"headlessui-dialog-panel\"] input[placeholder=\"Ex: 6157\"]",
      "text": "100 (Número é OBRIGATÓRIO)",
      "wait_for": ""
    },
    {
      "step": 5,
      "action": "click",
      "selector": "[id^=\"headlessui-dialog-panel\"] button:has-text(\"Confirmar\")",
      "text": "Confirmar",
      "wait_for": "[data-test-id=\"regionalization-bar-seller-delivery-by\"]:visible = 'Entregue pela Loja - Marília'"
    }
  ],
  "cep_confirmation_selector": "[data-test-id=\"regionalization-bar-desktop-cep\"]:visible + [data-test-id=\"regionalization-bar-seller-delivery-by\"]:visible; cookie regionalization; localStorage vtex:postalCode / seller",
  "cep_confirmation_example": "17511-391 / 'Entregue pela Loja - Marília para o CEP 17511-391'; cookie regionalization={\"salesChannel\":\"1\",\"postalCode\":\"17511-391\",\"seller\":\"atacadaobr630\"}; localStorage seller=atacadaobr630",
  "search_url_template": "https://www.atacadao.com.br/s?q={query}&sort=score_desc&page=0",
  "results_ready_selector": "[data-fs-product-listing-results] li[data-af-element=\"search-result\"] [data-testid=\"buy-button\"][data-seller=\"atacadaobr630\"]",
  "card_selectors": {
    "card": "[data-fs-product-listing-results] li[data-af-element=\"search-result\"]",
    "title": "a[data-testid=\"product-link\"]",
    "link": "a[data-testid=\"product-link\"] (href relativo, ex.: /banana-nanica-quilo-1643-41985/p)",
    "unit_price": "se existir [data-test-id=\"product-card-highprice\"]: o <p> do meio dele ('ou R$ X / cada'); senão p[data-test-id=\"product-card-lowprice\"] (em peso variável, lowprice = preço da fração de 1 un)",
    "wholesale_price": "p[data-test-id=\"product-card-lowprice\"] quando existir [data-test-id=\"product-card-highprice\"]; condição no texto 'A partir de N unid.'",
    "kg_price": "section[data-testid=\"store-product-card-content\"] span contendo '/kg'; fração em span contendo 'Aprox.'",
    "out_of_stock": null
  },
  "search_api_endpoint": "GET https://www.atacadao.com.br/api/graphql?operationName=ProductsQuery&variables={\"first\":20,\"after\":\"0\",\"sort\":\"score_desc\",\"term\":\"{query}\",\"selectedFacets\":[{\"key\":\"region-id\",\"value\":\"U1cjYXRhY2FkYW9icjYzMA==\"},{\"key\":\"channel\",\"value\":\"{\\\"salesChannel\\\":\\\"1\\\",\\\"seller\\\":\\\"atacadaobr630\\\",\\\"regionId\\\":\\\"U1cjYXRhY2FkYW9icjYzMA==\\\"}\"},{\"key\":\"locale\",\"value\":\"pt-BR\"}]}",
  "gotchas": [
    "O campo Número é obrigatório: sem ele aparece 'Informe o número do endereço para continuar.' e o CEP não é aplicado",
    "O modal tem etapas: 'Como deseja comprar?' -> 'Entrega em Casa' -> CEP -> confirmação com Número -> 'Confirmar'",
    "Sessão limpa recebe a loja padrão Vila Maria, CEP 02170-901 (seller atacadaobr60)",
    "Barras de regionalização duplicadas (mobile lg:hidden e desktop hidden lg:flex) com data-test-id repetido: use :visible",
    "Em carregamento direto, a barra mostra 02170-901 por um instante e a 1ª ProductsQuery sai sem região (SW#undefined) com totalCount 0",
    "Com atacado, product-card-lowprice é o preço de atacado; o unitário fica em product-card-highprice ('ou R$ X / cada')",
    "Peso variável: lowprice é o preço da fração (R$ 0,75, aprox. 150g) e o R$/kg fica em um span acima; na API price é por kg e unitMultiplier=0.15",
    "Preços usam espaço não separável (U+00A0) entre 'R$' e o valor",
    "href do produto é relativo",
    "O autocomplete também usa buy-button: restringir a [data-fs-product-listing-results]",
    "Paginação: page=0 (ou 1) é a primeira página, page=2 a segunda, page=3 a terceira",
    "sort=price_asc/price_desc mudam a ordem mas não ordenam estritamente pelo preço exibido",
    "Facetas por URL exigem facets=, ex.: &category-1=mercearia&facets=category-1; não há filtro de estoque",
    "CEP genérico 17500-000: [data-testid=\"unavailable-step\"] 'Ainda não atendemos essa região', e a loja anterior é mantida",
    "Cloudflare na frente: o navegador passou sem desafio, curl recebeu 403",
    "Nenhum card indisponível/esgotado foi observado nas buscas feitas"
  ]
}
```

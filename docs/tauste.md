# Tauste Supermercados: mapeamento técnico do fluxo de CEP e busca (24/12/2026)

Tudo abaixo foi observado no navegador real (MCP user-Playwright), em sessão anônima e sem login. Nada foi adicionado ao carrinho.

## 1. Redirecionamentos e versão do site
- **Plataforma:** Magento 2, com tema \`Webjump/theme-frontend-tauste\`. Os módulos vistos incluem \`Webjump_BranchRedirect\` (modal de CEP e loja), \`Tauste_LiveSearch\` (autocomplete via Adobe Live Search), \`Carbono_ProductCardQty\` e Amasty Labels. Os cookies \`mage-*\` e \`form_key\` confirmam o Magento.
- **URL final em sessão limpa:** \`https://tauste.com.br/\` **não redireciona**. Ela fica na raiz, mas já serve a loja Marília: \`window.BASE_URL = "https://tauste.com.br/marilia/"\`, e os links relativos são \`marilia/...\`.
- \`https://www.tauste.com.br/\` redireciona para \`https://tauste.com.br/marilia/\`.
- **Bloqueio:** nenhum Cloudflare, WAF, captcha ou geobloqueio apareceu.
- **Modal de CEP:** abre sozinho no primeiro carregamento limpo (\`aside.modal-popup._zip._show\`, z-index 1002, com \`.modals-overlay\` em 1001). O \`body\` ganha a classe \`_has-modal\`. O botão de fechar (\`button.action-close\`) e o rodapé "Ok" do modal estão com \`display:none\`, então **não dá para dispensar o modal sem informar um CEP válido ou escolher "Retire em uma loja"**.
- **Banner de cookies:** \`#notice-cookie-block\` (\`div.message.global.cookie[role=alertdialog]\`), fixo no rodapé (z-index 100), com o botão \`#btn-cookie-allow\` (texto **"Entendi e Fechar"**). Ele **não bloqueia** o modal de CEP nem os cliques do fluxo: o elemento no ponto do input de CEP é o próprio \`#zipcode\`. Ele continua visível mesmo depois do CEP aplicado, porque não foi fechado. Ele aparece junto com o modal, mas fica por baixo.
- **Aviso fixo:** \`.alerta-entrega\` mostra "Atenção: Entrega express indisponível!" em todas as páginas.

## 2. Passo a passo do CEP
1. Abrir \`https://tauste.com.br/\`. Esperar \`aside.modal-popup._zip._show #zipcode\`.
2. "Receba em casa" já vem marcado (\`input#athome[name=choice-receive]\`, \`checked\`). Não precisa de clique.
3. Digitar no campo \`#zipcode\` (\`input[type=tel][name=zipcode][placeholder="Informe seu CEP"][maxlength=9]\`). Com "17511-391" o valor ficou \`17511-391\`, e com "17500000" o valor ficou vazio porque o campo não estava visível. **Não há máscara que insira o hífen**, e o hífen é aceito.
4. Clicar em \`#form-validate-zipcode button[type=submit]\`, cujo texto é **"Continuar"**.
5. Esperar o modal sumir (\`aside.modal-popup._zip\` sem \`_show\`) e o cabeçalho \`#zipcode-header #has-zip\` mostrar o CEP.

Não existe etapa intermediária: não pede número, loja nem confirmação extra. A alternativa "Retire em uma loja" (\`label[for=instore]\`) abre o select \`#stores-city\` com as cidades Bauru, Campinas, Jundiaí, Marília, São José dos Campos, Sorocaba e Taubaté. Ela não foi usada.

**Rede do CEP:**
- Ao carregar, a página faz \`POST https://tauste.com.br/marilia//branchredirect/check\` com o corpo \`current_url=...\`. Em sessão limpa a resposta foi \`{"code":null,"hasZipcode":false,"zipcode":null,"redirect":null,"message":"Desculpe, ainda não entregamos no CEP informado"}\`.
- Ao clicar em Continuar, a página faz \`POST https://tauste.com.br/marilia//branchredirect/set\` (multipart com \`form_key\`, \`zipcode=17511-391\` e \`current_url\`). A resposta foi \`{"code":"marilia","hasZipcode":true,"zipcode":"17511391","redirect":"https://tauste.com.br/marilia/","message":null}\`. A URL continuou \`https://tauste.com.br/\`, sem seguir o redirect.

**Prova de que o CEP foi aplicado:**
- DOM: \`#zipcode-header #has-zip\` com o HTML \`<strong>Entregar no CEP</strong> <span> 17511-391</span>\`, ou seja, o texto "Entregar no CEP 17511-391". O wrapper ganha a classe \`active\` (\`#zipcode-header.active\`). Sem CEP, \`#has-zip\` fica vazio e o cabeçalho mostra só "alterar".
- Cookies (domínio \`tauste.com.br\`, path \`/\`): \`zipcode=17511391\`, \`isDelivery=true\` e \`branchRedirect=false\`.
- localStorage: \`mage-cache-storage\` tem a seção \`"location":{"data_id":...,"zipcode":"17511391"}\`.

**Persistência:** o CEP continua ativo ao navegar direto para \`/marilia/catalogsearch/result/?q=...\` e também para \`/catalogsearch/result/?q=...\` sem o prefixo. O cabeçalho mostrou "Entregar no CEP 17511-391" e o cookie \`zipcode=17511391\` continuou lá.

**CEP genérico 17500-000 (sessão limpa):**
- O modal continua aberto e mostra o erro \`.error-message .error-message-text\` com o texto **"Desculpe, ainda não entregamos no CEP informado"**.
- A resposta de \`branchredirect/set\` foi \`{"code":null,"hasZipcode":false,"zipcode":null,"redirect":null,"message":"Desculpe, ainda não entregamos no CEP informado"}\`.
- Nenhum cookie de CEP é gravado, e o cabeçalho fica sem CEP.
- Navegando direto para a busca, a grade carrega mesmo assim (Banana Nanica 1000g, R$ 2,75, na loja padrão Marília), mas o modal de CEP volta a cobrir a página.
- Se o 17500-000 for digitado via "alterar" quando já existe um CEP válido, o CEP anterior **continua ativo** (17511-391).

**Gotcha de sessão:** \`browser_close\` **não** limpou os cookies. Depois de fechar e reabrir, o \`zipcode=17511391\` continuava lá e o modal não apareceu. Foi preciso apagar \`zipcode\`, \`isDelivery\` e \`branchRedirect\` via \`cookieStore\` e limpar o localStorage e o sessionStorage para voltar à sessão limpa. O cookie \`zipcode\` expira em cerca de 7 dias.

## 3. Rota de busca e carregamento da grade
- **Template:** \`https://tauste.com.br/marilia/catalogsearch/result/?q={query}\`, com espaços como \`+\`. O formulário \`#search_mini_form\` tem action \`https://tauste.com.br/marilia/catalogsearch/result/\`, e o campo é \`#search[name=q]\`. A versão sem \`/marilia/\` também funciona com o CEP ativo.
- **Renderização:** a grade vem **renderizada no servidor** (HTML completo). Não há chamada XHR ou GraphQL que traga os produtos da página de resultados.
- **Pronto para extrair:** \`.products-grid ol.product-items > li.product-item\` presente, ou \`#toolbar-amount\`. Quando não há resultados, aparece \`div.message.notice\` com o texto "A sua pesquisa não retornou resultados." (testado com \`xyzqwabc123\`).
- **Contagem (\`#toolbar-amount\`):** "1 artigo" (Banana Nanica), "9 itens" (Leite integral 1L) e "23 itens" (Arroz 5kg).
- **Paginação:** 50 itens por página (o \`#limiter\` só tem a opção 50). Os links são \`/marilia/catalogsearch/result/index/?p=2&q={query}\`. Testado com "Banana": 109 itens em 3 páginas (1-50, 51-100, 101-109).
- **Ordenação:** \`&product_list_order=price&product_list_dir=asc\`. Testado com Arroz 5kg: o primeiro resultado foi Dona Milú R$ 19,45, seguido de Serra Azul R$ 19,47 e Riviera R$ 19,49. As opções do \`#sorter\` são name, price e relevance.
- **Filtros:** faixa de preço por URL (\`/marilia/catalogsearch/result/index/?price=10-20&q=...\`) e categoria (\`?cat=46&q=...\`). **Não há filtro "em estoque"**.
- **Atenção:** \`/marilia/departamentos.html?q=...\` **ignora o q** e lista o catálogo inteiro (19110 itens).

## 4. Anatomia do card
- **Card:** \`.products-grid ol.product-items > li.product-item\`. Na busca só existe uma grade \`ol.product-items\`, então não há carrossel misturado. O autocomplete fica em \`.livesearch.popover-container\` e usa \`div.product-result\`, sem \`<a href>\`.

**Card normal (Leite Parmalat):**
\`\`\`html
<li class="item product product-item">
  <div class="product-item-info" id="product-item-info_XXXX" data-container="product-grid">
    <a href="https://tauste.com.br/marilia/....html" class="product photo product-item-photo">…img… selos Amasty…</a>
    <div class="product details product-item-details"><strong class="product name product-item-brand"><a class="product-item-link">Parmalat</a></strong></div>
    <div class="product details product-item-details">
      <strong class="product name product-item-name"><a class="product-item-link" href="https://tauste.com.br/marilia/leite-parmalat-integral-tetra-pack-1000ml.html">Leite Longa Vida Parmalat Integral Tetra Pack 1000ml</a></strong>
      <div class="price-box price-final_price" data-role="priceBox" data-product-id="…">
        <span class="price-container price-final_price tax weee">
          <span id="product-price-…" data-price-amount="5.27" data-price-type="finalPrice" class="price-wrapper"><span class="price">R$&nbsp;5,27</span></span>
        </span>
      </div>
      <div class="net-content-unit-price">…</div>
      … <button type="button" class="action tocart primary" title="Adicionar">Adicionar</button> …
    </div>
  </div>
</li>
\`\`\`

**Banana Nanica (peso):** o título é "Banana Nanica 1000g", o preço é \`data-price-amount="2.75"\` ("R$ 2,75") e abaixo vem \`<div class="net-content-unit-price"> R$&nbsp;0,28/100g</div>\`. Há um selo de imagem "Selo_Ofertas". **Não há** badge "Peso variável", fração de 150g nem seletor de peso. A página do produto mostra o mesmo preço de R$ 2,75, sem informação de peso, e \`.stock.available\` com o texto "Em estoque". Na prática, a banana é vendida por kg, e o "1000g" do título indica isso.

**Promoção ou Clube (visto na busca "tender"):** "Mini Tender Sadia Bolinha sem Osso 1200g" tem o price-box assim:
\`\`\`html
<span class="old-price"> … <span class="price-label">De:</span> <span data-price-amount="80.97" data-price-type="oldPrice"><span class="price">R$&nbsp;80,97</span></span></span>
<span class="special-price"> … <span class="price-label">Por:</span> <span data-price-amount="71.88" data-price-type="finalPrice"><span class="price">R$&nbsp;71,88</span></span></span>
\`\`\`
O card também traz o selo de imagem \`/media/amasty/amlabel/Clube-253x115px.png\` e o selo de texto "Limite 5 un". Não há texto "clube" no DOM, só a imagem. Não dá para saber pelo card se o preço "Por" exige ser do clube. Na página do produto aparecem os mesmos R$ 80,97 e R$ 71,88.

**Seletores dentro do card:**
- a) Título: \`strong.product-item-name a.product-item-link\`. Cuidado: a marca também usa \`a.product-item-link\`, dentro de \`strong.product-item-brand\`.
- b) Link: o mesmo \`strong.product-item-name a.product-item-link\`, com href **absoluto** (ex.: \`https://tauste.com.br/marilia/banana-nanica-1000g.html\`).
- c) Preço unitário: \`.price-box [data-price-type="finalPrice"]\`, que vale tanto para preço normal quanto promocional. Ler \`.old-price\` como preço é um erro. O atributo \`data-price-amount\` já vem numérico ("2.75").
- d) Atacado: **null**. O rodapé diz "Não vendemos no atacado." Nenhum card mostrou preço por quantidade. Existe só o selo "Limite N un", que é limite máximo.
- e) Preço por unidade de medida: \`.net-content-unit-price\`, no formato "R$ 0,28/100g" ou "R$ 0,53/100ml", ou seja, **por 100g ou 100ml, não por kg**. Pode vir vazio (\`.net-content-unit-price--empty\`, como no Parmalat) ou com a classe \`--special\`. Para obter o R$/kg, multiplique por 10: 0,28 × 10 = R$ 2,80/kg, contra R$ 2,75 no preço, uma diferença de arredondamento.
- f) Indisponível: **nenhum exemplo encontrado**. Todos os cards das buscas feitas (Banana Nanica, Leite, Arroz, Banana nas 3 páginas, tender, panetone, cerveja e fralda) tinham \`button.tocart\` "Adicionar", e nenhum mostrou "esgotado". O autocomplete do Live Search filtra \`inStock = 1\`, o que sugere que produtos sem estoque não aparecem. Isso não foi confirmado. Na prática, considere disponível o card que tem \`button.tocart\`. A página do produto mostra \`.stock.available\` ou, presumivelmente, \`.stock.unavailable\`.

**Exemplos extraídos (CEP 17511-391):**

| Busca | Título | Preço | /100g ou /100ml | href |
|---|---|---|---|---|
| Banana Nanica (1 resultado) | Banana Nanica 1000g | R$ 2,75 | R$ 0,28/100g | https://tauste.com.br/marilia/banana-nanica-1000g.html |
| Leite integral 1L | Leite Longa Vida Jussara Max Integral Frasco 1000ml | R$ 4,98 | R$ 0,50/100ml | https://tauste.com.br/marilia/leite-longa-vida-jussara-max-integral-frasco-1000ml.html |
| Leite integral 1L | Leite Longa Vida Parmalat Integral Tetra Pack 1000ml | R$ 5,27 | (vazio) | https://tauste.com.br/marilia/leite-parmalat-integral-tetra-pack-1000ml.html |
| Leite integral 1L | Leite Longa Vida Piracanjuba Integral Tetra Pack 1000ml | R$ 5,39 | R$ 0,54/100ml | https://tauste.com.br/marilia/leite-longa-vida-piracanjuba-integral-tetra-pack-1000ml.html |
| Leite integral 1L | Leite Longa Vida Ninho Integral Tetra Pack 1000ml | R$ 6,55 | R$ 0,66/100ml | https://tauste.com.br/marilia/leite-longa-vida-ninho-integral-tetra-pack-1000ml.html |
| Arroz 5kg | Arroz Dona Milú Tipo 1 Pacote 5000g | R$ 19,45 | R$ 0,39/100g | https://tauste.com.br/marilia/173512-arroz-dona-milu-tipo-1-pacote-5000g.html |
| Arroz 5kg | Arroz Serra Azul Tipo 1 Pacote 5000g | R$ 19,47 | R$ 0,39/100g | https://tauste.com.br/marilia/arroz-serra-azul-tipo-1-pacote-5000g.html |
| Arroz 5kg | Arroz Valle Branco Tipo 1 Pacote 5000g | R$ 26,75 | R$ 0,54/100g | https://tauste.com.br/marilia/arroz-valle-branco-tipo-1-pacote-5000g.html |

A busca "Leite integral 1L" também trouxe versões zero lactose (Jussara R$ 5,35, Italac R$ 5,89, Piracanjuba R$ 7,46, Ninho R$ 7,68) e o pasteurizado Hércules (R$ 6,08). Todos os itens estavam disponíveis, com botão "Adicionar". Nenhum tinha preço de atacado.

## 5. Requisições de rede
- A página de resultados **não** consulta API de produtos. Ela só faz chamadas auxiliares: \`page_cache/block/render\`, \`banner/ajax/load\`, \`branchredirect/check\` e \`customer/section/load?sections=cart\`.
- O **autocomplete** (Live Search) usa \`POST https://commerce.adobe.io/search/graphql\`, com os headers \`Magento-Environment-Id: 223bc94d-7a29-4095-b489-9d3572a1cfb8\`, \`Magento-Website-Code: marilia_website\`, \`Magento-Store-Code: marilia_store\`, \`Magento-Store-View-Code: marilia\` e \`X-Api-Key: search_gql\`, e \`content-type: application/x-www-form-urlencoded\`.
- Query enviada: \`productSearch(phrase: $phrase, filter: {eq: "1", attribute: "inStock"})\`. A resposta traz \`items[].product.{sku,name,price_range.minimum_price.final_price.value,canonical_url}\`, e o \`canonical_url\` vem como \`//tauste.com.br/marilia/...\`.
- Limitações: o autocomplete é parcial, não traz preço por 100g e não foi verificado se respeita o CEP ou a loja além dos headers de store. Para a coleta, o recomendado é o HTML da página de resultados.

## 6. Gotchas
1. \`browser_close\` não limpa cookies. É preciso apagar \`zipcode\`, \`isDelivery\` e \`branchRedirect\` (domínio tauste.com.br).
2. O modal de CEP é obrigatório e não pode ser fechado. Sem CEP válido ele reaparece em cada página, inclusive na busca por URL direta.
3. O 17500-000 é recusado com "Desculpe, ainda não entregamos no CEP informado". Se já havia um CEP válido, ele continua ativo. Sempre valide \`#has-zip\` e o cookie \`zipcode\`.
4. Ao reabrir o modal por "alterar", o campo pode manter o valor anterior. Limpe o campo antes de digitar.
5. A raiz \`https://tauste.com.br/\` não redireciona, mas serve Marília. \`www\` redireciona para \`/marilia/\`.
6. \`strong.product-item-brand a.product-item-link\` é a marca, não o título.
7. Em promoção, use \`[data-price-type="finalPrice"]\`, porque \`.old-price\` é o preço "De".
8. O preço de referência vem por 100g ou 100ml e às vezes está vazio. Não existe R$/kg explícito nem fração de peso variável.
9. Existe selo de imagem "Clube" sem texto. Não há atacado.
10. Não há indicador de esgotado nos cards observados. Os produtos sem estoque parecem ficar fora da listagem.
11. \`departamentos.html?q=\` ignora a busca.
12. A paginação usa \`/catalogsearch/result/index/?p=N&q=\`, com no máximo 50 por página.
13. O banner de cookies fica no rodapé e não bloqueia o fluxo.
14. O \`&nbsp;\` aparece entre "R$" e o valor. Normalize antes de fazer o parse.

## 7. JSON
\`\`\`json
{
  "id": "tauste",
  "final_origin": "https://tauste.com.br/ (sem redirect; serve a loja Marília, BASE_URL https://tauste.com.br/marilia/; www.tauste.com.br redireciona para /marilia/)",
  "cep_steps": [
    { "step": 1, "action": "navigate", "selector": "https://tauste.com.br/", "text": "", "wait_for": "aside.modal-popup._zip._show #zipcode" },
    { "step": 2, "action": "fill", "selector": "#zipcode", "text": "17511-391", "wait_for": "#zipcode com valor 17511-391" },
    { "step": 3, "action": "click", "selector": "#form-validate-zipcode button[type=submit]", "text": "Continuar", "wait_for": "resposta POST /marilia//branchredirect/set e aside.modal-popup._zip sem _show" },
    { "step": 4, "action": "assert", "selector": "#zipcode-header #has-zip", "text": "Entregar no CEP 17511-391", "wait_for": "cookie zipcode=17511391" }
  ],
  "cep_confirmation_selector": "#zipcode-header #has-zip",
  "cep_confirmation_example": "Entregar no CEP 17511-391 (cookie zipcode=17511391; localStorage mage-cache-storage.location.zipcode=\"17511391\")",
  "search_url_template": "https://tauste.com.br/marilia/catalogsearch/result/?q={query}  (paginação: /marilia/catalogsearch/result/index/?p={n}&q={query}; ordenação: &product_list_order=price&product_list_dir=asc)",
  "results_ready_selector": ".products-grid ol.product-items > li.product-item (ou div.message.notice = 'A sua pesquisa não retornou resultados.')",
  "card_selectors": {
    "card": ".products-grid ol.product-items > li.product-item",
    "title": "strong.product-item-name a.product-item-link",
    "link": "strong.product-item-name a.product-item-link (href absoluto)",
    "unit_price": ".price-box [data-price-type=\"finalPrice\"] (atributo data-price-amount)",
    "wholesale_price": null,
    "kg_price": ".net-content-unit-price (valor por 100g/100ml, ex. 'R$ 0,28/100g'; pode estar vazio)",
    "out_of_stock": null
  },
  "search_api_endpoint": null,
  "gotchas": [
    "browser_close não limpa cookies; apagar zipcode/isDelivery/branchRedirect",
    "Modal de CEP obrigatório e sem botão de fechar; reaparece sem CEP válido",
    "17500-000 recusado: 'Desculpe, ainda não entregamos no CEP informado'; CEP anterior permanece se existia",
    "Raiz não redireciona para /marilia/, mas serve Marília",
    "Marca usa a.product-item-link dentro de strong.product-item-brand",
    "Promoção: usar [data-price-type=finalPrice]; selo de imagem Clube sem texto",
    "Sem atacado ('Não vendemos no atacado')",
    "Preço de referência por 100g/100ml; sem badge de peso variável",
    "Nenhum card esgotado observado; Live Search filtra inStock=1",
    "departamentos.html?q= ignora a busca",
    "&nbsp; entre R$ e valor"
  ]
}
\`\`\`

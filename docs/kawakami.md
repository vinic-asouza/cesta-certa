# Mapeamento técnico — Kawakami (`https://www.kawakami.com.br/`)

Data do mapeamento: 24/12/2026 (horário de Brasília). Navegação real no browser (Playwright MCP), em **contexto isolado novo** com `context.cookies()` = `[]` antes do primeiro `goto`; o teste do CEP genérico `17500-000` em sessão limpa foi feito em um **segundo contexto isolado**. Sem login, sem itens no carrinho.

---

## 1. Redirecionamentos e versão do site

- **URL final em sessão limpa:** `https://www.kawakami.com.br/` (HTTP 200). O domínio sem `www` (`https://kawakami.com.br/`) responde **301 → `https://www.kawakami.com.br/`**. Não há redirecionamento para outro domínio de e-commerce: o próprio domínio já é a loja online ("Kawakami Delivery").
- **Plataforma:** **VIPCommerce** (SPA Angular; componentes `vip-*`, classes `vip-*`, atributos `data-cy`). APIs em `https://services.vipcommerce.com.br/api-admin/v1/...` (org `100`, filial `1`, centro de distribuição `1`). O cookie `vip-token` é um JWT emitido por `vipcommerce` (token anônimo da loja, não de cliente).
- **Sem desafio/captcha no browser** (HTTP 200). Porém, fora do browser, `curl` recebe **403 Forbidden** tanto na home (`server: awselb/2.0`) quanto na API (`server: nginx`).
- **Estado padrão antes do CEP:** cabeçalho mostra **"Retirar na loja: Avenida João Ramalho, 2270"**; `localStorage`: `solicitouCep="false"`, `formaEntregaSelecionada="2"` (retirada), `cdSelecionado="1"`.
- **Modal de CEP:** abre sozinho no carregamento limpo: `.vip-modal.show` dentro de `#component-injector-target`, conteúdo `vip-solicitar-cep`, título **"Qual o seu CEP?"**. **Não tem botão de fechar** (o `.vip-modal-button` vem vazio) — é obrigatório informar um CEP.
- **Banner de cookies (LGPD):** `vip-cookies div.lgpd--cookie.lgpd--cookie__opened` (`position: fixed`, rodapé, `z-index: 1000`). Botão: `vip-cookies .lgpd--cookie button`, texto exato **"continuar e fechar"** (`aria-label="Botão"`, genérico). Aparece junto com o modal de CEP e **não bloqueia** o fluxo: o modal de CEP tem `z-index: 999999999`, e `elementFromPoint` no centro do `#cep` retornou o próprio input. O banner continuou aberto durante toda a sessão (não foi necessário fechá-lo).

## 2. Passo a passo exato do CEP (`17511-391`)

1. Navegar para `https://www.kawakami.com.br/` e aguardar `.vip-modal.show #cep`.
2. Clicar em `#cep` (`input#cep[type=tel][formcontrolname=cep][data-cy="solicitar-cep-input"]`, dentro de `vip-field[label="Digite seu CEP*"]`) e digitar `17511391` tecla a tecla. A máscara formata para `17511-391`.
3. Clicar em `vip-button[data-cy="solicitar-cep-validar"] button` — texto exato **"Verificar Disponibilidade"**.
4. Aguardar a resposta e o cabeçalho mudar. Em seguida abre um **segundo modal**, "Como deseja receber a sua compra:" (`vip-endereco-entrega-retirada`), com "Receber em Casa" já ativo (`[data-cy="vip-first-option"][aria-checked="true"]`) e o endereço selecionado **"- Marília / São Paulo / 17511391"**.
5. Fechar esse segundo modal: `.vip-modal.show button[aria-label="Fechar modal"]` (`[data-cy="close-modal-button"] button`). **Se não fechar, ele intercepta cliques** (ex.: no campo de busca e no botão do cabeçalho).

**Etapas intermediárias:** não pede número, nem escolha de loja, nem confirmação extra. A entrega ("Receber em Casa") é aplicada automaticamente quando o CEP é atendido.

**Rede ao aplicar o CEP:**
- `GET https://services.vipcommerce.com.br/api-admin/v1/org/100/filial/1/loja/consultar/cep/17511391` → `{"success":true,"data":{"endereco":{"cidade":"Marília","uf":"São Paulo","sigla":"SP","cep":"17511-391"},"cepAtendido":true,"apenasRetirada":false}}`
- `GET .../loja/centros_distribuicoes/retiradas?cep=17511391`
- `GET .../loja/centros_distribuicoes/cep/17511391/entrega` → `[{"nome":"Loja Marilia","nome_site":"Marilia Zona Sul",...,"id":1}]`

**Prova de que o CEP foi aplicado:**
- **Mais forte (contém o CEP):** abrir o modal/dropdown de entrega e ler o endereço **"- Marília / São Paulo / 17511391"**. Após validar o CEP ele aparece no modal `vip-endereco-entrega-retirada` (`vip-selectable-card[data-cy="enderecos-entrega"]`); depois, clicando em `button[aria-label="Entrega ou Retirada"]`, aparece no dropdown `vip-entrega-retirada.vip-dropdown-content` (na página de busca o texto visto foi "- Marília / São Paulo", sem os dígitos).
- **Cabeçalho:** `button[aria-label="Entrega ou Retirada"] .vip-entrega-retirada-wrapper` passa de "Retirar na loja: Avenida João Ramalho, 2270" para **"Entregar no endereço: - Marília / São Paulo"**; também aparece "Comprando na Loja: Loja Marilia". (O cabeçalho não mostra os dígitos do CEP.)
- **localStorage:** `solicitouCep="true"`, `formaEntregaSelecionada="1"` (entrega), `cdSelecionado="1"`, `enderecoSelecionado="1"`.
- **O CEP em si NÃO fica gravado** em cookie, `localStorage`, `sessionStorage` nem IndexedDB (verificado). Nenhum cookie guarda o CEP. Por isso `solicitouCep` sozinho não prova qual CEP foi usado — e ele também vira `"true"` quando o CEP é recusado (ver abaixo).

**Persistência ao navegar por URL direta para a busca: NÃO.** Qualquer carregamento completo (`page.goto` em `/busca?termo=...` ou `reload`) zera `solicitouCep` para `"false"` e **reabre o modal "Qual o seu CEP?"**, com o cabeçalho voltando para "Entregar no endereço: Avenida João Ramalho, 2270". A grade até carrega por trás do modal (CD 1 = Loja Marilia, a mesma loja), mas o CEP não está mais ativo. **Já a navegação SPA** (digitar em `#search-term` e pressionar Enter, ou clicar em um produto) **mantém** o CEP ativo (`solicitouCep="true"`, cabeçalho "Entregar no endereço: - Marília / São Paulo"). → Fazer as buscas pelo campo de busca, sem recarregar a página.

**CEP genérico `17500-000`:**
- **Sessão limpa (contexto isolado B):** `GET .../consultar/cep/17500000` → **HTTP 500** `{"success":false,"error":"Cep não encontrado"}`. O modal troca para `vip-cep-nao-atendido`: **"Ainda não atendemos no seu CEP — Nos informe seu e-mail para que possamos entrar em contato assim que a entrega estiver disponível na sua região"** com `input#email[data-cy="cep-nao-atendido-email"]` e botão **"Confirmar"** (`vip-button[data-cy="cep-nao-atendido-enviar"]`). **Não há botão de fechar**; `Escape` e clique no backdrop não fecham. `solicitouCep` vira `"true"` (mesmo recusado!), `formaEntregaSelecionada` continua `"2"`, cabeçalho "Retirar na loja: Avenida João Ramalho, 2270". Não enviei e-mail.
- **Com `17511-391` já ativo (contexto A):** cabeçalho → dropdown `vip-entrega-retirada` → `vip-button[data-cy="informar-cep"] button` ("Informar um CEP", `aria-label="Informar um CEP para entrega"`) → `#cep` → "Verificar Disponibilidade". Resultado: mesmo modal "Ainda não atendemos no seu CEP", sem fechar. O cabeçalho continuou "Entregar no endereço: - Marília / São Paulo" (o CEP anterior não foi substituído), mas o modal bloqueia a página. Um `reload` sai desse estado, porém volta ao modal inicial "Qual o seu CEP?" (`solicitouCep="false"`).

## 3. Rota de busca e carregamento da grade

- **Template:** `https://www.kawakami.com.br/busca?termo={query}` (ex.: `/busca?termo=Banana%20Nanica`, `/busca?termo=Leite%20integral%201L`, `/busca?termo=Arroz%205kg`). Campo de busca: `#search-term` (`input.search-input[placeholder="O que você precisa?"]`).
- **Pronto para extrair:** `.vip-products-wrapper vip-card-produto` (dentro de `vip-busca-container` → `vip-infinite-scroll`). Contagem total no texto **"N Produtos"** ao lado de "Ordenar por".
- **Sem resultados:** termo `xyzzyqwkjhg` → texto **"Não conseguimos encontrar nenhum produto"** e 0 cards.
- **Paginação:** **scroll infinito**, 20 itens por página (API `paginator.items_per_page: 20`). Para carregar mais, rolar o último card para a viewport (`scrollIntoViewIfNeeded` + `End`); a API é chamada com `page=2`, `page=3`... A URL da página não muda. Banana Nanica: 92 itens; Leite integral 1L: 794 (40 páginas); Arroz 5kg: 206 (11 páginas).
- **`&page=2` na URL direta:** a API é chamada com `page=2`, mas a grade renderizou **40 cards com a página 2 duplicada** (20 únicos, repetidos). Não usar.
- **Ordenação por menor preço:** pelo dropdown `#dropdown-ordenar` → `[data-cy="vip_ordering_option_2"]` ("Menor Preço"); API `orderby=produto.preco:asc`; a URL não muda. Resultado observado (Banana Nanica): R$ 1,70; R$ 2,49; R$ 2,90; R$ 3,16... **`&orderby=produto.preco:asc` na URL direta NÃO foi aplicado** (rótulo ficou "Padrão" e a ordem foi a padrão; houve uma chamada com `orderby` e outra sem).
- **Filtro "em estoque":** não existe. Só há o toggle **"Exibir apenas produtos em Oferta"` (`vip-toggle`, API `em_oferta=true`), que também não altera a URL.
- **Autocomplete:** `#dropdown-busca-rapida` usa `vip-item-product` (não `vip-card-produto`); endpoint `.../buscas/produtos/termo/{termo}/rapida?session=...`.

## 4. Anatomia do card de produto (DOM)

**Container da grade principal:** `.vip-products-wrapper vip-card-produto` (atributo `data-cy="vip_produto_card_{idInterno}"`, classe `vertical`).

### Card normal (leite)
```html
<vip-card-produto data-cy="vip_produto_card_..." class="vertical">
  <article><div class="vip-card-produto ...">
    <a title="Leite L.vida Lider 1lt Integral" href="/produto/2/leite-lvida-lider-1lt-integral">...imagem...</a>
    <vip-spin>...</vip-spin>
    <a data-cy="vip-card-produto-descricao" title="..." href="/produto/2/leite-lvida-lider-1lt-integral">
      <span data-cy="produto-descricao" class="vip-card-produto-descricao ..." id="label-..."> Leite L.vida Lider 1lt Integral </span></a>
    <vip-produto-preco>
      <vip-produto-preco-valor><div role="text" aria-label="R$&nbsp;6,21 por unidade">
        <span data-cy="preco" class="medio font-bold"> R$&nbsp;6,21 </span><span data-cy="unidade" class="medio"> /un </span>
      </div></vip-produto-preco-valor>
    </vip-produto-preco>
  </div></article>
</vip-card-produto>
```

### Card peso variável / kg com oferta Clube (Banana Nanica)
```html
<vip-tag class="desktop"><div class="vip-tag-wrapper ... oferta-laranja vip-tag"><div class="vip-tag-text"> Clube Amigo </div></div></vip-tag>
<a data-cy="vip-card-produto-descricao" href="/produto/40/banana-nanica-aprox-1kg">
  <span data-cy="produto-descricao"> Banana Nanica (aprox. 1kg) </span></a>
<vip-produto-preco>
  <vip-produto-preco-unidade><div data-cy="preco-unidade" aria-label="R$&nbsp;2,49 por quilo"><span> R$&nbsp;2,49/kg </span></div></vip-produto-preco-unidade>
  <vip-produto-preco-valor><div role="text" aria-label="R$&nbsp;2,49 por quilo">
    <span data-cy="preco"> R$&nbsp;2,49 </span><span data-cy="unidade"> /kg </span></div></vip-produto-preco-valor>
  <vip-produto-preco-oferta-tag>
    <div data-cy="tag-oferta" class="vip-oferta-tag ..."> 16% OFF </div>
    <div aria-label="Preço anterior: R$&nbsp;2,97"><span data-cy="preco-antigo" class="line-through ..."> R$&nbsp;2,97 </span></div>
  </vip-produto-preco-oferta-tag>
</vip-produto-preco>
```

### Card peso variável com fração diferente de 1 kg (Repolho Roxo, apareceu na busca "Arroz 5kg")
```html
<vip-produto-preco-unidade><div data-cy="preco-unidade" aria-label="R$&nbsp;6,13 por quilo"><span> R$&nbsp;6,13/kg </span></div></vip-produto-preco-unidade>
<vip-produto-preco-valor><div role="text" aria-label="R$&nbsp;9,20 por 1.5 quilos">
  <span data-cy="preco"> R$&nbsp;9,20 </span><span data-cy="unidade"> /1,5kg </span></div></vip-produto-preco-valor>
```
Na PDP apareceram também "Ameixa Com Caroço (aprox. 200gr)" → `R$ 54,90/kg` e `R$ 10,98 /200g`, e "Manga Palmer (aprox. 700g)" → `R$ 5,56/kg` e `R$ 3,89 /700g`.

### Card indisponível
```html
<vip-card-produto data-cy="vip_produto_card_97627" class="vertical">
  <a title="Bolinho Bauducco Cereale Muffin Banana 35G" href="/produto/9944/bolinho-bauducco-cereale-muffin-banana-35g">
    <span class="vip-card-produto-indisponivel-descricao ... vip-color-error-main" data-cy="card_produto_msg_indisponivel_desktop_97627"> Produto indisponível </span>
    <span data-cy="produto-descricao" id="label-97627"> Bolinho Bauducco Cereale Muffin Banana 35G </span></a>
  <vip-button data-cy="card_produto_btn_indisponivel_97627"><button aria-label="Avise-me quando chegar"> Avise-me quando chegar </button></vip-button>
</vip-card-produto>
```
O card indisponível **não mostra preço**, não tem `vip-spin` e não tem `a[data-cy="vip-card-produto-descricao"]` (o link fica num `<a>` sem esse `data-cy`). Na busca "Banana Nanica" com todos os itens carregados: 59 de 92 indisponíveis, todos no fim da lista (a partir do índice 33, com ordenação por menor preço).

### Seletores dentro do card
| Campo | Seletor | Observação / exemplo |
|---|---|---|
| a) Título | `[data-cy="produto-descricao"]` | "Banana Nanica (aprox. 1kg)" |
| b) Link | `a[href*="/produto/"]` | **relativo**, ex.: `/produto/40/banana-nanica-aprox-1kg` → absoluto `https://www.kawakami.com.br/produto/40/banana-nanica-aprox-1kg` |
| c) Preço unitário (1 un / 1 fração) | `[data-cy="preco"]` (+ `[data-cy="unidade"]` para saber `/un`, `/kg`, `/1,5kg`...) | Em oferta, `[data-cy="preco"]` já é o preço promocional vigente e `[data-cy="preco-antigo"]` é o anterior |
| d) Atacado / clube | `vip-tag .vip-tag-text` (rótulo) + `[data-cy="preco-antigo"]` | Não há preço de atacado/"a partir de N unid." observado. Tags vistas: "Clube Amigo", "Oferta da Semana", "Exclusiva do App e Site". O preço com selo **já é o preço exibido para visitante anônimo** (Banana: R$ 2,49, antes R$ 2,97). Config da filial (`vip-filial`) tem `tag_atacarejo: "50% na 2ª Un."`, `tag_leve_e_pague`, mas nenhum card com essas condições apareceu nas buscas feitas |
| e) Preço por kg / peso variável | `[data-cy="preco-unidade"]` ("R$ X/kg"); fração em `[data-cy="unidade"]` e em "(aprox. ...)" no título | Banana: `/kg` = preço (aprox. 1kg). Repolho: `R$ 9,20 /1,5kg`, `R$ 6,13/kg` |
| f) Indisponível | `[data-cy^="card_produto_msg_indisponivel"]` ou `.vip-card-produto-indisponivel-descricao` | "Produto indisponível" + "Avise-me quando chegar" |

Obs.: preços usam espaço não separável (`R$&nbsp;2,49`).

### Exemplos reais extraídos (CEP 17511-391 ativo, navegação SPA)

**"Banana Nanica"** (92 produtos)
| Título | Preço unitário | Oferta/clube | R$/kg | Estoque | href |
|---|---|---|---|---|---|
| Banana Nanica (aprox. 1kg) | R$ 2,49 /kg | Clube Amigo, 16% OFF, antes R$ 2,97 | R$ 2,49/kg | disponível | `/produto/40/banana-nanica-aprox-1kg` |
| Banana Prata (aprox. 1kg) | R$ 10,80 /kg | — | R$ 10,80/kg | disponível | `/produto/578/banana-prata-aprox-1kg` |
| Banana Maçã (aprox. 1kg) | R$ 16,19 /kg | — | R$ 16,19/kg | disponível | `/produto/579/banana-maca-aprox-1kg` |

**"Leite integral 1L"** (794 produtos — busca ampla, traz leite em pó, condensado etc.)
| Título | Preço unitário | Oferta | Estoque | href |
|---|---|---|---|---|
| Leite L.vida Lider 1lt Integral | R$ 6,21 /un | — | disponível | `/produto/2/leite-lvida-lider-1lt-integral` |
| Leite L.vida Hercules 1lt Integral | R$ 5,66 /un | — | disponível | `/produto/1070/leite-lvida-hercules-1lt-integral` |
| Leite Uht Piracanjuba 1lt Integral | R$ 6,09 /un | — | disponível | `/produto/4258/leite-uht-piracanjuba-1lt-integral` |
| Leite L.vida Terra Viva 1lt Integral | R$ 5,37 /un | — | disponível | `/produto/12827/leite-lvida-terra-viva-1lt-integral` |

**"Arroz 5kg"** (206 produtos)
| Título | Preço unitário | Oferta | Estoque | href |
|---|---|---|---|---|
| Arroz Tipo 1 Pateko 5kg Parboilizado | R$ 25,19 /un | — | disponível | `/produto/1878/arroz-tipo-1-pateko-5kg-parboilizado` |
| Arroz Ag. Pateko T.1 5kg | R$ 26,66 /un | — | disponível | `/produto/1881/arroz-ag-pateko-t1-5kg` |
| Arroz Ag. Emporio Sao Joao 5kg | R$ 28,90 /un | Clube Amigo, 14% OFF, antes R$ 33,57 | disponível | `/produto/1883/arroz-ag-emporio-sao-joao-5kg` |
| Arroz Ag. Iracema T.1 5kg | R$ 23,90 /un | — | disponível | `/produto/1896/arroz-ag-iracema-t1-5kg` |
| Arroz Guin Grao Longo Camil 5kg (API) | R$ 45,24 | — | **indisponível** (`disponivel:false`) | `arroz-guin-grao-longo-camil-5kg` |

Os preços são visíveis **sem login**.

## 5. Requisições de rede (API)

- **Busca:** `GET https://services.vipcommerce.com.br/api-admin/v1/org/100/filial/1/centro_distribuicao/1/loja/buscas/produtos/termo/{termo}?page={n}&session={uuid}`
  - Parâmetros opcionais: `orderby=produto.preco:asc`, `em_oferta=true`.
  - Headers enviados pelo site: `authorization: Bearer <token anônimo da loja>`, `domainkey: kawakami.com.br`, `organizationid: 100`, `sessao-id: <id>`, `accept: application/json`.
  - Resposta: `{ success, data: { busca_id, produtos[], digitado, termo, filtros }, paginator: { page, items_per_page: 20, total_pages, total_items }, isRedirect }`.
  - Trecho real (Banana Nanica): `{"produto_id":40,"descricao":"Banana Nanica (aprox. 1kg)","disponivel":true,"preco":"2.97","link":"banana-nanica-aprox-1kg","em_oferta":true,"oferta":{"nome":"Clube Amigo","tag":"clube-amigo","preco_antigo":"2.97","preco_oferta":"2.49","quantidade_minima":1,...},"preco_original":2.97,"unidade_sigla":"KG","possui_unidade_diferente":true,"quantidade_unidade_diferente":1,...}`
  - Peso variável com fração: `{"descricao":"Repolho Roxo (aprox. 1,5kg)","preco":"9.20","preco_original":6.13,"unidade_sigla":"KG","quantidade_unidade_diferente":1.5}` → `preco` é o da fração; `preco_original` aqui é o valor por kg.
  - Indisponível: `{"descricao":"Arroz Guin Grao Longo Camil 5kg","preco":"45.24","disponivel":false}` (a API traz o preço mesmo indisponível).
  - O CD vai no caminho (`centro_distribuicao/1`), não o CEP.
- **Autocomplete:** `GET .../loja/buscas/produtos/termo/{termo}/rapida?session=...`; **filtros:** `GET .../loja/buscas/filtro/{busca_id}`.
- **PDP:** `GET .../centro_distribuicao/1/loja/produtos/{id}/detalhes`.
- **CEP:** `GET .../loja/consultar/cep/{cep}` (500 "Cep não encontrado" para 17500000).
- **curl fora do browser:** home, busca e API → **403**. A API exige o token/headers da sessão do browser; o caminho robusto é **interceptar as respostas** dessas chamadas no browser (ou usar `fetch` dentro da página), não chamar a API diretamente.

## 6. Gotchas / fragilidades

1. **Reload ou URL direta reseta o CEP**: `solicitouCep` volta a `"false"` e o modal "Qual o seu CEP?" reabre. Buscar sempre via SPA (`#search-term` + Enter).
2. Modal inicial de CEP é obrigatório e não tem botão de fechar.
3. Depois de validar o CEP abre o modal "Como deseja receber a sua compra"; é preciso fechá-lo em `.vip-modal.show button[aria-label="Fechar modal"]`, senão ele bloqueia cliques.
4. O CEP não é persistido em storage/cookie; a prova com os dígitos é o texto "- Marília / São Paulo / 17511391" no modal/dropdown de entrega. `solicitouCep="true"` também ocorre quando o CEP é recusado.
5. `17500-000`: modal "Ainda não atendemos no seu CEP" pedindo e-mail, sem fechar (nem Escape nem backdrop). Só um reload sai, voltando ao modal inicial.
6. `&page=2` na URL duplica a página 2 (40 cards, 20 únicos). `&orderby=...` na URL não é aplicado. Usar scroll infinito e o dropdown de ordenação.
7. Cards indisponíveis não têm preço nem `a[data-cy="vip-card-produto-descricao"]`; usar `a[href*="/produto/"]` e `[data-cy^="card_produto_msg_indisponivel"]`.
8. Em peso variável, `[data-cy="preco"]` é o preço da fração (`/1,5kg`, `/200g`); o R$/kg fica em `[data-cy="preco-unidade"]`.
9. Ofertas "Clube Amigo" aparecem para visitante anônimo com o preço promocional em `[data-cy="preco"]`; o anterior fica riscado em `[data-cy="preco-antigo"]`.
10. Hrefs relativos.
11. Autocomplete usa `vip-item-product`; restringir a extração a `.vip-products-wrapper`.
12. O `data-cy` do card usa um id interno diferente do `produto_id` da URL (ex.: `vip_produto_card_54300` para `/produto/40/...`).
13. Espaço não separável entre "R$" e o valor.
14. `curl` recebe 403 (home e API); o browser real carregou normalmente (200).
15. Houve uma ocasião em que, após `goto` logo depois do modal de CEP recusado, a página ficou só com o shell ("Supermercados Online", `vip-root` vazio) e houve um 403 de recurso; um novo carregamento voltou ao normal. Vale esperar `vip-root` hidratar / `.vip-modal.show` ou cards.
16. Banner de cookies continua aberto, mas não bloqueia.

## 7. Resumo JSON

```json
{
  "id": "kawakami",
  "final_origin": "https://www.kawakami.com.br/ (apex kawakami.com.br -> 301 -> www; VIPCommerce/Angular, sem redirecionar para outro domínio)",
  "cep_steps": [
    { "step": 1, "action": "click", "selector": "https://www.kawakami.com.br/", "text": "navegar; modal 'Qual o seu CEP?' abre sozinho e não tem botão de fechar", "wait_for": ".vip-modal.show #cep" },
    { "step": 2, "action": "fill", "selector": "#cep (input#cep[data-cy=\"solicitar-cep-input\"])", "text": "17511391 (máscara -> 17511-391), digitado tecla a tecla", "wait_for": "#cep com valor 17511-391" },
    { "step": 3, "action": "click", "selector": "vip-button[data-cy=\"solicitar-cep-validar\"] button", "text": "Verificar Disponibilidade", "wait_for": "GET .../loja/consultar/cep/17511391 e button[aria-label=\"Entrega ou Retirada\"] contendo 'Entregar no endereço:'" },
    { "step": 4, "action": "click", "selector": ".vip-modal.show button[aria-label=\"Fechar modal\"]", "text": "fechar o modal 'Como deseja receber a sua compra:' (Receber em Casa já ativo; mostra '- Marília / São Paulo / 17511391')", "wait_for": "nenhum .vip-modal.show" }
  ],
  "cep_confirmation_selector": "vip-endereco-entrega-retirada vip-selectable-card[data-cy=\"enderecos-entrega\"] (texto com CEP) + button[aria-label=\"Entrega ou Retirada\"] .vip-entrega-retirada-wrapper; localStorage solicitouCep/formaEntregaSelecionada",
  "cep_confirmation_example": "'- Marília / São Paulo / 17511391'; cabeçalho 'Entregar no endereço: - Marília / São Paulo'; 'Comprando na Loja: Loja Marilia'; localStorage solicitouCep=\"true\", formaEntregaSelecionada=\"1\", cdSelecionado=\"1\" (o CEP não é gravado em storage/cookie)",
  "search_url_template": "https://www.kawakami.com.br/busca?termo={query} (usar via SPA após o CEP; carregamento direto reseta o CEP e reabre o modal)",
  "results_ready_selector": ".vip-products-wrapper vip-card-produto (sem resultados: texto 'Não conseguimos encontrar nenhum produto')",
  "card_selectors": {
    "card": ".vip-products-wrapper vip-card-produto",
    "title": "[data-cy=\"produto-descricao\"]",
    "link": "a[href*=\"/produto/\"] (href relativo, ex.: /produto/40/banana-nanica-aprox-1kg)",
    "unit_price": "[data-cy=\"preco\"] (unidade em [data-cy=\"unidade\"]; em oferta já é o preço promocional, anterior em [data-cy=\"preco-antigo\"])",
    "wholesale_price": null,
    "kg_price": "[data-cy=\"preco-unidade\"] (ex.: 'R$ 6,13/kg'); fração em [data-cy=\"unidade\"] (ex.: '/1,5kg') e '(aprox. ...)' no título",
    "out_of_stock": "[data-cy^=\"card_produto_msg_indisponivel\"] (texto 'Produto indisponível'; botão 'Avise-me quando chegar')"
  },
  "search_api_endpoint": "GET https://services.vipcommerce.com.br/api-admin/v1/org/100/filial/1/centro_distribuicao/1/loja/buscas/produtos/termo/{termo}?page={n}&session={uuid} (headers authorization Bearer token anônimo da loja, domainkey: kawakami.com.br, organizationid: 100, sessao-id; 20 itens/página; opcionais orderby=produto.preco:asc, em_oferta=true)",
  "gotchas": [
    "Reload ou URL direta (/busca?termo=...) reseta solicitouCep para false e reabre o modal de CEP; buscar via SPA pelo #search-term",
    "Modal inicial de CEP obrigatório, sem botão de fechar",
    "Após validar o CEP abre modal 'Como deseja receber a sua compra'; fechar em .vip-modal.show button[aria-label=\"Fechar modal\"]",
    "CEP não fica em cookie/localStorage/sessionStorage/IndexedDB; prova com dígitos: '- Marília / São Paulo / 17511391' no modal de entrega",
    "solicitouCep vira true mesmo quando o CEP é recusado",
    "17500-000: API 500 'Cep não encontrado'; modal 'Ainda não atendemos no seu CEP' pedindo e-mail, sem fechar (Escape/backdrop não funcionam)",
    "Com 17511-391 ativo, trocar para 17500-000: cabeçalho segue Marília, mas o modal sem fechar bloqueia; reload volta ao modal inicial",
    "Scroll infinito, 20 por página; &page=2 na URL duplica a página 2 (40 cards, 20 únicos)",
    "Menor preço só pelo dropdown #dropdown-ordenar [data-cy=\"vip_ordering_option_2\"]; &orderby= na URL não é aplicado",
    "Sem filtro de estoque; toggle 'produtos em Oferta' usa em_oferta=true na API",
    "Indisponíveis sem preço e sem a[data-cy=\"vip-card-produto-descricao\"]",
    "Peso variável: [data-cy=\"preco\"] é o preço da fração; R$/kg em [data-cy=\"preco-unidade\"]",
    "Clube Amigo/Oferta da Semana visíveis sem login; preço vigente em [data-cy=\"preco\"]",
    "Nenhum preço de atacado observado",
    "href relativo",
    "Autocomplete usa vip-item-product em #dropdown-busca-rapida",
    "curl recebe 403 na home e na API; browser real 200",
    "Banner de cookies 'continuar e fechar' (vip-cookies .lgpd--cookie button) fica aberto mas não bloqueia"
  ]
}
```

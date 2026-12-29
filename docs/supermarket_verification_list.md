# Lista de Verificação de Catálogos de Supermercados (Centro-Oeste Paulista + Nacionais)

Este arquivo serve como entrada estruturada para um bot/script (ex.: Browserbase + Stagehand / Playwright) verificar quais redes possuem **catálogo de produtos e preços atualizados acessíveis via web**, filtrando por CEP do Centro-Oeste Paulista (ex.: Marília **17511-391** ou Bauru 17014-500).

## Critérios de Verificação do Bot

Para cada rede abaixo, o bot deve executar e registrar:

1. **Acesso público sem login:** É possível visualizar produtos e preços sem criar conta ou logar? (`true` / `false`)

2. **Suporte a CEP/Loja:** O site permite selecionar CEP ou loja física? Qual o mecanismo? (`modal` | `cookie` | `url_param` | `select_store` | `none`)

3. **Cobertura regional (Centro-Oeste SP):** O CEP de teste retorna loja/estoque válido? (`true` / `false`)

4. **Busca direta:** Existe campo de busca ou template de URL de pesquisa?

5. **Extração de preço:** Ao buscar `"Arroz 5kg"` e `"Leite integral 1L"`, retorna título, preço numérico e URL específica do produto? (`true` / `false`)

6. **Bloqueios / Anti-bot:** Apresentou CAPTCHA, Cloudflare bloqueante ou redirecionamento para App? (`none` | `captcha` | `waf` | `app_redirect`)

### Formato de Saída Esperado por Rede (JSON)

```
{
  "id": "string",
  "name": "string",
  "url_tested": "string",
  "public_prices_without_login": true,
  "cep_supported": true,
  "cep_strategy": "modal",
  "regional_coverage_ok": true,
  "search_url_template": "string | null",
  "sample_products_extracted": 3,
  "has_specific_product_urls": true,
  "blocking_issue": "none",
  "status": "approved | partial | rejected",
  "notes": "string"
}

```

## 1. Prioridade Alta (Catálogo e Preços Online Ativos)

* \[ \] **Confiança Supermercados**

  * **ID:** `confianca`

  * **Escopo:** Regional (Centro-Oeste Paulista — Bauru, Marília e região)

  * **URL base:** `https://www.confianca.com.br/`

  * **Observações:** Opera e-commerce próprio com seleção de loja/região e preços visíveis.

* \[ \] **Atacadão**

  * **ID:** `atacadao`

  * **Escopo:** Nacional (Atacarejo)

  * **URL base:** `https://www.atacadao.com.br/` (verificar redirecionamento para `new.atacadao.com.br` ou subdomínio regional)

  * **Observações:** Vincula catálogo e preço a CEP e loja de origem.

* \[ \] **Pão de Açúcar**

  * **ID:** `pao_de_acucar`

  * **Escopo:** Nacional (GPA)

  * **URL base:** `https://www.paodeacucar.com/`

  * **Observações:** E-commerce maduro com preços atualizados; validar cobertura para o CEP de teste.

* \[ \] **Extra Mercado**

  * **ID:** `extra_mercado`

  * **Escopo:** Nacional (GPA)

  * **URL base:** `https://www.extramercado.com.br/`

  * **Observações:** Mesmo grupo do Pão de Açúcar; checar se o CEP possui entrega/retirada ativa.

* \[ \] **Mercado Carrefour**

  * **ID:** `mercado_carrefour`

  * **Escopo:** Nacional (Grupo Carrefour Brasil)

  * **URL base:** `https://mercado.carrefour.com.br/`

  * **Observações:** Usar sempre o subdomínio `mercado.` para evitar o marketplace geral de eletrônicos/casa.

* \[ \] **Savegnago Supermercados**

  * **ID:** `savegnago`

  * **Escopo:** Regional (Interior Paulista)

  * **URL base:** `https://www.savegnago.com.br/`

  * **Observações:** Possui e-commerce ativo; atentar para preços com desconto de clube/cartão vs preço regular.

## 2. Validar Cobertura / Cautela na Coleta

* \[ \] **Tauste Supermercados**

  * **ID:** `tauste`

  * **Escopo:** Regional (Centro-Oeste / Interior Paulista)

  * **URL base:** `https://tauste.com.br/`

  * **Observações:** Já validado em POC inicial com Browserbase + Stagehand. Verificar se o CEP cai em loja com entrega/retirada habilitada e se o domínio retorna URLs específicas por produto (na POC retornou URL da home).

* \[ \] **Jaú Serve Supermercados**

  * **ID:** `jau_serve`

  * **Escopo:** Regional (Centro-Oeste Paulista)

  * **URL base:** `https://www.jauserve.com.br/`

  * **Observações:** Validar se o fluxo web atual expõe catálogo completo sem bloqueio ou dependência exclusiva de aplicativo.

## 3. Baixa Prioridade / Fora do MVP (Validar Apenas se Necessário)

* \[ \] **Assaí Atacadista**

  * **ID:** `assai`

  * **Escopo:** Nacional (Atacarejo)

  * **URL base:** `https://www.assai.com.br/`

  * **Observações:** Portal oficial foca em encartes e seleção de loja; compras online costumam ser fragmentadas em parceiros/marketplaces. Manter fora da v1 salvo se houver catálogo direto acessível.

## Termos de Teste Padrão

Use sempre os mesmos termos ao testar cada rede para facilitar a comparação:

1. `"Arroz 5kg"`

2. `"Leite integral 1L"`

3. `"Café 500g"`

## Regra de Corte Final

* **approved:** Preços públicos sem login + cobertura no CEP de teste + extração limpa de ao menos 2 dos 3 termos.

* **partial:** Catálogo acessível, mas com limitações (ex.: sem URL específica do produto, preço clube misturado ou cobertura parcial de CEP).

* **rejected:** Exige login obrigatório, redireciona para app, bloqueio anti-bot persistente ou não possui catálogo online próprio.
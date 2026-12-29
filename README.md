# Cesta Certa

Comparador de preços de supermercado por CEP. Você informa o endereço de entrega, escolhe as redes e monta a lista de compras. O app coleta os preços reais de cada loja e mostra onde a cesta sai mais barata.

## O que o app faz

- Valida o CEP com o ViaCEP e recusa CEPs genéricos, para buscar o preço da loja local.
- Configura cada supermercado com o CEP informado antes da coleta.
- Compara a lista item a item, com alternativas quando o produto encontrado não é o ideal.
- Normaliza peso variável, destaca preço de clube ou atacado e calcula o total da cesta.
- Indica o mercado vencedor para compra única e a economia de dividir a lista entre redes.
- Mostra o consumo mensal do Browserbase e dos tokens usados na coleta.

## Redes suportadas

| Rede | Cobertura |
| --- | --- |
| Tauste | Interior de SP (Marília, Bauru, Sorocaba, Jundiaí, São José dos Campos) |
| Atacadão | Nacional, conforme disponibilidade por CEP |
| Confiança | Interior de SP (Marília, Bauru, Botucatu, Jaú, Sorocaba) |
| Kawakami | Interior de SP (Marília e região) |

A disponibilidade e o preço dependem da loja associada ao CEP.

## Stack

- [Next.js](https://nextjs.org/) 16 e React 19
- TypeScript
- Tailwind CSS 4
- [Browserbase](https://www.browserbase.com/) + [Stagehand](https://www.stagehand.dev/) para abrir as lojas e coletar os preços
- Zod para validar as requisições

## Pré-requisitos

- Node.js 22 ou superior
- npm
- Conta no [Browserbase](https://www.browserbase.com/) com `BROWSERBASE_API_KEY` e `BROWSERBASE_PROJECT_ID`

## Configuração

1. Clone o repositório e instale as dependências:

```bash
git clone https://github.com/vinic-asouza/cesta-certa.git
cd cesta-certa
npm install
```

2. Crie o arquivo `.env.local` na raiz do projeto:

```bash
BROWSERBASE_PROJECT_ID=seu_project_id
BROWSERBASE_API_KEY=sua_api_key
```

Variáveis opcionais para o painel de uso:

```bash
BROWSERBASE_MINUTES_LIMIT=60
BROWSERBASE_PROXY_MB_LIMIT=1024
LLM_MONTHLY_TOKEN_LIMIT=1000000
```

O `.env.local` fica só na sua máquina e não deve ser commitado.

3. Suba o servidor de desenvolvimento:

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Como usar

1. Informe um CEP de rua válido, por exemplo `17511-391`.
2. Selecione as redes que deseja comparar.
3. Monte a lista de compras. O campo sugere itens comuns e aceita colar várias linhas.
4. Envie a comparação e acompanhe o progresso da coleta.
5. Revise o mercado vencedor, os totais e as alternativas de cada item.

A coleta usa sessões reais de navegador. Uma lista com várias redes e itens pode levar alguns minutos.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Sobe o build de produção |
| `npm run typecheck` | Checagem de tipos com TypeScript |
| `npm run test:market` | Teste manual de coleta em uma loja |

O script `test:market` também lê `.env.local`. Além das chaves do Browserbase, ele precisa de `GOOGLE_GEMINI_API_KEY`.

```bash
npm run test:market
# ou
npx tsx test-market.ts "https://tauste.com.br/"
```

## Estrutura

```text
src/app/                  Páginas e rotas da API
src/components/compare/   Formulário, progresso e resultados
src/lib/                  Coleta, comparação e regras da lista
src/lib/markets/          Catálogo e adaptadores de cada rede
docs/                     Notas técnicas das lojas
```

As rotas principais da API são `POST /api/compare` e `GET /api/usage`.

## Licença

ISC

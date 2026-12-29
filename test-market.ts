import dotenv from "dotenv";
import {
  Stagehand,
  browserbase,
  type StagehandBrowser,
} from "@browserbasehq/stagehand";
import { z } from "zod";

dotenv.config({ path: ".env.local" });

const MARKET_URL =
  process.argv[2] ?? "https://tauste.com.br/";
const TARGET_CEP = "17500-000";
const SEARCH_QUERY = "Leite integral 1L";

const ProductSchema = z.object({
  title: z.string().describe("Título ou nome completo do produto"),
  price: z
    .number()
    .describe("Preço numérico do produto em reais (ex: 5.99, sem 'R$')"),
  url: z.string().describe("URL da página do produto"),
});

const ExtractProductsSchema = z.object({
  products: z
    .array(ProductSchema)
    .max(3)
    .describe("Lista com até 3 produtos encontrados na busca"),
});

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente em .env.local: ${name}`);
  }
  return value;
}

async function main() {
  if (
    !MARKET_URL ||
    MARKET_URL === "[COLE_AQUI_A_URL_DE_UM_MERCADO_EXEMPLO]"
  ) {
    throw new Error(
      'Informe a URL do supermercado em MARKET_URL no arquivo test-market.ts ou passe como argumento: npx tsx test-market.ts "https://..."'
    );
  }

  const browserbaseApiKey = getRequiredEnv("BROWSERBASE_API_KEY");
  const browserbaseProjectId = getRequiredEnv("BROWSERBASE_PROJECT_ID");
  const geminiApiKey = getRequiredEnv("GOOGLE_GEMINI_API_KEY");

  let browser: StagehandBrowser | undefined;
  let stagehand: Stagehand | undefined;

  try {
    console.log("1. Iniciando sessão no Browserbase e conectando Stagehand...");
    browser = await browserbase.launch({
      apiKey: browserbaseApiKey,
      projectId: browserbaseProjectId,
    });

    stagehand = await Stagehand.create({
      browser,
      model: {
        modelName: "google/gemini-3.5-flash-lite",
        apiKey: geminiApiKey,
      },
    });

    const page =
      (await stagehand.browser.context.activePage()) ??
      (await stagehand.browser.context.newPage());

    console.log(`2. Acessando ${MARKET_URL}...`);
    await page.goto(MARKET_URL, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);

    console.log(
      `3. Verificando pedido de localização/entrega para informar o CEP ${TARGET_CEP}...`
    );
    try {
      await stagehand.act(
        `Se houver um modal, pop-up ou banner pedindo localização, CEP ou endereço de entrega, preencha o CEP "${TARGET_CEP}" e confirme. Caso contrário, apenas feche banners de cookies se estiverem bloqueando a tela.`
      );
      await page.waitForTimeout(2000);
    } catch (cepError) {
      console.warn(
        "Aviso ao tentar informar CEP (seguindo para a busca):",
        cepError instanceof Error ? cepError.message : cepError
      );
    }

    console.log(`4. Buscando por "${SEARCH_QUERY}"...`);
    await stagehand.act(
      `Digite "${SEARCH_QUERY}" no campo de busca do supermercado e envie a pesquisa.`
    );
    await page.waitForTimeout(4000);

    console.log("5. Extraindo até 3 produtos com Zod...");
    const result = await stagehand.extract(
      `Extraia até 3 produtos exibidos nos resultados de busca para "${SEARCH_QUERY}". Para cada produto, retorne o título (title), o preço como número decimal em reais (price) e a URL completa do produto (url).`,
      ExtractProductsSchema
    );

    console.log("\n=== Produtos coletados ===");
    console.log(JSON.stringify(result.data.products, null, 2));
  } finally {
    console.log("\n6. Encerrando sessão Stagehand/Browserbase...");
    if (stagehand) {
      await stagehand.close();
    }
    if (browser) {
      await browser.close();
    }
  }
}

main().catch((error) => {
  console.error("Erro na execução do script:", error);
  process.exitCode = 1;
});

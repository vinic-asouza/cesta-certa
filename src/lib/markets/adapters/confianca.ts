import { getMarketDefinition } from "../catalog";
import { parseBrlPrice } from "../cep-utils";
import type {
  AdapterSearchResult,
  MarketAdapter,
  RawAdapterProduct,
} from "../types";

type ScraperPage = Parameters<MarketAdapter["applyCep"]>[0]["page"];

const KNOWN_CONFIANCA_STORES = new Set([
  "marilia",
  "bauru",
  "botucatu",
  "jau",
  "sorocaba",
  "sorocaba183",
]);

interface ConfiancaCepDomState {
  pathname: string;
  storeSlug?: string;
  modalOpen: boolean;
  errorText?: string;
  occSite?: string;
  priceListGroup?: string;
  currentWebsite?: string;
}

async function readConfiancaCepState(
  page: ScraperPage
): Promise<ConfiancaCepDomState> {
  try {
    return await page.evaluate(() => {
      const pathname = window.location.pathname || "/";
      const firstSegment = pathname.split("/").filter(Boolean)[0]?.toLowerCase();

      const postalInput = document.querySelector("#postalCode");
      let modalOpen = false;
      if (postalInput) {
        const style = window.getComputedStyle(postalInput);
        const rect = postalInput.getBoundingClientRect();
        modalOpen =
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0;
      }

      let errorText: string | undefined;
      const modal = document.querySelector(
        'section.chakra-modal__content[role="dialog"]'
      );
      if (modal) {
        for (const p of Array.from(modal.querySelectorAll("p"))) {
          const txt = p.textContent?.replace(/\s+/g, " ").trim() ?? "";
          if (/não é atendido|nao e atendido|cep inválido|cep invalido/i.test(txt)) {
            errorText = txt;
            break;
          }
        }
      }

      const winState = (
        window as unknown as {
          state?: {
            clientRepository?: {
              context?: {
                global?: { site?: string; priceListGroup?: string };
              };
            };
          };
        }
      ).state;
      const occSite = winState?.clientRepository?.context?.global?.site;
      const priceListGroup =
        winState?.clientRepository?.context?.global?.priceListGroup;
      const currentWebsite =
        window.localStorage.getItem("current_website") || undefined;

      return {
        pathname,
        storeSlug: firstSegment || undefined,
        modalOpen,
        errorText,
        occSite,
        priceListGroup,
        currentWebsite,
      };
    });
  } catch {
    return { pathname: "/", modalOpen: false };
  }
}

export const confiancaAdapter: MarketAdapter = {
  definition: getMarketDefinition("confianca"),

  async applyCep({ page, cep, cleanCepDigits, expectedCity }) {
    try {
      console.log("[Confiança] Etapa 1: aguardando modal de CEP (#postalCode)...");
      const hasInput = await page
        .waitForSelector("#postalCode", { timeout: 10000 })
        .catch(() => false);

      if (!hasInput) {
        const state = await readConfiancaCepState(page);
        if (
          state.storeSlug &&
          KNOWN_CONFIANCA_STORES.has(state.storeSlug) &&
          !state.modalOpen
        ) {
          return {
            cepApplied: true,
            storeSlug: state.storeSlug,
            displayedLocation: `Loja ${state.storeSlug} (CEP ${cep})`,
          };
        }
        throw new Error("Modal de CEP (#postalCode) não apareceu no Confiança.");
      }

      console.log(`[Confiança] Etapa 2: digitando CEP ${cep} em #postalCode...`);
      const postalInput = page.locator("#postalCode");
      await postalInput.click();
      await postalInput.fill("");
      await postalInput.type(cleanCepDigits);
      await page.waitForTimeout(400);

      console.log('[Confiança] Etapa 3: clicando em "Buscar"...');
      const clickedSearch = await page.evaluate(() => {
        const input = document.querySelector("#postalCode");
        const form = input?.closest("form");
        const submitBtn = (form?.querySelector('button[type="submit"]') ??
          Array.from(document.querySelectorAll("button")).find((btn) =>
            /^buscar$/i.test((btn.innerText || "").trim())
          )) as HTMLButtonElement | null;
        if (submitBtn && !submitBtn.disabled) {
          submitBtn.click();
          return true;
        }
        return false;
      });

      if (!clickedSearch) {
        throw new Error('Botão "Buscar" do modal de CEP não ficou habilitado.');
      }

      console.log("[Confiança] Etapa 4: aguardando redirecionamento para loja regional...");
      const deadline = Date.now() + 15000;
      let lastState = await readConfiancaCepState(page);

      while (Date.now() < deadline) {
        lastState = await readConfiancaCepState(page);

        if (lastState.errorText) {
          console.warn(`[Confiança] CEP recusado: ${lastState.errorText}`);
          return {
            cepApplied: false,
            rejectionReason: lastState.errorText,
          };
        }

        if (
          lastState.storeSlug &&
          KNOWN_CONFIANCA_STORES.has(lastState.storeSlug) &&
          !lastState.modalOpen
        ) {
          const storeLabel = expectedCity
            ? `Loja ${expectedCity} (CEP ${cep})`
            : `Loja ${lastState.storeSlug} (CEP ${cep})`;
          console.log(
            `[Confiança] CEP confirmado: ${storeLabel} | slug=/${lastState.storeSlug}${
              lastState.occSite ? ` | site=${lastState.occSite}` : ""
            }${
              lastState.priceListGroup
                ? ` | priceList=${lastState.priceListGroup}`
                : ""
            }`
          );
          return {
            cepApplied: true,
            storeSlug: lastState.storeSlug,
            displayedLocation: storeLabel,
          };
        }

        await page.waitForTimeout(400);
      }

      return {
        cepApplied: false,
        rejectionReason: `Confiança não confirmou a loja regional para o CEP ${cep} dentro do tempo limite.`,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro inesperado ao configurar CEP no Confiança.";
      console.warn(`[Confiança] Falha ao configurar CEP: ${message}`);
      return {
        cepApplied: false,
        rejectionReason: message,
      };
    }
  },

  async searchProducts(
    { page },
    query,
    cepState
  ): Promise<AdapterSearchResult> {
    if (!cepState.storeSlug) {
      throw new Error(
        "Loja regional (storeSlug) do Confiança não confirmada; busca abortada."
      );
    }

    // Usa Ns=product.analytics.factorQuantitySold30d|1 (mesma ordenação da busca do header)
    const searchPageUrl = `https://www.confianca.com.br/${cepState.storeSlug}/search?Ntt=${encodeURIComponent(query)}&Ns=product.analytics.factorQuantitySold30d%7C1`;
    console.log(`[Confiança] Navegando para busca OCC: ${searchPageUrl}`);

    await page.goto(searchPageUrl, { waitUntil: "domcontentloaded" });

    // Aguarda hidratação dos cards React/Chakra ou mensagem de busca vazia
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      const ready = await page.evaluate(() => {
        const cards = document.querySelectorAll(
          'section.Region.col-10 > div > div:has(> div > div > a[href*="/p/"])'
        );
        if (cards.length > 0) {
          return true;
        }
        const bodyText = document.body?.innerText ?? "";
        return /não encontramos resultados para sua busca/i.test(bodyText);
      });
      if (ready) {
        break;
      }
      await page.waitForTimeout(350);
    }

    // Pequeno settle para garantir hidratação dos botões Comprar/Avise-me
    await page.waitForTimeout(400);

    const rawCards = await page.evaluate(() => {
      const cards = Array.from(
        document.querySelectorAll(
          'section.Region.col-10 > div > div:has(> div > div > a[href*="/p/"])'
        )
      ).slice(0, 20);

      return cards.map((card) => {
        const primaryLink = card.querySelector(
          'a.chakra-link[href*="/p/"], a[href*="/p/"]'
        ) as HTMLAnchorElement | null;
        const url = primaryLink?.href || primaryLink?.getAttribute("href") || "";

        const img = primaryLink?.querySelector("img[width][alt]") as
          | HTMLImageElement
          | null;
        let title = (img?.getAttribute("alt") ?? "")
          .replace(/\s+/g, " ")
          .trim();

        if (!title && primaryLink) {
          for (const p of Array.from(primaryLink.querySelectorAll("p"))) {
            const txt = p.textContent?.replace(/\s+/g, " ").trim() ?? "";
            if (
              txt.length >= 6 &&
              !/^R\$/i.test(txt) &&
              !/^\d+%$/.test(txt) &&
              !/^(indisponível|energia premiada|concorra agora)$/i.test(txt)
            ) {
              title = txt;
              break;
            }
          }
        }

        let isUnavailable = false;
        for (const p of Array.from(card.querySelectorAll("p"))) {
          if (/^indispon[ií]vel$/i.test((p.textContent ?? "").trim())) {
            isUnavailable = true;
            break;
          }
        }
        if (!isUnavailable) {
          for (const btn of Array.from(card.querySelectorAll("button"))) {
            if (/avise-me/i.test((btn.textContent ?? "").trim())) {
              isUnavailable = true;
              break;
            }
          }
        }

        let oldPriceText = "";
        let finalPriceText = "";
        if (primaryLink) {
          const strikeEl = primaryLink.querySelector("s");
          if (strikeEl) {
            const txt = strikeEl.textContent?.replace(/\u00a0/g, " ").trim() ?? "";
            if (/^R\$\s*[\d.,]+$/.test(txt)) {
              oldPriceText = txt;
            }
          }

          for (const p of Array.from(primaryLink.querySelectorAll("p"))) {
            if (p.closest("s")) continue;
            const txt = p.textContent?.replace(/\u00a0/g, " ").trim() ?? "";
            if (/^R\$\s*[\d.,]+$/.test(txt)) {
              finalPriceText = txt;
              break;
            }
          }
        }

        return {
          title,
          url,
          finalPriceText,
          oldPriceText,
          inStock: !isUnavailable,
        };
      });
    });

    const products: RawAdapterProduct[] = [];

    for (const card of rawCards) {
      if (!card.title) continue;
      const unitPrice = parseBrlPrice(card.finalPriceText);
      if (!unitPrice) continue;

      const parsedOld = parseBrlPrice(card.oldPriceText);
      const oldPrice =
        parsedOld && parsedOld > unitPrice ? parsedOld : undefined;

      // Não confiamos no R$/KG pronto do Confiança (x_ProductWeightLiteracy incoerente);
      // o normalizador calcula R$/kg ou R$/L diretamente a partir do peso/volume no título.
      products.push({
        title: card.title,
        unitPrice,
        ...(oldPrice !== undefined ? { oldPrice } : {}),
        isVariableWeight: false,
        isClubPrice: false,
        inStock: card.inStock,
        url: card.url || undefined,
      });
    }

    console.log(
      `[Confiança] Parse DOM concluído para "${query}": ${products.length} ${products.length === 1 ? "produto extraído" : "produtos extraídos"} de ${rawCards.length} ${rawCards.length === 1 ? "card" : "cards"}.`
    );

    return {
      products,
      searchPageUrl,
    };
  },
};

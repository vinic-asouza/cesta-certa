import { getMarketDefinition } from "../catalog";
import { parseBrlPrice, slugifyCity } from "../cep-utils";
import type {
  AdapterSearchResult,
  MarketAdapter,
  RawAdapterProduct,
} from "../types";

type ScraperPage = Parameters<MarketAdapter["applyCep"]>[0]["page"];

const KNOWN_TAUSTE_STORES = new Set([
  "marilia",
  "bauru",
  "sorocaba",
  "jundiai",
  "saojosedoscampos",
  "campinas",
  "taubate",
]);

interface TausteCepDomState {
  cookieZipcode?: string;
  headerZipText?: string;
  modalOpen: boolean;
  errorText?: string;
  baseUrl?: string;
}

async function readTausteCepState(
  page: ScraperPage
): Promise<TausteCepDomState> {
  try {
    return await page.evaluate(() => {
      const zipCookie = document.cookie
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith("zipcode="));
      const cookieZipcode = zipCookie
        ? decodeURIComponent(zipCookie.slice("zipcode=".length)).trim()
        : undefined;

      const hasZipEl = document.querySelector(
        "#zipcode-header #has-zip"
      ) as HTMLElement | null;
      const headerZipText = hasZipEl?.innerText
        ?.replace(/\u00a0/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const modalEl = document.querySelector("aside.modal-popup._zip._show");
      const modalOpen = Boolean(modalEl);

      const errorEl = document.querySelector(
        "aside.modal-popup._zip._show .error-message .error-message-text, .error-message .error-message-text"
      ) as HTMLElement | null;
      const errorText =
        errorEl && errorEl.offsetParent !== null
          ? errorEl.innerText.replace(/\s+/g, " ").trim()
          : undefined;

      const baseUrl =
        typeof (window as unknown as { BASE_URL?: unknown }).BASE_URL ===
        "string"
          ? ((window as unknown as { BASE_URL: string }).BASE_URL)
          : undefined;

      return {
        cookieZipcode,
        headerZipText: headerZipText || undefined,
        modalOpen,
        errorText: errorText || undefined,
        baseUrl,
      };
    });
  } catch {
    return { modalOpen: false };
  }
}

function extractStoreSlugFromUrl(urlString?: string): string | undefined {
  if (!urlString) {
    return undefined;
  }
  try {
    const parsed = new URL(urlString);
    const firstSegment = parsed.pathname.split("/").filter(Boolean)[0];
    if (firstSegment && KNOWN_TAUSTE_STORES.has(firstSegment.toLowerCase())) {
      return firstSegment.toLowerCase();
    }
  } catch {
    // ignore
  }
  return undefined;
}

function isTausteCepConfirmed(
  state: TausteCepDomState,
  cleanCepDigits: string
): boolean {
  const cookieDigits = state.cookieZipcode?.replace(/\D/g, "") ?? "";
  const headerDigits = state.headerZipText?.replace(/\D/g, "") ?? "";
  return (
    !state.modalOpen &&
    (cookieDigits === cleanCepDigits || headerDigits.includes(cleanCepDigits))
  );
}

function parseNetContentUnitPrice(rawText?: string): {
  referenceUnitPrice?: number;
  referenceUnitBasis?: "kg" | "l";
} {
  if (!rawText) {
    return {};
  }
  const normalized = rawText.replace(/\u00a0/g, " ").trim();
  const price = parseBrlPrice(normalized);
  if (!price) {
    return {};
  }

  // No Tauste, .net-content-unit-price vem como "R$ 0,28/100g" ou "R$ 0,53/100ml"
  if (/\/\s*100\s*g\b/i.test(normalized)) {
    return {
      referenceUnitPrice: Math.round(price * 10 * 100) / 100,
      referenceUnitBasis: "kg",
    };
  }
  if (/\/\s*100\s*ml\b/i.test(normalized)) {
    return {
      referenceUnitPrice: Math.round(price * 10 * 100) / 100,
      referenceUnitBasis: "l",
    };
  }
  if (/\/\s*(?:1\s*)?kg\b/i.test(normalized)) {
    return {
      referenceUnitPrice: price,
      referenceUnitBasis: "kg",
    };
  }
  if (/\/\s*(?:1\s*)?l\b/i.test(normalized)) {
    return {
      referenceUnitPrice: price,
      referenceUnitBasis: "l",
    };
  }

  return {};
}

export const tausteAdapter: MarketAdapter = {
  definition: getMarketDefinition("tauste"),

  async applyCep({ page, cep, cleanCepDigits, expectedCity }) {
    try {
      const initialState = await readTausteCepState(page);
      const initialStoreSlug =
        extractStoreSlugFromUrl(initialState.baseUrl) ??
        extractStoreSlugFromUrl(await page.url()) ??
        (expectedCity ? slugifyCity(expectedCity) : undefined);

      if (isTausteCepConfirmed(initialState, cleanCepDigits)) {
        return {
          cepApplied: true,
          storeSlug: initialStoreSlug,
          displayedLocation:
            initialState.headerZipText ??
            (expectedCity ? `${cep} (${expectedCity})` : cep),
        };
      }

      // Aguarda o modal obrigatório aside.modal-popup._zip._show #zipcode
      const hasModalInput = await page
        .waitForSelector("aside.modal-popup._zip._show #zipcode", {
          timeout: 8000,
        })
        .catch(() => false);

      if (!hasModalInput) {
        // Caso não tenha aberto automaticamente, tenta abrir pelo botão "alterar" no header
        await page
          .evaluate(() => {
            const btn = document.querySelector(
              "#zipcode-header a, #zipcode-header button"
            ) as HTMLElement | null;
            btn?.click();
          })
          .catch(() => {});
        await page
          .waitForSelector("aside.modal-popup._zip._show #zipcode", {
            timeout: 5000,
          })
          .catch(() => false);
      }

      console.log(`[Tauste] Preenchendo CEP ${cep} em #zipcode...`);
      const zipInput = page.locator("#zipcode");
      await zipInput.click();
      await zipInput.fill("");
      await zipInput.fill(cep);
      await page.waitForTimeout(300);

      await page.locator("#form-validate-zipcode button[type=submit]").click();

      // Polling determinístico: aguarda modal fechar + cookie/header confirmar, ou mensagem de erro
      const deadline = Date.now() + 12000;
      let latestState = await readTausteCepState(page);

      while (Date.now() < deadline) {
        latestState = await readTausteCepState(page);

        if (isTausteCepConfirmed(latestState, cleanCepDigits)) {
          const storeSlug =
            extractStoreSlugFromUrl(latestState.baseUrl) ??
            extractStoreSlugFromUrl(await page.url()) ??
            initialStoreSlug;

          console.log(
            `[Tauste] CEP confirmado: ${latestState.headerZipText ?? cep} (loja: ${storeSlug ?? "raiz"})`
          );

          return {
            cepApplied: true,
            storeSlug,
            displayedLocation:
              latestState.headerZipText ??
              (expectedCity ? `${cep} (${expectedCity})` : cep),
          };
        }

        if (latestState.errorText) {
          console.warn(`[Tauste] CEP recusado: ${latestState.errorText}`);
          return {
            cepApplied: false,
            displayedLocation: latestState.headerZipText,
            rejectionReason: latestState.errorText,
          };
        }

        await page.waitForTimeout(400);
      }

      return {
        cepApplied: false,
        displayedLocation: latestState.headerZipText,
        rejectionReason: `Tauste não confirmou o CEP ${cep} dentro do tempo limite.`,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro inesperado ao configurar CEP no Tauste.";
      console.warn(`[Tauste] Falha ao configurar CEP: ${message}`);
      return {
        cepApplied: false,
        rejectionReason: message,
      };
    }
  },

  async searchProducts(
    { page, expectedCity },
    query,
    cepState
  ): Promise<AdapterSearchResult> {
    let storeSlug = cepState.storeSlug;
    if (!storeSlug && expectedCity) {
      const candidate = slugifyCity(expectedCity);
      if (KNOWN_TAUSTE_STORES.has(candidate)) {
        storeSlug = candidate;
      }
    }

    const prefix = storeSlug ? `/${storeSlug}` : "";
    const searchPageUrl = `https://tauste.com.br${prefix}/catalogsearch/result/?q=${encodeURIComponent(query)}`;

    console.log(`[Tauste] Navegando para busca SSR: ${searchPageUrl}`);
    await page.goto(searchPageUrl, { waitUntil: "domcontentloaded" });

    // Aguarda grade SSR + hidratação do botão Adicionar (ou aviso de sem resultados)
    const startWait = Date.now();
    const deadline = startWait + 10000;
    while (Date.now() < deadline) {
      const state = await page.evaluate(() => {
        const hasCards = Boolean(
          document.querySelector(".products-grid ol.product-items > li.product-item")
        );
        const hasTocart = Boolean(
          document.querySelector(
            ".products-grid ol.product-items > li.product-item button.tocart"
          )
        );
        const hasNotice = Boolean(document.querySelector("div.message.notice"));
        return { hasCards, hasTocart, hasNotice };
      });
      if (state.hasNotice || state.hasTocart) {
        break;
      }
      if (state.hasCards && Date.now() - startWait > 3500) {
        break;
      }
      await page.waitForTimeout(300);
    }

    const rawCards = await page.evaluate(() => {
      const cards = Array.from(
        document.querySelectorAll(
          ".products-grid ol.product-items > li.product-item"
        )
      ).slice(0, 20);

      return cards.map((card) => {
        const titleAnchor = card.querySelector(
          "strong.product-item-name a.product-item-link"
        ) as HTMLAnchorElement | null;
        const title = titleAnchor?.textContent?.replace(/\s+/g, " ").trim() ?? "";
        const url = titleAnchor?.href || titleAnchor?.getAttribute("href") || "";

        const finalPriceEl = card.querySelector(
          '.price-box [data-price-type="finalPrice"]'
        ) as HTMLElement | null;
        const finalPriceAttr = finalPriceEl?.getAttribute("data-price-amount") ?? "";
        const finalPriceText = finalPriceEl?.textContent ?? "";

        const oldPriceEl = card.querySelector(
          '.price-box [data-price-type="oldPrice"]'
        ) as HTMLElement | null;
        const oldPriceAttr = oldPriceEl?.getAttribute("data-price-amount") ?? "";
        const oldPriceText = oldPriceEl?.textContent ?? "";

        const unitPriceEl = card.querySelector(
          ".net-content-unit-price"
        ) as HTMLElement | null;
        const unitPriceText =
          unitPriceEl &&
          !unitPriceEl.classList.contains("net-content-unit-price--empty")
            ? unitPriceEl.textContent?.replace(/\u00a0/g, " ").trim() ?? ""
            : "";

        const isClubPrice = Boolean(
          card.querySelector('img[src*="Clube"], img[src*="clube"]')
        );
        const hasUnavailable = Boolean(
          card.querySelector(".stock.unavailable")
        );
        const hasAddButton = Boolean(
          card.querySelector(
            'button.tocart, button[title="Adicionar"], .action.tocart'
          )
        );
        const inStock = hasAddButton || !hasUnavailable;

        return {
          title,
          url,
          finalPriceAttr,
          finalPriceText,
          oldPriceAttr,
          oldPriceText,
          unitPriceText,
          isClubPrice,
          inStock,
        };
      });
    });

    const products: RawAdapterProduct[] = [];

    for (const card of rawCards) {
      if (!card.title) {
        continue;
      }

      const attrPrice = Number.parseFloat(card.finalPriceAttr);
      const unitPrice =
        Number.isFinite(attrPrice) && attrPrice > 0
          ? Math.round(attrPrice * 100) / 100
          : parseBrlPrice(card.finalPriceText);

      if (!unitPrice) {
        continue;
      }

      const attrOld = Number.parseFloat(card.oldPriceAttr);
      const parsedOldPrice =
        Number.isFinite(attrOld) && attrOld > 0
          ? Math.round(attrOld * 100) / 100
          : parseBrlPrice(card.oldPriceText);
      const oldPrice =
        parsedOldPrice && parsedOldPrice > unitPrice
          ? parsedOldPrice
          : undefined;

      const { referenceUnitPrice, referenceUnitBasis } =
        parseNetContentUnitPrice(card.unitPriceText);

      products.push({
        title: card.title,
        unitPrice,
        ...(oldPrice !== undefined ? { oldPrice } : {}),
        ...(referenceUnitPrice !== undefined ? { referenceUnitPrice } : {}),
        ...(referenceUnitBasis ? { referenceUnitBasis } : {}),
        isVariableWeight: false,
        isClubPrice: card.isClubPrice,
        inStock: card.inStock,
        url: card.url || undefined,
      });
    }

    console.log(
      `[Tauste] Parse SSR concluído para "${query}": ${products.length} ${products.length === 1 ? "produto extraído" : "produtos extraídos"} de ${rawCards.length} ${rawCards.length === 1 ? "card" : "cards"}.`
    );

    return {
      products,
      searchPageUrl,
    };
  },
};

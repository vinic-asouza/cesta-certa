import { getMarketDefinition } from "../catalog";
import { parseBrlPrice } from "../cep-utils";
import type {
  AdapterSearchResult,
  MarketAdapter,
  RawAdapterProduct,
} from "../types";

type ScraperPage = Parameters<MarketAdapter["applyCep"]>[0]["page"];

interface KawakamiCepDomState {
  modalOpen: boolean;
  rejectedText?: string;
  deliveryModalOpen: boolean;
  deliveryAddressText?: string;
  headerText?: string;
  formaEntrega?: string;
  cdSelecionado?: string;
}

async function readKawakamiCepState(
  page: ScraperPage
): Promise<KawakamiCepDomState> {
  try {
    return await page.evaluate(() => {
      const modal = document.querySelector(".vip-modal.show");
      const modalOpen = Boolean(modal);

      const rejectedEl = document.querySelector("vip-cep-nao-atendido");
      let rejectedText: string | undefined;
      if (rejectedEl) {
        rejectedText =
          (rejectedEl as HTMLElement).innerText?.replace(/\s+/g, " ").trim() ||
          "Ainda não atendemos no seu CEP no Kawakami.";
      } else if (
        modal &&
        /ainda não atendemos no seu cep|cep não encontrado/i.test(
          (modal as HTMLElement).innerText || ""
        )
      ) {
        rejectedText = "Ainda não atendemos no seu CEP no Kawakami.";
      }

      const deliveryModal = document.querySelector(
        "vip-endereco-entrega-retirada"
      );
      const deliveryModalOpen = Boolean(deliveryModal);

      const addressCard = document.querySelector(
        'vip-endereco-entrega-retirada vip-selectable-card[data-cy="enderecos-entrega"]'
      ) as HTMLElement | null;
      const deliveryAddressText = addressCard?.innerText
        ?.replace(/\s+/g, " ")
        .trim();

      const headerWrapper = document.querySelector(
        'button[aria-label="Entrega ou Retirada"] .vip-entrega-retirada-wrapper'
      ) as HTMLElement | null;
      const headerText = headerWrapper?.innerText
        ?.replace(/\s+/g, " ")
        .trim();

      const formaEntrega =
        window.localStorage.getItem("formaEntregaSelecionada") || undefined;
      const cdSelecionado =
        window.localStorage.getItem("cdSelecionado") || undefined;

      return {
        modalOpen,
        rejectedText,
        deliveryModalOpen,
        deliveryAddressText: deliveryAddressText || undefined,
        headerText: headerText || undefined,
        formaEntrega,
        cdSelecionado,
      };
    });
  } catch {
    return { modalOpen: false, deliveryModalOpen: false };
  }
}

function parseKawakamiFractionKg(unitText: string): number | undefined {
  const cleaned = unitText.replace(/\u00a0/g, " ").trim().toLowerCase();
  // Ex: "/kg", "/1,5kg", "/200g", "/700g"
  if (/^\/\s*kg\b/.test(cleaned)) {
    return 1;
  }
  const kgMatch = cleaned.match(/^\/\s*(\d+(?:[.,]\d+)?)\s*kg\b/);
  if (kgMatch) {
    const val = Number.parseFloat(kgMatch[1].replace(",", "."));
    return Number.isFinite(val) && val > 0 ? val : undefined;
  }
  const gMatch = cleaned.match(/^\/\s*(\d+(?:[.,]\d+)?)\s*(?:g|gr)\b/);
  if (gMatch) {
    const val = Number.parseFloat(gMatch[1].replace(",", "."));
    return Number.isFinite(val) && val > 0 ? val / 1000 : undefined;
  }
  return undefined;
}

export const kawakamiAdapter: MarketAdapter = {
  definition: getMarketDefinition("kawakami"),

  async applyCep({ page, cep, cleanCepDigits, expectedCity }) {
    try {
      console.log("[Kawakami] Etapa 1: aguardando modal de CEP (.vip-modal.show #cep)...");
      let hasModalInput = await page
        .waitForSelector(".vip-modal.show #cep", { timeout: 10000 })
        .catch(() => false);

      // Gotcha #15: ocasionalmente a primeira carga pode ficar no shell vazio; tenta 1 reload
      if (!hasModalInput) {
        console.warn("[Kawakami] Modal #cep não apareceu na 1ª carga, recarregando página...");
        await page.goto("https://www.kawakami.com.br/", {
          waitUntil: "domcontentloaded",
        });
        hasModalInput = await page
          .waitForSelector(".vip-modal.show #cep", { timeout: 10000 })
          .catch(() => false);
      }

      if (!hasModalInput) {
        throw new Error("Modal de CEP (.vip-modal.show #cep) não apareceu no Kawakami.");
      }

      console.log(`[Kawakami] Etapa 2: digitando CEP ${cep} em #cep...`);
      const cepInput = page.locator("#cep");
      await cepInput.click();
      await cepInput.fill("");
      await cepInput.type(cleanCepDigits);
      await page.waitForTimeout(400);

      console.log('[Kawakami] Etapa 3: clicando em "Verificar Disponibilidade"...');
      await page
        .locator('vip-button[data-cy="solicitar-cep-validar"] button')
        .click();

      console.log("[Kawakami] Etapa 4: aguardando validação de disponibilidade...");
      const deadline = Date.now() + 15000;
      let confirmedAddress: string | undefined;
      let lastState = await readKawakamiCepState(page);

      while (Date.now() < deadline) {
        lastState = await readKawakamiCepState(page);

        if (lastState.rejectedText) {
          console.warn(`[Kawakami] CEP recusado: ${lastState.rejectedText}`);
          return {
            cepApplied: false,
            displayedLocation: lastState.headerText,
            rejectionReason: lastState.rejectedText,
          };
        }

        const headerConfirmed = Boolean(
          lastState.headerText &&
            /entregar no endere[cç]o/i.test(lastState.headerText)
        );
        const deliveryConfirmed =
          lastState.deliveryModalOpen ||
          (headerConfirmed && lastState.formaEntrega === "1");

        if (deliveryConfirmed) {
          confirmedAddress = lastState.deliveryAddressText;
          break;
        }

        await page.waitForTimeout(400);
      }

      const finalConfirmed =
        lastState.deliveryModalOpen ||
        (Boolean(lastState.headerText && /entregar no endere[cç]o/i.test(lastState.headerText)) &&
          lastState.formaEntrega === "1");

      if (!finalConfirmed) {
        return {
          cepApplied: false,
          displayedLocation: lastState.headerText,
          rejectionReason: `Kawakami não confirmou a entrega para o CEP ${cep}.`,
        };
      }

      // Etapa 5: fechar o segundo modal ("Como deseja receber a sua compra:") para liberar a busca SPA
      if (lastState.modalOpen) {
        console.log("[Kawakami] Etapa 5: fechando modal de confirmação de entrega...");
        await page
          .evaluate(() => {
            const closeBtn = document.querySelector(
              '.vip-modal.show button[aria-label="Fechar modal"], .vip-modal.show [data-cy="close-modal-button"] button'
            ) as HTMLElement | null;
            closeBtn?.click();
          })
          .catch(() => {});

        const closeDeadline = Date.now() + 5000;
        while (Date.now() < closeDeadline) {
          const stillOpen = await page.evaluate(() =>
            Boolean(document.querySelector(".vip-modal.show"))
          );
          if (!stillOpen) break;
          await page.waitForTimeout(250);
        }
      }

      const displayedLocation =
        confirmedAddress ||
        lastState.headerText ||
        (expectedCity ? `CEP ${cep} (${expectedCity})` : `CEP ${cep}`);

      console.log(
        `[Kawakami] CEP confirmado: ${displayedLocation} (CD=${lastState.cdSelecionado ?? "1"})`
      );

      return {
        cepApplied: true,
        sellerId: lastState.cdSelecionado ?? "1",
        displayedLocation,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro inesperado ao configurar CEP no Kawakami.";
      console.warn(`[Kawakami] Falha ao configurar CEP: ${message}`);
      return {
        cepApplied: false,
        rejectionReason: message,
      };
    }
  },

  async searchProducts({ page }, query): Promise<AdapterSearchResult> {
    // IMPORTANTE: No Kawakami, page.goto("/busca?termo=...") reseta solicitouCep e reabre o modal!
    // Por isso toda busca é feita via SPA pelo campo #search-term + Enter.
    const previousSignature = await page.evaluate(() => {
      const firstTitle =
        document
          .querySelector(
            '.vip-products-wrapper vip-card-produto [data-cy="produto-descricao"]'
          )
          ?.textContent?.trim() ?? "";
      return `${window.location.href}::${firstTitle}`;
    });

    console.log(`[Kawakami] Buscando via SPA (#search-term): "${query}"...`);
    const hasSearchInput = await page
      .waitForSelector("#search-term", { timeout: 8000 })
      .catch(() => false);
    if (!hasSearchInput) {
      throw new Error("Campo de busca #search-term não encontrado no Kawakami.");
    }

    const searchInput = page.locator("#search-term");
    await searchInput.click();
    await searchInput.fill("");
    await searchInput.fill(query);
    await page.waitForTimeout(250);
    await page.keyPress("Enter");

    const normalizedExpectedTerm = query.trim().toLowerCase();
    const deadline = Date.now() + 12000;
    let urlMatchedAt: number | null = null;

    while (Date.now() < deadline) {
      const state = await page.evaluate(
        (args: { prevSig: string; expectedTerm: string }) => {
          const currentHref = window.location.href;
          let decodedTerm = "";
          try {
            const urlObj = new URL(currentHref);
            decodedTerm = (urlObj.searchParams.get("termo") ?? "")
              .trim()
              .toLowerCase();
          } catch {
            // ignore
          }
          const termMatches =
            decodedTerm === args.expectedTerm ||
            currentHref.toLowerCase().includes(encodeURIComponent(args.expectedTerm));

          const cards = document.querySelectorAll(
            ".vip-products-wrapper vip-card-produto"
          );
          const firstTitle =
            cards[0]
              ?.querySelector('[data-cy="produto-descricao"]')
              ?.textContent?.trim() ?? "";
          const currentSig = `${currentHref}::${firstTitle}`;
          const changed = currentSig !== args.prevSig;

          const noResults = /não conseguimos encontrar nenhum produto/i.test(
            document.body?.innerText ?? ""
          );

          return {
            termMatches,
            cardCount: cards.length,
            changed,
            noResults,
          };
        },
        { prevSig: previousSignature, expectedTerm: normalizedExpectedTerm }
      );

      if (state.termMatches && urlMatchedAt === null) {
        urlMatchedAt = Date.now();
      }

      if (state.termMatches && state.noResults) {
        break;
      }

      if (
        state.termMatches &&
        state.cardCount > 0 &&
        (state.changed || (urlMatchedAt !== null && Date.now() - urlMatchedAt > 2000))
      ) {
        break;
      }

      await page.waitForTimeout(300);
    }

    // Settle curto para renderização completa dos preços/tags dos 20 cards
    await page.waitForTimeout(450);

    const searchPageUrl = await page.url();

    const rawCards = await page.evaluate(() => {
      const cards = Array.from(
        document.querySelectorAll(".vip-products-wrapper vip-card-produto")
      ).slice(0, 20);

      return cards.map((card) => {
        const titleEl = card.querySelector('[data-cy="produto-descricao"]');
        const title = titleEl?.textContent?.replace(/\s+/g, " ").trim() ?? "";

        const linkEl = card.querySelector(
          'a[href*="/produto/"]'
        ) as HTMLAnchorElement | null;
        const url = linkEl?.href || linkEl?.getAttribute("href") || "";

        const isUnavailable = Boolean(
          card.querySelector(
            '[data-cy^="card_produto_msg_indisponivel"], .vip-card-produto-indisponivel-descricao'
          )
        );

        const priceText =
          card
            .querySelector('[data-cy="preco"]')
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ?? "";
        const unitText =
          card
            .querySelector('[data-cy="unidade"]')
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ?? "";
        const oldPriceText =
          card
            .querySelector('[data-cy="preco-antigo"]')
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ?? "";
        const kgPriceText =
          card
            .querySelector('[data-cy="preco-unidade"]')
            ?.textContent?.replace(/\u00a0/g, " ")
            .trim() ?? "";

        const tagTexts = Array.from(
          card.querySelectorAll("vip-tag .vip-tag-text")
        ).map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? "");

        const isClubPrice = tagTexts.some((txt) => /clube/i.test(txt));

        return {
          title,
          url,
          isUnavailable,
          priceText,
          unitText,
          oldPriceText,
          kgPriceText,
          isClubPrice,
        };
      });
    });

    const products: RawAdapterProduct[] = [];

    for (const card of rawCards) {
      if (!card.title) continue;
      if (card.isUnavailable) {
        // Cards indisponíveis no Kawakami não exibem preço no DOM
        continue;
      }

      const unitPrice = parseBrlPrice(card.priceText);
      if (!unitPrice) continue;

      const parsedOld = parseBrlPrice(card.oldPriceText);
      const oldPrice =
        parsedOld && parsedOld > unitPrice ? parsedOld : undefined;

      const fractionKg = parseKawakamiFractionKg(card.unitText);
      const parsedKgPrice = parseBrlPrice(card.kgPriceText);

      // Peso variável com fração diferente de 1kg (ex: Repolho /1,5kg, Manga /700g, Ameixa /200g)
      const isVariableWeight =
        fractionKg !== undefined && Math.abs(fractionKg - 1) >= 0.05;

      const referenceUnitPrice =
        parsedKgPrice ??
        (fractionKg !== undefined && fractionKg > 0
          ? Math.round((unitPrice / fractionKg) * 100) / 100
          : undefined);

      products.push({
        title: card.title,
        unitPrice,
        ...(oldPrice !== undefined ? { oldPrice } : {}),
        ...(fractionKg !== undefined
          ? {
              measurementUnit: "kg" as const,
              unitMultiplier: fractionKg,
            }
          : {}),
        ...(referenceUnitPrice !== undefined
          ? {
              referenceUnitPrice,
              referenceUnitBasis: "kg" as const,
            }
          : {}),
        isVariableWeight,
        isClubPrice: card.isClubPrice,
        inStock: true,
        url: card.url || undefined,
      });
    }

    console.log(
      `[Kawakami] Parse SPA concluído para "${query}": ${products.length} ${products.length === 1 ? "produto disponível extraído" : "produtos disponíveis extraídos"} de ${rawCards.length} ${rawCards.length === 1 ? "card" : "cards"}.`
    );

    return {
      products,
      searchPageUrl,
    };
  },
};

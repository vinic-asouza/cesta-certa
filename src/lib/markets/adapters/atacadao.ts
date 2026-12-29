import { z } from "zod";
import { getMarketDefinition } from "../catalog";
import { dismissBlockingModal } from "../cep-utils";
import type {
  AdapterSearchResult,
  MarketAdapter,
  RawAdapterProduct,
} from "../types";

type ScraperPage = Parameters<MarketAdapter["applyCep"]>[0]["page"];

const DEFAULT_ATACADAO_SELLER = "atacadaobr60";
const DEFAULT_ATACADAO_CEP = "02170901";

const AtacadaoOfferSchema = z.object({
  price: z.number(),
  listPrice: z.number().optional(),
  minQuantity: z.number().optional(),
  seller: z
    .object({
      identifier: z.string().optional(),
    })
    .optional(),
});

const AtacadaoProductNodeSchema = z.object({
  id: z.string().optional(),
  slug: z.string(),
  name: z.string(),
  measurementUnit: z.string().optional(),
  unitMultiplier: z.number().optional(),
  offers: z
    .object({
      highPrice: z.number().optional(),
      lowPrice: z.number().optional(),
      offers: z.array(AtacadaoOfferSchema).default([]),
    })
    .optional(),
});

const AtacadaoProductsQueryResponseSchema = z.object({
  data: z
    .object({
      search: z
        .object({
          products: z
            .object({
              edges: z
                .array(
                  z.object({
                    node: AtacadaoProductNodeSchema,
                  })
                )
                .default([]),
            })
            .optional(),
        })
        .optional(),
    })
    .optional(),
  errors: z.array(z.unknown()).optional(),
});

interface RegionalizationState {
  postalCode?: string;
  seller?: string;
  displayedLocation?: string;
}

async function readAtacadaoRegionalizationState(
  page: ScraperPage
): Promise<RegionalizationState> {
  try {
    return await page.evaluate(() => {
      let cookiePostalCode: string | undefined;
      let cookieSeller: string | undefined;

      const rawCookie = document.cookie
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith("regionalization="));

      if (rawCookie) {
        try {
          const decoded = decodeURIComponent(
            rawCookie.slice("regionalization=".length)
          );
          const parsed = JSON.parse(decoded) as {
            postalCode?: string;
            seller?: string;
          };
          cookiePostalCode = parsed.postalCode;
          cookieSeller = parsed.seller;
        } catch {
          // ignora cookie malformado
        }
      }

      const lsPostalCode = window.localStorage.getItem("vtex:postalCode") || undefined;
      const lsSeller = window.localStorage.getItem("seller") || undefined;

      let sellerText: string | undefined;
      for (const el of Array.from(
        document.querySelectorAll(
          '[data-test-id="regionalization-bar-seller-delivery-by"]'
        )
      )) {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0
        ) {
          sellerText = (el as HTMLElement).innerText
            ?.replace(/\s+/g, " ")
            .trim();
          break;
        }
      }

      let cepText: string | undefined;
      for (const el of Array.from(
        document.querySelectorAll(
          '[data-test-id="regionalization-bar-desktop-cep"], [data-test-id="regionalization-bar-mobile-cep"]'
        )
      )) {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0
        ) {
          cepText = (el as HTMLElement).innerText
            ?.replace(/\s+/g, " ")
            .trim();
          break;
        }
      }

      const displayedLocation =
        sellerText && cepText
          ? `${sellerText} para o CEP ${cepText}`
          : sellerText || cepText || undefined;

      return {
        postalCode: cookiePostalCode || lsPostalCode || cepText,
        seller: cookieSeller || lsSeller,
        displayedLocation,
      };
    });
  } catch {
    return {};
  }
}

function isCepConfirmedInState(
  state: RegionalizationState,
  cleanCepDigits: string
): boolean {
  const stateDigits = state.postalCode?.replace(/\D/g, "") ?? "";
  if (!stateDigits || stateDigits !== cleanCepDigits) {
    return false;
  }
  if (!state.seller) {
    return false;
  }
  // Garante que não ficou preso na loja padrão Vila Maria quando o usuário pediu outro CEP
  if (
    cleanCepDigits !== DEFAULT_ATACADAO_CEP &&
    state.seller === DEFAULT_ATACADAO_SELLER
  ) {
    return false;
  }
  return true;
}

async function waitAndClickVisibleSelector(
  page: ScraperPage,
  selectors: string[],
  timeoutMs = 10000
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const clicked = await page.evaluate((candidateSelectors: string[]) => {
      for (const selector of candidateSelectors) {
        const elements = Array.from(document.querySelectorAll(selector));
        for (const el of elements) {
          const style = window.getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          if (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            rect.width > 0 &&
            rect.height > 0
          ) {
            (el as HTMLElement).click();
            return true;
          }
        }
      }
      return false;
    }, selectors);

    if (clicked) {
      return true;
    }

    await page.waitForTimeout(350);
  }

  return false;
}

async function waitAndClickButtonByText(
  page: ScraperPage,
  pattern: string,
  scopeSelector?: string,
  timeoutMs = 10000
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const clicked = await page.evaluate(
      (args: { rawPattern: string; scope: string | null }) => {
        const regex = new RegExp(args.rawPattern, "i");
        const root: ParentNode | null = args.scope
          ? document.querySelector(args.scope)
          : document;
        if (!root) {
          return false;
        }
        const buttons = Array.from(root.querySelectorAll("button"));
        for (const btn of buttons) {
          if (btn.disabled) continue;
          const style = window.getComputedStyle(btn);
          const rect = btn.getBoundingClientRect();
          if (
            style.display === "none" ||
            style.visibility === "hidden" ||
            rect.width <= 0 ||
            rect.height <= 0
          ) {
            continue;
          }
          const label = (
            btn.innerText ||
            btn.getAttribute("aria-label") ||
            ""
          ).trim();
          if (regex.test(label)) {
            btn.click();
            return true;
          }
        }
        return false;
      },
      { rawPattern: pattern, scope: scopeSelector ?? null }
    );

    if (clicked) {
      return true;
    }

    await page.waitForTimeout(350);
  }

  return false;
}

async function waitForSelectorVisible(
  page: ScraperPage,
  selectors: string[],
  timeoutMs = 12000
): Promise<string | null> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const matched = await page.evaluate((candidateSelectors: string[]) => {
      for (const selector of candidateSelectors) {
        const el = document.querySelector(selector);
        if (!el) continue;
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0
        ) {
          return selector;
        }
      }
      return null;
    }, selectors);

    if (matched) {
      return matched;
    }

    await page.waitForTimeout(350);
  }

  return null;
}

async function waitForNumberOrRejection(
  page: ScraperPage,
  timeoutMs = 12000
): Promise<{
  status: "number" | "rejected" | "timeout";
  selector?: string;
  rejectionText?: string;
}> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const result = await page.evaluate(() => {
      const unavailable = document.querySelector(
        '[data-testid="unavailable-step"]'
      ) as HTMLElement | null;
      if (unavailable) {
        const style = window.getComputedStyle(unavailable);
        const rect = unavailable.getBoundingClientRect();
        if (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0
        ) {
          return {
            status: "rejected" as const,
            rejectionText: unavailable.innerText.replace(/\s+/g, " ").trim(),
          };
        }
      }

      const numberSelectors = [
        '[id^="headlessui-dialog-panel"] input[placeholder="Ex: 6157"]',
        'input[placeholder="Ex: 6157"]',
        'input[placeholder="123"]',
      ];
      for (const selector of numberSelectors) {
        const el = document.querySelector(selector);
        if (!el) continue;
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0
        ) {
          return { status: "number" as const, selector };
        }
      }

      for (const btn of Array.from(document.querySelectorAll("button"))) {
        const style = window.getComputedStyle(btn);
        const rect = btn.getBoundingClientRect();
        if (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0 &&
          /tentar outro cep/i.test(btn.innerText || "")
        ) {
          return {
            status: "rejected" as const,
            rejectionText: "Ainda não atendemos essa região no Atacadão.",
          };
        }
      }

      return { status: "pending" as const };
    });

    if (result.status === "number" || result.status === "rejected") {
      return result;
    }

    await page.waitForTimeout(400);
  }

  return { status: "timeout" };
}

async function waitForRegionalizationConfirmed(
  page: ScraperPage,
  cleanCepDigits: string,
  timeoutMs = 15000
): Promise<{ confirmed: boolean; state: RegionalizationState }> {
  const deadline = Date.now() + timeoutMs;
  let lastState: RegionalizationState = {};

  while (Date.now() < deadline) {
    lastState = await readAtacadaoRegionalizationState(page);
    if (isCepConfirmedInState(lastState, cleanCepDigits)) {
      // Aguarda brevemente a hidratação da barra visível de CEP se ela ainda não atualizou
      if (!lastState.displayedLocation) {
        const uiDeadline = Math.min(deadline, Date.now() + 2000);
        while (Date.now() < uiDeadline) {
          await page.waitForTimeout(300);
          const refreshed = await readAtacadaoRegionalizationState(page);
          if (refreshed.displayedLocation) {
            lastState = refreshed;
            break;
          }
        }
      }
      return { confirmed: true, state: lastState };
    }
    await page.waitForTimeout(500);
  }

  return { confirmed: false, state: lastState };
}

function mapMeasurementUnit(
  raw?: string
): RawAdapterProduct["measurementUnit"] {
  const normalized = raw?.trim().toLowerCase();
  if (
    normalized === "kg" ||
    normalized === "l" ||
    normalized === "g" ||
    normalized === "ml" ||
    normalized === "un"
  ) {
    return normalized;
  }
  return undefined;
}

export const atacadaoAdapter: MarketAdapter = {
  definition: getMarketDefinition("atacadao"),

  async applyCep({ page, cep, cleanCepDigits, expectedCity }) {
    try {
      const initialState = await readAtacadaoRegionalizationState(page);
      if (isCepConfirmedInState(initialState, cleanCepDigits)) {
        return {
          cepApplied: true,
          sellerId: initialState.seller,
          displayedLocation: initialState.displayedLocation,
        };
      }

      // 1. Abrir modal de regionalização (desktop, mobile ou botão do tooltip "Informar Localização")
      console.log("[Atacadão] Etapa 1: abrindo modal de regionalização...");
      const openedViaTestId = await waitAndClickVisibleSelector(
        page,
        [
          'button[data-test-id="regionalization-bar-zip-btn-desktop"]',
          'button[data-test-id="regionalization-bar-zip-btn-mobile"]',
        ],
        5000
      );

      if (!openedViaTestId) {
        const openedViaText = await waitAndClickButtonByText(
          page,
          "informar localização|entregue no cep",
          undefined,
          6000
        );
        if (!openedViaText) {
          throw new Error(
            "Não foi possível abrir o modal de regionalização do Atacadão."
          );
        }
      }

      // 2. Selecionar "Entrega em Casa" dentro do modal Headless UI
      console.log('[Atacadão] Etapa 2: clicando em "Entrega em Casa"...');
      const clickedDelivery = await waitAndClickButtonByText(
        page,
        "entrega em casa",
        '[id^="headlessui-dialog-panel"]',
        10000
      );
      if (!clickedDelivery) {
        throw new Error('Opção "Entrega em Casa" não apareceu no modal.');
      }

      // 3. Digitar os 8 dígitos do CEP em input#location-search (a máscara formata e avança sozinha)
      console.log(`[Atacadão] Etapa 3: digitando CEP ${cep}...`);
      const cepSelector = await waitForSelectorVisible(
        page,
        [
          "input#location-search",
          'input[name="location-search"]',
          'input[placeholder="00000-000"]',
        ],
        10000
      );
      if (!cepSelector) {
        throw new Error("Campo input#location-search não ficou visível.");
      }

      const cepInput = page.locator(cepSelector);
      await cepInput.click();
      await cepInput.fill("");
      await cepInput.type(cleanCepDigits);

      // 4. Aguardar tela "Confirme seu endereço" (campo Número obrigatório) ou recusa de região
      const stepResult = await waitForNumberOrRejection(page, 12000);
      console.log(`[Atacadão] Etapa 4: pós-CEP -> ${stepResult.status}`);

      if (stepResult.status === "rejected") {
        await dismissBlockingModal(page);
        return {
          cepApplied: false,
          displayedLocation: initialState.displayedLocation,
          rejectionReason:
            stepResult.rejectionText ||
            `O CEP ${cep} não é atendido pelo Atacadão online.`,
        };
      }

      if (stepResult.status === "number" && stepResult.selector) {
        const numberInput = page.locator(stepResult.selector);
        await numberInput.click();
        await numberInput.fill("100");
        await page.waitForTimeout(400);

        const clickedConfirm = await waitAndClickButtonByText(
          page,
          "^confirmar$",
          '[id^="headlessui-dialog-panel"]',
          6000
        );
        if (!clickedConfirm) {
          throw new Error('Botão "Confirmar" não ficou disponível no modal.');
        }

        // 5. Confirmar via cookie `regionalization` + `localStorage.seller` + header visível
        console.log("[Atacadão] Etapa 5: confirmando cookie regionalization e seller...");
        const verification = await waitForRegionalizationConfirmed(
          page,
          cleanCepDigits,
          15000
        );

        if (verification.confirmed) {
          const displayedLocation =
            verification.state.displayedLocation ??
            (expectedCity ? `CEP ${cep} (${expectedCity})` : `CEP ${cep}`);
          console.log(
            `[Atacadão] CEP confirmado: ${displayedLocation} (seller: ${verification.state.seller})`
          );
          return {
            cepApplied: true,
            sellerId: verification.state.seller,
            displayedLocation,
          };
        }

        return {
          cepApplied: false,
          displayedLocation: verification.state.displayedLocation,
          rejectionReason: `O Atacadão não confirmou a troca para o CEP ${cep} (permaneceu em ${verification.state.displayedLocation ?? "loja padrão"}).`,
        };
      }

      await dismissBlockingModal(page);
      return {
        cepApplied: false,
        displayedLocation: initialState.displayedLocation,
        rejectionReason: `Tempo esgotado aguardando confirmação de endereço para o CEP ${cep}.`,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro inesperado ao configurar CEP no Atacadão.";
      console.warn(`[Atacadão] Falha ao configurar CEP: ${message}`);
      await dismissBlockingModal(page);
      const fallbackState = await readAtacadaoRegionalizationState(page);
      return {
        cepApplied: false,
        displayedLocation: fallbackState.displayedLocation,
        rejectionReason: message,
      };
    }
  },

  async searchProducts({ page }, query, cepState): Promise<AdapterSearchResult> {
    if (!cepState.sellerId) {
      throw new Error(
        "Seller do Atacadão não confirmado; busca GraphQL abortada."
      );
    }

    const origin = await page.evaluate(() => window.location.origin);
    const regionId = Buffer.from(`SW#${cepState.sellerId}`).toString("base64");
    const variables = {
      first: 20,
      after: "0",
      sort: "score_desc",
      term: query,
      selectedFacets: [
        { key: "region-id", value: regionId },
        {
          key: "channel",
          value: JSON.stringify({
            salesChannel: "1",
            seller: cepState.sellerId,
            regionId,
          }),
        },
        { key: "locale", value: "pt-BR" },
      ],
    };

    const gqlUrl = `${origin}/api/graphql?operationName=ProductsQuery&variables=${encodeURIComponent(
      JSON.stringify(variables)
    )}`;
    const searchPageUrl = `${origin}/s?q=${encodeURIComponent(query)}&sort=score_desc&page=0`;

    console.log(
      `[Atacadão] Executando GraphQL ProductsQuery para "${query}" (seller=${cepState.sellerId}, regionId=${regionId})...`
    );
    // Executa o fetch GraphQL dentro da sessão autenticada pelo Cloudflare no browser
    const fetchResult = await page.evaluate(async (url: string) => {
      const response = await fetch(url, {
        method: "GET",
        credentials: "include",
        headers: {
          accept: "application/json",
        },
      });
      const text = await response.text();
      return {
        ok: response.ok,
        status: response.status,
        text,
      };
    }, gqlUrl);

    console.log(
      `[Atacadão] ProductsQuery "${query}" -> HTTP ${fetchResult.status}`
    );

    if (!fetchResult.ok) {
      throw new Error(
        `ProductsQuery do Atacadão retornou HTTP ${fetchResult.status}.`
      );
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(fetchResult.text);
    } catch {
      throw new Error("Resposta inválida (não-JSON) da ProductsQuery do Atacadão.");
    }

    const parsed = AtacadaoProductsQueryResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new Error(
        `Schema Zod inválido na ProductsQuery do Atacadão: ${parsed.error.message}`
      );
    }

    const edges = parsed.data.data?.search?.products?.edges ?? [];
    const products: RawAdapterProduct[] = [];

    for (const edge of edges) {
      const node = edge.node;
      const allOffers = (node.offers?.offers ?? []).filter(
        (offer) => Number.isFinite(offer.price) && offer.price > 0
      );

      if (allOffers.length === 0) {
        continue;
      }

      // Preço unitário: oferta com minQuantity === 1 (ou maior preço caso minQuantity não venha)
      const unitOffer =
        allOffers.find((offer) => (offer.minQuantity ?? 1) === 1) ??
        [...allOffers].sort((a, b) => b.price - a.price)[0];

      // Preço de atacado: menor oferta com minQuantity > 1
      const wholesaleOffer = [...allOffers]
        .filter((offer) => (offer.minQuantity ?? 1) > 1)
        .sort((a, b) => a.price - b.price)[0];

      const measurementUnit = mapMeasurementUnit(node.measurementUnit);
      const unitMultiplier =
        typeof node.unitMultiplier === "number" &&
        Number.isFinite(node.unitMultiplier) &&
        node.unitMultiplier > 0
          ? node.unitMultiplier
          : undefined;

      const isVariableWeight =
        measurementUnit === "kg" &&
        unitMultiplier !== undefined &&
        unitMultiplier < 1;

      // Na API do Atacadão, em peso variável (ex: Banana Nanica, unitMultiplier=0.15),
      // unitOffer.price já é o R$/kg (4.99), e a fração exibida no site é price * unitMultiplier (0.75).
      const displayedUnitPrice = isVariableWeight
        ? Math.round(unitOffer.price * unitMultiplier * 100) / 100
        : Math.round(unitOffer.price * 100) / 100;

      const oldPrice =
        typeof unitOffer.listPrice === "number" &&
        unitOffer.listPrice > unitOffer.price
          ? Math.round(unitOffer.listPrice * 100) / 100
          : undefined;

      products.push({
        title: node.name.trim(),
        unitPrice: displayedUnitPrice,
        ...(oldPrice !== undefined ? { oldPrice } : {}),
        ...(wholesaleOffer && wholesaleOffer.price < unitOffer.price
          ? {
              wholesalePrice: Math.round(wholesaleOffer.price * 100) / 100,
              wholesaleMinQty: wholesaleOffer.minQuantity,
            }
          : {}),
        ...(measurementUnit ? { measurementUnit } : {}),
        ...(unitMultiplier !== undefined ? { unitMultiplier } : {}),
        ...(isVariableWeight
          ? {
              referenceUnitPrice: Math.round(unitOffer.price * 100) / 100,
              referenceUnitBasis: "kg" as const,
            }
          : {}),
        isVariableWeight,
        isClubPrice: false,
        inStock: true,
        url: `${origin}/${node.slug.replace(/^\/+/, "")}/p`,
      });
    }

    console.log(
      `[Atacadão] ProductsQuery "${query}" concluída: ${products.length} produtos válidos de ${edges.length} edges.`
    );

    return {
      products,
      searchPageUrl,
    };
  },
};

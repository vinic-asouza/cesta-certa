import {
  Stagehand,
  browserbase,
  type StagehandBrowser,
} from "@browserbasehq/stagehand";
import type {
  CompareProgressEvent,
  MarketCompareResult,
  MarketItemResult,
  ScrapedProduct,
  WinnerSummary,
} from "./compare-types";
import type { MarketId } from "./markets/catalog";
import { normalizeTextForMatch, resolveCityByCep } from "./markets/cep-utils";
import { getMarketAdapter } from "./markets/registry";
import type { CepApplyResult, RawAdapterProduct } from "./markets/types";
import { recordSessionUsage } from "./usage-tracker";

const LACTOSE_FREE_REGEX =
  /zero\s*[-–]?\s*lactose|sem\s*lactose|0%\s*lactose|lactose\s*free/i;

const INTEGRAL_REGEX = /\bintegra(?:l|is)\b/i;

// Em laticínios, "integral" é a versão padrão (oposta a desnatado/semidesnatado)
const DAIRY_DEFAULT_INTEGRAL_REGEX =
  /\b(leite|iogurte|coalhada|requeijao|queijo)\b/i;

const STOPWORDS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "com",
  "para",
  "por",
  "em",
  "no",
  "na",
  "e",
  "ou",
  "a",
  "o",
  "as",
  "os",
  "un",
  "und",
  "unid",
  "unidade",
  "unidades",
  "pct",
  "pacote",
  "tp",
  "pet",
  "uht",
  "longa",
  "vida",
]);

interface ParsedMeasure {
  kind: "weight" | "volume";
  baseAmount: number; // gramas para weight, ml para volume
}

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Variável de ambiente obrigatória ausente no servidor: ${name}`
    );
  }
  return value;
}

function normalizeUrlForComparison(url: URL): string {
  const normalizedPath = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${normalizedPath}${url.search}`;
}

function normalizeProductUrl(
  rawUrl: string | undefined,
  marketBaseUrl: string,
  searchPageUrl?: string
): { url?: string; hasSpecificUrl: boolean } {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return { url: undefined, hasSpecificUrl: false };
  }

  try {
    const resolved = new URL(trimmed, marketBaseUrl);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return { url: undefined, hasSpecificUrl: false };
    }

    const base = new URL(marketBaseUrl);
    const resolvedComparable = normalizeUrlForComparison(resolved);
    const isSameAsHome = resolvedComparable === normalizeUrlForComparison(base);

    let isSameAsSearchPage = false;
    if (searchPageUrl) {
      try {
        const searchUrl = new URL(searchPageUrl);
        isSameAsSearchPage =
          resolvedComparable === normalizeUrlForComparison(searchUrl);
      } catch {
        isSameAsSearchPage = false;
      }
    }

    return {
      url: resolved.toString(),
      hasSpecificUrl: !isSameAsHome && !isSameAsSearchPage,
    };
  } catch {
    return { url: undefined, hasSpecificUrl: false };
  }
}

function parseMeasureFromText(text: string): ParsedMeasure | null {
  const normalized = normalizeTextForMatch(text);

  const kgMatch = normalized.match(/\b(\d+(?:[.,]\d+)?)\s*(?:kg|quilos?|kilos?)\b/);
  if (kgMatch) {
    const value = Number.parseFloat(kgMatch[1].replace(",", "."));
    if (Number.isFinite(value) && value > 0) {
      return { kind: "weight", baseAmount: Math.round(value * 1000) };
    }
  }

  const gMatch = normalized.match(/\b(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramas?)\b/);
  if (gMatch) {
    const value = Number.parseFloat(gMatch[1].replace(",", "."));
    if (Number.isFinite(value) && value > 0) {
      return { kind: "weight", baseAmount: Math.round(value) };
    }
  }

  const literMatch = normalized.match(
    /\b(\d+(?:[.,]\d+)?)\s*(?:l|lt|lts|litros?)\b/
  );
  if (literMatch) {
    const value = Number.parseFloat(literMatch[1].replace(",", "."));
    if (Number.isFinite(value) && value > 0) {
      return { kind: "volume", baseAmount: Math.round(value * 1000) };
    }
  }

  const mlMatch = normalized.match(/\b(\d+(?:[.,]\d+)?)\s*ml\b/);
  if (mlMatch) {
    const value = Number.parseFloat(mlMatch[1].replace(",", "."));
    if (Number.isFinite(value) && value > 0) {
      return { kind: "volume", baseAmount: Math.round(value) };
    }
  }

  return null;
}

function parseRequestedWeightGrams(searchedItem: string): number | null {
  const measure = parseMeasureFromText(searchedItem);
  return measure && measure.kind === "weight" ? measure.baseAmount : null;
}

function formatWeightLabel(grams: number): string {
  if (grams >= 1000 && grams % 1000 === 0) {
    return `${grams / 1000}kg`;
  }
  if (grams >= 1000) {
    return `${(grams / 1000).toFixed(2).replace(".", ",")}kg`;
  }
  return `${grams}g`;
}

function formatBrlShort(value: number): string {
  return `R$ ${value.toFixed(2).replace(".", ",")}`;
}

function formatReferenceUnitLabel(
  price: number,
  basis: "kg" | "l" | "g" | "ml" | "un"
): string {
  const basisLabel = basis === "l" ? "L" : basis;
  return `${formatBrlShort(price)}/${basisLabel}`;
}

function stripMeasureTokens(normalizedText: string): string {
  return normalizedText
    .replace(
      /\b\d+(?:[.,]\d+)?\s*(?:kg|quilos?|kilos?|g|gr|gramas?|l|lt|lts|litros?|ml)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeSignificant(text: string): string[] {
  return stripMeasureTokens(normalizeTextForMatch(text))
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

function hasPhrase(normalizedText: string, pattern: RegExp): boolean {
  return pattern.test(normalizedText);
}

/**
 * Calcula um matchScore determinístico (0–100) entre o item pedido pelo usuário
 * e o título do produto retornado pela loja, sem custo ou latência de LLM.
 */
export function computeMatchScore(searchedItem: string, title: string): number {
  const normQuery = normalizeTextForMatch(searchedItem);
  const normTitle = normalizeTextForMatch(title);

  const queryTokens = tokenizeSignificant(searchedItem);
  const titleTokens = new Set(
    normTitle
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((t) => t.length >= 2)
  );

  if (queryTokens.length === 0) {
    return 50;
  }

  // Verifica o token âncora (primeiro termo relevante, ex: "banana", "leite", "arroz")
  const primaryToken = queryTokens[0];
  const hasPrimary =
    titleTokens.has(primaryToken) ||
    normTitle.includes(primaryToken) ||
    (primaryToken.endsWith("s") && titleTokens.has(primaryToken.slice(0, -1)));

  let matchedCount = 0;
  for (const token of queryTokens) {
    const singular = token.endsWith("s") ? token.slice(0, -1) : token;
    if (
      titleTokens.has(token) ||
      titleTokens.has(singular) ||
      normTitle.includes(token)
    ) {
      matchedCount += 1;
    }
  }

  const coverageRatio = matchedCount / queryTokens.length;
  let score = Math.round(coverageRatio * 65);

  if (matchedCount === queryTokens.length) {
    score += 15;
  }

  // Se o produto principal não aparece no título, limita severamente o score
  if (!hasPrimary) {
    score = Math.min(score, 20);
  }

  // Correspondência de peso / volume (ex: 1L vs 1000ml, 5kg vs 5000g)
  const queryMeasure = parseMeasureFromText(searchedItem);
  const titleMeasure = parseMeasureFromText(title);

  if (queryMeasure) {
    if (titleMeasure && titleMeasure.kind === queryMeasure.kind) {
      const diffRatio =
        Math.abs(titleMeasure.baseAmount - queryMeasure.baseAmount) /
        queryMeasure.baseAmount;
      if (diffRatio <= 0.05) {
        score += 20;
      } else if (diffRatio <= 0.25) {
        score -= 5;
      } else {
        score -= 30;
      }
    } else if (titleMeasure && titleMeasure.kind !== queryMeasure.kind) {
      score -= 25;
    }
  } else {
    // Usuário não especificou peso/volume (ex: "Banana Nanica"): concede o bônus base
    score += 20;
  }

  // Penaliza kits/fardos/caixas fechadas quando o usuário não pediu
  const queryWantsPack = /\b(fardo|pack|caixa|cx|kit|atacado|c\/\s*\d+|com\s+\d+\s+un)/i.test(
    normQuery
  );
  const titleIsPack = /\b(fardo|pack|caixa\s+com|cx\s+c\/|kit\s+c\/|c\/\s*\d+\s*(?:un|l|ml|g|kg)|com\s+\d+\s*un)/i.test(
    normTitle
  );
  if (!queryWantsPack && titleIsPack) {
    score -= 35;
  }

  // Penalizações para variantes específicas não solicitadas
  const unwantedRules: Array<{
    queryGuard: RegExp;
    titleFlag: RegExp;
    penalty: number;
  }> = [
    {
      queryGuard: LACTOSE_FREE_REGEX,
      titleFlag: LACTOSE_FREE_REGEX,
      penalty: 35,
    },
    {
      queryGuard: /\b(desnatad|semidesnatad|semi\s*desnatad)/,
      titleFlag: /\b(desnatad|semidesnatad|semi\s*desnatad)/,
      penalty: 30,
    },
    {
      queryGuard: /\bcondensad/,
      titleFlag: /\bcondensad/,
      penalty: 45,
    },
    {
      queryGuard: /\b(em\s+po|po\b|instantane)/,
      titleFlag: /\b(em\s+po|instantane)/,
      penalty: 45,
    },
    {
      queryGuard: /\b(creme\s+de\s+leite|doce\s+de\s+leite|leite\s+de\s+coco|bebida\s+lactea|composto\s+lacteo|fermentad|achocolatad|soja|aveia|amendoa|vegetal)/,
      titleFlag: /\b(creme\s+de\s+leite|doce\s+de\s+leite|leite\s+de\s+coco|bebida\s+lactea|composto\s+lacteo|fermentad|achocolatad|soja|aveia|amendoa|vegetal)/,
      penalty: 45,
    },
    {
      queryGuard: /\b(doce|bala|biscoito|bolacha|bolo|geleia|passa|desidratad|chips|vitamina|iogurte|sorvete|shampoo|sabonete|sabor|farinha|nectar|suco|refrigerante)/,
      titleFlag: /\b(doce|bala|biscoito|bolacha|bolo|geleia|passa|desidratad|chips|vitamina|iogurte|sorvete|shampoo|sabonete|sabor|farinha|nectar|suco|refrigerante)/,
      penalty: 45,
    },
  ];

  for (const rule of unwantedRules) {
    if (!hasPhrase(normQuery, rule.queryGuard) && hasPhrase(normTitle, rule.titleFlag)) {
      score -= rule.penalty;
    }
  }

  // Regra geral de itens integrais: só prioriza/aceita sem penalidade quando "integral" está explícito na busca
  // (exceto para laticínios, onde "integral" é a versão padrão)
  const isDairyQuery = DAIRY_DEFAULT_INTEGRAL_REGEX.test(normQuery);
  const wantsIntegral = INTEGRAL_REGEX.test(normQuery);
  const titleIsIntegral = INTEGRAL_REGEX.test(normTitle);
  if (!isDairyQuery && !wantsIntegral && titleIsIntegral) {
    score -= 30;
  }

  // Regras específicas de arroz (se usuário não pediu parboilizado/especiais)
  if (queryTokens.includes("arroz")) {
    const specialRiceRules: Array<{ pattern: RegExp; penalty: number }> = [
      { pattern: /\bparboilizad/, penalty: 25 },
      { pattern: /\b(arboreo|japones|negro|vermelho|basmati|jasmin|risoto|sushi|carnaroli)/, penalty: 35 },
    ];
    for (const rule of specialRiceRules) {
      if (!hasPhrase(normQuery, rule.pattern) && hasPhrase(normTitle, rule.pattern)) {
        score -= rule.penalty;
      }
    }
  }

  return Math.max(0, Math.min(100, score));
}

function normalizeAdapterProduct(
  raw: RawAdapterProduct,
  marketBaseUrl: string,
  searchedItem: string,
  searchPageUrl?: string
): ScrapedProduct {
  const { url, hasSpecificUrl } = normalizeProductUrl(
    raw.url,
    marketBaseUrl,
    searchPageUrl
  );

  const title = raw.title.trim();
  const matchScore = computeMatchScore(searchedItem, title);
  const roundedRawPrice = Math.round(raw.unitPrice * 100) / 100;
  const parsedTitleMeasure = parseMeasureFromText(title);

  let referenceUnitPrice =
    typeof raw.referenceUnitPrice === "number" &&
    Number.isFinite(raw.referenceUnitPrice) &&
    raw.referenceUnitPrice > 0
      ? Math.round(raw.referenceUnitPrice * 100) / 100
      : undefined;
  let referenceUnitBasis = raw.referenceUnitBasis;

  const packageWeightGrams =
    raw.isVariableWeight &&
    raw.measurementUnit === "kg" &&
    typeof raw.unitMultiplier === "number" &&
    raw.unitMultiplier > 0
      ? Math.round(raw.unitMultiplier * 1000)
      : parsedTitleMeasure?.baseAmount;

  // Detecta pacotes de peso aproximado (ex: Confiança "Banana Nanica 1,2kg - Aproximadamente 8 Unidades")
  const isApproxWeightPackage =
    !raw.isVariableWeight &&
    parsedTitleMeasure?.kind === "weight" &&
    /\baprox(?:imadamente)?\.?\b/i.test(title) &&
    Math.abs(parsedTitleMeasure.baseAmount - 1000) >= 50;

  const shouldNormalizeByKg = raw.isVariableWeight || isApproxWeightPackage;

  let finalPrice = roundedRawPrice;
  let priceScaleFactor = 1;
  let priceNormalizedNote: string | undefined;

  if (shouldNormalizeByKg) {
    const requestedGrams = parseRequestedWeightGrams(searchedItem);
    const targetGrams = requestedGrams ?? 1000;

    let computedPricePerKg: number | undefined;
    if (
      isApproxWeightPackage &&
      parsedTitleMeasure &&
      parsedTitleMeasure.baseAmount > 0
    ) {
      // Sempre calcula a partir do peso real no título (evita R$/kg errado do varejista)
      computedPricePerKg =
        (roundedRawPrice / parsedTitleMeasure.baseAmount) * 1000;
    } else if (referenceUnitBasis === "kg" && referenceUnitPrice) {
      computedPricePerKg = referenceUnitPrice;
    } else if (packageWeightGrams && packageWeightGrams > 0) {
      computedPricePerKg = (roundedRawPrice / packageWeightGrams) * 1000;
    }

    if (
      computedPricePerKg !== undefined &&
      Number.isFinite(computedPricePerKg) &&
      computedPricePerKg > 0
    ) {
      referenceUnitPrice = Math.round(computedPricePerKg * 100) / 100;
      referenceUnitBasis = "kg";

      const computedPrice =
        Math.round(((computedPricePerKg * targetGrams) / 1000) * 100) / 100;

      if (Math.abs(computedPrice - roundedRawPrice) >= 0.05) {
        finalPrice = computedPrice;
        priceScaleFactor = computedPrice / roundedRawPrice;
        const targetLabel = formatWeightLabel(targetGrams);
        const fractionDetail = packageWeightGrams
          ? `${formatBrlShort(roundedRawPrice)} por aprox. ${formatWeightLabel(packageWeightGrams)}`
          : `${formatBrlShort(roundedRawPrice)} por fração`;
        priceNormalizedNote = `normalizado para ${targetLabel} (site exibe ${fractionDetail})`;
      }
    }
  } else if (parsedTitleMeasure && parsedTitleMeasure.baseAmount > 0) {
    // Sempre prioriza nosso cálculo próprio de R$/kg ou R$/L a partir do peso/volume no título,
    // pois varejistas exibem valores inconsistentes (ex: Arroz 5kg como R$ 25,49/KG ou arredondamentos /100g).
    if (parsedTitleMeasure.kind === "weight") {
      referenceUnitPrice =
        Math.round(((finalPrice / parsedTitleMeasure.baseAmount) * 1000) * 100) /
        100;
      referenceUnitBasis = "kg";
    } else if (parsedTitleMeasure.kind === "volume") {
      referenceUnitPrice =
        Math.round(((finalPrice / parsedTitleMeasure.baseAmount) * 1000) * 100) /
        100;
      referenceUnitBasis = "l";
    }
  }

  const referenceUnitPriceLabel =
    referenceUnitPrice !== undefined && referenceUnitBasis
      ? formatReferenceUnitLabel(referenceUnitPrice, referenceUnitBasis)
      : undefined;

  const scaledOldPrice =
    typeof raw.oldPrice === "number" && Number.isFinite(raw.oldPrice)
      ? Math.round(raw.oldPrice * priceScaleFactor * 100) / 100
      : undefined;
  const roundedOldPrice =
    scaledOldPrice !== undefined && scaledOldPrice > finalPrice
      ? scaledOldPrice
      : undefined;

  const roundedWholesalePrice =
    typeof raw.wholesalePrice === "number" &&
    Number.isFinite(raw.wholesalePrice) &&
    raw.wholesalePrice > 0 &&
    raw.wholesalePrice < finalPrice
      ? Math.round(raw.wholesalePrice * 100) / 100
      : undefined;
  const wholesaleMinQty =
    typeof raw.wholesaleMinQty === "number" &&
    Number.isFinite(raw.wholesaleMinQty) &&
    raw.wholesaleMinQty > 1
      ? Math.round(raw.wholesaleMinQty)
      : undefined;
  const wholesaleNote =
    roundedWholesalePrice !== undefined
      ? wholesaleMinQty !== undefined
        ? `Atacado: ${formatBrlShort(roundedWholesalePrice)} (a partir de ${wholesaleMinQty} unid.)`
        : `Atacado: ${formatBrlShort(roundedWholesalePrice)}`
      : undefined;

  return {
    title,
    price: finalPrice,
    ...(finalPrice !== roundedRawPrice ? { rawPrice: roundedRawPrice } : {}),
    ...(roundedOldPrice !== undefined ? { oldPrice: roundedOldPrice } : {}),
    ...(referenceUnitPrice !== undefined
      ? { unitPrice: referenceUnitPrice }
      : {}),
    ...(referenceUnitBasis ? { unitPriceBasis: referenceUnitBasis } : {}),
    ...(referenceUnitPriceLabel ? { referenceUnitPriceLabel } : {}),
    ...(packageWeightGrams !== undefined ? { packageWeightGrams } : {}),
    isVariableWeight: shouldNormalizeByKg,
    ...(priceNormalizedNote ? { priceNormalizedNote } : {}),
    ...(roundedWholesalePrice !== undefined
      ? { wholesalePrice: roundedWholesalePrice }
      : {}),
    ...(wholesaleMinQty !== undefined ? { wholesaleMinQty } : {}),
    ...(wholesaleNote ? { wholesaleNote } : {}),
    isClubPrice: raw.isClubPrice,
    inStock: raw.inStock,
    url,
    lactoseFree: LACTOSE_FREE_REGEX.test(title),
    matchScore,
    hasSpecificUrl,
  };
}

export function pickBestCandidate(
  candidates: ScrapedProduct[],
  searchedItem: string
): ScrapedProduct | null {
  const valid = candidates.filter(
    (product) =>
      product.inStock &&
      product.title.length > 0 &&
      Number.isFinite(product.price) &&
      product.price > 0 &&
      product.matchScore >= 35
  );

  if (valid.length === 0) {
    return null;
  }

  const normQuery = normalizeTextForMatch(searchedItem);
  const wantsLactoseFree = LACTOSE_FREE_REGEX.test(searchedItem);
  const isDairyQuery = DAIRY_DEFAULT_INTEGRAL_REGEX.test(normQuery);
  const wantsIntegral = INTEGRAL_REGEX.test(normQuery);

  const sorted = [...valid].sort((a, b) => {
    const aMatchesLactosePref = a.lactoseFree === wantsLactoseFree ? 1 : 0;
    const bMatchesLactosePref = b.lactoseFree === wantsLactoseFree ? 1 : 0;
    if (bMatchesLactosePref !== aMatchesLactosePref) {
      return bMatchesLactosePref - aMatchesLactosePref;
    }

    if (!isDairyQuery) {
      const aIsIntegral = INTEGRAL_REGEX.test(normalizeTextForMatch(a.title));
      const bIsIntegral = INTEGRAL_REGEX.test(normalizeTextForMatch(b.title));
      const aMatchesIntegralPref = aIsIntegral === wantsIntegral ? 1 : 0;
      const bMatchesIntegralPref = bIsIntegral === wantsIntegral ? 1 : 0;
      if (bMatchesIntegralPref !== aMatchesIntegralPref) {
        return bMatchesIntegralPref - aMatchesIntegralPref;
      }
    }

    // Se dois produtos têm matchScore praticamente equivalentes (diferença <= 5),
    // prioriza o de menor preço normalizado
    if (Math.abs(b.matchScore - a.matchScore) > 5) {
      return b.matchScore - a.matchScore;
    }

    if (a.price !== b.price) {
      return a.price - b.price;
    }

    return b.matchScore - a.matchScore;
  });

  return sorted[0];
}

export function calculateMarketTotal(items: MarketItemResult[]): number {
  const totalCents = items.reduce((sum, entry) => {
    if (!entry.selectedProduct) {
      return sum;
    }
    return sum + Math.round(entry.selectedProduct.price * 100);
  }, 0);

  return totalCents / 100;
}

export function determineWinningMarket(
  markets: MarketCompareResult[],
  totalItems: number
): WinnerSummary | null {
  // Exclui mercados sem CEP confirmado para nunca declarar vencedor com preço de outra região/loja
  const withProducts = markets.filter(
    (market) => market.cepApplied && market.foundCount > 0
  );
  if (withProducts.length === 0) {
    return null;
  }

  const completeMarkets = withProducts.filter(
    (market) => market.completeBasket
  );

  if (completeMarkets.length > 0) {
    const sorted = [...completeMarkets].sort((a, b) => a.total - b.total);
    const best = sorted[0];
    const secondBest = sorted[1];
    const savingsVsSecondBest = secondBest
      ? Math.round((secondBest.total - best.total) * 100) / 100
      : null;

    return {
      marketId: best.marketId,
      marketName: best.marketName,
      marketUrl: best.marketUrl,
      total: best.total,
      completeBasket: true,
      foundCount: best.foundCount,
      totalItems,
      savingsVsSecondBest,
    };
  }

  const sortedPartial = [...withProducts].sort((a, b) => {
    if (b.foundCount !== a.foundCount) {
      return b.foundCount - a.foundCount;
    }
    return a.total - b.total;
  });

  const bestPartial = sortedPartial[0];
  return {
    marketId: bestPartial.marketId,
    marketName: bestPartial.marketName,
    marketUrl: bestPartial.marketUrl,
    total: bestPartial.total,
    completeBasket: false,
    foundCount: bestPartial.foundCount,
    totalItems,
    savingsVsSecondBest: null,
  };
}

export async function scrapeMarketItems(params: {
  cep: string;
  expectedCity?: string;
  marketId: MarketId;
  items: string[];
  marketIndex?: number;
  totalMarkets?: number;
  onProgress?: (event: CompareProgressEvent) => void;
}): Promise<MarketCompareResult> {
  const {
    cep,
    marketId,
    items,
    marketIndex = 0,
    totalMarkets = 1,
    onProgress,
  } = params;
  const adapter = getMarketAdapter(marketId);
  const { definition } = adapter;

  const emit = (event: CompareProgressEvent) => {
    try {
      onProgress?.(event);
    } catch {
      // Nunca interrompe a coleta caso o listener de progresso falhe
    }
  };

  const browserbaseApiKey = getRequiredEnv("BROWSERBASE_API_KEY");
  const browserbaseProjectId = getRequiredEnv("BROWSERBASE_PROJECT_ID");

  const cleanCepDigits = cep.replace(/\D/g, "");
  const expectedCity = params.expectedCity ?? (await resolveCityByCep(cep));

  let browser: StagehandBrowser | undefined;
  let stagehand: Stagehand | undefined;
  const itemResults: MarketItemResult[] = [];
  let cepStatus: CepApplyResult = {
    cepApplied: false,
  };

  const marketStart = Date.now();
  try {
    emit({
      type: "market_start",
      marketId: definition.id,
      marketName: definition.name,
      marketIndex,
      totalMarkets,
    });
    console.log(
      `[${definition.name}] Abrindo sessão Browserbase para CEP ${cep} (${items.length} itens)...`
    );
    const launchStart = Date.now();
    browser = await browserbase.launch({
      apiKey: browserbaseApiKey,
      projectId: browserbaseProjectId,
    });

    stagehand = await Stagehand.create({
      browser,
      cache: false,
    });

    const page =
      (await stagehand.browser.context.activePage()) ??
      (await stagehand.browser.context.newPage());

    console.log(
      `[${definition.name}] Sessão aberta em ${((Date.now() - launchStart) / 1000).toFixed(1)}s. Navegando para ${definition.baseUrl}...`
    );
    await page.goto(definition.baseUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);

    const ctx = {
      page,
      cep,
      cleanCepDigits,
      expectedCity,
    };

    emit({
      type: "market_cep_configuring",
      marketId: definition.id,
      marketName: definition.name,
      cep,
    });
    console.log(`[${definition.name}] Iniciando configuração de CEP (${cep})...`);
    const cepStart = Date.now();
    cepStatus = await adapter.applyCep(ctx);
    emit({
      type: "market_cep_result",
      marketId: definition.id,
      marketName: definition.name,
      cepApplied: cepStatus.cepApplied,
      displayedLocation: cepStatus.displayedLocation,
    });
    console.log(
      `[${definition.name}] applyCep finalizado em ${((Date.now() - cepStart) / 1000).toFixed(1)}s | cepApplied=${cepStatus.cepApplied}${
        cepStatus.displayedLocation ? ` | local="${cepStatus.displayedLocation}"` : ""
      }${cepStatus.sellerId ? ` | seller=${cepStatus.sellerId}` : ""}${
        cepStatus.storeSlug ? ` | loja=${cepStatus.storeSlug}` : ""
      }`
    );

    // TRAVA DURA: nunca buscar itens se o CEP não foi confirmado na loja
    if (!cepStatus.cepApplied) {
      const blockedReason =
        cepStatus.rejectionReason ||
        "CEP não atendido ou não confirmado nesta rede — coleta bloqueada para evitar preços da loja padrão.";
      console.warn(
        `[${definition.name}] TRAVA DE CEP ATIVADA — coleta de itens bloqueada. Motivo: ${blockedReason}`
      );

      const blockedItems: MarketItemResult[] = items.map((item) => ({
        item,
        selectedProduct: null,
        candidates: [],
        error: "Coleta bloqueada: CEP não confirmado nesta rede.",
      }));

      emit({
        type: "market_done",
        marketId: definition.id,
        marketName: definition.name,
        marketIndex,
        totalMarkets,
        foundCount: 0,
        totalItems: items.length,
      });

      return {
        marketId: definition.id,
        marketName: definition.name,
        marketUrl: definition.baseUrl,
        cepApplied: false,
        ...(cepStatus.displayedLocation
          ? { displayedLocation: cepStatus.displayedLocation }
          : {}),
        items: blockedItems,
        total: 0,
        foundCount: 0,
        missingCount: items.length,
        completeBasket: false,
        error: blockedReason,
      };
    }

    for (const [index, item] of items.entries()) {
      const itemStart = Date.now();
      emit({
        type: "item_start",
        marketId: definition.id,
        marketName: definition.name,
        item,
        itemIndex: index,
        totalItems: items.length,
      });
      console.log(
        `[${definition.name}] [${index + 1}/${items.length}] Buscando "${item}"...`
      );
      try {
        const searchResult = await adapter.searchProducts(ctx, item, cepStatus);
        const candidates = searchResult.products.map((raw) =>
          normalizeAdapterProduct(
            raw,
            definition.baseUrl,
            item,
            searchResult.searchPageUrl
          )
        );
        const selectedProduct = pickBestCandidate(candidates, item);
        const itemElapsed = ((Date.now() - itemStart) / 1000).toFixed(1);

        if (selectedProduct) {
          const extras = [
            selectedProduct.referenceUnitPriceLabel,
            selectedProduct.priceNormalizedNote,
            selectedProduct.wholesaleNote,
            selectedProduct.isClubPrice ? "Selo Clube" : undefined,
          ].filter(Boolean);
          console.log(
            `[${definition.name}] [${index + 1}/${items.length}] "${item}" -> Selecionado em ${itemElapsed}s (${candidates.length} candidatos): "${selectedProduct.title}" | ${formatBrlShort(selectedProduct.price)} | Match ${selectedProduct.matchScore}%${
              extras.length > 0 ? ` | ${extras.join(" | ")}` : ""
            }`
          );
        } else {
          console.warn(
            `[${definition.name}] [${index + 1}/${items.length}] "${item}" -> Nenhum produto válido encontrado em ${itemElapsed}s (${candidates.length} candidatos brutos).`
          );
        }

        itemResults.push({
          item,
          selectedProduct,
          candidates,
          ...(selectedProduct
            ? {}
            : {
                error:
                  candidates.length > 0 &&
                  candidates.every((candidate) => !candidate.inStock)
                    ? "Produto encontrado, porém indisponível para este CEP."
                    : "Não encontrado ou indisponível nesta loja.",
              }),
        });
        emit({
          type: "item_done",
          marketId: definition.id,
          marketName: definition.name,
          item,
          itemIndex: index,
          totalItems: items.length,
          found: selectedProduct !== null,
          ...(selectedProduct ? { price: selectedProduct.price } : {}),
        });
      } catch (itemError) {
        const errMsg =
          itemError instanceof Error
            ? itemError.message
            : "Falha ao coletar item neste mercado.";
        console.error(
          `[${definition.name}] [${index + 1}/${items.length}] Erro ao buscar "${item}": ${errMsg}`
        );
        itemResults.push({
          item,
          selectedProduct: null,
          candidates: [],
          error: errMsg,
        });
        emit({
          type: "item_done",
          marketId: definition.id,
          marketName: definition.name,
          item,
          itemIndex: index,
          totalItems: items.length,
          found: false,
        });
      }
    }

    const foundCount = itemResults.filter(
      (entry) => entry.selectedProduct !== null
    ).length;
    const total = calculateMarketTotal(itemResults);
    emit({
      type: "market_done",
      marketId: definition.id,
      marketName: definition.name,
      marketIndex,
      totalMarkets,
      foundCount,
      totalItems: items.length,
    });
    console.log(
      `[${definition.name}] Coleta concluída em ${((Date.now() - marketStart) / 1000).toFixed(1)}s | ${foundCount}/${items.length} itens encontrados | Total: ${formatBrlShort(total)}`
    );

    return {
      marketId: definition.id,
      marketName: definition.name,
      marketUrl: definition.baseUrl,
      cepApplied: true,
      ...(cepStatus.displayedLocation
        ? { displayedLocation: cepStatus.displayedLocation }
        : {}),
      items: itemResults,
      total,
      foundCount,
      missingCount: items.length - foundCount,
      completeBasket: foundCount === items.length,
    };
  } catch (marketError) {
    const fallbackItems: MarketItemResult[] = items.map((item) => {
      const existing = itemResults.find((entry) => entry.item === item);
      if (existing) {
        return existing;
      }
      return {
        item,
        selectedProduct: null,
        candidates: [],
        error: "Sessão interrompida antes da coleta deste item.",
      };
    });

    const foundCount = fallbackItems.filter(
      (entry) => entry.selectedProduct !== null
    ).length;

    return {
      marketId: definition.id,
      marketName: definition.name,
      marketUrl: definition.baseUrl,
      cepApplied: cepStatus.cepApplied,
      ...(cepStatus.displayedLocation
        ? { displayedLocation: cepStatus.displayedLocation }
        : {}),
      items: fallbackItems,
      total: calculateMarketTotal(fallbackItems),
      foundCount,
      missingCount: items.length - foundCount,
      completeBasket: foundCount === items.length,
      error:
        marketError instanceof Error
          ? marketError.message
          : "Erro inesperado ao acessar o mercado.",
    };
  } finally {
    console.log(`[${definition.name}] Encerrando sessão Browserbase...`);
    let promptTokens = 0;
    let completionTokens = 0;
    let reasoningTokens = 0;
    let cachedInputTokens = 0;

    if (stagehand) {
      try {
        const metrics = await stagehand.metrics();
        promptTokens = metrics.totalPromptTokens ?? 0;
        completionTokens = metrics.totalCompletionTokens ?? 0;
        reasoningTokens = metrics.totalReasoningTokens ?? 0;
        cachedInputTokens = metrics.totalCachedInputTokens ?? 0;
      } catch (metricsError) {
        console.warn(
          `[${definition.name}] Não foi possível coletar métricas do Stagehand:`,
          metricsError
        );
      }

      await stagehand.close();
    }

    if (browser) {
      await browser.close();
    }

    const sessionMinutes = (Date.now() - marketStart) / 60_000;
    try {
      await recordSessionUsage({
        browserMinutes: sessionMinutes,
        promptTokens,
        completionTokens,
        reasoningTokens,
        cachedInputTokens,
      });
    } catch (usageError) {
      console.warn(
        `[${definition.name}] Falha ao registrar uso da sessão:`,
        usageError
      );
    }
  }
}

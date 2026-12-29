import type { MarketId } from "./markets/catalog";

export interface CompareRequest {
  cep: string;
  marketIds: MarketId[];
  items: string[];
}

export type UnitPriceBasis = "kg" | "l" | "g" | "ml" | "un";

export interface ScrapedProduct {
  title: string;
  price: number;
  rawPrice?: number;
  oldPrice?: number;
  unitPrice?: number;
  unitPriceBasis?: UnitPriceBasis;
  referenceUnitPriceLabel?: string;
  packageWeightGrams?: number;
  isVariableWeight: boolean;
  priceNormalizedNote?: string;
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  wholesaleNote?: string;
  isClubPrice: boolean;
  inStock: boolean;
  url?: string;
  lactoseFree: boolean;
  matchScore: number;
  hasSpecificUrl: boolean;
}

export interface MarketItemResult {
  item: string;
  selectedProduct: ScrapedProduct | null;
  candidates: ScrapedProduct[];
  error?: string;
}

export interface MarketCompareResult {
  marketId: MarketId;
  marketName: string;
  marketUrl: string;
  cepApplied: boolean;
  displayedLocation?: string;
  items: MarketItemResult[];
  total: number;
  foundCount: number;
  missingCount: number;
  completeBasket: boolean;
  error?: string;
}

export interface WinnerSummary {
  marketId: MarketId;
  marketName: string;
  marketUrl: string;
  total: number;
  completeBasket: boolean;
  foundCount: number;
  totalItems: number;
  savingsVsSecondBest: number | null;
}

export interface CompareResponse {
  cep: string;
  items: string[];
  markets: MarketCompareResult[];
  winner: WinnerSummary | null;
  generatedAt: string;
}

export type CompareProgressEvent =
  | { type: "cep_validating"; cep: string }
  | { type: "cep_validated"; cep: string; city?: string; state?: string }
  | {
      type: "market_start";
      marketId: MarketId;
      marketName: string;
      marketIndex: number;
      totalMarkets: number;
    }
  | {
      type: "market_cep_configuring";
      marketId: MarketId;
      marketName: string;
      cep: string;
    }
  | {
      type: "market_cep_result";
      marketId: MarketId;
      marketName: string;
      cepApplied: boolean;
      displayedLocation?: string;
    }
  | {
      type: "item_start";
      marketId: MarketId;
      marketName: string;
      item: string;
      itemIndex: number;
      totalItems: number;
    }
  | {
      type: "item_done";
      marketId: MarketId;
      marketName: string;
      item: string;
      itemIndex: number;
      totalItems: number;
      found: boolean;
      price?: number;
    }
  | {
      type: "market_done";
      marketId: MarketId;
      marketName: string;
      marketIndex: number;
      totalMarkets: number;
      foundCount: number;
      totalItems: number;
    }
  | { type: "finalizing" }
  | { type: "complete"; data: CompareResponse }
  | { type: "error"; error: string };

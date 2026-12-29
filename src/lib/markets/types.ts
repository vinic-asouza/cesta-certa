import type { Page } from "@browserbasehq/stagehand";
import type { MarketDefinition } from "./catalog";

export interface MarketScraperContext {
  page: Page;
  cep: string;
  cleanCepDigits: string;
  expectedCity?: string;
}

export interface CepApplyResult {
  cepApplied: boolean;
  displayedLocation?: string;
  sellerId?: string;
  storeSlug?: string;
  rejectionReason?: string;
}

export interface RawAdapterProduct {
  title: string;
  /** Preço unitário (1 unidade no card, ou preço da fração em peso variável) */
  unitPrice: number;
  /** Preço original riscado ("De:") quando em promoção */
  oldPrice?: number;
  /** Preço de atacado por unidade (quando houver minQuantity > 1) */
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  /** Unidade de medida reportada (ex: "kg" para peso variável) */
  measurementUnit?: "kg" | "l" | "g" | "ml" | "un";
  /** Multiplicador de fração (ex: 0.15 para ~150g no Atacadão) */
  unitMultiplier?: number;
  /** Preço de referência por 1kg ou 1L quando informado/derivado pela loja */
  referenceUnitPrice?: number;
  referenceUnitBasis?: "kg" | "l";
  isVariableWeight: boolean;
  isClubPrice: boolean;
  inStock: boolean;
  url?: string;
}

export interface AdapterSearchResult {
  products: RawAdapterProduct[];
  searchPageUrl: string;
}

export interface MarketAdapter {
  definition: MarketDefinition;
  applyCep: (ctx: MarketScraperContext) => Promise<CepApplyResult>;
  searchProducts: (
    ctx: MarketScraperContext,
    query: string,
    cepState: CepApplyResult
  ) => Promise<AdapterSearchResult>;
}

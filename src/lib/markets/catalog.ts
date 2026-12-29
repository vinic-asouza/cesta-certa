export type MarketId = "tauste" | "atacadao" | "confianca" | "kawakami";

export interface MarketDefinition {
  id: MarketId;
  name: string;
  baseUrl: string;
  tagline: string;
  regions: string[];
}

export const SUPPORTED_MARKETS: readonly MarketDefinition[] = [
  {
    id: "tauste",
    name: "Tauste",
    baseUrl: "https://tauste.com.br/",
    tagline: "Supermercados Tauste (loja por cidade/CEP)",
    regions: ["Interior de SP (Marília, Bauru, Sorocaba, Jundiaí, SJC)"],
  },
  {
    id: "atacadao",
    name: "Atacadão",
    baseUrl: "https://www.atacadao.com.br/",
    tagline: "Atacadão Online (atacarejo e peso variável)",
    regions: ["Nacional (conforme disponibilidade por CEP)"],
  },
  {
    id: "confianca",
    name: "Confiança",
    baseUrl: "https://www.confianca.com.br/",
    tagline: "Confiança Delivery (loja regional por CEP)",
    regions: ["Interior de SP (Marília, Bauru, Botucatu, Jaú, Sorocaba)"],
  },
  {
    id: "kawakami",
    name: "Kawakami",
    baseUrl: "https://www.kawakami.com.br/",
    tagline: "Kawakami Delivery (ofertas Clube Amigo)",
    regions: ["Interior de SP (Marília e região)"],
  },
] as const;

export const SUPPORTED_MARKET_IDS = [
  "tauste",
  "atacadao",
  "confianca",
  "kawakami",
] as const;

export function getMarketDefinition(id: MarketId): MarketDefinition {
  const found = SUPPORTED_MARKETS.find((market) => market.id === id);
  if (!found) {
    throw new Error(`Rede de supermercado não suportada: ${id}`);
  }
  return found;
}

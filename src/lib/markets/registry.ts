import { atacadaoAdapter } from "./adapters/atacadao";
import { confiancaAdapter } from "./adapters/confianca";
import { kawakamiAdapter } from "./adapters/kawakami";
import { tausteAdapter } from "./adapters/tauste";
import type { MarketId } from "./catalog";
import type { MarketAdapter } from "./types";

const MARKET_ADAPTERS: Record<MarketId, MarketAdapter> = {
  tauste: tausteAdapter,
  atacadao: atacadaoAdapter,
  confianca: confiancaAdapter,
  kawakami: kawakamiAdapter,
};

export function getMarketAdapter(id: MarketId): MarketAdapter {
  const adapter = MARKET_ADAPTERS[id];
  if (!adapter) {
    throw new Error(`Adaptador não encontrado para o mercado: ${id}`);
  }
  return adapter;
}

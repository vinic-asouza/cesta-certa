import type {
  CompareResponse,
  MarketCompareResult,
  MarketItemResult,
  ScrapedProduct,
  WinnerSummary,
} from "./compare-types";
import type { MarketId } from "./markets/catalog";

function calculateMarketTotal(items: MarketItemResult[]): number {
  const sum = items.reduce(
    (acc, entry) => acc + (entry.selectedProduct?.price ?? 0),
    0
  );
  return Math.round(sum * 100) / 100;
}

function determineWinningMarketClient(
  markets: MarketCompareResult[],
  totalItems: number
): WinnerSummary | null {
  const eligible = markets.filter((m) => m.cepApplied && m.foundCount > 0);
  if (eligible.length === 0) return null;

  const completeBaskets = eligible
    .filter((m) => m.completeBasket)
    .sort((a, b) => a.total - b.total);

  if (completeBaskets.length > 0) {
    const best = completeBaskets[0];
    const secondBest = completeBaskets[1];
    return {
      marketId: best.marketId,
      marketName: best.marketName,
      marketUrl: best.marketUrl,
      total: best.total,
      completeBasket: true,
      foundCount: best.foundCount,
      totalItems,
      savingsVsSecondBest: secondBest
        ? Math.round((secondBest.total - best.total) * 100) / 100
        : null,
    };
  }

  const partialBaskets = [...eligible].sort((a, b) => {
    if (b.foundCount !== a.foundCount) return b.foundCount - a.foundCount;
    return a.total - b.total;
  });

  const best = partialBaskets[0];
  const secondComparable = partialBaskets.find(
    (m, idx) => idx > 0 && m.foundCount === best.foundCount
  );

  return {
    marketId: best.marketId,
    marketName: best.marketName,
    marketUrl: best.marketUrl,
    total: best.total,
    completeBasket: false,
    foundCount: best.foundCount,
    totalItems,
    savingsVsSecondBest: secondComparable
      ? Math.round((secondComparable.total - best.total) * 100) / 100
      : null,
  };
}

export function selectAlternativeProduct(
  response: CompareResponse,
  marketId: MarketId,
  itemIndex: number,
  product: ScrapedProduct
): CompareResponse {
  const totalItems = response.items.length;

  const updatedMarkets = response.markets.map((market) => {
    if (market.marketId !== marketId) return market;

    const updatedItems = market.items.map((entry, idx) => {
      if (idx !== itemIndex) return entry;
      return {
        ...entry,
        selectedProduct: product,
        error: undefined,
      };
    });

    const foundCount = updatedItems.filter(
      (entry) => entry.selectedProduct !== null
    ).length;
    const total = calculateMarketTotal(updatedItems);

    return {
      ...market,
      items: updatedItems,
      total,
      foundCount,
      missingCount: totalItems - foundCount,
      completeBasket: foundCount === totalItems,
    };
  });

  const winner = determineWinningMarketClient(updatedMarkets, totalItems);

  return {
    ...response,
    markets: updatedMarkets,
    winner,
  };
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  MinusCircle,
  ShieldAlert,
  Store,
  Tag,
} from "lucide-react";
import type {
  CompareResponse,
  MarketCompareResult,
  MarketItemResult,
  ScrapedProduct,
} from "@/lib/compare-types";
import type { MarketId } from "@/lib/markets/catalog";
import { extractDomain, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Surface } from "@/components/ui/surface";

export interface CombinedBasketItemEntry {
  itemName: string;
  itemIndex: number;
  bestOffer: {
    market: MarketCompareResult;
    entry: MarketItemResult;
    product: ScrapedProduct;
  } | null;
}

export interface CombinedBasketInsight {
  total: number;
  foundCount: number;
  totalItems: number;
  extraSavingsVsWinner: number;
  marketsUsedCount: number;
  items: CombinedBasketItemEntry[];
}

export function computeCombinedBasket(
  result: CompareResponse
): CombinedBasketInsight | null {
  if (result.markets.length < 2) return null;

  let total = 0;
  let foundCount = 0;
  const usedMarkets = new Set<string>();
  const items: CombinedBasketItemEntry[] = [];

  result.items.forEach((itemName, itemIndex) => {
    let bestOffer: CombinedBasketItemEntry["bestOffer"] = null;

    for (const market of result.markets) {
      if (!market.cepApplied) continue;
      const entry = market.items[itemIndex];
      const product = entry?.selectedProduct;
      if (product && typeof product.price === "number") {
        if (!bestOffer || product.price < bestOffer.product.price) {
          bestOffer = { market, entry, product };
        }
      }
    }

    if (bestOffer) {
      total += bestOffer.product.price;
      foundCount += 1;
      usedMarkets.add(bestOffer.market.marketId);
    }

    items.push({ itemName, itemIndex, bestOffer });
  });

  if (foundCount === 0 || usedMarkets.size < 2) return null;

  const winnerTotal = result.winner?.total ?? null;
  const winnerFound = result.winner?.foundCount ?? 0;
  const extraSavingsVsWinner =
    winnerTotal !== null && foundCount === winnerFound
      ? Math.max(0, winnerTotal - total)
      : 0;

  return {
    total,
    foundCount,
    totalItems: result.items.length,
    extraSavingsVsWinner,
    marketsUsedCount: usedMarkets.size,
    items,
  };
}

type RankSort = "best_basket" | "lowest_total";

const INITIAL_VISIBLE_MARKETS = 5;

function sortMarkets(
  markets: MarketCompareResult[],
  winnerId: string | undefined,
  sortBy: RankSort
): MarketCompareResult[] {
  return [...markets].sort((a, b) => {
    if (sortBy === "best_basket") {
      if (a.marketId === winnerId) return -1;
      if (b.marketId === winnerId) return 1;
      if (a.cepApplied !== b.cepApplied) return a.cepApplied ? -1 : 1;
      if (a.completeBasket !== b.completeBasket) {
        return a.completeBasket ? -1 : 1;
      }
      if (a.foundCount !== b.foundCount) return b.foundCount - a.foundCount;
      return a.total - b.total;
    }

    const aValid = a.cepApplied && a.foundCount > 0;
    const bValid = b.cepApplied && b.foundCount > 0;
    if (aValid !== bValid) return aValid ? -1 : 1;
    if (a.total !== b.total) return a.total - b.total;
    return b.foundCount - a.foundCount;
  });
}

function ProductMetadataBadges({ product }: { product: ScrapedProduct }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Badge variant="outline" className="font-mono text-[10px] tabular-nums">
        Match {product.matchScore}%
      </Badge>

      {product.isClubPrice && (
        <Badge variant="info" className="text-[10px]">
          <Tag className="h-2.5 w-2.5" />
          Clube
        </Badge>
      )}

      {product.wholesaleNote && (
        <Badge variant="neutral" className="text-[10px]">
          {product.wholesaleNote}
        </Badge>
      )}

      {product.priceNormalizedNote && (
        <Badge variant="neutral" className="text-[10px]">
          Peso variável: {product.priceNormalizedNote}
        </Badge>
      )}

      {product.lactoseFree && (
        <Badge variant="warning" className="text-[10px]">
          Zero lactose
        </Badge>
      )}

      {!product.hasSpecificUrl && (
        <Badge variant="warning" className="text-[10px]">
          Sem URL direta
        </Badge>
      )}
    </div>
  );
}

function AlternativesList({
  alternatives,
  onSelect,
}: {
  alternatives: ScrapedProduct[];
  onSelect?: (product: ScrapedProduct) => void;
}) {
  return (
    <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-2.5">
      {alternatives.map((alt, idx) => (
        <li
          key={`${alt.title}-${alt.price}-${idx}`}
          className="flex items-center justify-between gap-3 border-b border-zinc-200/60 pb-1.5 text-[11px] last:border-b-0 last:pb-0"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-zinc-700" title={alt.title}>
              {alt.title}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-zinc-400">
              <span className="font-mono">
                Match {alt.matchScore}%
                {alt.referenceUnitPriceLabel
                  ? ` • ${alt.referenceUnitPriceLabel}`
                  : ""}
              </span>
              {alt.hasSpecificUrl && alt.url && (
                <a
                  href={alt.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-500 hover:text-zinc-900"
                >
                  Abrir ↗
                </a>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="font-semibold tabular-nums text-zinc-900">
              {formatCurrency(alt.price)}
            </div>

            {onSelect && (
              <button
                type="button"
                onClick={() => onSelect(alt)}
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              >
                Usar este
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function MarketProductRow({
  itemName,
  itemIndex,
  entry,
  cepApplied,
  lowestItemPrice,
  sourceMarketName,
  onSelectAlternative,
}: {
  itemName: string;
  itemIndex: number;
  entry: MarketItemResult | undefined;
  cepApplied: boolean;
  lowestItemPrice: number | null;
  sourceMarketName?: string;
  onSelectAlternative?: (product: ScrapedProduct) => void;
}) {
  const [showAlternatives, setShowAlternatives] = useState(false);
  const product = entry?.selectedProduct;

  const alternatives = useMemo(() => {
    if (!entry?.candidates || !product) return [];
    return entry.candidates.filter(
      (candidate) =>
        candidate.title !== product.title || candidate.price !== product.price
    );
  }, [entry?.candidates, product]);

  const isLowest = Boolean(
    product && lowestItemPrice !== null && product.price === lowestItemPrice
  );
  const delta =
    product && lowestItemPrice !== null && product.price > lowestItemPrice
      ? product.price - lowestItemPrice
      : null;

  if (!product) {
    const reason = !cepApplied
      ? "Coleta bloqueada: CEP não confirmado nesta loja"
      : entry?.error || "Indisponível ou não encontrado nesta loja";

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200/70 bg-zinc-50/70 px-3 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">
            {String(itemIndex + 1).padStart(2, "0")}
          </span>
          <span className="font-medium text-zinc-700">{itemName}</span>
        </div>

        <span
          title={reason}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500"
        >
          <MinusCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{cepApplied ? "Indisponível" : "CEP não confirmado"}</span>
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border px-3 py-2 transition-colors ${
        isLowest
          ? "border-emerald-200/90 bg-emerald-50/40"
          : "border-zinc-200/70 bg-white"
      }`}
    >
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        {/* Left: Item + Product Title + Metadata */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
            <span className="font-mono text-[11px] tabular-nums text-zinc-400">
              {String(itemIndex + 1).padStart(2, "0")}
            </span>
            <span className="font-semibold text-zinc-900">{itemName}</span>

            {sourceMarketName && (
              <Badge variant="neutral" className="px-1.5 py-0 text-[10px]">
                <Store className="h-2.5 w-2.5 text-zinc-500" />
                {sourceMarketName}
              </Badge>
            )}

            {isLowest && !sourceMarketName && (
              <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                Menor preço
              </Badge>
            )}

            <span className="text-zinc-300">•</span>
            <span
              title={product.title}
              className="min-w-0 flex-1 truncate text-zinc-600"
            >
              {product.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-6">
            <ProductMetadataBadges product={product} />

            {product.hasSpecificUrl && product.url && (
              <a
                href={product.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600 transition hover:text-zinc-950"
              >
                Ver no site
                <ExternalLink className="h-3 w-3 text-zinc-400" />
              </a>
            )}

            {alternatives.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAlternatives((prev) => !prev)}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-zinc-500 transition hover:text-zinc-800"
              >
                {showAlternatives ? (
                  <>
                    Ocultar
                    <ChevronUp className="h-3 w-3" />
                  </>
                ) : (
                  <>
                    +{alternatives.length} alt.
                    <ChevronDown className="h-3 w-3" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Right: Price + Unit Price + Delta */}
        <div className="flex shrink-0 items-baseline justify-between gap-2 border-t border-zinc-100 pt-1.5 pl-6 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0 sm:pl-0 sm:text-right">
          <div className="flex items-baseline gap-1.5">
            {product.oldPrice && (
              <span className="text-[11px] tabular-nums text-zinc-400 line-through">
                {formatCurrency(product.oldPrice)}
              </span>
            )}
            <span
              className={`text-sm font-bold tracking-tight tabular-nums ${
                isLowest || sourceMarketName
                  ? "text-emerald-700"
                  : "text-zinc-950"
              }`}
            >
              {formatCurrency(product.price)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-x-2 text-[11px]">
            {product.referenceUnitPriceLabel && (
              <span className="font-mono text-zinc-500">
                {product.referenceUnitPriceLabel}
              </span>
            )}
            {delta !== null && delta > 0.01 && (
              <span className="font-medium tabular-nums text-zinc-400">
                +{formatCurrency(delta)}
              </span>
            )}
          </div>
        </div>
      </div>

      {showAlternatives && alternatives.length > 0 && (
        <div className="pl-6">
          <AlternativesList
            alternatives={alternatives}
            onSelect={
              onSelectAlternative
                ? (product) => {
                    onSelectAlternative(product);
                    setShowAlternatives(false);
                  }
                : undefined
            }
          />
        </div>
      )}
    </div>
  );
}

interface MarketComparisonListProps {
  result: CompareResponse;
  combined: CombinedBasketInsight | null;
  onSelectAlternative: (
    marketId: MarketId,
    itemIndex: number,
    product: ScrapedProduct
  ) => void;
}

export function MarketComparisonList({
  result,
  combined,
  onSelectAlternative,
}: MarketComparisonListProps) {
  const [sortBy, setSortBy] = useState<RankSort>("best_basket");
  const [showAllMarkets, setShowAllMarkets] = useState(false);

  const rankedMarkets = useMemo(
    () => sortMarkets(result.markets, result.winner?.marketId, sortBy),
    [result.markets, result.winner?.marketId, sortBy]
  );

  // Estado inicial: apenas o 1º colocado (vencedor) expandido
  const defaultExpandedId =
    result.winner?.marketId ?? rankedMarkets[0]?.marketId ?? null;

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() =>
    defaultExpandedId ? new Set([defaultExpandedId]) : new Set()
  );

  useEffect(() => {
    const initialId =
      result.winner?.marketId ?? result.markets[0]?.marketId ?? null;
    setExpandedIds(initialId ? new Set([initialId]) : new Set());
    setShowAllMarkets(false);
    // Só reseta os accordions quando uma nova comparação é gerada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.generatedAt]);

  // Menor preço válido por item entre todos os mercados (para destaque)
  const lowestPriceByItemIndex = useMemo(() => {
    return result.items.map((_, itemIndex) => {
      const validPrices = result.markets
        .filter((m) => m.cepApplied)
        .map((m) => m.items[itemIndex]?.selectedProduct?.price)
        .filter((p): p is number => typeof p === "number");

      return validPrices.length > 1 ? Math.min(...validPrices) : null;
    });
  }, [result.items, result.markets]);

  const hasOverflow = rankedMarkets.length > INITIAL_VISIBLE_MARKETS;
  const visibleMarkets =
    hasOverflow && !showAllMarkets
      ? rankedMarkets.slice(0, INITIAL_VISIBLE_MARKETS)
      : rankedMarkets;
  const hiddenCount = rankedMarkets.length - visibleMarkets.length;

  const allToggleableIds = useMemo(() => {
    const ids = visibleMarkets.map((m) => m.marketId as string);
    if (combined) ids.push("__combined__");
    return ids;
  }, [visibleMarkets, combined]);

  const allExpanded =
    allToggleableIds.length > 0 &&
    allToggleableIds.every((id) => expandedIds.has(id));

  function toggleRow(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleAllRows() {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(allToggleableIds));
    }
  }

  const totalItems = result.items.length;

  return (
    <Surface className="overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-zinc-900">
            Comparativo de mercados
          </h3>
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-zinc-600">
            {result.markets.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allToggleableIds.length > 1 && (
            <button
              type="button"
              onClick={toggleAllRows}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
            >
              {allExpanded ? "Recolher todos" : "Expandir todos"}
            </button>
          )}

          {result.markets.length > 1 && (
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
              <button
                type="button"
                onClick={() => setSortBy("best_basket")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  sortBy === "best_basket"
                    ? "bg-white text-zinc-900 shadow-2xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Melhor cesta
              </button>
              <button
                type="button"
                onClick={() => setSortBy("lowest_total")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  sortBy === "lowest_total"
                    ? "bg-white text-zinc-900 shadow-2xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Menor valor
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Market Accordion Rows */}
      <ul className="divide-y divide-zinc-200/80">
        {visibleMarkets.map((market, index) => {
          const isWinner = result.winner?.marketId === market.marketId;
          const isExpanded = expandedIds.has(market.marketId);
          const coveragePct =
            totalItems > 0
              ? Math.round((market.foundCount / totalItems) * 100)
              : 0;
          const deltaVsWinner =
            result.winner &&
            !isWinner &&
            market.cepApplied &&
            market.foundCount === result.winner.foundCount
              ? market.total - result.winner.total
              : null;

          const locationText = market.cepApplied
            ? market.displayedLocation
              ? `CEP confirmado • ${market.displayedLocation}`
              : "CEP confirmado"
            : market.displayedLocation
              ? `CEP não confirmado (${market.displayedLocation})`
              : "CEP não confirmado";

          return (
            <li key={market.marketId}>
              <button
                type="button"
                onClick={() => toggleRow(market.marketId)}
                aria-expanded={isExpanded}
                className={`w-full px-5 py-3.5 text-left transition-colors ${
                  isWinner
                    ? "bg-emerald-50/35 hover:bg-emerald-50/55"
                    : "hover:bg-zinc-50/70"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* Left: Rank + Identity + Location */}
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold tabular-nums ${
                        isWinner
                          ? "bg-emerald-600 text-white"
                          : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {index + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-zinc-900">
                          {market.marketName}
                        </span>
                        {isWinner && (
                          <Badge
                            variant="success"
                            className="px-1.5 py-0 text-[10px]"
                          >
                            Vencedor
                          </Badge>
                        )}
                        <span className="text-[11px] text-zinc-400">
                          {extractDomain(market.marketUrl)}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                        {market.cepApplied ? (
                          <span
                            title={locationText}
                            className="inline-flex min-w-0 items-center gap-1 text-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            <span className="truncate">{locationText}</span>
                          </span>
                        ) : (
                          <span
                            title={locationText}
                            className="inline-flex min-w-0 items-center gap-1 text-rose-700"
                          >
                            <ShieldAlert className="h-3 w-3 shrink-0" />
                            <span className="truncate">{locationText}</span>
                          </span>
                        )}
                      </div>

                      {market.error && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-rose-600">
                          {market.error}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Coverage + Price + Chevron */}
                  <div className="flex items-center justify-between gap-4 pl-9 sm:justify-end sm:pl-0">
                    <div className="flex flex-col items-start sm:items-end">
                      <Badge
                        variant={
                          market.completeBasket
                            ? "success"
                            : market.foundCount > 0
                              ? "warning"
                              : "danger"
                        }
                        className="tabular-nums"
                      >
                        {market.foundCount}/{totalItems}{" "}
                        {totalItems === 1 ? "item" : "itens"}
                      </Badge>
                      <div className="mt-1.5 h-1 w-16 overflow-hidden rounded-full bg-zinc-200/80">
                        <div
                          className={`h-full rounded-full ${
                            market.completeBasket
                              ? "bg-emerald-600"
                              : market.foundCount > 0
                                ? "bg-amber-500"
                                : "bg-rose-400"
                          }`}
                          style={{ width: `${coveragePct}%` }}
                        />
                      </div>
                    </div>

                    <div className="min-w-[100px] text-right">
                      <div
                        className={`text-base font-bold tracking-tight tabular-nums ${
                          isWinner ? "text-emerald-800" : "text-zinc-950"
                        }`}
                      >
                        {formatCurrency(market.total)}
                      </div>
                      {deltaVsWinner !== null && deltaVsWinner > 0.01 ? (
                        <div className="text-[11px] font-medium tabular-nums text-zinc-500">
                          +{formatCurrency(deltaVsWinner)} vs 1º
                        </div>
                      ) : !market.completeBasket ? (
                        <div className="text-[11px] text-amber-700">
                          Falta{market.missingCount === 1 ? "" : "m"}{" "}
                          {market.missingCount}{" "}
                          {market.missingCount === 1 ? "item" : "itens"}
                        </div>
                      ) : (
                        <div className="text-[11px] text-zinc-400">
                          Cesta completa
                        </div>
                      )}
                    </div>

                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400">
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                </div>
              </button>

              {/* Collapsible Full Product List */}
              {isExpanded && (
                <div className="border-t border-zinc-100 bg-zinc-50/40 px-4 py-3 sm:px-5">
                  <div className="space-y-1.5">
                    {result.items.map((itemName, itemIndex) => (
                      <MarketProductRow
                        key={`${market.marketId}-${itemName}-${itemIndex}`}
                        itemName={itemName}
                        itemIndex={itemIndex}
                        entry={market.items[itemIndex]}
                        cepApplied={market.cepApplied}
                        lowestItemPrice={lowestPriceByItemIndex[itemIndex]}
                        onSelectAlternative={(product) =>
                          onSelectAlternative(
                            market.marketId,
                            itemIndex,
                            product
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Show More Markets */}
      {hasOverflow && (
        <div className="border-t border-zinc-100 bg-zinc-50/60 px-5 py-2.5 text-center">
          <button
            type="button"
            onClick={() => setShowAllMarkets((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-950"
          >
            {showAllMarkets ? (
              <>
                Mostrar apenas os {INITIAL_VISIBLE_MARKETS} primeiros
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Ver todos os {rankedMarkets.length} mercados (+{hiddenCount})
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      )}

      {/* Combined Basket Special Row at the Bottom */}
      {combined && (
        <div className="border-t-2 border-zinc-200/90 bg-zinc-50/60">
          <button
            type="button"
            onClick={() => toggleRow("__combined__")}
            aria-expanded={expandedIds.has("__combined__")}
            className="w-full px-5 py-3.5 text-left transition-colors hover:bg-zinc-100/60"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-900 text-white">
                  <Layers className="h-3.5 w-3.5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-950">
                      Cesta combinada
                    </span>
                    <Badge variant="neutral" className="px-1.5 py-0 text-[10px]">
                      {combined.marketsUsedCount} redes
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    Menor preço por item combinando ofertas de diferentes
                    supermercados
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pl-9 sm:justify-end sm:pl-0">
                <div className="flex flex-col items-start sm:items-end">
                  <Badge
                    variant={
                      combined.foundCount === combined.totalItems
                        ? "success"
                        : "warning"
                    }
                    className="tabular-nums"
                  >
                    {combined.foundCount}/{combined.totalItems}{" "}
                    {combined.totalItems === 1 ? "item" : "itens"}
                  </Badge>
                  <div className="mt-1.5 h-1 w-16 overflow-hidden rounded-full bg-zinc-200/80">
                    <div
                      className={`h-full rounded-full ${
                        combined.foundCount === combined.totalItems
                          ? "bg-emerald-600"
                          : "bg-amber-500"
                      }`}
                      style={{
                        width: `${
                          combined.totalItems > 0
                            ? Math.round(
                                (combined.foundCount / combined.totalItems) * 100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="min-w-[100px] text-right">
                  <div className="text-base font-bold tracking-tight tabular-nums text-emerald-800">
                    {formatCurrency(combined.total)}
                  </div>
                  {combined.extraSavingsVsWinner > 0.01 ? (
                    <div className="text-[11px] font-medium tabular-nums text-emerald-700">
                      -{formatCurrency(combined.extraSavingsVsWinner)} vs 1º
                    </div>
                  ) : (
                    <div className="text-[11px] text-zinc-500">
                      Melhores preços
                    </div>
                  )}
                </div>

                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400">
                  {expandedIds.has("__combined__") ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </span>
              </div>
            </div>
          </button>

          {expandedIds.has("__combined__") && (
            <div className="border-t border-zinc-200/70 bg-white/70 px-4 py-3 sm:px-5">
              <div className="space-y-1.5">
                {combined.items.map(({ itemName, itemIndex, bestOffer }) => (
                  <MarketProductRow
                    key={`combined-${itemName}-${itemIndex}`}
                    itemName={itemName}
                    itemIndex={itemIndex}
                    entry={bestOffer?.entry}
                    cepApplied={true}
                    lowestItemPrice={bestOffer?.product.price ?? null}
                    sourceMarketName={bestOffer?.market.marketName}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Surface>
  );
}

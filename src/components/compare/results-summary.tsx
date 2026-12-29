"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  Clock,
  Layers,
  MapPin,
  TrendingDown,
  Trophy,
} from "lucide-react";
import type { CompareResponse, ScrapedProduct } from "@/lib/compare-types";
import type { MarketId } from "@/lib/markets/catalog";
import { formatCurrency, formatTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Surface } from "@/components/ui/surface";
import {
  computeCombinedBasket,
  MarketComparisonList,
} from "./market-comparison-list";

interface ResultsSummaryProps {
  result: CompareResponse;
  onSelectAlternative: (
    marketId: MarketId,
    itemIndex: number,
    product: ScrapedProduct
  ) => void;
}

export function ResultsSummary({
  result,
  onSelectAlternative,
}: ResultsSummaryProps) {
  const combined = useMemo(() => computeCombinedBasket(result), [result]);
  const generatedTime = formatTime(result.generatedAt);

  return (
    <div className="space-y-4">
      {/* Winner Hero + Optional Combined Insight */}
      <Surface className="overflow-hidden">
        {result.winner ? (
          <div className="grid divide-y divide-zinc-100 xl:grid-cols-12 xl:divide-x xl:divide-y-0">
            <div
              className={`p-5 sm:p-6 ${
                combined ? "xl:col-span-8" : "xl:col-span-12"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      result.winner.completeBasket ? "success" : "warning"
                    }
                  >
                    <Trophy className="h-3 w-3" />
                    {result.winner.completeBasket
                      ? "Melhor cesta completa"
                      : "Melhor resultado parcial"}
                  </Badge>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                    <MapPin className="h-3 w-3 text-zinc-400" />
                    {result.cep}
                  </span>
                </div>

                {generatedTime && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400">
                    <Clock className="h-3 w-3" />
                    {generatedTime}
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-zinc-950">
                    {result.winner.marketName}
                  </h2>
                  <p className="mt-1 text-sm text-zinc-600">
                    {result.winner.foundCount} de {result.winner.totalItems}{" "}
                    {result.winner.totalItems === 1
                      ? "item encontrado"
                      : "itens encontrados"}
                    {result.winner.savingsVsSecondBest !== null &&
                      result.winner.savingsVsSecondBest > 0 && (
                        <span className="ml-1.5 inline-flex items-center gap-1 font-semibold text-emerald-700">
                          •
                          <TrendingDown className="h-3.5 w-3.5" />
                          Economia de{" "}
                          {formatCurrency(result.winner.savingsVsSecondBest)} vs
                          2º colocado
                        </span>
                      )}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                    Total da cesta
                  </div>
                  <div className="mt-0.5 text-3xl font-bold tracking-tight tabular-nums text-zinc-950">
                    {formatCurrency(result.winner.total)}
                  </div>
                </div>
              </div>
            </div>

            {combined && (
              <div className="flex flex-col justify-between bg-zinc-50/70 p-5 sm:p-6 xl:col-span-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
                    <Layers className="h-3.5 w-3.5 text-zinc-500" />
                    Cesta combinada
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                    Menor preço por item dividindo entre{" "}
                    {combined.marketsUsedCount} redes ({combined.foundCount}/
                    {combined.totalItems} itens).
                  </p>
                </div>

                <div className="mt-4">
                  <div className="text-xl font-bold tracking-tight tabular-nums text-zinc-900">
                    {formatCurrency(combined.total)}
                  </div>
                  {combined.extraSavingsVsWinner > 0.01 ? (
                    <p className="mt-0.5 text-xs font-medium text-emerald-700">
                      -{formatCurrency(combined.extraSavingsVsWinner)} adicional
                      vs compra única
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {combined.foundCount > (result.winner?.foundCount ?? 0)
                        ? `Cobre +${combined.foundCount - (result.winner?.foundCount ?? 0)} ${
                            combined.foundCount -
                              (result.winner?.foundCount ?? 0) ===
                            1
                              ? "item ausente"
                              : "itens ausentes"
                          }`
                        : "Igual ao melhor mercado único"}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-start gap-3 p-5 sm:p-6">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Nenhum mercado vencedor definido
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                Nenhuma das redes selecionadas confirmou o CEP{" "}
                <span className="font-mono font-medium">{result.cep}</span> com
                produtos disponíveis para esta lista.
              </p>
            </div>
          </div>
        )}
      </Surface>

      {/* Unified Collapsible Market Comparison */}
      <MarketComparisonList
        result={result}
        combined={combined}
        onSelectAlternative={onSelectAlternative}
      />
    </div>
  );
}

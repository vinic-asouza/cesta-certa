"use client";

import type { FormEvent } from "react";
import { AlertCircle, ArrowRight, Loader2, MapPin } from "lucide-react";
import type { MarketId } from "@/lib/markets/catalog";
import { formatCepInput } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { MarketSelector } from "./market-selector";
import { ShoppingListInput } from "./shopping-list-input";

interface ComparisonFormProps {
  cep: string;
  onCepChange: (cep: string) => void;
  selectedMarketIds: MarketId[];
  onToggleMarket: (id: MarketId) => void;
  onSelectAllMarkets: () => void;
  onClearMarkets: () => void;
  items: string[];
  onItemsChange: (items: string[]) => void;
  isLoading: boolean;
  error: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function ComparisonForm({
  cep,
  onCepChange,
  selectedMarketIds,
  onToggleMarket,
  onSelectAllMarkets,
  onClearMarkets,
  items,
  onItemsChange,
  isLoading,
  error,
  onSubmit,
}: ComparisonFormProps) {
  return (
    <Surface className="lg:sticky lg:top-20">
      <form onSubmit={onSubmit} className="divide-y divide-zinc-100">
        {/* CEP Section */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="cep"
              className="flex items-center gap-1.5 text-xs font-semibold tracking-tight text-zinc-800"
            >
              <MapPin className="h-3.5 w-3.5 text-zinc-400" />
              CEP de entrega
            </label>
            <span className="text-[11px] text-zinc-400">Obrigatório</span>
          </div>

          <input
            id="cep"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            value={cep}
            onChange={(e) => onCepChange(formatCepInput(e.target.value))}
            placeholder="00000-000"
            maxLength={9}
            disabled={isLoading}
            className="mt-2 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-sm tracking-wide text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-60"
          />

          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
            Informe um CEP de rua válido. CEPs genéricos (ex:{" "}
            <span className="font-mono text-zinc-600">17500-000</span>) são
            recusados para garantir o preço real da loja local.
          </p>
        </div>

        {/* Markets Section */}
        <div className="p-4 sm:p-5">
          <MarketSelector
            selectedMarketIds={selectedMarketIds}
            onToggleMarket={onToggleMarket}
            onSelectAllMarkets={onSelectAllMarkets}
            onClearMarkets={onClearMarkets}
            disabled={isLoading}
          />
        </div>

        {/* Shopping List Section */}
        <div className="p-4 sm:p-5">
          <ShoppingListInput
            items={items}
            onChange={onItemsChange}
            disabled={isLoading}
          />
        </div>

        {/* Error & Submit */}
        <div className="space-y-3 bg-zinc-50/50 p-4 sm:p-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            variant="emerald"
            size="lg"
            disabled={isLoading}
            className="w-full justify-center"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Coletando preços...
              </>
            ) : (
              <>
                Comparar preços
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <p className="text-center text-[11px] text-zinc-400">
            {selectedMarketIds.length}{" "}
            {selectedMarketIds.length === 1 ? "rede" : "redes"} • {items.length}{" "}
            {items.length === 1 ? "item" : "itens"} na cesta
          </p>
        </div>
      </form>
    </Surface>
  );
}

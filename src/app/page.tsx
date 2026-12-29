"use client";

import { useState, type FormEvent } from "react";
import { AppHeader } from "@/components/compare/header";
import { ComparisonForm } from "@/components/compare/comparison-form";
import { EmptyResultsState } from "@/components/compare/empty-results-state";
import {
  LoadingResultsState,
  type CompareProgressState,
} from "@/components/compare/loading-results-state";
import { ResultsSummary } from "@/components/compare/results-summary";
import type {
  CompareProgressEvent,
  CompareResponse,
  ScrapedProduct,
} from "@/lib/compare-types";
import { selectAlternativeProduct } from "@/lib/compare-recalc";
import { SUPPORTED_MARKET_IDS, type MarketId } from "@/lib/markets/catalog";

function createInitialProgress(
  cep: string,
  marketsCount: number,
  itemsCount: number
): CompareProgressState {
  // Passos: 1 (CEP) + por rede: 1 (abrir) + 1 (CEP loja) + N (itens) + 1 (finalizar)
  const totalSteps = 1 + marketsCount * (itemsCount + 2) + 1;
  return {
    currentEvent: { type: "cep_validating", cep },
    activeMarketId: null,
    completedMarketIds: [],
    completedSteps: 0,
    totalSteps,
    itemsChecked: 0,
    totalItemsAcrossMarkets: marketsCount * itemsCount,
  };
}

function reduceProgress(
  prev: CompareProgressState,
  event: CompareProgressEvent
): CompareProgressState {
  switch (event.type) {
    case "cep_validated":
      return {
        ...prev,
        currentEvent: event,
        completedSteps: Math.max(prev.completedSteps, 1),
      };

    case "market_start":
      return {
        ...prev,
        currentEvent: event,
        activeMarketId: event.marketId,
        completedSteps: prev.completedSteps + 1,
      };

    case "market_cep_configuring":
      return {
        ...prev,
        currentEvent: event,
        activeMarketId: event.marketId,
      };

    case "market_cep_result":
      return {
        ...prev,
        currentEvent: event,
        completedSteps: prev.completedSteps + 1,
      };

    case "item_start":
      return {
        ...prev,
        currentEvent: event,
        activeMarketId: event.marketId,
      };

    case "item_done":
      return {
        ...prev,
        currentEvent: event,
        completedSteps: prev.completedSteps + 1,
        itemsChecked: prev.itemsChecked + 1,
      };

    case "market_done": {
      const completed = prev.completedMarketIds.includes(event.marketId)
        ? prev.completedMarketIds
        : [...prev.completedMarketIds, event.marketId];
      return {
        ...prev,
        currentEvent: event,
        completedMarketIds: completed,
      };
    }

    case "finalizing":
      return {
        ...prev,
        currentEvent: event,
        activeMarketId: null,
        completedSteps: prev.totalSteps,
      };

    default:
      return {
        ...prev,
        currentEvent: event,
      };
  }
}

export default function HomePage() {
  const [cep, setCep] = useState("");
  const [selectedMarketIds, setSelectedMarketIds] = useState<MarketId[]>([]);
  const [items, setItems] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [progress, setProgress] = useState<CompareProgressState>(() =>
    createInitialProgress("", 0, 0)
  );
  const [usageRefreshToken, setUsageRefreshToken] = useState(0);

  function toggleMarket(id: MarketId) {
    setSelectedMarketIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function selectAllMarkets() {
    setSelectedMarketIds([...SUPPORTED_MARKET_IDS]);
  }

  function clearMarkets() {
    setSelectedMarketIds([]);
  }

  function handleSelectAlternative(
    marketId: MarketId,
    itemIndex: number,
    product: ScrapedProduct
  ) {
    setResult((prev) =>
      prev ? selectAlternativeProduct(prev, marketId, itemIndex, product) : prev
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsedItems = items
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (!cep.trim()) {
      setError("Informe um CEP para localização/entrega.");
      return;
    }

    if (selectedMarketIds.length === 0) {
      setError("Selecione pelo menos uma rede de supermercado.");
      return;
    }

    if (parsedItems.length === 0) {
      setError("Adicione pelo menos um item à lista de compras.");
      return;
    }

    setIsLoading(true);
    setResult(null);
    setProgress(
      createInitialProgress(
        cep.trim(),
        selectedMarketIds.length,
        parsedItems.length
      )
    );

    try {
      const response = await fetch("/api/compare", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({
          cep: cep.trim(),
          marketIds: selectedMarketIds,
          items: parsedItems,
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.error || "Não foi possível concluir a comparação."
        );
      }

      if (contentType.includes("application/x-ndjson") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalResult: CompareResponse | null = null;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) continue;

            const parsedEvent = JSON.parse(line) as CompareProgressEvent;
            if (parsedEvent.type === "error") {
              throw new Error(parsedEvent.error);
            }
            if (parsedEvent.type === "complete") {
              finalResult = parsedEvent.data;
            } else {
              setProgress((prev) => reduceProgress(prev, parsedEvent));
            }
          }
        }

        const trailing = buffer.trim();
        if (trailing) {
          const parsedEvent = JSON.parse(trailing) as CompareProgressEvent;
          if (parsedEvent.type === "error") {
            throw new Error(parsedEvent.error);
          }
          if (parsedEvent.type === "complete") {
            finalResult = parsedEvent.data;
          }
        }

        if (!finalResult) {
          throw new Error(
            "A conexão foi encerrada antes de concluir a comparação."
          );
        }

        setResult(finalResult);
      } else {
        const data = (await response.json()) as CompareResponse;
        setResult(data);
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro inesperado ao comparar preços."
      );
    } finally {
      setIsLoading(false);
      setUsageRefreshToken((prev) => prev + 1);
    }
  }

  return (
    <div className="min-h-screen">
      <AppHeader usageRefreshToken={usageRefreshToken} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
          {/* Left Rail: Configuration */}
          <aside aria-label="Configuração da comparação">
            <ComparisonForm
              cep={cep}
              onCepChange={setCep}
              selectedMarketIds={selectedMarketIds}
              onToggleMarket={toggleMarket}
              onSelectAllMarkets={selectAllMarkets}
              onClearMarkets={clearMarkets}
              items={items}
              onItemsChange={setItems}
              isLoading={isLoading}
              error={error}
              onSubmit={handleSubmit}
            />
          </aside>

          {/* Right Workspace: Results */}
          <div className="min-w-0 space-y-6">
            {isLoading ? (
              <LoadingResultsState
                cep={cep}
                marketIds={selectedMarketIds}
                itemsCount={items.length}
                progress={progress}
              />
            ) : result ? (
              <ResultsSummary
                result={result}
                onSelectAlternative={handleSelectAlternative}
              />
            ) : (
              <EmptyResultsState
                cep={cep}
                marketsCount={selectedMarketIds.length}
                itemsCount={items.length}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

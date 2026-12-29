"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, Search, Store, X } from "lucide-react";
import {
  SUPPORTED_MARKETS,
  type MarketDefinition,
  type MarketId,
} from "@/lib/markets/catalog";

interface MarketSelectorProps {
  selectedMarketIds: MarketId[];
  onToggleMarket: (id: MarketId) => void;
  onSelectAllMarkets: () => void;
  onClearMarkets: () => void;
  disabled?: boolean;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function MarketSelector({
  selectedMarketIds,
  onToggleMarket,
  onSelectAllMarkets,
  onClearMarkets,
  disabled = false,
}: MarketSelectorProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedMarkets = useMemo(() => {
    const selectedSet = new Set(selectedMarketIds);
    return SUPPORTED_MARKETS.filter((m) => selectedSet.has(m.id));
  }, [selectedMarketIds]);

  const filteredMarkets = useMemo(() => {
    const normalizedQuery = normalizeText(query.trim());
    if (!normalizedQuery) return SUPPORTED_MARKETS;

    return SUPPORTED_MARKETS.filter((market) => {
      const haystack = normalizeText(
        `${market.name} ${market.tagline} ${market.regions.join(" ")}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [query]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(market: MarketDefinition) {
    onToggleMarket(market.id);
    setQuery("");
    inputRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setIsOpen(false);
      return;
    }

    if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setIsOpen(true);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        filteredMarkets.length === 0 ? 0 : (prev + 1) % filteredMarkets.length
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        filteredMarkets.length === 0
          ? 0
          : (prev - 1 + filteredMarkets.length) % filteredMarkets.length
      );
    } else if (event.key === "Enter" && isOpen) {
      event.preventDefault();
      const target = filteredMarkets[highlightedIndex];
      if (target) {
        handleSelect(target);
      }
    } else if (
      event.key === "Backspace" &&
      query === "" &&
      selectedMarketIds.length > 0
    ) {
      const lastId = selectedMarketIds[selectedMarketIds.length - 1];
      if (lastId) {
        onToggleMarket(lastId);
      }
    }
  }

  const allSelected = selectedMarketIds.length === SUPPORTED_MARKETS.length;

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Store className="h-3.5 w-3.5 text-zinc-400" />
          <label
            htmlFor="market-search-combobox"
            className="text-xs font-semibold tracking-tight text-zinc-800"
          >
            Supermercados
          </label>
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-zinc-600">
            {selectedMarketIds.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!allSelected && (
            <button
              type="button"
              onClick={onSelectAllMarkets}
              disabled={disabled}
              className="text-[11px] font-medium text-emerald-700 transition hover:text-emerald-800 disabled:opacity-50"
            >
              Todos
            </button>
          )}
          {selectedMarketIds.length > 0 && (
            <button
              type="button"
              onClick={onClearMarkets}
              disabled={disabled}
              className="text-[11px] font-medium text-zinc-400 transition hover:text-zinc-700 disabled:opacity-50"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Combobox Input */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          ref={inputRef}
          id="market-search-combobox"
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls="market-search-listbox"
          aria-autocomplete="list"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Buscar rede ou cidade (ex: Tauste, Atacadão)..."
          disabled={disabled}
          className="h-9 w-full rounded-lg border border-zinc-200 bg-white pr-8 pl-8.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-60"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Limpar busca de mercados"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Suggestions Dropdown */}
        {isOpen && !disabled && (
          <ul
            id="market-search-listbox"
            role="listbox"
            aria-multiselectable="true"
            className="absolute z-20 mt-1.5 max-h-60 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white p-1 shadow-lg shadow-zinc-900/5"
          >
            {filteredMarkets.length > 0 ? (
              filteredMarkets.map((market, index) => {
                const isSelected = selectedMarketIds.includes(market.id);
                const isHighlighted = index === highlightedIndex;

                return (
                  <li
                    key={market.id}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelect(market)}
                      className={`flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition ${
                        isHighlighted ? "bg-zinc-100/80" : "hover:bg-zinc-50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          isSelected
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-zinc-300 bg-white text-transparent"
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[2.5]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-zinc-900">
                            {market.name}
                          </span>
                          {isSelected && (
                            <span className="shrink-0 text-[10px] font-medium text-emerald-700">
                              Selecionado
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-zinc-500">
                          {market.regions.join(" • ")}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="px-3 py-3 text-center text-xs text-zinc-500">
                Nenhum mercado encontrado para &ldquo;{query}&rdquo;.
              </li>
            )}
          </ul>
        )}
      </div>

      {/* Selected Market Chips */}
      {selectedMarkets.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedMarkets.map((market) => (
            <span
              key={market.id}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-200/90 bg-emerald-50/70 py-1 pr-1.5 pl-2.5 text-xs font-medium text-emerald-900"
            >
              <span>{market.name}</span>
              <button
                type="button"
                onClick={() => onToggleMarket(market.id)}
                disabled={disabled}
                aria-label={`Remover ${market.name}`}
                className="rounded p-0.5 text-emerald-700/70 transition hover:bg-emerald-100 hover:text-emerald-950 disabled:opacity-40"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-zinc-400">
          Nenhum mercado selecionado. Use a busca acima para adicionar redes.
        </p>
      )}
    </div>
  );
}

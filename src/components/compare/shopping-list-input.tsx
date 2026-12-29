"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { Plus, ShoppingCart, Trash2, X } from "lucide-react";
import {
  normalizeShoppingText,
  resolveShoppingIntentLabel,
  searchShoppingIntents,
  type ShoppingIntent,
} from "@/lib/shopping-intents";

interface ShoppingListInputProps {
  items: string[];
  onChange: (items: string[]) => void;
  disabled?: boolean;
}

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => resolveShoppingIntentLabel(line))
    .filter((line) => line.length > 0);
}

export function ShoppingListInput({
  items,
  onChange,
  disabled = false,
}: ShoppingListInputProps) {
  const [draft, setDraft] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const suggestions = useMemo(
    () => searchShoppingIntents(draft, { excludeLabels: items }),
    [draft, items]
  );

  const trimmedDraft = draft.trim();
  const resolvedDraft = resolveShoppingIntentLabel(trimmedDraft);
  const showCustomOption =
    trimmedDraft.length > 0 &&
    !suggestions.some(
      (entry) =>
        normalizeShoppingText(entry.intent.label) ===
        normalizeShoppingText(resolvedDraft)
    );

  const optionCount = suggestions.length + (showCustomOption ? 1 : 0);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [draft, isOpen]);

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

  function addItems(nextItems: string[]) {
    if (nextItems.length === 0) return;
    onChange([...items, ...nextItems]);
    setDraft("");
    setIsOpen(false);
    inputRef.current?.focus();
  }

  function addResolvedDraft() {
    const parsed = parseLines(draft);
    addItems(parsed);
  }

  function addIntent(intent: ShoppingIntent) {
    addItems([intent.label]);
  }

  function addHighlightedOption() {
    if (!trimmedDraft) return;

    if (isOpen && optionCount > 0) {
      if (highlightedIndex < suggestions.length) {
        const selected = suggestions[highlightedIndex];
        if (selected) {
          addIntent(selected.intent);
          return;
        }
      }

      if (showCustomOption) {
        addResolvedDraft();
        return;
      }
    }

    addResolvedDraft();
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
        optionCount === 0 ? 0 : (prev + 1) % optionCount
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        optionCount === 0 ? 0 : (prev - 1 + optionCount) % optionCount
      );
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      addHighlightedOption();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (text.includes("\n")) {
      event.preventDefault();
      addItems(parseLines(text));
    }
  }

  function removeItem(indexToRemove: number) {
    onChange(items.filter((_, idx) => idx !== indexToRemove));
  }

  function clearAll() {
    onChange([]);
    setDraft("");
    setIsOpen(false);
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ShoppingCart className="h-3.5 w-3.5 text-zinc-400" />
          <label
            htmlFor="item-draft"
            className="text-xs font-semibold tracking-tight text-zinc-800"
          >
            Lista de compras
          </label>
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-zinc-600">
            {items.length}
          </span>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            disabled={disabled}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 transition hover:text-rose-600 disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            Limpar
          </button>
        )}
      </div>

      <div ref={containerRef} className="relative">
        <div className="flex gap-1.5">
          <input
            ref={inputRef}
            id="item-draft"
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              isOpen && optionCount > 0
                ? `${listboxId}-option-${highlightedIndex}`
                : undefined
            }
            value={draft}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setDraft(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder="Buscar item (ex: Leite integral 1L)..."
            disabled={disabled}
            autoComplete="off"
            className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={addHighlightedOption}
            disabled={disabled || !trimmedDraft}
            aria-label="Adicionar item à lista"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition hover:bg-zinc-50 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {isOpen && !disabled && (
          <ul
            id={listboxId}
            role="listbox"
            className="absolute z-20 mt-1.5 max-h-60 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white p-1 shadow-lg shadow-zinc-900/5"
          >
            {suggestions.length > 0 || showCustomOption ? (
              <>
                {suggestions.map((entry, index) => {
                  const isHighlighted = index === highlightedIndex;
                  return (
                    <li
                      key={entry.intent.id}
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={isHighlighted}
                    >
                      <button
                        type="button"
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => addIntent(entry.intent)}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left transition ${
                          isHighlighted ? "bg-zinc-100/80" : "hover:bg-zinc-50"
                        }`}
                      >
                        <span className="truncate text-sm text-zinc-900">
                          {entry.intent.label}
                        </span>
                        <span className="shrink-0 text-[10px] font-medium tracking-wide text-zinc-400 uppercase">
                          {entry.intent.brand ?? entry.intent.category}
                        </span>
                      </button>
                    </li>
                  );
                })}

                {showCustomOption && (
                  <li
                    id={`${listboxId}-option-${suggestions.length}`}
                    role="option"
                    aria-selected={highlightedIndex === suggestions.length}
                  >
                    <button
                      type="button"
                      onMouseEnter={() =>
                        setHighlightedIndex(suggestions.length)
                      }
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={addResolvedDraft}
                      className={`flex w-full items-center rounded-md px-2.5 py-2 text-left text-sm transition ${
                        highlightedIndex === suggestions.length
                          ? "bg-zinc-100/80 text-zinc-900"
                          : "text-zinc-600 hover:bg-zinc-50"
                      }`}
                    >
                      Adicionar “{resolvedDraft}”
                    </button>
                  </li>
                )}
              </>
            ) : (
              <li className="px-3 py-3 text-center text-xs text-zinc-500">
                Nenhum item comum encontrado. Digite o nome e pressione Enter.
              </li>
            )}
          </ul>
        )}
      </div>

      {items.length > 0 ? (
        <ul
          aria-label="Itens da cesta"
          className="max-h-60 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200/90 bg-zinc-50/40"
        >
          {items.map((item, idx) => (
            <li
              key={`${item}-${idx}`}
              className="group flex items-center justify-between gap-2 px-3 py-2 text-sm text-zinc-800 transition hover:bg-white"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="truncate">{item}</span>
              </div>
              <button
                type="button"
                onClick={() => removeItem(idx)}
                disabled={disabled}
                aria-label={`Remover ${item}`}
                className="rounded-md p-1 text-zinc-400 opacity-70 transition hover:bg-zinc-100 hover:text-zinc-700 group-hover:opacity-100 disabled:opacity-30"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-lg border border-dashed border-zinc-200 bg-zinc-50/50 px-3 py-4 text-center text-xs text-zinc-500">
          Nenhum item na lista. Busque uma sugestão ou digite o nome e pressione
          Enter.
        </div>
      )}
    </div>
  );
}

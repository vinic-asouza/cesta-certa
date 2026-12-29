"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  Cpu,
  Globe,
  RefreshCw,
} from "lucide-react";
import type { UsageAlertLevel, UsageSnapshot } from "@/lib/usage-tracker";
import { formatDecimal, formatNumber } from "@/lib/format";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function getBarColorClass(level: UsageAlertLevel): string {
  if (level === "exceeded") return "bg-rose-600";
  if (level === "warning") return "bg-amber-500";
  return "bg-emerald-600";
}

function getBadgeVariant(level: UsageAlertLevel): BadgeVariant {
  if (level === "exceeded") return "danger";
  if (level === "warning") return "warning";
  return "success";
}

function getAlertLabel(level: UsageAlertLevel): string {
  if (level === "exceeded") return "Limite atingido";
  if (level === "warning") return "Próximo do limite";
  return "Normal";
}

interface UsageDropdownProps {
  refreshToken: number;
}

export function UsageDropdown({ refreshToken }: UsageDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<UsageSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadUsage = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/usage", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Falha ao carregar limites de uso.");
      }
      setSnapshot(data as UsageSnapshot);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Não foi possível consultar o consumo."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage, refreshToken]);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const hasWarning =
    snapshot &&
    (snapshot.browserbase.alertLevel !== "ok" ||
      snapshot.llm.alertLevel !== "ok");

  const hasExceeded =
    snapshot &&
    (snapshot.browserbase.alertLevel === "exceeded" ||
      snapshot.llm.alertLevel === "exceeded");

  const overallLevel: UsageAlertLevel = hasExceeded
    ? "exceeded"
    : hasWarning
      ? "warning"
      : "ok";

  const dotClass =
    overallLevel === "exceeded"
      ? "bg-rose-500"
      : overallLevel === "warning"
        ? "bg-amber-500"
        : "bg-emerald-500";

  const triggerLabel =
    overallLevel === "exceeded"
      ? "Limite atingido"
      : overallLevel === "warning"
        ? "Uso elevado"
        : "Uso e limites";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-2xs transition ${
          isOpen
            ? "border-zinc-300 bg-zinc-100/80 text-zinc-950"
            : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950"
        }`}
      >
        <span className="relative flex h-2 w-2">
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
        </span>
        <Activity className="h-3.5 w-3.5 text-zinc-400" />
        <span>{triggerLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Limites de uso"
          className="absolute right-0 z-40 mt-2 w-[min(92vw,380px)] rounded-xl border border-zinc-200/90 bg-white p-4 shadow-xl shadow-zinc-900/10"
        >
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-900">
                Limites de uso
              </span>
              {snapshot && (
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500">
                  {snapshot.monthKey}
                </span>
              )}
            </div>

            <Button
              variant="ghost"
              size="xs"
              onClick={() => void loadUsage()}
              disabled={isLoading}
              aria-label="Atualizar consumo"
            >
              <RefreshCw
                className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>{isLoading ? "Atualizando" : "Atualizar"}</span>
            </Button>
          </div>

          {error && (
            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {hasWarning && (
            <div
              className={`mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                hasExceeded
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {hasExceeded
                  ? "Um ou mais limites mensais atingiram 100%. As buscas seguem liberadas, mas podem gerar cobrança ou erro."
                  : "O consumo mensal ultrapassou 80% do limite configurado."}
              </span>
            </div>
          )}

          {snapshot ? (
            <div className="space-y-3 border-t border-zinc-100 pt-3">
              {/* Browserbase */}
              <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                    <Globe className="h-3.5 w-3.5 text-zinc-400" />
                    Browserbase
                  </span>
                  <Badge
                    variant={getBadgeVariant(snapshot.browserbase.alertLevel)}
                  >
                    {getAlertLabel(snapshot.browserbase.alertLevel)}
                  </Badge>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono font-medium tabular-nums text-zinc-900">
                    {formatDecimal(snapshot.browserbase.browserMinutesUsed)} /{" "}
                    {formatDecimal(snapshot.browserbase.browserMinutesLimit)}{" "}
                    min
                  </span>
                  <span className="font-mono tabular-nums text-zinc-500">
                    {formatDecimal(snapshot.browserbase.browserMinutesPercent)}%
                  </span>
                </div>

                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className={`h-full rounded-full transition-all ${getBarColorClass(
                      snapshot.browserbase.alertLevel
                    )}`}
                    style={{
                      width: `${Math.min(
                        100,
                        snapshot.browserbase.browserMinutesPercent
                      )}%`,
                    }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-zinc-500">
                  {snapshot.browserbase.source === "api" ? (
                    <>
                      <span className="tabular-nums">
                        Proxy:{" "}
                        {formatDecimal(snapshot.browserbase.proxyMbUsed)} /{" "}
                        {formatDecimal(snapshot.browserbase.proxyMbLimit)} MB (
                        {formatDecimal(snapshot.browserbase.proxyMbPercent)}%)
                      </span>
                      <span>API Browserbase</span>
                    </>
                  ) : (
                    <span
                      className="text-amber-700"
                      title={snapshot.browserbase.apiError}
                    >
                      Estimativa local (API indisponível)
                    </span>
                  )}
                </div>
              </div>

              {/* LLM */}
              <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                    <Cpu className="h-3.5 w-3.5 text-zinc-400" />
                    LLM (Stagehand)
                  </span>
                  <Badge variant={getBadgeVariant(snapshot.llm.alertLevel)}>
                    {getAlertLabel(snapshot.llm.alertLevel)}
                  </Badge>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono font-medium tabular-nums text-zinc-900">
                    {formatNumber(snapshot.llm.totalTokens)} /{" "}
                    {formatNumber(snapshot.llm.tokenLimit)} tokens
                  </span>
                  <span className="font-mono tabular-nums text-zinc-500">
                    {formatDecimal(snapshot.llm.tokenPercent)}%
                  </span>
                </div>

                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className={`h-full rounded-full transition-all ${getBarColorClass(
                      snapshot.llm.alertLevel
                    )}`}
                    style={{
                      width: `${Math.min(100, snapshot.llm.tokenPercent)}%`,
                    }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-zinc-500">
                  {snapshot.llm.totalTokens === 0 ? (
                    <span>0 tokens (coleta determinística)</span>
                  ) : (
                    <span className="tabular-nums">
                      In: {formatNumber(snapshot.llm.promptTokens)} • Out:{" "}
                      {formatNumber(snapshot.llm.completionTokens)}
                      {snapshot.llm.cachedInputTokens > 0
                        ? ` • Cache: ${formatNumber(
                            snapshot.llm.cachedInputTokens
                          )}`
                        : ""}
                    </span>
                  )}
                  <span className="tabular-nums">
                    {formatNumber(snapshot.llm.sessionsCount)}{" "}
                    {snapshot.llm.sessionsCount === 1 ? "sessão" : "sessões"}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            !error && (
              <div className="space-y-3 border-t border-zinc-100 pt-3">
                <div className="h-20 animate-pulse rounded-lg bg-zinc-100" />
                <div className="h-20 animate-pulse rounded-lg bg-zinc-100" />
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Apple,
  Beef,
  Check,
  Coffee,
  Croissant,
  MapPin,
  Milk,
  Package,
  Receipt,
  ShoppingCart,
  Sparkles,
  Store,
  type LucideIcon,
} from "lucide-react";
import type { CompareProgressEvent } from "@/lib/compare-types";
import { getMarketDefinition, type MarketId } from "@/lib/markets/catalog";
import { Surface } from "@/components/ui/surface";

export interface CompareProgressState {
  currentEvent: CompareProgressEvent | null;
  activeMarketId: MarketId | null;
  completedMarketIds: MarketId[];
  completedSteps: number;
  totalSteps: number;
  itemsChecked: number;
  totalItemsAcrossMarkets: number;
}

interface LoadingResultsStateProps {
  cep: string;
  marketIds: MarketId[];
  itemsCount: number;
  progress: CompareProgressState;
}

interface CategoryCue {
  icon: LucideIcon;
  keywords: string[];
  phrase: (item: string) => string;
}

const ITEM_CATEGORIES: CategoryCue[] = [
  {
    icon: Apple,
    keywords: [
      "banana",
      "maca",
      "tomate",
      "alface",
      "batata",
      "cebola",
      "laranja",
      "fruta",
      "verdura",
      "legume",
      "limao",
      "cenoura",
      "uva",
      "mamao",
      "melancia",
      "abacate",
      "alho",
      "brocolis",
      "couve",
      "pepino",
      "morango",
      "abacaxi",
      "manga",
      "pera",
    ],
    phrase: (item) => `Indo para a seção de hortifrúti ver ${item}`,
  },
  {
    icon: Beef,
    keywords: [
      "carne",
      "frango",
      "coxa",
      "sobrecoxa",
      "peito",
      "patinho",
      "alcatra",
      "picanha",
      "acem",
      "bife",
      "linguica",
      "porco",
      "suino",
      "bovino",
      "peixe",
      "file",
      "salsicha",
      "costela",
      "maminha",
      "bacon",
      "hamburguer",
    ],
    phrase: (item) => `Olhando os valores no açougue: ${item}`,
  },
  {
    icon: Milk,
    keywords: [
      "leite",
      "queijo",
      "manteiga",
      "margarina",
      "iogurte",
      "requeijao",
      "presunto",
      "mussarela",
      "nata",
      "ovo",
      "ovos",
      "creme de leite",
      "leite condensado",
      "danone",
    ],
    phrase: (item) => `Passando nos refrigerados atrás de ${item}`,
  },
  {
    icon: Croissant,
    keywords: [
      "pao",
      "bolo",
      "biscoito",
      "bolacha",
      "torrada",
      "farinha",
      "fermento",
      "aveia",
      "granola",
      "cereal",
      "tapioca",
      "rosquinha",
    ],
    phrase: (item) => `Dando uma passada na padaria para ver ${item}`,
  },
  {
    icon: Coffee,
    keywords: [
      "cafe",
      "suco",
      "refrigerante",
      "coca",
      "guarana",
      "agua",
      "cerveja",
      "vinho",
      "cha",
      "achocolatado",
      "toddy",
      "nescau",
      "energetico",
    ],
    phrase: (item) => `Conferindo a gôndola de bebidas: ${item}`,
  },
  {
    icon: Sparkles,
    keywords: [
      "sabao",
      "detergente",
      "amaciante",
      "desinfetante",
      "agua sanitaria",
      "papel higienico",
      "shampoo",
      "condicionador",
      "sabonete",
      "creme dental",
      "pasta de dente",
      "esponja",
      "cloro",
      "limpador",
      "veja",
      "omo",
    ],
    phrase: (item) => `Dobrando no corredor de limpeza: ${item}`,
  },
  {
    icon: Package,
    keywords: [
      "arroz",
      "feijao",
      "oleo",
      "azeite",
      "acucar",
      "sal",
      "macarrao",
      "molho",
      "extrato",
      "milho",
      "ervilha",
      "atum",
      "sardinha",
      "farofa",
      "vinagre",
      "tempero",
      "maionese",
      "ketchup",
    ],
    phrase: (item) => `Passando pelo corredor da despensa: ${item}`,
  },
];

function normalizeForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getItemCue(item: string): { icon: LucideIcon; title: string } {
  const normalized = normalizeForMatch(item);
  for (const category of ITEM_CATEGORIES) {
    if (category.keywords.some((kw) => normalized.includes(kw))) {
      return { icon: category.icon, title: category.phrase(item) };
    }
  }
  return {
    icon: ShoppingCart,
    title: `Passando pelos corredores buscando ${item}`,
  };
}

function describeStage(
  event: CompareProgressEvent | null,
  cep: string
): {
  icon: LucideIcon;
  headline: string;
  detail: string;
} {
  if (!event || event.type === "cep_validating") {
    return {
      icon: MapPin,
      headline: "Confirmando seu CEP antes de sair de casa",
      detail: `Validando endereço para ${cep}`,
    };
  }

  switch (event.type) {
    case "cep_validated": {
      const location = [event.city, event.state].filter(Boolean).join("/");
      return {
        icon: MapPin,
        headline: "Endereço confirmado! Indo até o supermercado",
        detail: location ? `CEP ${event.cep} • ${location}` : `CEP ${event.cep}`,
      };
    }

    case "market_start":
      return {
        icon: Store,
        headline: `Indo até o ${event.marketName}`,
        detail: `Rede ${event.marketIndex + 1} de ${event.totalMarkets} • Abrindo loja`,
      };

    case "market_cep_configuring":
      return {
        icon: MapPin,
        headline: `Informando seu CEP na entrada do ${event.marketName}`,
        detail: `Buscando a unidade que atende ${event.cep}`,
      };

    case "market_cep_result":
      return {
        icon: Store,
        headline: event.cepApplied
          ? `Entrando nos corredores do ${event.marketName}`
          : `${event.marketName} não confirmou este CEP`,
        detail: event.displayedLocation
          ? `Loja exibida: ${event.displayedLocation}`
          : event.cepApplied
            ? "CEP confirmado — iniciando busca da lista"
            : "Seguindo para a próxima rede",
      };

    case "item_start": {
      const cue = getItemCue(event.item);
      return {
        icon: cue.icon,
        headline: cue.title,
        detail: `${event.marketName} • Item ${event.itemIndex + 1} de ${event.totalItems}`,
      };
    }

    case "item_done": {
      const cue = getItemCue(event.item);
      return {
        icon: cue.icon,
        headline: event.found
          ? `Anotamos o preço de ${event.item}`
          : `${event.item} indisponível nesta loja`,
        detail: `${event.marketName} • Item ${event.itemIndex + 1} de ${event.totalItems}`,
      };
    }

    case "market_done":
      return {
        icon: Store,
        headline: `Saindo do ${event.marketName} com os preços anotados`,
        detail: `${event.foundCount} de ${event.totalItems} ${
          event.totalItems === 1 ? "item encontrado" : "itens encontrados"
        }`,
      };

    case "finalizing":
      return {
        icon: Receipt,
        headline: "Passando no caixa e comparando as cestas",
        detail: "Calculando menor preço por item e mercado vencedor",
      };

    default:
      return {
        icon: ShoppingCart,
        headline: "Passando pelos corredores do supermercado",
        detail: `CEP ${cep}`,
      };
  }
}

export function LoadingResultsState({
  cep,
  marketIds,
  itemsCount,
  progress,
}: LoadingResultsStateProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = String(elapsedSeconds % 60).padStart(2, "0");

  const stage = useMemo(
    () => describeStage(progress.currentEvent, cep),
    [progress.currentEvent, cep]
  );

  const StageIcon = stage.icon;
  const percent =
    progress.totalSteps > 0
      ? Math.min(
          98,
          Math.max(4, Math.round((progress.completedSteps / progress.totalSteps) * 100))
        )
      : 8;

  const skeletonRows = Math.min(Math.max(itemsCount, 4), 6);

  return (
    <div className="space-y-4">
      {/* Compact Top Status Bar */}
      <Surface className="px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {marketIds.map((id) => {
              const market = getMarketDefinition(id);
              const isCompleted = progress.completedMarketIds.includes(id);
              const isActive = progress.activeMarketId === id;

              return (
                <div
                  key={id}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    isCompleted
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : isActive
                        ? "border-emerald-300 bg-white text-zinc-900 ring-1 ring-emerald-500/20"
                        : "border-zinc-200 bg-zinc-50 text-zinc-500"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3 w-3 stroke-[2.5] text-emerald-600" />
                  ) : isActive ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-300" />
                  )}
                  <span>{market.name}</span>
                </div>
              );
            })}
          </div>

          <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-zinc-600">
            {minutes}:{seconds}
          </span>
        </div>
      </Surface>

      {/* Skeleton with Friendly Centered Overlay */}
      <Surface className="relative overflow-hidden">
        {/* Background Skeleton */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none opacity-40"
        >
          <div className="grid divide-y divide-zinc-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {marketIds.slice(0, 2).map((id) => (
              <div key={id} className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-24 rounded bg-zinc-200/90 motion-safe:animate-pulse" />
                  <div className="h-5 w-16 rounded-md bg-zinc-100 motion-safe:animate-pulse" />
                </div>
                <div className="h-7 w-28 rounded bg-zinc-200/80 motion-safe:animate-pulse" />
                <div className="h-3 w-40 rounded bg-zinc-100 motion-safe:animate-pulse" />
              </div>
            ))}
          </div>

          <div className="border-t border-zinc-100 p-5">
            <div className="space-y-4">
              {Array.from({ length: skeletonRows }).map((_, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-3 items-center gap-4 border-b border-zinc-100 pb-4 last:border-b-0 last:pb-0"
                >
                  <div className="h-4 w-3/4 rounded bg-zinc-200/80 motion-safe:animate-pulse" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-16 rounded bg-zinc-200/90 motion-safe:animate-pulse" />
                    <div className="h-3 w-full rounded bg-zinc-100 motion-safe:animate-pulse" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-4 w-16 rounded bg-zinc-200/90 motion-safe:animate-pulse" />
                    <div className="h-3 w-full rounded bg-zinc-100 motion-safe:animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Centered Friendly Progress Card */}
        <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-6">
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-md rounded-2xl border border-zinc-200/90 bg-white/95 px-6 py-6 text-center shadow-lg shadow-zinc-900/5 backdrop-blur-sm"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200/90 bg-emerald-50 text-emerald-700 shadow-2xs">
              <StageIcon className="h-5 w-5 motion-safe:animate-pulse" />
            </div>

            <p className="mt-4 text-sm font-semibold tracking-tight text-zinc-900">
              {stage.headline}
            </p>

            <p className="mt-1 text-xs text-zinc-500">{stage.detail}</p>

            {/* Real Progress Bar */}
            <div className="mt-5 space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-500 ease-out"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span className="tabular-nums">
                  {progress.itemsChecked} de {progress.totalItemsAcrossMarkets}{" "}
                  {progress.totalItemsAcrossMarkets === 1
                    ? "item conferido"
                    : "itens conferidos"}
                </span>
                <span className="font-mono tabular-nums">{percent}%</span>
              </div>
            </div>

            {elapsedSeconds >= 40 && (
              <p className="mt-4 text-[11px] text-zinc-400">
                Ainda nos corredores — alguns supermercados demoram um pouco mais
                para responder. Obrigado pela paciência!
              </p>
            )}
          </div>
        </div>
      </Surface>
    </div>
  );
}

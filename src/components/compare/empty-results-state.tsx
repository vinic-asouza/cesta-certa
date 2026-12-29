"use client";

import { MapPin, Scale, ShoppingBag, Trophy } from "lucide-react";
import { Surface } from "@/components/ui/surface";

interface EmptyResultsStateProps {
  cep: string;
  marketsCount: number;
  itemsCount: number;
}

const HIGHLIGHTS = [
  {
    icon: MapPin,
    title: "Preço real do seu CEP",
    description:
      "Cada loja é configurada com o endereço do CEP informado antes da coleta, evitando valores de loja padrão.",
  },
  {
    icon: Scale,
    title: "Comparação justa por item",
    description:
      "Normaliza peso variável, identifica preços de clube ou atacado e destaca o menor preço linha a linha.",
  },
  {
    icon: Trophy,
    title: "Decisão clara da cesta",
    description:
      "Mostra o mercado vencedor para compra única e compara com a economia de dividir a lista entre redes.",
  },
];

export function EmptyResultsState({
  cep,
  marketsCount,
  itemsCount,
}: EmptyResultsStateProps) {
  return (
    <Surface className="p-6 sm:p-8">
      <div className="max-w-xl">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700">
          <ShoppingBag className="h-5 w-5" />
        </div>

        <h2 className="mt-4 text-lg font-semibold tracking-tight text-zinc-900">
          Pronto para comparar sua cesta
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">
          Revise o CEP, as redes selecionadas e os itens da lista ao lado. Ao
          clicar em <span className="font-medium text-zinc-700">Comparar preços</span>,
          buscamos os valores atualizados diretamente nas lojas selecionadas.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-zinc-700">
            CEP {cep || "—"}
          </span>
          <span className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-zinc-700">
            {marketsCount} {marketsCount === 1 ? "rede" : "redes"}
          </span>
          <span className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-zinc-700">
            {itemsCount} {itemsCount === 1 ? "item" : "itens"}
          </span>
        </div>
      </div>

      <div className="mt-8 grid gap-4 border-t border-zinc-100 pt-6 sm:grid-cols-3">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                <Icon className="h-3.5 w-3.5 text-emerald-600" />
                {item.title}
              </div>
              <p className="text-xs leading-relaxed text-zinc-500">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    </Surface>
  );
}

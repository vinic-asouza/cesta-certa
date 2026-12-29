"use client";

import { ShoppingBasket } from "lucide-react";
import { UsageDropdown } from "@/components/usage-panel";

interface AppHeaderProps {
  usageRefreshToken: number;
}

export function AppHeader({ usageRefreshToken }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white shadow-2xs">
            <ShoppingBasket className="h-4 w-4" />
          </div>

          <div className="flex min-w-0 items-baseline gap-2.5">
            <h1 className="text-sm font-semibold tracking-tight text-zinc-950">
              Cesta Certa
            </h1>
            <span className="hidden text-xs text-zinc-400 sm:inline">/</span>
            <p className="hidden truncate text-xs text-zinc-500 sm:block">
              Comparador de supermercados por CEP
            </p>
          </div>
        </div>

        <UsageDropdown refreshToken={usageRefreshToken} />
      </div>
    </header>
  );
}

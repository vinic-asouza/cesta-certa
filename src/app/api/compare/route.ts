import { NextResponse } from "next/server";
import { z } from "zod";
import {
  determineWinningMarket,
  scrapeMarketItems,
} from "@/lib/market-scraper";
import type {
  CompareProgressEvent,
  CompareResponse,
  MarketCompareResult,
} from "@/lib/compare-types";
import { SUPPORTED_MARKET_IDS } from "@/lib/markets/catalog";
import { validateCepWithViaCep } from "@/lib/markets/cep-utils";

export const runtime = "nodejs";
export const maxDuration = 300;

const CompareRequestSchema = z.object({
  cep: z
    .string()
    .trim()
    .min(8, "Informe um CEP válido (ex: 17511-391)")
    .max(12, "CEP inválido"),
  marketIds: z
    .array(z.enum(SUPPORTED_MARKET_IDS))
    .min(1, "Selecione pelo menos 1 rede de supermercado")
    .transform((ids) => Array.from(new Set(ids))),
  items: z
    .array(z.string().trim().min(1, "Item não pode ser vazio"))
    .min(1, "Informe pelo menos 1 item na lista"),
});

export async function POST(request: Request) {
  const requestStart = Date.now();
  const wantsStream =
    request.headers.get("accept")?.includes("application/x-ndjson") ?? false;

  try {
    const body = await request.json();
    const parsed = CompareRequestSchema.safeParse(body);

    if (!parsed.success) {
      console.warn("[API /compare] Payload inválido:", parsed.error.flatten());
      return NextResponse.json(
        {
          error: "Dados inválidos na requisição.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { cep, marketIds, items } = parsed.data;
    console.log(
      `[API /compare] Nova comparação iniciada | CEP: ${cep} | Redes: [${marketIds.join(", ")}] | Itens (${items.length}): ${items.join(", ")}`
    );

    // Validação de CEP real no onboarding: impede CEPs genéricos (ex: 17500-000) antes de abrir sessões Browserbase
    console.log(`[API /compare] Validando CEP ${cep} via ViaCEP...`);
    const cepValidation = await validateCepWithViaCep(cep);
    if (!cepValidation.valid) {
      console.warn(
        `[API /compare] CEP ${cep} rejeitado (${cepValidation.isGeneric ? "GENERIC_CEP" : "INVALID_CEP"}): ${cepValidation.errorMessage}`
      );
      return NextResponse.json(
        {
          error:
            cepValidation.errorMessage ??
            "Informe um CEP de rua válido (ex: 17511-391).",
          code: cepValidation.isGeneric ? "GENERIC_CEP" : "INVALID_CEP",
        },
        { status: 400 }
      );
    }

    console.log(
      `[API /compare] CEP validado: ${cepValidation.formattedCep} (${cepValidation.street ?? "sem rua"}, ${cepValidation.city ?? "?"}/${cepValidation.state ?? "?"})`
    );

    if (wantsStream) {
      const encoder = new TextEncoder();

      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (event: CompareProgressEvent) => {
            try {
              controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
            } catch {
              // Cliente desconectou
            }
          };

          try {
            send({
              type: "cep_validated",
              cep: cepValidation.formattedCep,
              city: cepValidation.city,
              state: cepValidation.state,
            });

            const marketResults: MarketCompareResult[] = [];

            for (const [idx, marketId] of marketIds.entries()) {
              console.log(
                `[API /compare] Rede ${idx + 1}/${marketIds.length}: iniciando coleta em "${marketId}"...`
              );
              const result = await scrapeMarketItems({
                cep: cepValidation.formattedCep,
                expectedCity: cepValidation.city,
                marketId,
                items,
                marketIndex: idx,
                totalMarkets: marketIds.length,
                onProgress: send,
              });
              marketResults.push(result);
            }

            send({ type: "finalizing" });

            const winner = determineWinningMarket(marketResults, items.length);
            const totalElapsed = ((Date.now() - requestStart) / 1000).toFixed(
              1
            );
            console.log(
              `[API /compare] Comparação finalizada em ${totalElapsed}s | Vencedor: ${
                winner
                  ? `${winner.marketName} (R$ ${winner.total.toFixed(2).replace(".", ",")}, ${winner.foundCount}/${winner.totalItems} itens)`
                  : "nenhum"
              }`
            );

            const response: CompareResponse = {
              cep: cepValidation.formattedCep,
              items,
              markets: marketResults,
              winner,
              generatedAt: new Date().toISOString(),
            };

            send({ type: "complete", data: response });
          } catch (streamError) {
            console.error("Erro durante streaming /api/compare:", streamError);
            send({
              type: "error",
              error:
                streamError instanceof Error
                  ? streamError.message
                  : "Erro interno ao comparar preços.",
            });
          } finally {
            try {
              controller.close();
            } catch {
              // Stream já fechado
            }
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const marketResults: MarketCompareResult[] = [];

    // Executa 1 sessão por rede sequencialmente para respeitar limites de concorrência do Browserbase
    for (const [idx, marketId] of marketIds.entries()) {
      console.log(
        `[API /compare] Rede ${idx + 1}/${marketIds.length}: iniciando coleta em "${marketId}"...`
      );
      const result = await scrapeMarketItems({
        cep: cepValidation.formattedCep,
        expectedCity: cepValidation.city,
        marketId,
        items,
        marketIndex: idx,
        totalMarkets: marketIds.length,
      });
      marketResults.push(result);
    }

    const winner = determineWinningMarket(marketResults, items.length);
    const totalElapsed = ((Date.now() - requestStart) / 1000).toFixed(1);
    console.log(
      `[API /compare] Comparação finalizada em ${totalElapsed}s | Vencedor: ${
        winner
          ? `${winner.marketName} (R$ ${winner.total.toFixed(2).replace(".", ",")}, ${winner.foundCount}/${winner.totalItems} itens)`
          : "nenhum"
      }`
    );

    const response: CompareResponse = {
      cep: cepValidation.formattedCep,
      items,
      markets: marketResults,
      winner,
      generatedAt: new Date().toISOString(),
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("Erro em POST /api/compare:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erro interno ao comparar preços.",
      },
      { status: 500 }
    );
  }
}

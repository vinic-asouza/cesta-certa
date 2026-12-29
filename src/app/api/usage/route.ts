import { NextResponse } from "next/server";
import { getUsageSnapshot } from "@/lib/usage-tracker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await getUsageSnapshot();
    return NextResponse.json(snapshot, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Erro em GET /api/usage:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erro interno ao consultar limites de uso.",
      },
      { status: 500 }
    );
  }
}

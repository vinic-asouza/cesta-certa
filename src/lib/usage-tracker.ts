import fs from "node:fs/promises";
import path from "node:path";

export type UsageAlertLevel = "ok" | "warning" | "exceeded";

export interface BrowserbaseUsageSummary {
  source: "api" | "local_fallback";
  browserMinutesUsed: number;
  browserMinutesLimit: number;
  browserMinutesPercent: number;
  proxyMbUsed: number;
  proxyMbLimit: number;
  proxyMbPercent: number;
  alertLevel: UsageAlertLevel;
  apiError?: string;
}

export interface LlmUsageSummary {
  source: "local";
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  cachedInputTokens: number;
  totalTokens: number;
  tokenLimit: number;
  tokenPercent: number;
  sessionsCount: number;
  alertLevel: UsageAlertLevel;
}

export interface UsageSnapshot {
  monthKey: string;
  updatedAt: string;
  browserbase: BrowserbaseUsageSummary;
  llm: LlmUsageSummary;
}

export interface SessionUsageInput {
  browserMinutes: number;
  promptTokens?: number;
  completionTokens?: number;
  reasoningTokens?: number;
  cachedInputTokens?: number;
}

interface LocalMonthlyUsage {
  monthKey: string;
  updatedAt: string;
  sessionsCount: number;
  localBrowserMinutes: number;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  cachedInputTokens: number;
  totalTokens: number;
}

const DEFAULT_BROWSERBASE_MINUTES_LIMIT = 60;
const DEFAULT_BROWSERBASE_PROXY_MB_LIMIT = 1024;
const DEFAULT_LLM_MONTHLY_TOKEN_LIMIT = 1_000_000;

const USAGE_DIR = path.join(process.cwd(), ".usage-data");

function getCurrentMonthKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function parsePositiveEnvNumber(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function computePercent(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.round((used / limit) * 1000) / 10;
}

function computeAlertLevel(...percents: number[]): UsageAlertLevel {
  const highest = Math.max(0, ...percents);
  if (highest >= 100) return "exceeded";
  if (highest >= 80) return "warning";
  return "ok";
}

function getMonthlyFilePath(monthKey: string): string {
  return path.join(USAGE_DIR, `usage-${monthKey}.json`);
}

function createEmptyLocalUsage(monthKey: string): LocalMonthlyUsage {
  return {
    monthKey,
    updatedAt: new Date().toISOString(),
    sessionsCount: 0,
    localBrowserMinutes: 0,
    promptTokens: 0,
    completionTokens: 0,
    reasoningTokens: 0,
    cachedInputTokens: 0,
    totalTokens: 0,
  };
}

async function readLocalMonthlyUsage(
  monthKey: string
): Promise<LocalMonthlyUsage> {
  const filePath = getMonthlyFilePath(monthKey);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalMonthlyUsage>;
    const promptTokens = Number(parsed.promptTokens) || 0;
    const completionTokens = Number(parsed.completionTokens) || 0;
    const reasoningTokens = Number(parsed.reasoningTokens) || 0;
    const cachedInputTokens = Number(parsed.cachedInputTokens) || 0;
    const totalTokens =
      Number(parsed.totalTokens) ||
      promptTokens + completionTokens + reasoningTokens;

    return {
      monthKey,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
      sessionsCount: Number(parsed.sessionsCount) || 0,
      localBrowserMinutes: Number(parsed.localBrowserMinutes) || 0,
      promptTokens,
      completionTokens,
      reasoningTokens,
      cachedInputTokens,
      totalTokens,
    };
  } catch {
    return createEmptyLocalUsage(monthKey);
  }
}

async function writeLocalMonthlyUsage(data: LocalMonthlyUsage): Promise<void> {
  await fs.mkdir(USAGE_DIR, { recursive: true });
  const filePath = getMonthlyFilePath(data.monthKey);
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpPath, filePath);
}

export async function recordSessionUsage(
  input: SessionUsageInput
): Promise<void> {
  const monthKey = getCurrentMonthKey();
  const current = await readLocalMonthlyUsage(monthKey);

  const browserMinutes = Math.max(0, Number(input.browserMinutes) || 0);
  const promptTokens = Math.max(0, Math.round(Number(input.promptTokens) || 0));
  const completionTokens = Math.max(
    0,
    Math.round(Number(input.completionTokens) || 0)
  );
  const reasoningTokens = Math.max(
    0,
    Math.round(Number(input.reasoningTokens) || 0)
  );
  const cachedInputTokens = Math.max(
    0,
    Math.round(Number(input.cachedInputTokens) || 0)
  );

  const nextPrompt = current.promptTokens + promptTokens;
  const nextCompletion = current.completionTokens + completionTokens;
  const nextReasoning = current.reasoningTokens + reasoningTokens;
  const nextCached = current.cachedInputTokens + cachedInputTokens;

  const updated: LocalMonthlyUsage = {
    monthKey,
    updatedAt: new Date().toISOString(),
    sessionsCount: current.sessionsCount + 1,
    localBrowserMinutes:
      Math.round((current.localBrowserMinutes + browserMinutes) * 100) / 100,
    promptTokens: nextPrompt,
    completionTokens: nextCompletion,
    reasoningTokens: nextReasoning,
    cachedInputTokens: nextCached,
    totalTokens: nextPrompt + nextCompletion + nextReasoning,
  };

  await writeLocalMonthlyUsage(updated);
}

async function fetchBrowserbaseProjectUsage(): Promise<
  | { ok: true; browserMinutes: number; proxyBytes: number }
  | { ok: false; error: string }
> {
  const apiKey = process.env.BROWSERBASE_API_KEY?.trim();
  const projectId = process.env.BROWSERBASE_PROJECT_ID?.trim();

  if (!apiKey || !projectId) {
    return {
      ok: false,
      error: "BROWSERBASE_API_KEY ou BROWSERBASE_PROJECT_ID não configuradas.",
    };
  }

  try {
    const response = await fetch(
      `https://api.browserbase.com/v1/projects/${encodeURIComponent(projectId)}/usage`,
      {
        method: "GET",
        headers: {
          "x-bb-api-key": apiKey,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!response.ok) {
      return {
        ok: false,
        error: `Browserbase API retornou HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const rawMinutes =
      payload.browserMinutes ?? payload.browser_minutes ?? 0;
    const rawProxyBytes =
      payload.proxyBytes ?? payload.proxy_bytes ?? 0;

    const browserMinutes = Number(rawMinutes);
    const proxyBytes = Number(rawProxyBytes);

    if (!Number.isFinite(browserMinutes) || !Number.isFinite(proxyBytes)) {
      return {
        ok: false,
        error: "Formato inesperado retornado pela Browserbase Usage API.",
      };
    }

    return {
      ok: true,
      browserMinutes: Math.max(0, Math.round(browserMinutes * 100) / 100),
      proxyBytes: Math.max(0, proxyBytes),
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Falha ao consultar a API de uso do Browserbase.",
    };
  }
}

export async function getUsageSnapshot(): Promise<UsageSnapshot> {
  const monthKey = getCurrentMonthKey();
  const browserMinutesLimit = parsePositiveEnvNumber(
    "BROWSERBASE_MINUTES_LIMIT",
    DEFAULT_BROWSERBASE_MINUTES_LIMIT
  );
  const proxyMbLimit = parsePositiveEnvNumber(
    "BROWSERBASE_PROXY_MB_LIMIT",
    DEFAULT_BROWSERBASE_PROXY_MB_LIMIT
  );
  const llmTokenLimit = parsePositiveEnvNumber(
    "LLM_MONTHLY_TOKEN_LIMIT",
    DEFAULT_LLM_MONTHLY_TOKEN_LIMIT
  );

  const [localUsage, bbResult] = await Promise.all([
    readLocalMonthlyUsage(monthKey),
    fetchBrowserbaseProjectUsage(),
  ]);

  let browserbase: BrowserbaseUsageSummary;
  if (bbResult.ok) {
    const proxyMbUsed =
      Math.round((bbResult.proxyBytes / (1024 * 1024)) * 100) / 100;
    const browserMinutesPercent = computePercent(
      bbResult.browserMinutes,
      browserMinutesLimit
    );
    const proxyMbPercent = computePercent(proxyMbUsed, proxyMbLimit);

    browserbase = {
      source: "api",
      browserMinutesUsed: bbResult.browserMinutes,
      browserMinutesLimit,
      browserMinutesPercent,
      proxyMbUsed,
      proxyMbLimit,
      proxyMbPercent,
      alertLevel: computeAlertLevel(browserMinutesPercent, proxyMbPercent),
    };
  } else {
    const browserMinutesPercent = computePercent(
      localUsage.localBrowserMinutes,
      browserMinutesLimit
    );

    browserbase = {
      source: "local_fallback",
      browserMinutesUsed: localUsage.localBrowserMinutes,
      browserMinutesLimit,
      browserMinutesPercent,
      proxyMbUsed: 0,
      proxyMbLimit,
      proxyMbPercent: 0,
      alertLevel: computeAlertLevel(browserMinutesPercent),
      apiError: bbResult.error,
    };
  }

  const tokenPercent = computePercent(localUsage.totalTokens, llmTokenLimit);
  const llm: LlmUsageSummary = {
    source: "local",
    promptTokens: localUsage.promptTokens,
    completionTokens: localUsage.completionTokens,
    reasoningTokens: localUsage.reasoningTokens,
    cachedInputTokens: localUsage.cachedInputTokens,
    totalTokens: localUsage.totalTokens,
    tokenLimit: llmTokenLimit,
    tokenPercent,
    sessionsCount: localUsage.sessionsCount,
    alertLevel: computeAlertLevel(tokenPercent),
  };

  return {
    monthKey,
    updatedAt: new Date().toISOString(),
    browserbase,
    llm,
  };
}

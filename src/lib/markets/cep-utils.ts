import type { Page } from "@browserbasehq/stagehand";

export interface CepValidationResult {
  valid: boolean;
  isGeneric: boolean;
  formattedCep: string;
  cleanDigits: string;
  city?: string;
  state?: string;
  street?: string;
  errorMessage?: string;
}

const viaCepCache = new Map<string, CepValidationResult>();

export function normalizeTextForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function slugifyCity(city: string): string {
  return normalizeTextForMatch(city).replace(/[^a-z0-9]/g, "");
}

export function formatCep(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (clean.length !== 8) {
    return digits.trim();
  }
  return `${clean.slice(0, 5)}-${clean.slice(5)}`;
}

/**
 * Converte strings de preço brasileiras (incluindo U+00A0 / &nbsp;) para número.
 * Ex: "R$\u00a05,27" -> 5.27 | "1.234,50" -> 1234.5
 */
export function parseBrlPrice(raw: string | null | undefined): number | null {
  if (!raw) {
    return null;
  }
  const cleaned = raw.replace(/\u00a0/g, " ").trim();
  const match = cleaned.match(/(\d{1,3}(?:\.\d{3})*,\d{2}|\d+(?:[.,]\d{1,2})?)/);
  if (!match) {
    return null;
  }
  const token = match[1];
  const normalized = token.includes(",")
    ? token.replace(/\./g, "").replace(",", ".")
    : token;
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0
    ? Math.round(parsed * 100) / 100
    : null;
}

export async function validateCepWithViaCep(
  cep: string
): Promise<CepValidationResult> {
  const cleanDigits = cep.replace(/\D/g, "");
  const formattedCep = formatCep(cleanDigits);

  if (cleanDigits.length !== 8) {
    return {
      valid: false,
      isGeneric: false,
      formattedCep,
      cleanDigits,
      errorMessage: "CEP inválido. Informe 8 dígitos (ex: 17511-391).",
    };
  }

  const cached = viaCepCache.get(cleanDigits);
  if (cached) {
    return cached;
  }

  const endsWithTripleZero = cleanDigits.endsWith("000");

  try {
    const response = await fetch(
      `https://viacep.com.br/ws/${cleanDigits}/json/`,
      {
        signal: AbortSignal.timeout(4000),
      }
    );

    if (!response.ok) {
      if (endsWithTripleZero) {
        return {
          valid: false,
          isGeneric: true,
          formattedCep,
          cleanDigits,
          errorMessage: `O CEP ${formattedCep} é genérico (terminado em -000) e é recusado pelos supermercados. Informe um CEP de rua válido (ex: 17511-391).`,
        };
      }
      return { valid: true, isGeneric: false, formattedCep, cleanDigits };
    }

    const data = (await response.json()) as {
      erro?: boolean | string;
      localidade?: string;
      uf?: string;
      logradouro?: string;
    };

    const hasError = data.erro === true || data.erro === "true";
    const city = data.localidade?.trim() || undefined;
    const state = data.uf?.trim() || undefined;
    const street = data.logradouro?.trim() || undefined;

    if (hasError) {
      const result: CepValidationResult = {
        valid: false,
        isGeneric: endsWithTripleZero,
        formattedCep,
        cleanDigits,
        errorMessage: endsWithTripleZero
          ? `O CEP ${formattedCep} é genérico (sem logradouro específico) e é recusado pelos supermercados. Informe um CEP de rua válido (ex: 17511-391).`
          : `CEP ${formattedCep} não encontrado. Informe um CEP de rua válido (ex: 17511-391).`,
      };
      viaCepCache.set(cleanDigits, result);
      return result;
    }

    // CEPs sem logradouro (geralmente terminados em 000, como 17500-000) são recusados por Tauste e Atacadão
    if (!street && endsWithTripleZero) {
      const result: CepValidationResult = {
        valid: false,
        isGeneric: true,
        formattedCep,
        cleanDigits,
        city,
        state,
        errorMessage: `O CEP ${formattedCep}${city ? ` (${city}/${state ?? ""})` : ""} é genérico (sem logradouro) e é recusado pelos supermercados. Informe um CEP de rua válido (ex: 17511-391).`,
      };
      viaCepCache.set(cleanDigits, result);
      return result;
    }

    const result: CepValidationResult = {
      valid: true,
      isGeneric: false,
      formattedCep,
      cleanDigits,
      city,
      state,
      street,
    };
    viaCepCache.set(cleanDigits, result);
    return result;
  } catch {
    if (endsWithTripleZero) {
      return {
        valid: false,
        isGeneric: true,
        formattedCep,
        cleanDigits,
        errorMessage: `O CEP ${formattedCep} é genérico (terminado em -000) e é recusado pelos supermercados. Informe um CEP de rua válido (ex: 17511-391).`,
      };
    }
    return { valid: true, isGeneric: false, formattedCep, cleanDigits };
  }
}

export async function resolveCityByCep(
  cep: string
): Promise<string | undefined> {
  const result = await validateCepWithViaCep(cep);
  return result.city;
}

export function doesLocationMatchCep(
  displayedLocation: string | undefined,
  cleanCepDigits: string,
  expectedCity?: string
): boolean {
  if (!displayedLocation) {
    return false;
  }

  if (
    cleanCepDigits.length === 8 &&
    displayedLocation.replace(/\D/g, "").includes(cleanCepDigits)
  ) {
    return true;
  }

  if (expectedCity) {
    const normalizedDisplayed = normalizeTextForMatch(displayedLocation);
    const normalizedCity = normalizeTextForMatch(expectedCity);
    if (normalizedCity && normalizedDisplayed.includes(normalizedCity)) {
      return true;
    }
  }

  return false;
}

export async function dismissBlockingModal(page: Page): Promise<void> {
  await page.keyPress("Escape").catch(() => {});
  await page.waitForTimeout(400);
}

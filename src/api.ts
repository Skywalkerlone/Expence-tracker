import type { CurrencyCode } from './types';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }

  const res = await fetch('/api' + path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) {
    return null as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  NGN: '₦',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export const FALLBACK_RATES: Record<CurrencyCode, number> = {
  NGN: 1,
  USD: 0.00065,
  EUR: 0.0006,
  GBP: 0.00052,
};

export async function fetchFxRates(): Promise<{
  rates: Record<CurrencyCode, number>;
  live: boolean;
}> {
  try {
    const res = await fetch('https://api.frankfurter.app/latest?from=NGN&to=USD,EUR,GBP', {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error('FX unavailable');
    const data = (await res.json()) as { rates?: Partial<Record<CurrencyCode, number>> };
    return {
      rates: {
        NGN: 1,
        USD: data.rates?.USD ?? FALLBACK_RATES.USD,
        EUR: data.rates?.EUR ?? FALLBACK_RATES.EUR,
        GBP: data.rates?.GBP ?? FALLBACK_RATES.GBP,
      },
      live: true,
    };
  } catch {
    return { rates: FALLBACK_RATES, live: false };
  }
}

export function formatMoney(
  amountNGN: number,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number>,
): string {
  const val = amountNGN * (rates[currency] || 1);
  return (
    CURRENCY_SYMBOLS[currency] +
    val.toLocaleString(undefined, { maximumFractionDigits: 2 })
  );
}

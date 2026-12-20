export type ApiRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};
export type ApiResponse = {
  status(code: number): ApiResponse;
  json(body: unknown): void;
};

export function bearerToken(request: ApiRequest): string | null {
  const raw = request.headers.authorization ?? request.headers.Authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  const match = typeof header === 'string' ? /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(header) : null;
  return match ? match[1] : null;
}

export function parseJsonBody(body: unknown, maxChars: number): unknown {
  if (typeof body === 'string') {
    if (body.length > maxChars) return undefined;
    try { return JSON.parse(body); } catch { return undefined; }
  }
  try {
    const text = JSON.stringify(body ?? null);
    return text.length > maxChars ? undefined : body;
  } catch { return undefined; }
}

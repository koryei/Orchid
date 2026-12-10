/**
 * Shared test support for the SDK suites: a stateful mock HTTP harness that
 * records every outgoing request and replays queued responses in order, plus
 * small helpers for ETag / conditional-request assertions.
 */

export interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

export interface MockResponseInit {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface MockFetch {
  fetch: typeof globalThis.fetch;
  captured: CapturedRequest[];
}

export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`missing element at index ${index}`);
  return item;
}

export function etagFrom(headers: Headers): string | undefined {
  const raw = headers.get("ETag");
  return raw === null || raw.trim() === "" ? undefined : raw.trim();
}

export function mockFetch(responses: MockResponseInit[]): MockFetch {
  const captured: CapturedRequest[] = [];
  const queue = [...responses];
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next: MockResponseInit = queue.shift() ?? { status: 200 };
    const status = next.status ?? 200;
    const payload = next.body === undefined ? "" : JSON.stringify(next.body);
    return new Response(payload, {
      status,
      headers: { "Content-Type": "application/json", ...(next.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, captured };
}

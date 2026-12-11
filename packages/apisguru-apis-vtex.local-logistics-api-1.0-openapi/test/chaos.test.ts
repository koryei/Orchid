import { describe, expect, it } from "bun:test";
import { ApiError, createClient } from "../src/index";
import type { LogisticsClientConfig } from "../src/index";
import { base, failure, hangingFetch, jsonResponse, mockFetch } from "./support";

const dock = { id: "1a8bce3", name: "Centro de Distribuicao Principal", priority: 0 };

function client(overrides: LogisticsClientConfig = {}): ReturnType<typeof createClient> {
  return createClient({ baseUrl: base, baseDelayMs: 2, ...overrides });
}

describe("chaos: 429 rate limiting", () => {
  it("waits for the Retry-After delay before retrying", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "1" } }) : jsonResponse(dock),
    );
    const sdk = client({ fetch });

    const started = Date.now();
    const result = await sdk.byId<typeof dock>("dock_by_id", { path: { dockId: "1a8bce3" } });
    const elapsed = Date.now() - started;

    expect(result.id).toBe("1a8bce3");
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  it("caps the Retry-After window to a sane delay", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "1" } }) : jsonResponse(dock),
    );
    const sdk = client({ fetch, timeoutMs: 5_000 });

    const started = Date.now();
    await sdk.byId("all_docks");
    const elapsed = Date.now() - started;

    expect(calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(2_500);
  });

  it("backs off when no Retry-After header is present", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 429 }));
    const sdk = client({ fetch, maxRetries: 3, baseDelayMs: 5 });

    const error = await failure(sdk.byId("all_docks"));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(calls).toHaveLength(4);
  });

  it("stops immediately on 429 when the retry budget is zero", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 429, headers: { "Retry-After": "1" } }));
    const sdk = client({ fetch, maxRetries: 0 });

    const error = await failure(sdk.byId("all_docks"));

    expect((error as ApiError).status).toBe(429);
    expect(calls).toHaveLength(1);
  });

  it("replays the request body unchanged across retries", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call < 3 ? new Response("{}", { status: 429 }) : jsonResponse({ ok: true }),
    );
    const sdk = client({ fetch, maxRetries: 3 });

    await sdk.byId("create_reservation", { body: { skuId: "1", quantity: 2 } });

    expect(calls).toHaveLength(3);
    expect(calls[0]?.method).toBe("POST");
    for (const call of calls) {
      expect(call.body).toBe(JSON.stringify({ skuId: "1", quantity: 2 }));
      expect(call.headers.get("Content-Type")).toBe("application/json");
    }
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  it("retries a 502 gateway error", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("bad gateway", { status: 502 }) : jsonResponse([dock]),
    );
    const sdk = client({ fetch });

    const docks = await sdk.byId<typeof dock[]>("all_docks");

    expect(docks).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  it("survives a 503 followed by a 504", async () => {
    const { fetch, calls } = mockFetch((_req, call) => {
      if (call === 1) return new Response("{}", { status: 503 });
      if (call === 2) return new Response("{}", { status: 504 });
      return jsonResponse({ id: "15bfc76" });
    });
    const sdk = client({ fetch, maxRetries: 3 });

    const warehouse = await sdk.byId<{ id: string }>("warehouse_by_id", { path: { warehouseId: "15bfc76" } });

    expect(warehouse.id).toBe("15bfc76");
    expect(calls).toHaveLength(3);
  });

  it("gives up on a persistent 504 after the retry budget", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 504 }));
    const sdk = client({ fetch, maxRetries: 2 });

    const error = await failure(sdk.byId("all_warehouses"));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect(calls).toHaveLength(3);
  });

  it("retries a 500 internal error before succeeding", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 500 }) : jsonResponse({ ok: true }),
    );
    const sdk = client({ fetch });

    const result = await sdk.byId<{ ok: boolean }>("all_docks");

    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("never retries a 404", async () => {
    const { fetch, calls } = mockFetch(() => new Response(JSON.stringify({ message: "Not found" }), { status: 404 }));
    const sdk = client({ fetch, maxRetries: 4 });

    const error = await failure(sdk.byId("dock_by_id", { path: { dockId: "missing" } }));

    expect((error as ApiError).status).toBe(404);
    expect(error.message).toBe("Not found");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  it("aborts a hanging request when the timeout elapses", async () => {
    const sdk = client({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });

    const error = await failure(sdk.byId("all_docks"));

    expect(error.name).toBe("AbortError");
  });

  it("aborts through an external AbortSignal", async () => {
    const controller = new AbortController();
    const sdk = client({ fetch: hangingFetch(), timeoutMs: 5_000, maxRetries: 0 });
    setTimeout(() => controller.abort(), 5);

    const error = await failure(sdk.byId("all_docks", { signal: controller.signal }));

    expect(error.name).toBe("AbortError");
  });

  it("refuses to start when the supplied signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const sdk = client({ fetch });

    const error = await failure(sdk.byId("all_docks", { signal: controller.signal }));

    expect(error.name).toBe("AbortError");
    expect(calls).toHaveLength(0);
  });

  it("treats the timeout as per attempt and recovers on retry", async () => {
    let call = 0;
    const fetchImpl = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      call += 1;
      if (call === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        });
      }
      return Promise.resolve(jsonResponse({ recovered: true }));
    }) as typeof globalThis.fetch;
    const sdk = client({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 2 });

    const result = await sdk.byId<{ recovered: boolean }>("all_docks");

    expect(result.recovered).toBe(true);
    expect(call).toBe(2);
  });
});

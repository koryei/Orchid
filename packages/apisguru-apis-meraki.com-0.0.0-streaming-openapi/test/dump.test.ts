import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

function respondWith(
  responder: (init: RequestInit | undefined, callIndex: number) => Response
): { fetch: FetchLike; calls: RequestInit[] } {
  const calls: RequestInit[] = [];
  const fetch: FetchLike = async (_input, init) => {
    calls.push(init ?? {});
    return responder(init, calls.length - 1);
  };
  return { fetch, calls };
}

describe("client resilience", () => {
  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = respondWith((_init, index) =>
      index < 2
        ? new Response("upstream unavailable", { status: 503 })
        : new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("GET", "/organizations");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(3);
  });

  test("gives up after exhausting retries", async () => {
    const { fetch, calls } = respondWith(() => new Response("bad gateway", { status: 502 }));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    let caught: unknown = null;
    try {
      await client.call("GET", "/organizations");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(502);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the caller signal is aborted", async () => {
    const controller = new AbortController();
    const fetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
        controller.abort();
      });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.call("GET", "/organizations", { signal: controller.signal });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = respondWith(() => new Response("{not json", { status: 200 }));
    const client = new OrchidClient({ fetch });
    let caught: unknown = null;
    try {
      await client.call("GET", "/organizations");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).message).toContain("Malformed JSON");
  });

  test("returns undefined for empty success bodies", async () => {
    const { fetch } = respondWith(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("DELETE", "/networks/{networkId}", { path: { networkId: "N_1" } });
    expect(result).toBeUndefined();
  });

  test("keeps every request on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.meraki.com/api/v0" });
    const url = client.buildUrl("/networks/N_1", { t0: "0" });
    expect(url.origin).toBe("https://api.meraki.com");
    expect(url.pathname).toBe("/api/v0/networks/N_1");
    expect(url.search).toBe("?t0=0");
  });

  test("rejects non-HTTP base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://files.example.com/api" });
    let caught: unknown = null;
    try {
      client.buildUrl("/organizations");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Unsupported protocol");
  });
});

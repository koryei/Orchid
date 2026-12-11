import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  parseRetryAfter,
  type FetchLike,
} from "../src/client";
import { createMcpServer, toToolName } from "../src/mcp";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function captureFetch(
  responder: (request: CapturedRequest, callIndex: number) => Response | Promise<Response>
): { fetch: FetchLike; requests: CapturedRequest[] } {
  const requests: CapturedRequest[] = [];
  const fetch: FetchLike = async (input, init) => {
    const request: CapturedRequest = {
      url: input instanceof Request ? input.url : String(input),
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    requests.push(request);
    return responder(request, requests.length - 1);
  };
  return { fetch, requests };
}

function json(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function failure(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the operation to throw");
}

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("honors delta-seconds Retry-After before retrying", async () => {
    const { fetch, requests } = captureFetch((_request, index) =>
      index === 0 ? json({ message: "rate limited" }, 429, { "Retry-After": "1" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxDelayMs: 5 });
    const started = performance.now();
    const result = await client.call<{ ok: boolean }>("GET", "/organizations");
    expect(result.ok).toBe(true);
    expect(requests).toHaveLength(2);
    expect(performance.now() - started).toBeGreaterThanOrEqual(4);
  });

  test("caps a hostile Retry-After instead of sleeping for it", async () => {
    const { fetch, requests } = captureFetch((_request, index) =>
      index === 0 ? json({ message: "slow down" }, 429, { "Retry-After": "600" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxDelayMs: 10 });
    const started = performance.now();
    await client.call("GET", "/organizations");
    expect(requests).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const { fetch, requests } = captureFetch((_request, index) =>
      index < 2 ? json({ message: "rate limited" }, 429) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await client.call("GET", "/organizations");
    expect(requests).toHaveLength(3);
  });

  test("surfaces the final 429 after exhausting retries", async () => {
    const { fetch, requests } = captureFetch(() => json({ message: "rate limited" }, 429));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await failure(() => client.call("GET", "/organizations"));
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(requests).toHaveLength(3);
  });

  test("parses delta-seconds, HTTP-date and garbage Retry-After values", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter(null)).toBe(0);
    expect(parseRetryAfter("")).toBe(0);
    expect(parseRetryAfter("not-a-date")).toBe(0);
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:10 GMT", now)).toBe(10_000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:00 GMT", now)).toBe(0);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const { fetch, requests } = captureFetch((_request, index) =>
        index === 0 ? new Response("upstream down", { status }) : json({ recovered: true })
      );
      const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
      const result = await client.call<{ recovered: boolean }>("GET", "/organizations");
      expect(result.recovered).toBe(true);
      expect(requests).toHaveLength(2);
    });
  }

  test("retries transient network failures and keeps the serialized body identical", async () => {
    const { fetch, requests } = captureFetch((_request, index) => {
      if (index === 0) {
        throw new Error("socket hang up");
      }
      return json({ ok: true });
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await client.call("PUT", "/networks/{networkId}", {
      path: { networkId: "N_1" },
      body: { name: "Main Office" },
    });
    expect(requests).toHaveLength(2);
    expect(requests[0]?.body).toBe(JSON.stringify({ name: "Main Office" }));
    expect(requests[1]?.body).toBe(requests[0]?.body);
    expect(requests[1]?.method).toBe("PUT");
  });

  test("rebuilds headers on every attempt without duplication", async () => {
    const { fetch, requests } = captureFetch((_request, index) =>
      index === 0 ? new Response("bad gateway", { status: 502 }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, apiKey: "chaos-key", maxRetries: 1, baseDelayMs: 1 });
    await client.call("POST", "/networks/{networkId}/bind", { path: { networkId: "N_1" }, body: {} });
    expect(requests).toHaveLength(2);
    for (const request of requests) {
      expect(request.headers.get("X-Cisco-Meraki-API-Key")).toBe("chaos-key");
      expect(request.headers.get("Content-Type")).toBe("application/json");
    }
  });

  test("gives up with the last transient status after exhausting retries", async () => {
    const { fetch, requests } = captureFetch(() => new Response("gateway timeout", { status: 504 }));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await failure(() => client.call("GET", "/organizations"));
    expect((error as ApiError).status).toBe(504);
    expect(requests).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("aborts a hung request after the per-attempt timeout", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("timed out"));
        });
      });
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    const error = await failure(() => client.call("GET", "/organizations"));
    expect(error.message).toBe("timed out");
  });

  test("retries after a timeout and then succeeds", async () => {
    let calls = 0;
    const fetch: FetchLike = (_input, init) => {
      calls += 1;
      if (calls === 1) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new Error("timed out"));
          });
        });
      }
      return Promise.resolve(json({ ok: true }));
    };
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("GET", "/organizations");
    expect(result.ok).toBe(true);
    expect(calls).toBe(2);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const { fetch, requests } = captureFetch(() => json({ ok: true }));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch });
    const error = await failure(() => client.call("GET", "/organizations", { signal: controller.signal }));
    expect(error.message).toContain("aborted");
    expect(requests).toHaveLength(0);
  });

  test("cancels the backoff sleep when the caller aborts mid-retry", async () => {
    const { fetch, requests } = captureFetch(() => json({ message: "rate limited" }, 429));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 100 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    const error = await failure(() =>
      client.call("GET", "/organizations", { signal: controller.signal })
    );
    expect(error.message).toContain("aborted");
    expect(requests).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = captureFetch(() => new Response("{not json", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const error = await failure(() => client.call("GET", "/organizations"));
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
  });

  test("keeps the status of a malformed error body", async () => {
    const { fetch } = captureFetch(() => new Response("<html>bad request</html>", { status: 400 }));
    const client = new OrchidClient({ fetch });
    const error = await failure(() => client.call("GET", "/organizations"));
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toBe("<html>bad request</html>");
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = captureFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("DELETE", "/networks/{networkId}/vlans/{vlanId}", {
      path: { networkId: "N_1", vlanId: 10 },
    });
    expect(result).toBeUndefined();
  });

  test("returns undefined for a whitespace-only 200 body", async () => {
    const { fetch } = captureFetch(() => new Response("   \n\t ", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.call("GET", "/organizations")).resolves.toBeUndefined();
  });

  test("rejects truncated streaming chunks that are not valid JSON", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"id":"N_1","name":"Main'));
        controller.close();
      },
    });
    const { fetch } = captureFetch(
      () => new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch });
    const error = await failure(() => client.call("GET", "/networks/{networkId}", { path: { networkId: "N_1" } }));
    expect(error.message).toContain("Malformed JSON");
  });
});

describe("chaos: concurrent single-flight OAuth refresh", () => {
  test("coalesces concurrent refreshes into a single provider call", async () => {
    let providerCalls = 0;
    let release: (token: string) => void = () => undefined;
    const tokenProvider = (): Promise<string> => {
      providerCalls += 1;
      return new Promise<string>((resolve) => {
        release = resolve;
      });
    };
    const { fetch, requests } = captureFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, tokenProvider });
    const calls = [
      client.call("GET", "/organizations"),
      client.call("GET", "/networks/{networkId}", { path: { networkId: "N_1" } }),
      client.call("GET", "/networks/{networkId}", { path: { networkId: "N_2" } }),
      client.call("GET", "/organizations"),
      client.call("GET", "/devices/{serial}/clients", { path: { serial: "Q2XX-1" } }),
    ];
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(providerCalls).toBe(1);
    release("oauth-token");
    await Promise.all(calls);
    expect(providerCalls).toBe(1);
    expect(requests).toHaveLength(5);
    for (const request of requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer oauth-token");
    }
  });

  test("clears a failed refresh so the next caller can retry", async () => {
    let providerCalls = 0;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      if (providerCalls === 1) {
        throw new Error("refresh failed");
      }
      return "second-token";
    };
    const { fetch, requests } = captureFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 0 });
    const first = await failure(() => client.call("GET", "/organizations"));
    expect(first.message).toContain("refresh failed");
    await client.call("GET", "/organizations");
    expect(providerCalls).toBe(2);
    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer second-token");
  });

  test("concurrent callers observe the shared refresh rejection", async () => {
    let providerCalls = 0;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      throw new Error("identity provider unavailable");
    };
    const { fetch } = captureFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 0 });
    const outcomes = await Promise.allSettled([
      client.call("GET", "/organizations"),
      client.call("GET", "/organizations"),
      client.call("GET", "/organizations"),
    ]);
    expect(outcomes.every((outcome) => outcome.status === "rejected")).toBe(true);
    expect(providerCalls).toBe(1);
    await client.call("GET", "/organizations").catch(() => undefined);
    expect(providerCalls).toBe(2);
  });

  test("invalidateToken forces the next call to refresh", async () => {
    let providerCalls = 0;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      return `token-${providerCalls}`;
    };
    const { fetch, requests } = captureFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, tokenProvider });
    await client.call("GET", "/organizations");
    client.invalidateToken();
    await client.call("GET", "/organizations");
    expect(providerCalls).toBe(2);
    expect(requests.map((request) => request.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("rejects token access when no provider is configured", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    await expect(client.getAccessToken()).rejects.toThrow("No token provider configured");
  });

  test("isolates retries across many concurrent 429 callers", async () => {
    const seen = new Map<string, number>();
    const { fetch, requests } = captureFetch((request) => {
      const count = (seen.get(request.url) ?? 0) + 1;
      seen.set(request.url, count);
      return count === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ ok: true });
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await Promise.all(
      Array.from({ length: 20 }, (_unused, index) =>
        client.call("GET", "/networks/{networkId}", { path: { networkId: `N_${index}` } })
      )
    );
    expect(requests).toHaveLength(40);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool retries a transient 503 through the SDK", async () => {
    const { fetch, requests } = captureFetch((_request, index) =>
      index === 0 ? new Response("unavailable", { status: 503 }) : json([{ id: "1234" }])
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool(toToolName("getOrganizations"), {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([{ id: "1234" }]));
    expect(requests).toHaveLength(2);
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    const { fetch } = captureFetch(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(toToolName("getOrganizations"), {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("MCP tool renders an empty 204 body as null", async () => {
    const { fetch } = captureFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(toToolName("deleteNetwork"), { networkId: "N_1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP tool reports timeouts as an error result", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("timed out"));
        });
      });
    const server = createMcpServer(new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool(toToolName("getOrganizations"), {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP tool serializes array query parameters", async () => {
    const { fetch, requests } = captureFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool(toToolName("getNetworkEvents"), {
      networkId: "N_1",
      includedEventTypes: ["dhcp_lease", "vpn_connectivity_change"],
      perPage: 5,
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.searchParams.get("includedEventTypes")).toBe("dhcp_lease,vpn_connectivity_change");
    expect(url.searchParams.get("perPage")).toBe("5");
  });
});

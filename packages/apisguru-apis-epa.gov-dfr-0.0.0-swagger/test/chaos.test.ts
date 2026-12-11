import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { TokenVault } from "../src/security";
import {
  type ChaosServer,
  delay,
  empty,
  json,
  perPathSequence,
  sequence,
  startChaosServer,
  text,
} from "./chaos-harness";

let running: ChaosServer | null = null;

function serve(handler: Parameters<typeof startChaosServer>[0]): ChaosServer {
  running = startChaosServer(handler);
  return running;
}

function client(server: ChaosServer, options: Omit<ConstructorParameters<typeof OrchidClient>[0], "baseUrl"> = {}) {
  return new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0, ...options });
}

afterEach(() => {
  running?.stop();
  running = null;
});

describe("chaos: rate limits and Retry-After", () => {
  test("retries 429 twice and then succeeds, honouring Retry-After", async () => {
    const server = serve(sequence([429, 429], () => json({ Results: { Message: "ok" } }), { "Retry-After": "0" }));
    const started = performance.now();
    const result = await client(server, { maxRetries: 3, baseDelayMs: 1 }).getDfr({ p_id: "1" });
    expect(result).toEqual({ Results: { Message: "ok" } });
    expect(server.requests).toHaveLength(3);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test("waits for the Retry-After delay before the next attempt", async () => {
    const server = serve(sequence([429], () => json({ Results: {} }), { "Retry-After": "0.05" }));
    const started = performance.now();
    await client(server, { maxRetries: 1 }).getDfr({ p_id: "1" });
    expect(server.requests).toHaveLength(2);
    expect(performance.now() - started).toBeGreaterThanOrEqual(30);
  });

  test("falls back to exponential backoff without a Retry-After header", async () => {
    const server = serve(sequence([429, 429], () => json({ Results: { Message: "ok" } })));
    const started = performance.now();
    await client(server, { maxRetries: 2, baseDelayMs: 20 }).getDfr({ p_id: "1" });
    expect(server.requests).toHaveLength(3);
    expect(performance.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("caps an absurd Retry-After value instead of sleeping for hours", async () => {
    const server = serve(sequence([429], () => json({ Results: {} }), { "Retry-After": "86400" }));
    const started = performance.now();
    await client(server, { maxRetries: 1 }).getDfr({ p_id: "1" });
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe("chaos: transient outages", () => {
  test("walks through 502, 503 and 504 before succeeding", async () => {
    const server = serve(sequence([502, 503, 504], () => json({ Results: { Message: "recovered" } })));
    const result = await client(server, { maxRetries: 3, baseDelayMs: 1 }).getDfr({ p_id: "1" });
    expect(result).toEqual({ Results: { Message: "recovered" } });
    expect(server.requests).toHaveLength(4);
  });

  test("gives up after maxRetries and surfaces the last status", async () => {
    const server = serve(sequence([503, 503, 503, 503], () => json({ Results: {} })));
    const error = await client(server, { maxRetries: 2, baseDelayMs: 1 })
      .getNaics({ p_id: "1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.requests).toHaveLength(3);
  });

  test("does not retry a 500 or a 400", async () => {
    const server = serve((_request, index) => json({ error: "boom" }, index === 0 ? 500 : 400));
    await expect(client(server, { maxRetries: 3 }).getTribes({ p_id: "1" })).rejects.toThrow("HTTP 500");
    await expect(client(server, { maxRetries: 3 }).getTribes({ p_id: "1" })).rejects.toThrow("HTTP 400");
    expect(server.requests).toHaveLength(2);
  });

  test("keeps the POST form body on every retry", async () => {
    const server = serve(sequence([503], () => json({ Results: { Message: "ok" } })));
    await client(server, { maxRetries: 2, baseDelayMs: 1 }).postDfr({ p_id: "42", output: "JSON" });
    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.method).toBe("POST");
      expect(new URLSearchParams(request.body).get("p_id")).toBe("42");
    }
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request through the per-attempt timeout", async () => {
    const server = serve(async () => {
      await delay(300);
      return json({ Results: {} });
    });
    const error = await client(server, { timeoutMs: 30 })
      .getDfr({ p_id: "1" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("retries after a timeout and then succeeds", async () => {
    const server = serve(async (_request, index) => {
      if (index === 0) {
        await delay(300);
      }
      return json({ Results: { Message: "second" } });
    });
    const result = await client(server, { timeoutMs: 40, maxRetries: 1, baseDelayMs: 1 }).getDfr({ p_id: "1" });
    expect(result).toEqual({ Results: { Message: "second" } });
    expect(server.requests).toHaveLength(2);
  });

  test("honours a caller abort that fires mid-flight", async () => {
    const server = serve(async () => {
      await delay(300);
      return json({ Results: {} });
    });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const error = await client(server, { timeoutMs: 5000 })
      .getDfr({ p_id: "1" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const server = serve(() => json({ Results: {} }));
    const controller = new AbortController();
    controller.abort();
    await expect(client(server).getDfr({ p_id: "1" }, { signal: controller.signal })).rejects.toThrow(
      "Request aborted before dispatch"
    );
    expect(server.requests).toHaveLength(0);
  });

  test("a caller abort during Retry-After backoff stops retrying", async () => {
    const server = serve(sequence([429], () => json({ Results: {} }), { "Retry-After": "0.3" }));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    await expect(
      client(server, { maxRetries: 3 }).getDfr({ p_id: "1" }, { signal: controller.signal })
    ).rejects.toThrow("Request aborted during backoff");
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON from a 200 response", async () => {
    const server = serve(() => text("{not-json", 200, "application/json"));
    const error = await client(server).getDfr({ p_id: "1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
    expect(server.requests).toHaveLength(1);
  });

  test("does not retry a malformed JSON payload", async () => {
    const server = serve(() => text('{"broken":', 200, "application/json"));
    await expect(client(server, { maxRetries: 3 }).getDfr({ p_id: "1" })).rejects.toThrow("Malformed JSON");
    expect(server.requests).toHaveLength(1);
  });

  test("returns null for an empty 204 response", async () => {
    const server = serve(() => empty(204));
    const result = await client(server).getDfr({ p_id: "1" });
    expect(result).toBeNull();
  });

  test("returns null for an empty 200 JSON body", async () => {
    const server = serve(() => text("", 200, "application/json"));
    expect(await client(server).getDfr({ p_id: "1" })).toBeNull();
  });

  test("returns raw CSV text for a download operation", async () => {
    const server = serve(() => text("SourceID,Quarter\nALR040033,1\n"));
    const csv = await client(server).getCsv();
    expect(csv).toBe("SourceID,Quarter\nALR040033,1\n");
  });

  test("keeps a non-JSON error body as sanitized text", async () => {
    const server = serve(() => text("gateway exploded", 502));
    const error = await client(server, { maxRetries: 1, baseDelayMs: 1 })
      .getDfr({ p_id: "1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("gateway exploded");
    }
  });

  test("rejects a response larger than maxResponseBytes", async () => {
    const server = serve(() => json({ Results: { blob: "x".repeat(500) } }));
    const error = await client(server, { maxResponseBytes: 100 })
      .getDfr({ p_id: "1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("exceeds 100 bytes");
    }
  });

  test("drops prototype-poisoning keys from a hostile chaos payload", async () => {
    const server = serve(() => json(JSON.parse('{"Results":{"__proto__":{"polluted":true},"Message":"ok"}}')));
    const result = await client(server).getDfr({ p_id: "1" });
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("chaos: stateful sequences and concurrency", () => {
  test("a stateful server that heals after five failures is drained exactly", async () => {
    const server = serve((_request, index) =>
      index < 5 ? json({ error: "still down" }, 503) : json({ Results: { Message: "healed" } })
    );
    const result = await client(server, { maxRetries: 5, baseDelayMs: 1 }).getDfr({ p_id: "1" });
    expect(result).toEqual({ Results: { Message: "healed" } });
    expect(server.requests).toHaveLength(6);
  });

  test("concurrent calls each retry independently", async () => {
    const server = serve(perPathSequence([429, 429], () => json({ Results: { Message: "ok" } }), { "Retry-After": "0" }));
    const sdk = client(server, { maxRetries: 2, baseDelayMs: 1 });
    const results = await Promise.all([
      sdk.getDfr({ p_id: "1" }),
      sdk.getMap({ p_id: "2" }),
      sdk.getNaics({ p_id: "3" }),
    ]);
    expect(results).toHaveLength(3);
    expect(server.requests).toHaveLength(9);
    expect(server.matching("/dfr_rest_services.get_dfr")).toHaveLength(3);
    expect(server.matching("/dfr_rest_services.get_map")).toHaveLength(3);
    expect(server.matching("/dfr_rest_services.get_naics")).toHaveLength(3);
  });

  test("an MCP tool call survives a transient 503", async () => {
    const server = serve(sequence([503], () => json({ Results: { Message: "ok" } })));
    const mcp = createMcpServer(client(server, { maxRetries: 2, baseDelayMs: 1 }));
    const result = await mcp.callTool("getDfr", { p_id: "110020837601" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Results":{"Message":"ok"}}');
    expect(server.requests).toHaveLength(2);
  });

  test("an MCP tool call reports an exhausted outage as a tool error", async () => {
    const server = serve(() => json({ error: "down" }, 503));
    const mcp = createMcpServer(client(server, { maxRetries: 1, baseDelayMs: 1 }));
    const result = await mcp.callTool("getDfr", { p_id: "1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("a bearer token is attached to every request", async () => {
    const server = serve(() => json({ Results: {} }));
    const vault = new TokenVault(async () => "token-1");
    await client(server, { tokenProvider: () => vault.get() }).getDfr({ p_id: "1" });
    expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("one token refresh serves every retry of a single call", async () => {
    const server = serve(sequence([429, 429], () => json({ Results: {} }), { "Retry-After": "0" }));
    let refreshes = 0;
    const vault = new TokenVault(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    await client(server, { maxRetries: 3, tokenProvider: () => vault.get() }).getDfr({ p_id: "1" });
    expect(server.requests).toHaveLength(3);
    expect(refreshes).toBe(1);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("concurrent calls share a single in-flight refresh", async () => {
    const server = serve(async () => {
      await delay(5);
      return json({ Results: {} });
    });
    let refreshes = 0;
    const vault = new TokenVault(async () => {
      refreshes += 1;
      await delay(10);
      return `token-${refreshes}`;
    });
    const sdk = client(server, { tokenProvider: () => vault.get() });
    await Promise.all([
      sdk.getDfr({ p_id: "1" }),
      sdk.getMap({ p_id: "2" }),
      sdk.getNaics({ p_id: "3" }),
      sdk.getTribes({ p_id: "4" }),
    ]);
    expect(refreshes).toBe(1);
    expect(server.requests).toHaveLength(4);
  });

  test("a stale token triggers exactly one refresh under concurrency", async () => {
    let refreshes = 0;
    const vault = new TokenVault(async () => {
      refreshes += 1;
      const issued = refreshes;
      await delay(5);
      return `token-${issued}`;
    });
    const stale = await vault.get();
    const fresh = await Promise.all([vault.get(stale), vault.get(stale), vault.get(stale), vault.get(stale)]);
    expect(refreshes).toBe(2);
    expect(new Set(fresh)).toEqual(new Set(["token-2"]));
  });

  test("refreshing with a token that is no longer current keeps the newer one", async () => {
    let refreshes = 0;
    const vault = new TokenVault(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    const first = await vault.get();
    const second = await vault.get(first);
    const third = await vault.get(first);
    expect(second).toBe("token-2");
    expect(third).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh clears the pending promise so the next call retries", async () => {
    let attempts = 0;
    const vault = new TokenVault(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });
    await expect(vault.get()).rejects.toThrow("refresh failed");
    expect(await vault.get()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a rejected token provider surfaces as a request error", async () => {
    const server = serve(() => json({ Results: {} }));
    const error = await client(server, {
      tokenProvider: async () => {
        throw new Error("no credentials");
      },
    })
      .getDfr({ p_id: "1" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("no credentials");
    expect(server.requests).toHaveLength(0);
  });

  test("a CRLF-bearing token is rejected before it reaches the wire", async () => {
    const server = serve(() => json({ Results: {} }));
    const vault = new TokenVault(async () => "abc\r\nX-Evil: 1");
    await expect(client(server, { tokenProvider: () => vault.get() }).getDfr({ p_id: "1" })).rejects.toThrow(
      "control character"
    );
    expect(server.requests).toHaveLength(0);
  });

  test("a 401 does not leak the bearer token into the error", async () => {
    const server = serve(() => json({ error: "invalid token sk-live-chaos" }, 401));
    const vault = new TokenVault(async () => "sk-live-chaos");
    const error = await client(server, { tokenProvider: () => vault.get() })
      .getDfr({ p_id: "1" })
      .catch((err: unknown) => err);
    expect(JSON.stringify(error)).not.toContain("sk-live-chaos");
    expect(server.requests).toHaveLength(1);
  });

  test("a mock fetch that always rejects is retried and then surfaced", async () => {
    let calls = 0;
    const failing: FetchLike = async () => {
      calls += 1;
      throw new Error("socket hang up");
    };
    const sdk = new OrchidClient({ fetch: failing, maxRetries: 2, baseDelayMs: 1 });
    await expect(sdk.getDfr({ p_id: "1" })).rejects.toThrow("socket hang up");
    expect(calls).toBe(3);
  });
});

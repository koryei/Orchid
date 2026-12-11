import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { repeat, startChaos, withChaos, type ChaosScript, type ChaosStep } from "./chaos-harness";

function client(baseUrl: string, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 2_000, ...extra });
}

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const steps: ChaosStep[] = [
      { kind: "json", status: 429, body: { error: "rate" }, headers: { "Retry-After": "1" } },
      { kind: "json", body: { services: [{ id: "default" }] } },
    ];
    await withChaos(steps, async (chaos) => {
      const started = Date.now();
      const result = await client(chaos.baseUrl).servicesList({ appsId: "myapp" });
      expect(result).toEqual({ services: [{ id: "default" }] });
      expect(chaos.hits).toHaveLength(2);
      expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    });
  });

  test("429 storm exhausts retries and surfaces the status", async () => {
    await withChaos(repeat({ kind: "json", status: 429, headers: { "Retry-After": "0" } }, 5), async (chaos) => {
      const error = await client(chaos.baseUrl, { maxRetries: 2 }).appsGet({ appsId: "a" }).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
      }
      expect(chaos.hits).toHaveLength(3);
    });
  });

  test("502 then 503 then success is retried through the outage", async () => {
    const steps: ChaosStep[] = [
      { kind: "text", status: 502, body: "bad gateway" },
      { kind: "json", status: 503, body: { error: "unavailable" } },
      { kind: "json", body: { name: "apps/myapp" } },
    ];
    await withChaos(steps, async (chaos) => {
      const result = await client(chaos.baseUrl).appsGet({ appsId: "myapp" });
      expect(result).toEqual({ name: "apps/myapp" });
      expect(chaos.hits).toHaveLength(3);
    });
  });

  test("504 is retried and the last error wins when the outage persists", async () => {
    await withChaos(repeat({ kind: "json", status: 504, body: { error: "timeout" } }, 4), async (chaos) => {
      const error = await client(chaos.baseUrl, { maxRetries: 1 }).operationsGet({ appsId: "a", operationsId: "o1" }).catch(
        (err: unknown) => err
      );
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(504);
        expect(error.body).toEqual({ error: "timeout" });
      }
      expect(chaos.hits).toHaveLength(2);
    });
  });

  test("non-retryable 500 fails fast with a single attempt", async () => {
    await withChaos(repeat({ kind: "json", status: 500, body: { error: "boom" } }, 3), async (chaos) => {
      await expect(client(chaos.baseUrl).appsListRuntimes({ appsId: "a" })).rejects.toThrow("HTTP 500");
      expect(chaos.hits).toHaveLength(1);
    });
  });

  test("404 is never retried and keeps the parsed body", async () => {
    await withChaos(repeat({ kind: "json", status: 404, body: { error: "missing" } }, 3), async (chaos) => {
      const error = await client(chaos.baseUrl).servicesGet({ appsId: "a", servicesId: "s" }).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(404);
        expect(error.body).toEqual({ error: "missing" });
      }
      expect(chaos.hits).toHaveLength(1);
    });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    await withChaos([{ kind: "hang", ms: 5_000 }], async (chaos) => {
      const started = Date.now();
      const error = await client(chaos.baseUrl, { timeoutMs: 40, maxRetries: 0 })
        .versionsList({ appsId: "a", servicesId: "s" })
        .catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect(Date.now() - started).toBeLessThan(2_000);
    });
  });

  test("after a timeout the next attempt can still succeed", async () => {
    const steps: ChaosStep[] = [{ kind: "hang", ms: 5_000 }, { kind: "json", body: { versions: [] } }];
    await withChaos(steps, async (chaos) => {
      const result = await client(chaos.baseUrl, { timeoutMs: 50, maxRetries: 1, baseDelayMs: 1 }).versionsList({
        appsId: "a",
        servicesId: "s",
      });
      expect(result).toEqual({ versions: [] });
      expect(chaos.hits).toHaveLength(2);
    });
  });

  test("a caller abort stops the request before the server answers", async () => {
    await withChaos([{ kind: "hang", ms: 5_000 }], async (chaos) => {
      const controller = new AbortController();
      const call = client(chaos.baseUrl, { timeoutMs: 5_000, maxRetries: 0 }).instancesList(
        { appsId: "a", servicesId: "s", versionsId: "v" },
        { signal: controller.signal }
      );
      setTimeout(() => controller.abort(), 20);
      const error = await call.catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
    });
  });

  test("an already-aborted signal still rejects instead of hanging", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl: FetchLike = (_input, init) => {
      if (init?.signal?.aborted) {
        return Promise.reject(new Error("aborted"));
      }
      return Promise.resolve(new Response("{}", { status: 200 }));
    };
    const error = await new OrchidClient({ fetch: fetchImpl, maxRetries: 0 })
      .appsGet({ appsId: "a" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    await withChaos([{ kind: "malformed" }], async (chaos) => {
      await expect(client(chaos.baseUrl).locationsList({ appsId: "a" })).rejects.toThrow("Malformed JSON response");
    });
  });

  test("malformed JSON on an error response is kept as text", async () => {
    await withChaos([{ kind: "malformed", status: 503 }], async (chaos) => {
      const error = await client(chaos.baseUrl, { maxRetries: 0 }).locationsList({ appsId: "a" }).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(503);
        expect(error.body).toBe("{broken");
      }
    });
  });

  test("an empty 204 body resolves to undefined", async () => {
    await withChaos([{ kind: "empty", status: 204 }], async (chaos) => {
      const result = await client(chaos.baseUrl).servicesDelete({ appsId: "a", servicesId: "s" });
      expect(result).toBeUndefined();
      expect(chaos.hits).toHaveLength(1);
    });
  });

  test("an empty 200 body resolves to undefined without throwing", async () => {
    await withChaos([{ kind: "empty", status: 200 }], async (chaos) => {
      const result = await client(chaos.baseUrl).appsPatch({ appsId: "a" }, { servingStatus: "STOPPED" });
      expect(result).toBeUndefined();
    });
  });

  test("an empty error body still produces an ApiError", async () => {
    await withChaos([{ kind: "empty", status: 418 }], async (chaos) => {
      const error = await client(chaos.baseUrl).appsGet({ appsId: "a" }).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(418);
        expect(error.body).toBeUndefined();
      }
    });
  });

  test("plain text success bodies are preserved", async () => {
    await withChaos([{ kind: "text", status: 200, body: "plain" }], async (chaos) => {
      await expect(client(chaos.baseUrl).appsGet({ appsId: "a" })).rejects.toThrow("Malformed JSON response");
    });
  });

  test("the MCP server maps a chaos outage to an error result", async () => {
    await withChaos(repeat({ kind: "json", status: 503, body: { error: "down" } }, 3), async (chaos) => {
      const server = createMcpServer(client(chaos.baseUrl, { maxRetries: 0 }));
      const result = await server.callTool("appengine_apps_services_get", { appsId: "a", servicesId: "s" });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    });
  });

  test("the MCP tools recover once the outage clears", async () => {
    const steps: ChaosStep[] = [
      { kind: "json", status: 429, headers: { "Retry-After": "0" } },
      { kind: "json", body: { id: "default" } },
    ];
    await withChaos(steps, async (chaos) => {
      const tools = createMcpTools(client(chaos.baseUrl));
      const tool = tools.find((entry) => entry.name === "appengine_apps_services_get");
      if (!tool) {
        throw new Error("tool missing");
      }
      const result = await tool.handler({ appsId: "a", servicesId: "s" });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe('{"id":"default"}');
      expect(chaos.hits).toHaveLength(2);
    });
  });
});

describe("chaos: stateful request integrity", () => {
  test("retries replay the same method, path, body and auth header", async () => {
    const steps: ChaosStep[] = [
      { kind: "json", status: 429, headers: { "Retry-After": "0" } },
      { kind: "json", status: 502 },
      { kind: "json", body: { done: true } },
    ];
    await withChaos(steps, async (chaos) => {
      await client(chaos.baseUrl, { token: "tok-1" }).versionsCreate(
        { appsId: "a", servicesId: "s" },
        { id: "v2", servingStatus: "SERVING" }
      );
      expect(chaos.hits).toHaveLength(3);
      const paths = new Set(chaos.hits.map((hit) => new URL(hit.url).pathname));
      expect([...paths]).toEqual(["/v1/apps/a/services/s/versions"]);
      for (const hit of chaos.hits) {
        expect(hit.method).toBe("POST");
        expect(hit.headers.get("Authorization")).toBe("Bearer tok-1");
        expect(hit.body).toBe('{"id":"v2","servingStatus":"SERVING"}');
      }
    });
  });

  test("concurrent requests stay isolated under mixed chaos", async () => {
    const script: ChaosScript = {
      "/v1/apps/one": [{ kind: "json", status: 503 }, { kind: "json", body: { id: "recovered" } }],
      "/v1/apps/two": [{ kind: "json", body: { id: "two" } }],
    };
    await withChaos([], async (chaos) => {
      const shared = client(chaos.baseUrl, { maxRetries: 1 });
      const [first, second] = await Promise.all([
        shared.appsGet({ appsId: "one" }),
        shared.appsGet({ appsId: "two" }),
      ]);
      expect(first).toEqual({ id: "recovered" });
      expect(second).toEqual({ id: "two" });
      const paths = chaos.hits.map((hit) => new URL(hit.url).pathname).sort();
      expect(paths).toEqual(["/v1/apps/one", "/v1/apps/one", "/v1/apps/two"]);
    }, script);
  });

  test("a Retry-After beyond the cap is clamped", async () => {
    const steps: ChaosStep[] = [
      { kind: "json", status: 429, headers: { "Retry-After": "3600" } },
      { kind: "json", body: { ok: true } },
    ];
    await withChaos(steps, async (chaos) => {
      const started = Date.now();
      await client(chaos.baseUrl, { maxRetries: 1 }).appsGet({ appsId: "a" });
      expect(Date.now() - started).toBeLessThan(5_000);
      expect(chaos.hits).toHaveLength(2);
    });
  });
});

describe("chaos: server lifecycle", () => {
  test("the scripted server repeats its last step forever", async () => {
    const chaos = startChaos([{ kind: "json", body: { n: 1 } }]);
    try {
      const first = await fetch(chaos.baseUrl);
      const second = await fetch(chaos.baseUrl);
      expect(await first.json()).toEqual({ n: 1 });
      expect(await second.json()).toEqual({ n: 1 });
      expect(chaos.hits).toHaveLength(2);
    } finally {
      chaos.stop();
    }
  });
});

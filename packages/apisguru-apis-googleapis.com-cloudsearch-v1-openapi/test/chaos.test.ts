import { describe, expect, test } from "bun:test";
import { CloudSearchApiError, CloudSearchClient } from "../src/client";
import { callMcpTool } from "../src/mcp";
import { withServer } from "./chaos-mock";

/** Client wired to a chaos server with retries disabled unless overridden. */
function makeClient(origin: string, extra: Record<string, unknown> = {}): CloudSearchClient {
  return new CloudSearchClient({
    baseUrl: origin,
    token: "chaos-token",
    maxRetries: 0,
    baseDelayMs: 5,
    ...extra,
  });
}

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    await withServer(
      [{ status: 429, body: '{"error":"slow down"}', headers: { "Retry-After": "0.01" } }, { body: '{"sources":[]}' }],
      async (server) => {
        const client = makeClient(server.origin, { maxRetries: 2 });
        const result = await client.listDataSources();
        expect(result.sources).toEqual([]);
        expect(server.hits).toHaveLength(2);
      }
    );
  });

  test("honours the Retry-After delay before retrying", async () => {
    await withServer([{ status: 429, headers: { "Retry-After": "0.05" } }, { body: "{}" }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 1 });
      const started = Date.now();
      await client.getCustomerSettings();
      expect(Date.now() - started).toBeGreaterThanOrEqual(50);
      expect(server.hits).toHaveLength(2);
    });
  });

  test("exposes Retry-After as retryAfterMs on the thrown error", async () => {
    await withServer([{ status: 429, headers: { "Retry-After": "2" } }], async (server) => {
      const client = makeClient(server.origin);
      const err = await client.getCustomerSettings().catch((e: unknown) => e);
      expect(err instanceof CloudSearchApiError).toBe(true);
      expect((err as CloudSearchApiError).retryAfterMs).toBe(2000);
      expect((err as CloudSearchApiError).status).toBe(429);
    });
  });

  test("caps a hostile Retry-After at five seconds", async () => {
    await withServer([{ status: 429, headers: { "Retry-After": "9999" } }], async (server) => {
      const client = makeClient(server.origin);
      const err = await client.getCustomerSettings().catch((e: unknown) => e);
      expect((err as CloudSearchApiError).retryAfterMs).toBe(5000);
    });
  });

  test("gives up after maxRetries 429 responses", async () => {
    await withServer([{ status: 429, headers: { "Retry-After": "0.01" } }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 2 });
      await expect(client.getCustomerSettings()).rejects.toThrow(/HTTP 429/);
      expect(server.hits).toHaveLength(3);
    });
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 gateway failure", async () => {
    await withServer(
      [{ status: 502, body: '{"error":"bad gateway"}' }, { body: '{"name":"operations/1"}' }],
      async (server) => {
        const client = makeClient(server.origin, { maxRetries: 2 });
        const operation = await client.getOperation("operations/1");
        expect(operation.name).toBe("operations/1");
        expect(server.hits).toHaveLength(2);
      }
    );
  });

  test("retries a 503 service unavailable", async () => {
    await withServer([{ status: 503 }, { status: 503 }, { body: '{"objectDefinitions":[]}' }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 3 });
      const schema = await client.getSchema("datasources/1");
      expect(schema.objectDefinitions).toEqual([]);
      expect(server.hits).toHaveLength(3);
    });
  });

  test("retries a 504 gateway timeout", async () => {
    await withServer([{ status: 504 }, { body: '{"hasMoreResults":false}' }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 1 });
      const response = await client.search({ query: "q" });
      expect(response.hasMoreResults).toBe(false);
      expect(server.hits).toHaveLength(2);
    });
  });

  test("retries a 500 server error", async () => {
    await withServer([{ status: 500 }, { body: "{}" }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 1 });
      await client.getIndexStats();
      expect(server.hits).toHaveLength(2);
    });
  });

  test("does not retry a 404 client error", async () => {
    await withServer([{ status: 404, body: '{"error":{"message":"missing"}}' }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 3 });
      await expect(client.getItem("datasources/1/items/9")).rejects.toThrow(/HTTP 404/);
      expect(server.hits).toHaveLength(1);
    });
  });

  test("uses exponential base delay when no Retry-After is present", async () => {
    await withServer([{ status: 503 }, { status: 503 }, { body: "{}" }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 2, baseDelayMs: 20 });
      const started = Date.now();
      await client.getCustomerSettings();
      expect(Date.now() - started).toBeGreaterThanOrEqual(40);
      expect(server.hits).toHaveLength(3);
    });
  });
});

describe("chaos: timeouts, aborts and broken streams", () => {
  test("aborts a hanging request through the AbortController timeout", async () => {
    await withServer([{ hang: true }], async (server) => {
      const client = makeClient(server.origin, { timeoutMs: 25 });
      await expect(client.getCustomerSettings()).rejects.toThrow();
    });
  });

  test("a caller supplied signal aborts the request early", async () => {
    await withServer([{ hang: true }], async (server) => {
      const client = makeClient(server.origin, { timeoutMs: 5000 });
      const controller = new AbortController();
      const pending = client.request("GET", "/v1/stats/user", { signal: controller.signal });
      controller.abort();
      await expect(pending).rejects.toThrow();
    });
  });

  test("rejects when the response body stream is truncated", async () => {
    await withServer([{ truncated: true }], async (server) => {
      const client = makeClient(server.origin);
      await expect(client.getCustomerSettings()).rejects.toThrow();
    });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns malformed JSON as raw text instead of throwing", async () => {
    await withServer([{ body: '{"results": [broken' }], async (server) => {
      const client = makeClient(server.origin);
      const result = await client.request<unknown>("GET", "/v1/query/sources");
      expect(result).toBe('{"results": [broken');
    });
  });

  test("returns undefined for an empty 204 response", async () => {
    await withServer([{ status: 204 }], async (server) => {
      const client = makeClient(server.origin);
      const result = await client.request<unknown>("DELETE", "/v1/indexing/{name}", {
        pathParams: { name: "datasources/1" },
      });
      expect(result).toBeUndefined();
    });
  });

  test("an empty body on 200 also resolves to undefined", async () => {
    await withServer([{ body: "" }], async (server) => {
      const client = makeClient(server.origin);
      const result = await client.request<unknown>("GET", "/v1/settings/customer");
      expect(result).toBeUndefined();
    });
  });

  test("keeps the parsed error body on a 400 response", async () => {
    await withServer([{ status: 400, body: '{"error":{"code":400,"message":"bad request"}}' }], async (server) => {
      const client = makeClient(server.origin);
      const err = await client.getCustomerSettings().catch((e: unknown) => e);
      const apiError = err as CloudSearchApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { error: { message: string } }).error.message).toBe("bad request");
    });
  });

  test("chaos retries do not duplicate the request body", async () => {
    await withServer([{ status: 503 }, { body: '{"hasMoreResults":true}' }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 1 });
      const response = await client.search({ query: "retry me" });
      expect(response.hasMoreResults).toBe(true);
      expect(server.hits).toHaveLength(2);
      expect(server.hits[1]).toBe("POST /v1/query/search");
    });
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP search tool retries a 503 and resolves", async () => {
    await withServer([{ status: 503 }, { body: '{"hasMoreResults":false}' }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 1 });
      const result = await callMcpTool("search", { body: { query: "mcp" } }, client);
      expect(result).toEqual({ hasMoreResults: false });
      expect(server.hits).toHaveLength(2);
    });
  });

  test("MCP tool surfaces a non-retryable API error", async () => {
    await withServer([{ status: 403, body: '{"error":{"message":"forbidden"}}' }], async (server) => {
      const client = makeClient(server.origin, { maxRetries: 2 });
      await expect(callMcpTool("get_operation", { name: "operations/1" }, client)).rejects.toThrow(/HTTP 403/);
      expect(server.hits).toHaveLength(1);
    });
  });

  test("MCP tool rejects invalid input before touching the network", async () => {
    await withServer([{ body: "{}" }], async (server) => {
      const client = makeClient(server.origin);
      await expect(callMcpTool("get_operation", { name: "" }, client)).rejects.toThrow(/Invalid MCP tool input/);
      expect(server.hits).toHaveLength(0);
    });
  });
});

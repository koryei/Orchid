import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ExpressRouteCircuit, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface RecordedRequest {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly signal: AbortSignal | undefined;
}

type Responder = (request: RecordedRequest, server: MockArmServer) => Response | Promise<Response>;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Stateful, scriptable ARM mock: queued responders first, then the fallback. */
class MockArmServer {
  readonly requests: RecordedRequest[] = [];
  private readonly queue: Responder[] = [];
  private fallback: Responder = () => jsonResponse({ value: [] });

  get callCount(): number {
    return this.requests.length;
  }

  get lastRequest(): RecordedRequest | undefined {
    return this.requests[this.requests.length - 1];
  }

  enqueue(...responders: Responder[]): this {
    this.queue.push(...responders);
    return this;
  }

  enqueueJson(status: number, body: unknown, headers: Record<string, string> = {}): this {
    return this.enqueue(() => jsonResponse(body, status, headers));
  }

  enqueueRaw(status: number, body: string, headers: Record<string, string> = {}): this {
    return this.enqueue(() => new Response(body, { status, headers }));
  }

  enqueueEmpty(status: number, headers: Record<string, string> = {}): this {
    return this.enqueue(() => new Response(null, { status, headers }));
  }

  enqueueNetworkError(message = "socket hang up"): this {
    return this.enqueue(() => {
      throw new Error(message);
    });
  }

  enqueueBrokenStream(): this {
    return this.enqueue(
      () =>
        ({
          ok: true,
          status: 200,
          headers: new Headers({ "Content-Type": "application/json" }),
          text: async () => {
            throw new Error("truncated chunk");
          },
        }) as unknown as Response
    );
  }

  enqueueHang(): this {
    return this.enqueue(
      (request) =>
        new Promise<Response>((_resolve, reject) => {
          request.signal?.addEventListener("abort", () => reject(new Error("aborted by signal")), {
            once: true,
          });
        })
    );
  }

  setFallback(responder: Responder): this {
    this.fallback = responder;
    return this;
  }

  get fetch(): FetchLike {
    return async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const request: RecordedRequest = {
        method: init?.method ?? "GET",
        url,
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : undefined,
        signal: init?.signal ?? undefined,
      };
      this.requests.push(request);
      const responder = this.queue.shift() ?? this.fallback;
      return responder(request, this);
    };
  }
}

const SUB = "sub-id";
const RG = "rg1";
const CIRCUIT_NAME = "circuitName";

const CIRCUIT: ExpressRouteCircuit = {
  etag: "etag",
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`,
  location: "westus",
  name: CIRCUIT_NAME,
  properties: { provisioningState: "Succeeded" },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
};

const BASE = { subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT_NAME };
const CIRCUIT_PREFIX =
  `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`;

describe("429 rate limiting", () => {
  test("retries 429 honouring a numeric Retry-After header", async () => {
    const server = new MockArmServer()
      .enqueueJson(429, { message: "throttled" }, { "Retry-After": "1" })
      .enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    const result = await client.expressRouteCircuitsGet(BASE);
    const elapsed = performance.now() - started;
    expect(result).toEqual(CIRCUIT);
    expect(server.callCount).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const server = new MockArmServer().enqueueJson(429, { message: "slow down" }).enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 20, maxRetries: 1 });
    const started = performance.now();
    await client.expressRouteCircuitsGet(BASE);
    expect(performance.now() - started).toBeGreaterThanOrEqual(15);
    expect(server.callCount).toBe(2);
  });

  test("ignores a non-numeric Retry-After value and still retries", async () => {
    const server = new MockArmServer()
      .enqueueJson(429, {}, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
      .enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(server.callCount).toBe(2);
  });

  test("surfaces 429 immediately when retries are disabled", async () => {
    const server = new MockArmServer().enqueueJson(429, { message: "throttled" });
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.expressRouteCircuitsGet(BASE).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(server.callCount).toBe(1);
  });
});

describe("transient upstream outages", () => {
  test("retries a 502 bad gateway then succeeds", async () => {
    const server = new MockArmServer().enqueueJson(502, { message: "bad gateway" }).enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(server.callCount).toBe(2);
  });

  test("retries two 503 responses before succeeding with maxRetries 2", async () => {
    const server = new MockArmServer()
      .enqueueJson(503, { message: "unavailable" })
      .enqueueJson(503, { message: "unavailable" })
      .enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(server.callCount).toBe(3);
  });

  test("retries a mixed 429 then 502 sequence", async () => {
    const server = new MockArmServer()
      .enqueueJson(429, {}, { "Retry-After": "0" })
      .enqueueJson(502, {})
      .enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(server.callCount).toBe(3);
  });

  test("surfaces 504 as ApiError once retries are exhausted", async () => {
    const server = new MockArmServer().enqueueJson(504, { message: "gateway timeout" }).enqueueJson(504, {});
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsGet(BASE).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.callCount).toBe(2);
  });

  test("does not retry a 500 server error", async () => {
    const server = new MockArmServer().enqueueJson(500, { message: "boom" });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("HTTP 500");
    expect(server.callCount).toBe(1);
  });

  test("retries a truncated response stream then succeeds", async () => {
    const server = new MockArmServer().enqueueBrokenStream().enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(server.callCount).toBe(2);
  });

  test("retries network failures", async () => {
    const server = new MockArmServer().enqueueNetworkError().enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(server.callCount).toBe(2);
  });

  test("rethrows the last network error when retries are exhausted", async () => {
    const server = new MockArmServer().enqueueNetworkError().enqueueNetworkError("still down");
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("still down");
    expect(server.callCount).toBe(2);
  });

  test("retries malformed 503 bodies but keeps the final payload intact", async () => {
    const server = new MockArmServer().enqueueRaw(503, "<html>bad gateway</html>").enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
  });

  test("keeps raw text bodies for non-retryable error responses", async () => {
    const server = new MockArmServer().enqueueRaw(400, "not-json-error");
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2 });
    const error = await client.expressRouteCircuitsGet(BASE).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("not-json-error");
    }
    expect(server.callCount).toBe(1);
  });

  test("resends the identical request body on every retry", async () => {
    const server = new MockArmServer().enqueueJson(503, {}).enqueueJson(201, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.expressRouteCircuitsCreateOrUpdate(BASE, CIRCUIT);
    expect(server.requests[0]?.body).toBe(JSON.stringify(CIRCUIT));
    expect(server.requests[1]?.body).toBe(JSON.stringify(CIRCUIT));
    expect(server.requests[1]?.method).toBe("PUT");
  });
});

describe("timeouts and caller aborts", () => {
  test("aborts a hanging request after the configured timeout", async () => {
    const server = new MockArmServer().enqueueHang();
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("Request timed out after 5ms");
    expect(server.callCount).toBe(1);
  });

  test("retries after a timeout and then succeeds", async () => {
    const server = new MockArmServer().enqueueHang().enqueueJson(200, CIRCUIT);
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 5, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(server.callCount).toBe(2);
  });

  test("propagates caller aborts without retrying", async () => {
    const server = new MockArmServer().enqueueHang();
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2 });
    const pending = client.expressRouteCircuitsGet(BASE, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("Request aborted by caller");
    expect(server.callCount).toBe(1);
  });

  test("stops retrying when the caller aborts during backoff", async () => {
    const server = new MockArmServer().enqueueJson(503, {}).enqueueJson(200, CIRCUIT);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 30, maxRetries: 2 });
    const pending = client.expressRouteCircuitsGet(BASE, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("Request aborted by caller");
    expect(server.callCount).toBe(1);
  });
});

describe("empty and malformed payloads", () => {
  test("returns undefined for an empty 204 delete", async () => {
    const server = new MockArmServer().enqueueEmpty(204);
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.expressRouteCircuitsDelete(BASE)).resolves.toBeUndefined();
    expect(server.lastRequest?.method).toBe("DELETE");
  });

  test("returns undefined for an empty 202 long-running response", async () => {
    const server = new MockArmServer().enqueueEmpty(202, { Location: `${CIRCUIT_PREFIX}/operationResults/1` });
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.expressRouteCircuitPeeringsCreateOrUpdate(
      { ...BASE, peeringName: "AzurePrivatePeering" },
      { name: "AzurePrivatePeering" }
    )).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 body", async () => {
    const server = new MockArmServer().enqueueEmpty(200);
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.expressRouteCircuitsGetStats(BASE)).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const server = new MockArmServer().enqueueRaw(200, "{not-json");
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("Malformed JSON response");
  });
});

describe("stateful mock server", () => {
  test("keeps resource state across SDK calls", async () => {
    const store = new Map<string, string>();
    const server = new MockArmServer().setFallback((request) => {
      const key = request.url.pathname;
      if (request.method === "PUT") {
        const body = request.body ?? "{}";
        store.set(key, body);
        return new Response(body, { status: 201 });
      }
      if (request.method === "DELETE") {
        const existed = store.delete(key);
        return new Response(null, { status: existed ? 204 : 404 });
      }
      const stored = store.get(key);
      if (stored === undefined) {
        return jsonResponse({ code: "NotFound", message: "missing" }, 404);
      }
      return new Response(stored, { status: 200 });
    });
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("HTTP 404");
    await client.expressRouteCircuitsCreateOrUpdate(BASE, CIRCUIT);
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    await client.expressRouteCircuitsDelete(BASE);
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("HTTP 404");
    expect(server.requests.map((request) => request.method)).toEqual(["GET", "PUT", "GET", "DELETE", "GET"]);
  });

  test("handles 20 concurrent requests without cross-talk", async () => {
    const server = new MockArmServer().setFallback((request) => jsonResponse({ id: request.url.pathname }));
    const client = new OrchidClient({ fetch: server.fetch });
    const names = Array.from({ length: 20 }, (_, index) => `circuit-${index}`);
    const results = await Promise.all(
      names.map((circuitName) => client.expressRouteCircuitsGet({ ...BASE, circuitName }))
    );
    results.forEach((result, index) => {
      expect(result.id).toBe(`${CIRCUIT_PREFIX.replace(CIRCUIT_NAME, names[index] ?? "")}`);
    });
    expect(new Set(server.requests.map((request) => request.url.pathname)).size).toBe(20);
  });
});

describe("MCP chaos handling", () => {
  test("MCP tool retries a transient 503 and returns the payload", async () => {
    const server = new MockArmServer().enqueueJson(503, {}).enqueueJson(200, CIRCUIT);
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await mcp.callTool("express_route_circuits_get", BASE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CIRCUIT));
    expect(server.callCount).toBe(2);
  });

  test("MCP tool reports exhausted retries as an error result", async () => {
    const server = new MockArmServer().enqueueJson(503, {}).enqueueJson(503, {});
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await mcp.callTool("express_route_circuits_get", BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool renders an empty 202 as null", async () => {
    const server = new MockArmServer().enqueueEmpty(202);
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("express_route_circuits_list_arp_table", {
      ...BASE,
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP tool surfaces malformed JSON as an error result", async () => {
    const server = new MockArmServer().enqueueRaw(200, "{broken");
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, maxRetries: 0 }));
    const result = await mcp.callTool("express_route_circuits_get", BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});

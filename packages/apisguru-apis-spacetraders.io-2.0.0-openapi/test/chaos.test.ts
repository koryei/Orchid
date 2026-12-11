import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { emptyResponse, hang, jsonResponse, startMockServer, textResponse, type MockServer } from "./mock-server";

const servers: MockServer[] = [];

function serve(responder: Parameters<typeof startMockServer>[0]): MockServer {
  const server = startMockServer(responder);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function clientFor(server: MockServer, options: { maxRetries?: number; timeoutMs?: number; token?: string } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: 1,
    timeoutMs: options.timeoutMs ?? 1_000,
    token: options.token,
  });
}

const PAGE = { data: [], meta: { total: 0, page: 1, limit: 10 } };

describe("chaos: rate limiting", () => {
  test("429 without Retry-After backs off and then succeeds", async () => {
    const server = serve((_call, index) => (index === 1 ? jsonResponse({ error: "slow down" }, 429) : jsonResponse(PAGE)));
    const page = await clientFor(server).getSystems();
    expect(page.data).toEqual([]);
    expect(server.calls).toHaveLength(2);
  });

  test("429 with Retry-After is retried and the wait is honoured", async () => {
    const server = serve((_call, index) =>
      index === 1 ? jsonResponse({ error: "slow down" }, 429, { "Retry-After": "0.05" }) : jsonResponse(PAGE)
    );
    const started = Date.now();
    await clientFor(server).getFactions();
    expect(server.calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("persistent 429 exhausts retries and surfaces ApiError 429 with the body", async () => {
    const server = serve(() => jsonResponse({ error: { code: 429, message: "limit" } }, 429, { "Retry-After": "0" }));
    const client = clientFor(server, { maxRetries: 2 });
    const error = await client.getContracts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: 429, message: "limit" } });
    }
    expect(server.calls).toHaveLength(3);
  });

  test("Retry-After with a non numeric value falls back to the linear backoff", async () => {
    const server = serve((_call, index) =>
      index === 1 ? jsonResponse({ error: "slow" }, 429, { "Retry-After": "later" }) : jsonResponse(PAGE)
    );
    await clientFor(server).getMyShips();
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried and then succeeds", async () => {
    const server = serve((_call, index) => (index === 1 ? textResponse("bad gateway", 502) : jsonResponse(PAGE)));
    await clientFor(server).getSystems();
    expect(server.calls).toHaveLength(2);
  });

  test("503 is retried and then succeeds", async () => {
    const server = serve((_call, index) => (index === 1 ? textResponse("unavailable", 503) : jsonResponse(PAGE)));
    await clientFor(server).getSystems();
    expect(server.calls).toHaveLength(2);
  });

  test("504 is retried and then succeeds", async () => {
    const server = serve((_call, index) => (index === 1 ? textResponse("gateway timeout", 504) : jsonResponse(PAGE)));
    await clientFor(server).getSystems();
    expect(server.calls).toHaveLength(2);
  });

  test("a mixed 429 / 502 / 504 sequence recovers on the fourth attempt", async () => {
    const sequence = [429, 502, 504];
    const server = serve((_call, index) => {
      const status = sequence[index - 1];
      return status === undefined ? jsonResponse(PAGE) : textResponse("flaky", status);
    });
    const page = await clientFor(server, { maxRetries: 3 }).getSystems();
    expect(page.meta.limit).toBe(10);
    expect(server.calls).toHaveLength(4);
  });

  test("a 500 is not retried", async () => {
    const server = serve(() => jsonResponse({ error: "boom" }, 500));
    await expect(clientFor(server, { maxRetries: 3 }).getSystems()).rejects.toThrow("HTTP 500");
    expect(server.calls).toHaveLength(1);
  });

  test("a 404 is not retried", async () => {
    const server = serve(() => jsonResponse({ error: "missing" }, 404));
    await expect(clientFor(server, { maxRetries: 3 }).getMyAgent()).rejects.toThrow("HTTP 404");
    expect(server.calls).toHaveLength(1);
  });

  test("a network failure is retried before succeeding", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("connection reset");
      }
      return jsonResponse(PAGE);
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    const page = await client.getSystems();
    expect(page.meta.page).toBe(1);
    expect(attempts).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging endpoint aborts on timeout and surfaces the abort", async () => {
    const server = serve(() => hang(2_000));
    const client = clientFor(server, { timeoutMs: 10, maxRetries: 0 });
    await expect(client.getMyAgent()).rejects.toBeDefined();
    expect(server.calls).toHaveLength(1);
  });

  test("a timeout is retried and can recover", async () => {
    const server = serve((_call, index) => (index === 1 ? hang(2_000) : jsonResponse({ data: { accountId: "a1" } })));
    const client = clientFor(server, { timeoutMs: 20, maxRetries: 1 });
    const result = await client.getMyAgent();
    expect(result.data.accountId).toBe("a1");
    expect(server.calls).toHaveLength(2);
  });

  test("a caller AbortSignal cancels an in-flight request", async () => {
    const server = serve(() => hang(2_000));
    const controller = new AbortController();
    const client = clientFor(server, { timeoutMs: 5_000, maxRetries: 0 });
    const promise = client.getSystems({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(promise).rejects.toBeDefined();
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 response is an ApiError", async () => {
    const server = serve(() => textResponse("{not-json", 200));
    const error = await clientFor(server, { maxRetries: 0 }).getSystems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the HTTP status", async () => {
    const server = serve(() => textResponse("<html>down</html>", 500));
    const error = await clientFor(server, { maxRetries: 0 }).getSystems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>down</html>");
    }
  });

  test("a JSON null body is returned as null", async () => {
    const server = serve(() => textResponse("null", 200));
    const result = await clientFor(server, { maxRetries: 0 }).getSystems();
    expect(result).toBeNull();
  });

  test("an empty 204 response resolves to undefined", async () => {
    const server = serve(() => emptyResponse(204));
    const result = await clientFor(server, { maxRetries: 0 }).getShipCooldown("BADGER-1");
    expect(result).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = serve(() => emptyResponse(200));
    const result = await clientFor(server, { maxRetries: 0 }).getMyAgent();
    expect(result).toBeUndefined();
  });
});

describe("chaos: stateful request shape", () => {
  test("path parameters are encoded and query strings reach the server", async () => {
    const server = serve(() => jsonResponse(PAGE));
    await clientFor(server).getSystemWaypoints("X1/OE", { page: 3, limit: 5 });
    const call = server.calls[0];
    expect(call?.path).toBe("/systems/X1%2FOE/waypoints");
    expect(call?.search).toBe("?page=3&limit=5");
  });

  test("POST bodies and the bearer token reach the server", async () => {
    const server = serve(() => jsonResponse({ data: { cargo: { capacity: 40, units: 0, inventory: [] } } }));
    await clientFor(server, { token: "agent-token" }).jettison("BADGER-1", { symbol: "IRON_ORE", units: 4 });
    const call = server.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.auth).toBe("Bearer agent-token");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ symbol: "IRON_ORE", units: 4 });
  });

  test("concurrent requests against a flaky server all settle", async () => {
    const server = serve((call, index) => (index % 2 === 1 ? textResponse("flaky", 503) : jsonResponse({ data: { path: call.path } })));
    const client = clientFor(server, { maxRetries: 2 });
    const results = await Promise.all([client.getMyAgent(), client.getSystems(), client.getFactions()]);
    expect(results).toHaveLength(3);
    expect(server.calls.length).toBeGreaterThanOrEqual(3);
  });

  test("an MCP tool reports a persistent 429 as an error result", async () => {
    const server = serve(() => jsonResponse({ error: "limit" }, 429));
    const { createMcpServer } = await import("../src/mcp");
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("get_systems", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("an MCP tool returns an empty text block for a 204 response", async () => {
    const server = serve(() => emptyResponse(204));
    const { createMcpServer } = await import("../src/mcp");
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("get_ship_cooldown", { shipSymbol: "BADGER-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
  });
});

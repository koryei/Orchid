import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

/**
 * Stateful mock-server chaos: the mock keeps per-path state (a circuit that is
 * created, read, patched and deleted) and injects failures at scripted points,
 * so a whole workflow is exercised instead of a single call.
 */

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RG = "rg1";
const CIRCUIT_NAME = "chaosCircuit";
const PEERING_NAME = "AzurePrivatePeering";
const CIRCUIT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`;
const CIRCUIT = { resourceGroupName: RG, circuitName: CIRCUIT_NAME };
const PEERING = { ...CIRCUIT, peeringName: PEERING_NAME };

interface CircuitState {
  location: string;
  tags: Record<string, string>;
  version: number;
}

interface MockServer {
  readonly fetch: FetchLike;
  readonly hits: string[];
  readonly store: Map<string, CircuitState>;
}

/** A tiny stateful express-route circuit API with scripted faults. */
function mockServer(faults: readonly ((hit: number, path: string) => Response | null)[] = []): MockServer {
  const store = new Map<string, CircuitState>();
  const hits: string[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? "GET").toUpperCase();
    const path = url.pathname;
    hits.push(`${method} ${path}`);
    for (const fault of faults) {
      const injected = fault(hits.length, path);
      if (injected) {
        return injected;
      }
    }
    if (method === "PUT") {
      const body = JSON.parse(String(init?.body ?? "{}")) as { location?: string };
      const existing = store.get(path);
      const next: CircuitState = {
        location: body.location ?? existing?.location ?? "westus",
        tags: existing?.tags ?? {},
        version: (existing?.version ?? 0) + 1,
      };
      store.set(path, next);
      return json({ name: CIRCUIT_NAME, location: next.location, properties: { provisioningState: "Succeeded" } }, 201);
    }
    if (method === "PATCH") {
      const body = JSON.parse(String(init?.body ?? "{}")) as { tags?: Record<string, string> };
      const existing = store.get(path);
      if (!existing) {
        return json({ code: "NotFound" }, 404);
      }
      const next: CircuitState = { ...existing, tags: body.tags ?? {}, version: existing.version + 1 };
      store.set(path, next);
      return json({ name: CIRCUIT_NAME, tags: next.tags });
    }
    if (method === "DELETE") {
      if (!store.delete(path)) {
        return json({ code: "NotFound" }, 404);
      }
      return new Response(null, { status: 200 });
    }
    const existing = store.get(path);
    if (!existing) {
      return json({ code: "NotFound", message: "circuit not found" }, 404);
    }
    return json({ name: CIRCUIT_NAME, location: existing.location, tags: existing.tags });
  };
  return { fetch: fetchImpl, hits, store };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("chaos: stateful mock server workflows", () => {
  test("create, read, patch and delete keep the mock state consistent", async () => {
    const server = mockServer();
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateExpressRouteCircuit(CIRCUIT, { location: "eastus" });
    expect(created.properties?.provisioningState).toBe("Succeeded");
    expect((await client.getExpressRouteCircuit(CIRCUIT)).location).toBe("eastus");
    const patched = await client.updateExpressRouteCircuitTags(CIRCUIT, { tags: { env: "chaos" } });
    expect(patched.tags).toEqual({ env: "chaos" });
    expect(server.store.get(CIRCUIT_PATH)?.version).toBe(2);
    await client.deleteExpressRouteCircuit(CIRCUIT);
    expect(server.store.size).toBe(0);
    await expect(client.getExpressRouteCircuit(CIRCUIT)).rejects.toThrow("HTTP 404");
  });

  test("a 503 on the first PUT is retried and applied exactly once", async () => {
    const server = mockServer([(hit, path) => (hit === 1 && path === CIRCUIT_PATH ? json({ code: "503" }, 503) : null)]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await client.createOrUpdateExpressRouteCircuit(CIRCUIT, { location: "westus" });
    expect(server.store.get(CIRCUIT_PATH)?.version).toBe(1);
    expect(server.hits).toHaveLength(2);
  });

  test("a patch against a missing circuit surfaces 404 without retrying", async () => {
    const server = mockServer();
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    const error = await client
      .updateExpressRouteCircuitTags(CIRCUIT, { tags: { a: "b" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "NotFound" });
    }
    expect(server.hits).toHaveLength(1);
  });

  test("recovers from a 429 then a 504 during one workflow", async () => {
    const server = mockServer([
      (hit) => (hit === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : null),
      (hit) => (hit === 2 ? json({ code: "504" }, 504) : null),
    ]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    const created = await client.createOrUpdateExpressRouteCircuit(CIRCUIT, { location: "westus" });
    expect(created.name).toBe(CIRCUIT_NAME);
    expect(server.hits).toHaveLength(3);
    expect(server.store.size).toBe(1);
  });
});

describe("chaos: MCP edge cases", () => {
  test("every tool rejects an empty input and hostile strings", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      const hostile = {
        subscriptionId: SUB_ID,
        resourceGroupName: "rg1",
        circuitName: "../../etc/passwd",
        peeringName: "a\r\nb",
        connectionName: "x".repeat(10_000),
        devicePath: "%2e%2e",
        authorizationName: "__proto__",
      };
      expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    }
  });

  test("a path-traversal value is rejected by the SDK before any request", async () => {
    const hits: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      hits.push(String(input));
      return json({ value: [] });
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID }));
    const result = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      circuitName: "..%2f..%2fsecrets",
    });
    expect(result.isError).toBe(true);
    expect(hits).toHaveLength(0);
  });

  test("tool errors carry the HTTP status and never the bearer token", async () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJjaGFvcyJ9.c2lnbmF0dXJl";
    const fetchImpl: FetchLike = async () => json({ code: "Unauthorized", message: `bad token ${token}` }, 401);
    const server = createMcpServer(
      new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, accessToken: token, maxRetries: 0 })
    );
    const result = await server.callTool("express_route_circuits_get_stats", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      circuitName: CIRCUIT_NAME,
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.startsWith("401:")).toBe(true);
    expect(text).not.toContain(token);
  });

  test("a timeout is reported to the MCP caller as an error result", async () => {
    const stalled: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const server = createMcpServer(
      new OrchidClient({ fetch: stalled, subscriptionId: SUB_ID, timeoutMs: 20, maxRetries: 0 })
    );
    const result = await server.callTool("express_route_circuit_peerings_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      circuitName: CIRCUIT_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("an empty 204 delete tool returns the text null", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 204 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID }));
    const result = await server.callTool("express_route_circuit_peerings_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      circuitName: CIRCUIT_NAME,
      peeringName: PEERING_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});

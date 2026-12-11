import { describe, expect, test } from "bun:test";
import { OrchidClient, type ExpressRouteCircuit, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { delay, empty, json, mockFetch, rejection } from "./mock";

const CIRCUIT: ExpressRouteCircuit = { location: "westus", name: "c1" };
const BASE = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "c1" };

describe("chaos: OAuth refresh races", () => {
  test("ten concurrent calls share exactly one refresh", async () => {
    let refreshes = 0;
    const getAccessToken = async (): Promise<string> => {
      refreshes += 1;
      await delay(5);
      return "shared-token";
    };
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, getAccessToken });
    await Promise.all(
      Array.from({ length: 10 }, (_unused, index) =>
        index % 2 === 0 ? client.expressRouteCircuitsGet(BASE) : client.expressRouteCircuitsList(BASE)
      )
    );
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(10);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });

  test("a refresh that settles before the next wave starts a fresh refresh", async () => {
    let refreshes = 0;
    const getAccessToken = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, getAccessToken });
    await client.expressRouteCircuitsGet(BASE);
    await client.expressRouteCircuitsGet(BASE);
    expect(refreshes).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a rejected refresh is not cached and the next call retries it", async () => {
    let attempts = 0;
    const getAccessToken = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "recovered";
    };
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, getAccessToken });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("refresh rejected");
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer recovered");
  });

  test("concurrent callers all observe the same refresh rejection", async () => {
    let refreshes = 0;
    const getAccessToken = async (): Promise<string> => {
      refreshes += 1;
      await delay(2);
      throw new Error("identity provider down");
    };
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, getAccessToken });
    const results = await Promise.all([
      rejection(client.expressRouteCircuitsGet(BASE)),
      rejection(client.expressRouteCircuitsList(BASE)),
      rejection(client.expressRouteCircuitsGetStats(BASE)),
    ]);
    for (const result of results) {
      expect((result as Error).message).toContain("identity provider down");
    }
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(0);
  });

  test("a static access token wins over the refresh provider", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({
      fetch,
      accessToken: "static-token",
      getAccessToken: async () => {
        refreshes += 1;
        return "refreshed";
      },
    });
    await client.expressRouteCircuitsGet(BASE);
    expect(refreshes).toBe(0);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });

  test("an empty refreshed token sends no Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, getAccessToken: async () => "" });
    await client.expressRouteCircuitsGet(BASE);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("a CRLF-bearing refreshed token is refused before the request", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, getAccessToken: async () => "a\r\nX-Injected: 1" });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("refreshes do not leak across separate client instances", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return "tok";
    };
    const { fetch } = mockFetch(() => json(CIRCUIT));
    const first = new OrchidClient({ fetch, getAccessToken: provider });
    const second = new OrchidClient({ fetch, getAccessToken: provider });
    await Promise.all([first.expressRouteCircuitsGet(BASE), second.expressRouteCircuitsGet(BASE)]);
    expect(refreshes).toBe(2);
  });
});

describe("chaos: MCP dispatch under hostile transport", () => {
  test("a tool handler reports a 429 exhaustion as an error result", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("express_route_circuits_get", BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("a tool handler survives a malformed JSON 200 body", async () => {
    const { fetch } = mockFetch(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("express_route_circuits_list", {
      subscriptionId: "s",
      resourceGroupName: "rg",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a delete tool returns the null sentinel for an empty 204", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_circuit_connections_delete", {
      ...BASE,
      peeringName: "p1",
      connectionName: "conn1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a timeout inside a tool handler is reported, not thrown", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const tools = createMcpTools(new OrchidClient({ fetch: hanging, timeoutMs: 10, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get_stats");
    if (!tool) throw new Error("stats tool missing");
    const result = await tool.handler(BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("every tool refuses hostile input without throwing", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(CIRCUIT)).fetch }));
    for (const tool of tools) {
      const parsed = tool.inputSchema.safeParse(null);
      expect(parsed.success).toBe(false);
      const result = await tool.handler(null);
      expect(result.isError).toBe(true);
    }
  });
});

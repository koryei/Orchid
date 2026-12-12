import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { closeAll, json, mock, startMock } from "./mock-server";

afterAll(() => {
  closeAll();
});

/** A token endpoint that counts how many times it was actually asked for a token. */
function tokenSource(sequence: string[], delayMs = 10): { next: () => Promise<string | undefined>; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    next: async () => {
      const value = sequence[calls] ?? sequence[sequence.length - 1];
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return value;
    },
  };
}

describe("chaos: OAuth single-flight refresh", () => {
  test("ten concurrent 401s share exactly one refresh", async () => {
    const server = await mock((_call, request) =>
      request.headers["authorization"] === "Bearer fresh" ? json({ value: [] }) : json({ code: "Expired" }, 401)
    );
    const source = tokenSource(["fresh"], 15);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      subscriptionId: "00000000-0000-0000-0000-000000000000",
      token: "stale",
      maxRetries: 1,
      refreshToken: source.next,
    });
    const results = await Promise.all(Array.from({ length: 10 }, () => client.operationsList()));
    expect(results).toHaveLength(10);
    expect(source.calls()).toBe(1);
    expect(server.requests.filter((request) => request.headers["authorization"] === "Bearer fresh")).toHaveLength(10);
  });

  test("a later expired token triggers a second, separate refresh", async () => {
    let valid = "token-1";
    const server = await mock((_call, request) =>
      request.headers["authorization"] === `Bearer ${valid}` ? json({ value: [] }) : json({ code: "Expired" }, 401)
    );
    const source = tokenSource(["token-2", "token-3"], 1);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      token: "token-1",
      maxRetries: 1,
      refreshToken: source.next,
    });
    await client.operationsList();
    valid = "token-2";
    await client.operationsList();
    valid = "token-3";
    await client.operationsList();
    expect(source.calls()).toBe(2);
    expect(server.requests).toHaveLength(5);
  });

  test("a rejected refresh is not retried forever and surfaces an error", async () => {
    const server = await mock(() => json({ code: "Expired" }, 401));
    let calls = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 0,
      refreshToken: async () => {
        calls += 1;
        throw new Error("refresh endpoint down");
      },
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(calls).toBe(1);
    expect(error instanceof Error ? error.message : "").not.toContain("stale");
  });

  test("an empty refresh result keeps the old token and reports the 401", async () => {
    const server = await mock(() => json({ code: "Expired" }, 401));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 0,
      refreshToken: async () => "",
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
  });

  test("only one 401 refresh is attempted per request", async () => {
    const server = await mock(() => json({ code: "Expired" }, 401));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 3,
      refreshToken: async () => {
        refreshes += 1;
        return "still-bad";
      },
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(refreshes).toBe(1);
    expect(server.requests).toHaveLength(2);
  });

  test("a failed refresh leaves no dangling in-flight promise for the next call", async () => {
    const server = await mock((_call, request) =>
      request.headers["authorization"] === "Bearer good" ? json({ value: [] }) : json({}, 401)
    );
    let attempt = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      token: "bad",
      maxRetries: 1,
      refreshToken: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("transient");
        }
        return "good";
      },
    });
    await client.operationsList().catch(() => undefined);
    const result = await client.operationsList();
    expect(result).toEqual({ value: [] });
    expect(attempt).toBe(2);
  });
});

describe("chaos: connection failures", () => {
  test("a refused connection rejects instead of hanging", async () => {
    const probe = await startMock(() => json({}));
    const deadUrl = probe.baseUrl;
    probe.close();
    const client = new OrchidClient({ baseUrl: deadUrl, maxRetries: 0, timeoutMs: 500 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("a base URL with a path prefix is preserved", async () => {
    const server = await mock(() => json({ value: [] }));
    const client = new OrchidClient({ baseUrl: `${server.baseUrl}/proxy/arm`, maxRetries: 0 });
    await client.operationsList();
    expect(new URL(server.requests[0]?.url ?? "").pathname).toBe("/proxy/arm/providers/Microsoft.Peering/operations");
  });
});

describe("chaos: MCP tools over the mock server", () => {
  test("a tool surfaces a 503 after retries as an error result", async () => {
    const server = await mock(() => json({ code: "Unavailable" }, 503));
    const mcp = createMcpServer(
      new OrchidClient({ baseUrl: server.baseUrl, subscriptionId: "sub", maxRetries: 1, baseDelayMs: 1 })
    );
    const result = await mcp.callTool("peerings_list_by_subscription", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a tool retries a 429 and succeeds", async () => {
    const server = await mock((call) =>
      call === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ value: [{ name: "loc" }] })
    );
    const mcp = createMcpServer(
      new OrchidClient({ baseUrl: server.baseUrl, subscriptionId: "sub", maxRetries: 2, baseDelayMs: 1 })
    );
    const result = await mcp.callTool("peering_locations_list", { kind: "Direct" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("loc");
    expect(server.requests).toHaveLength(2);
  });

  test("a malformed JSON reply becomes a tool error, not a crash", async () => {
    const server = await mock(() => ({ status: 200, body: "{oops" }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("every MCP tool has a strict schema and a callable handler", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ bogus: 1 }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
  });
});

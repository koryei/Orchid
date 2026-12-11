import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { jsonReply, sleep, startChaosServer, type ChaosServer } from "./chaos-helpers";

const servers: ChaosServer[] = [];

function server(responder: Parameters<typeof startChaosServer>[0]): ChaosServer {
  const created = startChaosServer(responder);
  servers.push(created);
  return created;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

/** Token store whose refresh is slow enough for concurrent callers to overlap. */
function tokenStore(initial: string, refreshDelayMs = 10): {
  token: () => string;
  refresh: () => Promise<string>;
  refreshes: () => number;
} {
  let current = initial;
  let refreshes = 0;
  return {
    token: () => current,
    refresh: async () => {
      refreshes += 1;
      const issued = `token-${refreshes}`;
      await sleep(refreshDelayMs);
      current = issued;
      return issued;
    },
    refreshes: () => refreshes,
  };
}

describe("OAuth refresh races", () => {
  test("a single 401 refreshes once and retries with the new token", async () => {
    const chaos = server((request, index) =>
      index === 1 && request.headers.get("Authorization") === "Bearer stale"
        ? jsonReply({ error: { name: "authenticationError" } }, 401)
        : jsonReply({ user: { id: "1" } })
    );
    const store = tokenStore("stale");
    const client = new OrchidClient({ baseUrl: chaos.baseUrl, auth: store, maxRetries: 0 });
    await expect(client.apiKeyOwner()).resolves.toEqual({ user: { id: "1" } });
    expect(store.refreshes()).toBe(1);
    expect(chaos.requests).toHaveLength(2);
    expect(chaos.requests[0]?.headers.get("Authorization")).toBe("Bearer stale");
    expect(chaos.requests[1]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("concurrent 401s share exactly one refresh (single flight)", async () => {
    const chaos = server((request) =>
      request.headers.get("Authorization") === "Bearer stale"
        ? jsonReply({ error: { name: "authenticationError" } }, 401)
        : jsonReply({ ok: true })
    );
    const store = tokenStore("stale", 15);
    const client = new OrchidClient({ baseUrl: chaos.baseUrl, auth: store, maxRetries: 0 });
    const results = await Promise.all([
      client.apiKeyOwner(),
      client.allMocks(),
      client.allMonitors(),
      client.allWorkspaces(),
    ]);
    for (const result of results) {
      expect(result).toEqual({ ok: true });
    }
    expect(store.refreshes()).toBe(1);
    expect(chaos.requests).toHaveLength(8);
  });

  test("a second expiry after the first refresh completes triggers a new refresh", async () => {
    let expiredToken = "stale";
    const chaos = server((request) =>
      request.headers.get("Authorization") === `Bearer ${expiredToken}`
        ? jsonReply({ error: { name: "authenticationError" } }, 401)
        : jsonReply({ ok: request.headers.get("Authorization") })
    );
    const store = tokenStore("stale", 5);
    const client = new OrchidClient({ baseUrl: chaos.baseUrl, auth: store, maxRetries: 0 });
    await client.apiKeyOwner();
    expect(store.refreshes()).toBe(1);
    expiredToken = "token-1";
    const second = await client.allMocks();
    expect(second).toEqual({ ok: "Bearer token-2" });
    expect(store.refreshes()).toBe(2);
  });

  test("a failed refresh rejects every waiting caller", async () => {
    const chaos = server(() => jsonReply({ error: { name: "authenticationError" } }, 401));
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: chaos.baseUrl,
      maxRetries: 0,
      auth: {
        token: () => "stale",
        refresh: async () => {
          attempts += 1;
          await sleep(5);
          throw new Error("refresh rejected");
        },
      },
    });
    const settled = await Promise.allSettled([
      client.apiKeyOwner(),
      client.allMocks(),
      client.allMonitors(),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("a 401 without a refresh hook surfaces as ApiError", async () => {
    const chaos = server(() => jsonReply({ error: { name: "authenticationError" } }, 401));
    const client = new OrchidClient({ baseUrl: chaos.baseUrl, maxRetries: 0, auth: { token: () => "stale" } });
    const error = await client.apiKeyOwner().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(chaos.requests).toHaveLength(1);
  });

  test("refreshes at most once per call, even if the retry is rejected again", async () => {
    const chaos = server(() => jsonReply({ error: { name: "authenticationError" } }, 401));
    const store = tokenStore("stale", 1);
    const client = new OrchidClient({ baseUrl: chaos.baseUrl, auth: store, maxRetries: 0 });
    await expect(client.allMocks()).rejects.toThrow("HTTP 401");
    expect(store.refreshes()).toBe(1);
    expect(chaos.requests).toHaveLength(2);
  });

  test("the refreshed token is used by later calls without another refresh", async () => {
    const chaos = server((request) =>
      request.headers.get("Authorization") === "Bearer stale"
        ? jsonReply({ error: { name: "authenticationError" } }, 401)
        : jsonReply({ ok: true })
    );
    const store = tokenStore("stale", 5);
    const client = new OrchidClient({ baseUrl: chaos.baseUrl, auth: store, maxRetries: 0 });
    await client.apiKeyOwner();
    await client.allMocks();
    await client.allMonitors();
    expect(store.refreshes()).toBe(1);
  });

  test("a token race combined with a 429 retry still resolves", async () => {
    const chaos = server((request, index) => {
      if (index === 1) {
        return jsonReply({ error: { name: "rateLimitError" } }, 429, { "Retry-After": "0.005" });
      }
      if (request.headers.get("Authorization") === "Bearer stale") {
        return jsonReply({ error: { name: "authenticationError" } }, 401);
      }
      return jsonReply({ collections: [] });
    });
    const store = tokenStore("stale", 5);
    const client = new OrchidClient({ baseUrl: chaos.baseUrl, auth: store, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.allCollections()).resolves.toEqual({ collections: [] });
    expect(store.refreshes()).toBe(1);
    expect(chaos.requests.length).toBeGreaterThanOrEqual(3);
  });
});

describe("MCP chaos handling", () => {
  test("a rate limited MCP call retries and returns text content", async () => {
    const { createMcpTools } = await import("../src/mcp");
    const chaos = server((_request, index) =>
      index === 1 ? jsonReply({ error: { name: "rateLimitError" } }, 429, { "Retry-After": "0.005" }) : jsonReply({ mocks: [] })
    );
    const tools = createMcpTools(new OrchidClient({ baseUrl: chaos.baseUrl, baseDelayMs: 1, maxRetries: 2 }));
    const tool = tools.find((entry) => entry.name === "all_mocks");
    if (!tool) {
      throw new Error("all_mocks tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ mocks: [] });
  });

  test("an outage exhausts retries and is reported as an MCP error result", async () => {
    const { createMcpServer } = await import("../src/mcp");
    const chaos = server(() => jsonReply({ error: { name: "serviceUnavailable" } }, 503));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: chaos.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
    const result = await mcp.callTool("all_workspaces", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(chaos.requests).toHaveLength(2);
  });

  test("a timeout is reported as an MCP error result", async () => {
    const { createMcpServer } = await import("../src/mcp");
    const chaos = server(() => ({ ...jsonReply({ slow: true }), delayMs: 200 }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: chaos.baseUrl, timeoutMs: 30, maxRetries: 0 }));
    const result = await mcp.callTool("all_monitors", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out after 30ms");
  });

  test("a malformed JSON payload is reported as an MCP error result", async () => {
    const { createMcpServer } = await import("../src/mcp");
    const chaos = server(() => ({ status: 200, text: "{oops" }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: chaos.baseUrl, maxRetries: 0 }));
    const result = await mcp.callTool("all_environments", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("schema validation rejects hostile path parameters before any request", async () => {
    const { createMcpServer } = await import("../src/mcp");
    const chaos = server(() => jsonReply({ mock: {} }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: chaos.baseUrl }));
    const traversal = await mcp.callTool("single_mock", { mock_uid: "../../me" });
    expect(traversal.isError).toBe(true);
    const empty = await mcp.callTool("single_mock", { mock_uid: "" });
    expect(empty.isError).toBe(true);
    expect(chaos.requests).toHaveLength(0);
    const ok = await mcp.callTool("single_mock", { mock_uid: "m1" });
    expect(ok.isError).toBeUndefined();
  });

  test("every MCP tool exposes a strict schema with safeParse", async () => {
    const { MCP_TOOLS } = await import("../src/mcp");
    expect(MCP_TOOLS.length).toBeGreaterThan(50);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ hostile: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });
});

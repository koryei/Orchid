import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools, MCP_TOOLS } from "../src/mcp";

const SUB = "51766542-3ed7-4a72-a187-0c8ab644ddab";
const RG = "mygroup";
const MEMBER = "contosemember1";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function deferred(): { promise: Promise<string>; resolve: (value: string) => void } {
  let resolve: (value: string) => void = () => undefined;
  const promise = new Promise<string>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Auth-aware fetch: 401 until the bearer token equals the "fresh" token. */
function authFetch(fresh: string): { fetch: FetchLike; seen: string[] } {
  const seen: string[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    const auth = new Headers(init?.headers).get("Authorization") ?? "";
    seen.push(auth);
    return auth === `Bearer ${fresh}` ? json({ value: [] }) : json({ message: "expired" }, 401);
  };
  return { fetch: fetchImpl, seen };
}

describe("chaos: OAuth refresh races", () => {
  test("five concurrent 401s trigger exactly one refresh", async () => {
    const gate = deferred();
    let refreshCalls = 0;
    const { fetch } = authFetch("fresh-token");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return gate.promise;
      },
    });
    const pending = Promise.all([
      client.blockchainMembersList(SUB, RG),
      client.skusList(SUB),
      client.blockchainMembersListAll(SUB),
      client.operationsList(),
      client.transactionNodesList(SUB, RG, MEMBER),
    ]);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(refreshCalls).toBe(1);
    gate.resolve("fresh-token");
    await expect(pending).resolves.toHaveLength(5);
    expect(refreshCalls).toBe(1);
  });

  test("the refreshed token is reused by later requests without another refresh", async () => {
    const gate = deferred();
    let refreshCalls = 0;
    const { fetch, seen } = authFetch("fresh-token");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return gate.promise;
      },
    });
    const first = client.skusList(SUB);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    gate.resolve("fresh-token");
    await first;
    await client.skusList(SUB);
    await client.operationsList();
    expect(refreshCalls).toBe(1);
    expect(seen.filter((value) => value === "Bearer fresh-token")).toHaveLength(3);
  });

  test("a second wave of 401s can refresh again once the first finished", async () => {
    const gate = deferred();
    let refreshCalls = 0;
    const { fetch } = authFetch("fresh-token");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        if (refreshCalls === 1) {
          return gate.promise;
        }
        return Promise.resolve("fresh-token");
      },
    });
    const first = client.skusList(SUB);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    gate.resolve("fresh-token");
    await first;
    // Force a stale token again to simulate expiry of the refreshed token.
    const second = new OrchidClient({
      fetch: (input, init) => fetch(input, init),
      accessToken: "stale-token",
      maxRetries: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return Promise.resolve("fresh-token");
      },
    });
    await second.skusList(SUB);
    expect(refreshCalls).toBe(2);
  });

  test("a failing refresh surfaces an ApiError with status 401", async () => {
    const { fetch } = authFetch("fresh-token");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      refreshAccessToken: () => Promise.reject(new Error("refresh denied")),
    });
    const error = await client.skusList(SUB).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as { status?: number }).status).toBe(401);
  });

  test("a 401 without a refresh callback is not retried", async () => {
    const { fetch, seen } = authFetch("fresh-token");
    const client = new OrchidClient({ fetch, accessToken: "stale-token", maxRetries: 3 });
    await expect(client.skusList(SUB)).rejects.toThrow("HTTP 401");
    expect(seen).toHaveLength(1);
  });

  test("a hostile refresh token containing CRLF is refused", async () => {
    const { fetch } = authFetch("fresh-token");
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      refreshAccessToken: () => Promise.resolve("fresh\r\nX-Injected: 1"),
    });
    await expect(client.skusList(SUB)).rejects.toThrow();
  });
});

describe("chaos: MCP server under failure", () => {
  test("every tool has a strict schema, a handler and a unique name", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(tool.name === "operations_list");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("a retried 429 is invisible to the MCP caller", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return calls === 1 ? json({ message: "slow down" }, 429) : json({ value: [{ name: "ok" }] });
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("skus_list", { subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ value: [{ name: "ok" }] });
    expect(calls).toBe(2);
  });

  test("an indoor 500 becomes a bounded tool error result", async () => {
    const fetchImpl: FetchLike = async () => json({ message: "boom" }, 500);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("an invalid path parameter is rejected before any network call", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl }));
    const tool = tools.find((entry) => entry.name === "blockchain_members_get");
    if (!tool) {
      throw new Error("blockchain_members_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      blockchainMemberName: "../admin",
    });
    expect(result.isError).toBe(true);
    expect(calls).toBe(0);
  });

  test("a timeout inside a tool becomes an error result", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, timeoutMs: 20, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("aborted");
  });

  test("an unknown tool name is an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

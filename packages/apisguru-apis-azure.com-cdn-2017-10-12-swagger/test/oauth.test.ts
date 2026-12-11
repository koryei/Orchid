import { afterEach, describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { PROFILE_PARAMS, clientFor, delay, json, startMock, type MockServer } from "./helpers/mock";

let mock: MockServer | undefined;

afterEach(() => {
  mock?.stop();
  mock = undefined;
});

function serve(handler: Parameters<typeof startMock>[0]): MockServer {
  mock?.stop();
  mock = startMock(handler);
  return mock;
}

describe("chaos: OAuth refresh races", () => {
  test("twelve concurrent requests trigger exactly one refresh", async () => {
    let refreshes = 0;
    const server = serve(() => json({ value: [] }));
    const client = clientFor(server, {
      tokenProvider: async () => {
        refreshes += 1;
        await delay(10);
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 12 }, () => client.profilesList({ subscriptionId: "sub" }))
    );
    expect(results).toHaveLength(12);
    expect(refreshes).toBe(1);
    expect(server.calls()).toBe(12);
  });

  test("every request carries the single refreshed token", async () => {
    const seen: string[] = [];
    const server = serve((request) => {
      seen.push(request.headers.get("authorization") ?? "");
      return json({ value: [] });
    });
    const client = clientFor(server, { tokenProvider: async () => "shared-token" });
    await Promise.all([
      client.operationsList(),
      client.profilesList({ subscriptionId: "sub" }),
      client.edgeNodesList(),
    ]);
    expect(seen).toEqual(["Bearer shared-token", "Bearer shared-token", "Bearer shared-token"]);
  });

  test("a rejected refresh is shared by all waiting callers and can be retried", async () => {
    let attempts = 0;
    const server = serve(() => json({ value: [] }));
    const client = clientFor(server, {
      tokenProvider: async () => {
        attempts += 1;
        await delay(5);
        if (attempts === 1) {
          throw new Error("refresh rejected");
        }
        return "recovered-token";
      },
    });
    const first = await Promise.allSettled([
      client.operationsList(),
      client.profilesList({ subscriptionId: "sub" }),
    ]);
    expect(first.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(client.currentToken()).toBe("recovered-token");
  });

  test("requests after a successful refresh never call the provider again", async () => {
    let refreshes = 0;
    const server = serve(() => json({ value: [] }));
    const client = clientFor(server, {
      tokenProvider: async () => {
        refreshes += 1;
        return "cached-token";
      },
    });
    await client.operationsList();
    await client.operationsList();
    await client.profilesList({ subscriptionId: "sub" });
    expect(refreshes).toBe(1);
  });

  test("a 429 retry reuses the token instead of refreshing again", async () => {
    let refreshes = 0;
    const server = serve((_request, call) =>
      call === 1 ? json({ code: "RateLimited" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = clientFor(server, {
      maxRetries: 2,
      tokenProvider: async () => {
        refreshes += 1;
        return "stable-token";
      },
    });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(1);
    expect(server.calls()).toBe(2);
  });

  test("a static access token wins when no provider is configured", async () => {
    const seen: string[] = [];
    const server = serve((request) => {
      seen.push(request.headers.get("authorization") ?? "");
      return json({ value: [] });
    });
    const client = clientFor(server, { accessToken: "static-token" });
    await client.operationsList();
    expect(seen).toEqual(["Bearer static-token"]);
    expect(client.currentToken()).toBe("static-token");
  });

  test("no Authorization header is sent without a token source", async () => {
    const seen: (string | null)[] = [];
    const server = serve((request) => {
      seen.push(request.headers.get("authorization"));
      return json({ value: [] });
    });
    const client = clientFor(server);
    await client.operationsList();
    expect(seen).toEqual([null]);
  });

  test("concurrent MCP tool calls share one refresh", async () => {
    let refreshes = 0;
    const server = serve(() => json({ value: [] }));
    const client = clientFor(server, {
      tokenProvider: async () => {
        refreshes += 1;
        await delay(10);
        return "mcp-token";
      },
    });
    const mcp = createMcpServer(client);
    const calls = await Promise.all([
      mcp.callTool("operations_list", {}),
      mcp.callTool("profiles_list", { subscriptionId: "sub" }),
      mcp.callTool("profiles_get", PROFILE_PARAMS),
    ]);
    expect(calls.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("a token refresh failure is reported by MCP tools as an error result", async () => {
    const server = serve(() => json({ value: [] }));
    const client = clientFor(server, {
      tokenProvider: async () => {
        throw new Error("token endpoint unavailable");
      },
    });
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("token endpoint unavailable");
  });

  test("a token containing CRLF is rejected before it reaches the wire", async () => {
    const server = serve(() => json({ value: [] }));
    const client = clientFor(server, { tokenProvider: async () => "bad\r\nX-Injected: 1" });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    expect(server.calls()).toBe(0);
  });
});

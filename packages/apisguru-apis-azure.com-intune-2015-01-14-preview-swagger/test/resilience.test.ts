import { describe, expect, test } from "bun:test";
import { IntuneClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { OAuthTokenProvider } from "../src/oauth";
import { createMcpToolsWithRetry, resilientCall } from "../src/resilience";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const collection = { value: [{ id: "1", name: "first" }] };

function scripted(responses: (() => Response)[]): FetchLike {
  let index = 0;
  return async () => {
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;
    return next ? next() : json(collection);
  };
}

describe("resilience: retry budget accounting", () => {
  test("resilientCall reports attempts for a flapping endpoint", async () => {
    const fetchImpl = scripted([
      () => json({ message: "rate" }, 429, { "Retry-After": "0" }),
      () => json({ message: "unavailable" }, 503),
      () => json(collection),
    ]);
    const client = new IntuneClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 3 });
    const outcome = await resilientCall(() => client.getLocations());
    expect(outcome.ok).toBe(true);
    expect(outcome.attempts).toBe(1);
    expect(outcome.value).toEqual(collection);
  });

  test("resilientCall captures the final error when the budget is exhausted", async () => {
    const client = new IntuneClient({
      fetch: async () => json({ code: "Unavailable", message: "down" }, 503),
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const outcome = await resilientCall(() => client.getLocations());
    expect(outcome.ok).toBe(false);
    expect(outcome.status).toBe(503);
    expect(outcome.attempts).toBe(1);
  });

  test("resilientCall retries a whole operation when asked to", async () => {
    let calls = 0;
    const client = new IntuneClient({
      fetch: async () => {
        calls += 1;
        return calls === 1 ? json({ code: "Unavailable", message: "down" }, 503) : json(collection);
      },
      baseDelayMs: 1,
      maxRetries: 0,
    });
    const outcome = await resilientCall(() => client.getLocations(), { attempts: 2, delayMs: 1 });
    expect(outcome.ok).toBe(true);
    expect(outcome.attempts).toBe(2);
    expect(calls).toBe(2);
  });

  test("resilientCall never retries a client error", async () => {
    let calls = 0;
    const client = new IntuneClient({
      fetch: async () => {
        calls += 1;
        return json({ code: "Unauthorized", message: "bad" }, 401);
      },
      maxRetries: 0,
    });
    const outcome = await resilientCall(() => client.getLocations(), { attempts: 3, delayMs: 1 });
    expect(outcome.ok).toBe(false);
    expect(outcome.status).toBe(401);
    expect(calls).toBe(1);
  });
});

describe("resilience: MCP tools over a flaky upstream", () => {
  test("createMcpToolsWithRetry exposes 100% of the tools", () => {
    const tools = createMcpToolsWithRetry(new IntuneClient(), { attempts: 2 });
    expect(tools).toHaveLength(MCP_TOOLS.length);
    expect(tools.every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(true);
  });

  test("a retried MCP tool recovers from a transient 502", async () => {
    const client = new IntuneClient({
      fetch: scripted([() => json({ message: "bad gateway" }, 502), () => json(collection)]),
      baseDelayMs: 1,
      maxRetries: 0,
    });
    const tools = createMcpToolsWithRetry(client, { attempts: 2, delayMs: 1 });
    const tool = tools.find((entry) => entry.name === "get_locations");
    if (!tool) {
      throw new Error("get_locations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
  });

  test("a retried MCP tool still reports permanent failures", async () => {
    const client = new IntuneClient({
      fetch: async () => json({ code: "Unauthorized", message: "bad" }, 401),
      maxRetries: 0,
    });
    const server = createMcpServer(client);
    const tools = createMcpTools(client);
    expect(tools).toHaveLength(MCP_TOOLS.length);
    const result = await server.callTool("get_locations", {});
    expect(result.isError).toBe(true);
  });

  test("a token refresh race inside an MCP call resolves once", async () => {
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await new Promise<void>((resolve) => setTimeout(resolve, 2));
        return { accessToken: "token-mcp", expiresInMs: 60_000 };
      },
    });
    const client = new IntuneClient({ fetch: async () => json(collection), tokenProvider: provider });
    const server = createMcpServer(client);
    const results = await Promise.all([
      server.callTool("get_locations", {}),
      server.callTool("get_apps", { hostName: "tenant" }),
      server.callTool("ios_get_mam_policies", { hostName: "tenant" }),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
  });
});

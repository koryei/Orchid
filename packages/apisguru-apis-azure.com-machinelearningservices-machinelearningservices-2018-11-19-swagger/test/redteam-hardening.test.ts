import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const TOKEN = "super-secret-token-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const WORKSPACE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", workspaceName: "ws" };

describe("CRLF and header injection", () => {
  test("CRLF in the access token is refused and never sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: `${TOKEN}\r\nX-Injected: 1`, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("CRLF and control characters in custom headers are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(crlf.operationsList()).rejects.toThrow("Invalid CRLF");
    const nul = new OrchidClient({ fetch, headers: { "X-Test": "a\u0000b" }, maxRetries: 0 });
    await expect(nul.operationsList()).rejects.toThrow("Invalid control character");
    const badName = new OrchidClient({ fetch, headers: { "Bad Name": "v" }, maxRetries: 0 });
    await expect(badName.operationsList()).rejects.toThrow("Invalid HTTP header name");
    const injectedName = new OrchidClient({ fetch, headers: { "X-Ok\r\nInjected": "v" }, maxRetries: 0 });
    await expect(injectedName.operationsList()).rejects.toThrow("Invalid HTTP header name");
    expect(calls).toHaveLength(0);
  });

  test("a token from an async source is sanitised as well", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => `${TOKEN}\nX-Injected: 1`,
      maxRetries: 0,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("ReDoS and oversized payloads", () => {
  test("oversized strings are refused by the MCP schemas without scanning them", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_get");
    if (!tool) {
      throw new Error("workspaces_get tool missing");
    }
    const started = Date.now();
    const result = await tool.handler({ ...WORKSPACE_PARAMS, workspaceName: "a".repeat(4_000) });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("deeply nested input is refused instead of blowing the stack", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_get");
    if (!tool) {
      throw new Error("workspaces_get tool missing");
    }
    let nested = "1";
    for (let i = 0; i < 5_000; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const input = JSON.parse(`{"subscriptionId":"s","resourceGroupName":"rg","workspaceName":"ws","extra":${nested}}`);
    const result = await tool.handler(input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum depth");
  });

  test("a long attacker-controlled name is validated in linear time", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_get");
    if (!tool) {
      throw new Error("workspaces_get tool missing");
    }
    const started = Date.now();
    const result = await tool.handler({ ...WORKSPACE_PARAMS, workspaceName: `${"a/".repeat(200)}!` });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(result.isError).toBe(true);
  });

  test("invalid api-version shapes are rejected by the schema", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    expect(tool.inputSchema.safeParse({ apiVersion: "2018-11-19; DROP" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ apiVersion: `${"9".repeat(10_000)}` }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ apiVersion: "2018-11-19" }).success).toBe(true);
  });
});

describe("token leakage and refresh races", () => {
  test("an HTTP error never echoes the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ error: `bad token ${TOKEN}` }, 401));
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toBe("HTTP 401 for GET /providers/Microsoft.MachineLearningServices/operations");
    }
  });

  test("a network error that embeds the token is redacted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed while sending Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("MCP error results never echo the token", async () => {
    const { fetch } = mockFetch(() => json({ error: `leaked ${TOKEN}` }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 }));
    const result = await server.callTool("workspaces_get", WORKSPACE_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    let release: (token: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        return gate;
      },
    });
    const pending = Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
    release("fresh-token");
    await pending;
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer fresh-token");
    }
  });

  test("a failed refresh is not cached and never leaks its reason", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error(`refresh failed for ${TOKEN}`);
        }
        return "second-token";
      },
    });
    const first = await client.operationsList().catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    if (first instanceof Error) {
      expect(first.message).not.toContain(TOKEN);
      expect(first.message).toBe("Access token refresh failed");
    }
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer second-token");
  });
});

describe("request body and query sanitisation", () => {
  test("non-JSON values in a body are refused before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body = { location: "eastus", weird: () => 1 } as unknown as Record<string, string>;
    await expect(
      client.workspacesCreateOrUpdate({ ...WORKSPACE_PARAMS, body: body as unknown as { location: string } })
    ).rejects.toThrow("Unsupported value in request body");
    expect(calls).toHaveLength(0);
  });

  test("a deeply nested body is refused instead of overflowing", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    await expect(
      client.workspacesCreateOrUpdate({
        ...WORKSPACE_PARAMS,
        body: nested as unknown as { location: string },
      })
    ).rejects.toThrow("Request body exceeds maximum depth");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a query value is percent-encoded, never a header break", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: TOKEN });
    await client.workspacesListBySubscription({ subscriptionId: "sub", skipToken: "a\r\nX-Injected: 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skiptoken")).toBe("a\r\nX-Injected: 1");
    expect(calls[0]?.url).not.toContain("\r");
    expect(calls[0]?.url).not.toContain("\n");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });

  test("an empty body is never sent and an empty response stays undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.workspacesDelete(WORKSPACE_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

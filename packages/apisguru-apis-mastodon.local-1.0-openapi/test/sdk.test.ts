import { describe, expect, test } from "bun:test";
import {
  MastodonApiError,
  MastodonClient,
  SDK_ENDPOINTS,
  buildQuery,
  withPath,
} from "../src/client";
import { MCP_TOOLS, createMastodonMcpTools, findMcpTool } from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

const jsonResponse = (payload: unknown, status = 200): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const makeHarness = (payload: unknown = { ok: true }, status = 200) => {
  const calls: RecordedCall[] = [];
  const mockFetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return jsonResponse(payload, status);
  };
  const client = new MastodonClient({
    baseUrl: "http://mastodon.local",
    accessToken: "test-token",
    fetch: mockFetch as unknown as typeof fetch,
  });
  return { calls, client };
};

describe("SDK client", () => {
  test("verifyCredentials issues an authenticated GET", async () => {
    const { calls, client } = makeHarness({ id: "1", username: "alice" });
    const account = await client.verifyCredentials();
    expect(account).toEqual({ id: "1", username: "alice" });
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://mastodon.local/api/v1/accounts/verify_credentials");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("path parameters are interpolated and URL encoded", async () => {
    const { calls, client } = makeHarness({ id: "abc" });
    await client.getAccount("abc def");
    expect(calls[0]?.url).toBe("http://mastodon.local/api/v1/accounts/abc%20def");
  });

  test("query parameters serialize scalars and repeated arrays", async () => {
    const { calls, client } = makeHarness([]);
    await client.getNotifications({
      limit: 20,
      exclude_types: ["follow", "favourite"],
      account_id: "42",
    });
    const url = calls[0]?.url ?? "";
    expect(url.startsWith("http://mastodon.local/api/v1/notifications?")).toBe(true);
    expect(url).toContain("limit=20");
    expect(url).toContain("exclude_types=follow");
    expect(url).toContain("exclude_types=favourite");
    expect(url).toContain("account_id=42");
  });

  test("createStatus sends a JSON body with the Idempotency-Key header", async () => {
    const { calls, client } = makeHarness({ id: "99" }, 200);
    await client.createStatus({ status: "hello" }, { "Idempotency-Key": "key-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://mastodon.local/api/v1/statuses");
    expect(calls[0]?.body).toBe(JSON.stringify({ status: "hello" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Idempotency-Key")).toBe("key-1");
  });

  test("non-2xx responses raise MastodonApiError with the error body", async () => {
    const { client } = makeHarness({ error: "Record not found" }, 404);
    await expect(client.getStatus("missing")).rejects.toBeInstanceOf(MastodonApiError);
    try {
      await client.getStatus("missing");
    } catch (error) {
      expect(error instanceof MastodonApiError).toBe(true);
      if (error instanceof MastodonApiError) {
        expect(error.status).toBe(404);
        expect(error.body.error).toBe("Record not found");
        expect(error.message).toBe("Record not found");
      }
    }
  });

  test("helpers build paths and query strings deterministically", () => {
    expect(withPath("/api/v1/timelines/tag/{hashtag}", { hashtag: "bun" })).toBe(
      "/api/v1/timelines/tag/bun"
    );
    expect(buildQuery(undefined)).toBe("");
    expect(buildQuery({ a: undefined, b: true, c: [1, 2] })).toBe("?b=true&c=1&c=2");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS covers 100% of SDK_ENDPOINTS", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) expect(mcpKeys.has(key)).toBe(true);
  });

  test("every MCP tool exposes a strict Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const statusTool = findMcpTool("getStatus");
    expect(statusTool).toBeDefined();
    expect(statusTool?.inputSchema.safeParse({ id: "1" }).success).toBe(true);
    expect(statusTool?.inputSchema.safeParse({}).success).toBe(false);
    expect(statusTool?.inputSchema.safeParse({ id: "1", extra: true }).success).toBe(false);
  });

  test("MCP tool handlers are wired to the SDK client", async () => {
    const { calls, client } = makeHarness({ id: "5", content: "<p>hi</p>" });
    const tools = createMastodonMcpTools(() => client);
    const tool = tools.find((entry) => entry.name === "getStatus");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ id: "5" });
    expect(result).toEqual({ id: "5", content: "<p>hi</p>" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://mastodon.local/api/v1/statuses/5");
  });

  test("MCP query parameters reach the SDK request", async () => {
    const { calls, client } = makeHarness([{ id: "tag-1" }]);
    const tools = createMastodonMcpTools(() => client);
    const tool = tools.find((entry) => entry.name === "getTrends");
    await tool?.handler({ query: { limit: 5 } });
    expect(calls[0]?.url).toBe("http://mastodon.local/api/v1/trends?limit=5");
  });

  test("MCP tool rejects malformed arguments before hitting the network", async () => {
    const { calls, client } = makeHarness({});
    const tools = createMastodonMcpTools(() => client);
    const tool = tools.find((entry) => entry.name === "searchV2");
    await expect(tool?.handler({ query: {} })).rejects.toThrow(/Invalid input for searchV2/);
    expect(calls.length).toBe(0);
  });
});

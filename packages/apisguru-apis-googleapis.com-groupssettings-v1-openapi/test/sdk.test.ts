import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const GROUP = { kind: "groupsSettings#groups", email: "team@example.com", name: "Team" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{groupUniqueId}",
      "PATCH /{groupUniqueId}",
      "PUT /{groupUniqueId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getGroup performs GET on the encoded group path", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getGroup({ groupUniqueId: "team@example.com" });
    expect(result).toEqual(GROUP);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://www.googleapis.com/groups/v1/groups/team%40example.com");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("getGroup forwards Google query parameters and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getGroup({
      groupUniqueId: "team@example.com",
      fields: "name,email",
      prettyPrint: true,
      quotaUser: "user-1",
      alt: "json",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("fields")).toBe("name,email");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("patchGroup sends a PATCH body with JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...GROUP, whoCanJoin: "ANYONE_CAN_JOIN" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/groups/" });
    const result = await client.patchGroup({
      groupUniqueId: "team@example.com",
      body: { whoCanJoin: "ANYONE_CAN_JOIN" },
    });
    expect(result.whoCanJoin).toBe("ANYONE_CAN_JOIN");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ whoCanJoin: "ANYONE_CAN_JOIN" });
    expect(calls[0]?.url).toBe("https://example.test/groups/team%40example.com");
  });

  test("updateGroup sends a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch });
    await client.updateGroup({ groupUniqueId: "team@example.com", body: { name: "Team" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Team" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGroup({ groupUniqueId: "team@example.com" })).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGroup({ groupUniqueId: "team@example.com" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGroup({ groupUniqueId: "team@example.com" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGroup({ groupUniqueId: "team@example.com" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getGroup({ groupUniqueId: "team@example.com" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/team%40example.com")).toThrow("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => json(GROUP));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(injected.getGroup({ groupUniqueId: "team@example.com" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /{groupUniqueId}", "PATCH /{groupUniqueId}", "PUT /{groupUniqueId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "groups_get");
    if (!tool) {
      throw new Error("groups_get tool missing");
    }
    const result = await tool.handler({ groupUniqueId: "team@example.com" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(GROUP);
    expect(calls[0]?.method).toBe("GET");
  });

  test("groups_patch validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("groups_patch", { groupUniqueId: "team@example.com" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("groups_patch", {
      groupUniqueId: "team@example.com",
      body: { name: "Team" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("groups_update rejects path traversal ids before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("groups_update", {
      groupUniqueId: "../admin",
      body: { name: "Team" },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GROUP)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("covers all 49 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(49);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(49);
    expect(keys).toContain("GET /tagmanager/v1/accounts");
    expect(keys).toContain(
      "POST /tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/publish"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("tagmanager."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("accountsList hits the accounts collection", async () => {
    const payload = { accounts: [{ accountId: "1", name: "Acme" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsList({ prettyPrint: true });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://tagmanager.googleapis.com");
    expect(url.pathname).toBe("/tagmanager/v1/accounts");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountId: "a b" }));
    const client = createClient({ fetch });
    const account = await client.accountsGet("a b");
    expect(account.accountId).toBe("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tagmanager/v1/accounts/a%20b");
  });

  test("tagsCreate posts a JSON body with a bearer token", async () => {
    const body = { name: "GA pageview", type: "ga" };
    const { fetch, calls } = mockFetch(() => json({ tagId: "7", ...body }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token", apiKey: "k-1" });
    const tag = await client.tagsCreate("1", "2", body);
    expect(tag.tagId).toBe("7");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tagmanager/v1/accounts/1/containers/2/tags");
    expect(url.searchParams.get("key")).toBe("k-1");
  });

  test("moveFoldersUpdate serializes repeated array query params as comma lists", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.moveFoldersUpdate("1", "2", "3", { name: "f" }, { tagId: ["10", "11"], triggerId: ["20"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/tagmanager/v1/accounts/1/containers/2/move_folders/3");
    expect(url.searchParams.get("tagId")).toBe("10,11");
    expect(url.searchParams.get("triggerId")).toBe("20");
    expect(url.searchParams.has("variableId")).toBe(false);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ containers: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.containersList("1")).resolves.toEqual({ containers: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.versionsList("1", "2").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.permissionsList("1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{oops", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.accountsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base URL protocols and missing path params", async () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/tagmanager/v1/accounts")).toThrow("Unsupported protocol");
    const empty = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(empty.accountsGet("")).rejects.toThrow("Missing required path parameter: accountId");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tagsList("1", "2", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(49);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(49);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ accounts: [{ accountId: "1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_list");
    if (!tool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"accounts\":[{\"accountId\":\"1\"}]}");
  });

  test("tags_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "nope" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("tags_get", { accountId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tags_get", { accountId: "1", containerId: "2", tagId: "3" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and all tools are listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(49);
  });
});

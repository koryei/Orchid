import { describe, expect, test } from "bun:test";
import { ApiError, FilesClient, SDK_ENDPOINTS, createClient, findEndpoint } from "../src/client";
import { MCP_TOOLS, callTool, createMcpServer, findTool } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (recorded: Recorded, call: number) => Response | Promise<Response>,
): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const recorded: Recorded = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return handler(recorded, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

describe("SDK endpoints", () => {
  test("SDK_ENDPOINTS covers every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(222);
    const seen = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      const key = `${endpoint.method} ${endpoint.path}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(findEndpoint("GetSite")?.path).toBe("/site");
    expect(findEndpoint("FileDownload")?.method).toBe("GET");
    expect(findEndpoint("Nope")).toBeUndefined();
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_site")?.method).toBe("GET");
  });
});

describe("FilesClient", () => {
  test("builds URLs with path params and nested query params", () => {
    const client = createClient({ baseUrl: "https://example.test/api/rest/v1" });
    const url = client.buildUrl(
      "/files/{path}",
      { path: "folder/report.txt" },
      { sort_by: { path: "asc" }, per_page: 10, tags: ["a", "b"], skip: undefined },
    );
    expect(url).toBe(
      "https://example.test/api/rest/v1/files/folder/report.txt?sort_by%5Bpath%5D=asc&per_page=10&tags=a&tags=b",
    );
  });

  test("blocks path traversal and missing path params", () => {
    const client = createClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/files/{path}", { path: "../../etc/passwd" })).toBe("https://example.test/files/etc/passwd");
    expect(() => client.buildUrl("/files/{path}", {})).toThrow("Missing required path parameter");
  });

  test("GET sends the API key header and parses JSON", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify([{ id: 1 }]), { status: 200 }));
    const client = new FilesClient({ baseUrl: "https://example.test", apiKey: "secret", fetch: mock.fetch });
    const result = await client.call<{ id: number }[]>("GetApiKeys");
    expect(result).toEqual([{ id: 1 }]);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toBe("https://example.test/api_keys");
    expect(mock.calls[0]?.headers.get("X-FilesAPI-Key")).toBe("secret");
  });

  test("POST serializes the body as JSON", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify({ id: 7 }), { status: 201 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await client.call("PostSiteTestWebhook", { body: { url: "https://hook.test" } });
    expect(result).toEqual({ id: 7 });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ url: "https://hook.test" });
  });

  test("PATCH with form encoding", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    await client.call("PatchUser", { body: { name: "Jane" }, contentType: "form" });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(mock.calls[0]?.body).toBe("name=Jane");
  });

  test("204 responses resolve to undefined", async () => {
    const mock = mockFetch(() => new Response(null, { status: 204 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await client.call("DeleteSessions");
    expect(result).toBeUndefined();
  });

  test("retries 429 using Retry-After then succeeds", async () => {
    const mock = mockFetch((_recorded, call) =>
      call === 1
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const client = new FilesClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const result = await client.call("GetSite");
    expect(result).toEqual({ ok: true });
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError with server message for 404", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify({ error: "Not Found" }), { status: 404 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    await expect(client.call("GetUsersId", { pathParams: { id: 9 } })).rejects.toThrow(ApiError);
    await expect(client.call("GetUsersId", { pathParams: { id: 9 } })).rejects.toThrow("Not Found");
  });

  test("rejects unknown operationIds", async () => {
    const client = createClient({ baseUrl: "https://example.test" });
    await expect(client.call("NoSuchOperation")).rejects.toThrow("Unknown operationId");
  });

  test("header injection is rejected", async () => {
    const mock = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    await expect(client.call("GetSite", { headers: { "X-Test": "a\r\nb" } })).rejects.toThrow("CRLF");
  });
});

describe("MCP tools", () => {
  test("handler executes the underlying SDK operation", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify({ id: 3, name: "Site" }), { status: 200 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await callTool(client, "get_site", {});
    expect(result).toEqual({ id: 3, name: "Site" });
    expect(mock.calls[0]?.url).toBe("https://example.test/site");
  });

  test("handler passes path params and query", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify([{ id: 1 }]), { status: 200 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("get_users_id", { pathParams: { id: 42 }, query: { per_page: 5 } });
    expect(result).toEqual([{ id: 1 }]);
    expect(mock.calls[0]?.url).toBe("https://example.test/users/42?per_page=5");
  });

  test("strict schema rejects unknown arguments", async () => {
    const client = createClient({ baseUrl: "https://example.test" });
    await expect(callTool(client, "get_site", { bogus: true })).rejects.toThrow();
  });

  test("unknown tool name is rejected", async () => {
    const client = createClient({ baseUrl: "https://example.test" });
    await expect(callTool(client, "does_not_exist", {})).rejects.toThrow("Unknown MCP tool");
  });

  test("POST tool forwards the body", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify({ id: 11 }), { status: 201 }));
    const client = new FilesClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await callTool(client, "post_bundles_id_share", { pathParams: { id: 1 }, body: { to: ["a@b.c"] } });
    expect(result).toEqual({ id: 11 });
    expect(mock.calls[0]?.url).toBe("https://example.test/bundles/1/share");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ to: ["a@b.c"] });
  });
});

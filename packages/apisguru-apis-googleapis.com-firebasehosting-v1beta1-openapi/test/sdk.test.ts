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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /v1beta1/{name}");
    expect(keys).toContain("DELETE /v1beta1/{name}");
    expect(keys).toContain("PATCH /v1beta1/{name}");
    expect(keys).toContain("PUT /v1beta1/{name}");
    expect(keys).toContain("POST /v1beta1/{parent}/versions:clone");
    expect(keys).toContain("POST /v1beta1/{parent}:populateFiles");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listSites encodes the parent path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ sites: [{ name: "projects/demo/sites/demo" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listSites({ parent: "projects/demo", pageSize: 5, pageToken: "next" });
    expect(result).toEqual({ sites: [{ name: "projects/demo/sites/demo" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://firebasehosting.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/demo/sites");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVersion keeps resource-name separators in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sites/demo/versions/1", status: "FINALIZED" }));
    const client = createClient({ fetch });
    const version = await client.getVersion({ name: "sites/demo/versions/1" });
    expect(version.status).toBe("FINALIZED");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/sites/demo/versions/1");
  });

  test("createChannel sends a JSON body and the channelId query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sites/demo/channels/preview" }));
    const client = new OrchidClient({ fetch });
    const channel = await client.createChannel({ parent: "sites/demo", channelId: "preview" }, { ttl: "604800s" });
    expect(channel.name).toBe("sites/demo/channels/preview");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/sites/demo/channels");
    expect(url.searchParams.get("channelId")).toBe("preview");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ttl: "604800s" });
  });

  test("deleteVersion forwards boolean flags as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteVersion({ name: "sites/demo/versions/1", allowMissing: true, validateOnly: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1beta1/sites/demo/versions/1");
    expect(url.searchParams.get("allowMissing")).toBe("true");
    expect(url.searchParams.get("validateOnly")).toBe("false");
    expect(url.searchParams.get("etag")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json({ sites: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSites({ parent: "projects/demo" })).resolves.toEqual({ sites: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries of 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVersions({ parent: "sites/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getVersion({ name: "sites/demo/versions/1" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listChannels({ parent: "sites/demo" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDomains({ parent: "sites/demo" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/sites")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(injected.listSites({ parent: "projects/demo" })).rejects.toThrow("CRLF");
  });

  test("throws when a path parameter is missing", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getVersion({ name: "" })).rejects.toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_sites handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ sites: [{ name: "projects/demo/sites/demo" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sites");
    if (!tool) {
      throw new Error("list_sites tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ sites: [{ name: "projects/demo/sites/demo" }] }));
    expect(calls).toHaveLength(1);
  });

  test("create_site handler forwards query parameters and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/sites/new" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_site");
    if (!tool) {
      throw new Error("create_site tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", siteId: "new", validateOnly: true });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/sites");
    expect(url.searchParams.get("siteId")).toBe("new");
    expect(url.searchParams.get("validateOnly")).toBe("true");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_version", { name: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);

    const failure = await server.callTool("get_version", { name: "sites/demo/versions/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
    expect(server.name).toBe("apisguru-apis-googleapis.com-firebasehosting-v1beta1-openapi");
  });
});

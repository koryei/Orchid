import { describe, expect, test } from "bun:test";
import { ApiError, NetworkSecurityClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (call: Recorded, index: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(recorded);
    return handler(recorded, calls.length);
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
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(37);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(37);
    expect(keys).toContain("POST /v1beta1/{parent}/addressGroups");
    expect(keys).toContain("GET /v1beta1/{name}/locations");
    expect(keys).toContain("POST /v1beta1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkSecurityClient", () => {
  test("listUrlLists sends a GET with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ urlLists: [{ name: "lists/a" }], nextPageToken: "next" }));
    const client = new NetworkSecurityClient({ fetch });
    const result = await client.listUrlLists("projects/p/locations/global", { pageSize: 5, pageToken: "tok" });
    expect(result.urlLists).toEqual([{ name: "lists/a" }]);
    expect(result.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://networksecurity.googleapis.com");
    expect(calls[0]?.url.pathname).toBe("/v1beta1/projects/p/locations/global/urlLists");
    expect(calls[0]?.url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAddressGroup posts a JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = createClient({ fetch, headers: { Authorization: "Bearer test-token" } });
    const operation = await client.createAddressGroup(
      "projects/p/locations/global",
      { capacity: 16, type: "IPV4", items: ["10.0.0.0/8"] },
      { addressGroupId: "group-a" }
    );
    expect(operation.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.url.searchParams.get("addressGroupId")).toBe("group-a");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ capacity: 16, type: "IPV4", items: ["10.0.0.0/8"] });
  });

  test("path parameters are encoded into the template and options.query is merged", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new NetworkSecurityClient({ fetch });
    await client.listLocations("projects/p", { filter: 'displayName="tokyo"' }, { query: { alt: "json", prettyPrint: true } });
    expect(calls[0]?.url.pathname).toBe("/v1beta1/projects/p/locations");
    expect(calls[0]?.url.searchParams.get("filter")).toBe('displayName="tokyo"');
    expect(calls[0]?.url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("cancelOperation posts to the custom method path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkSecurityClient({ fetch });
    const result = await client.cancelOperation("projects/p/locations/global/operations/op-9", {});
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/v1beta1/projects/p/locations/global/operations/op-9:cancel");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ urlLists: [] })
    );
    const client = new NetworkSecurityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUrlLists("projects/p/locations/global")).resolves.toEqual({ urlLists: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new NetworkSecurityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUrlList("projects/p/locations/global/urlLists/a").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and keeps the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404 } }, 404));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 3 });
    const error = await client.getUrlList("projects/p/locations/global/urlLists/missing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.message).toContain("HTTP 404");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    await expect(client.getUrlList("projects/p/locations/global/urlLists/a")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("propagates caller abort signals", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkSecurityClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listSecurityProfiles("organizations/o/locations/global", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new NetworkSecurityClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "projects/p" })).toThrow("Unsupported protocol");
    const https = new NetworkSecurityClient({ baseUrl: "https://networksecurity.googleapis.com" });
    expect(() => https.buildUrl("/v1beta1/{name}", { name: "projects/../secret" })).toThrow("Unsafe path parameter");
    expect(() => https.buildUrl("/v1beta1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new NetworkSecurityClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listUrlLists("projects/p/locations/global")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_url_lists handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ urlLists: [{ name: "lists/a" }] }));
    const tools = createMcpTools(new NetworkSecurityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_url_lists");
    if (!tool) {
      throw new Error("list_url_lists tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/global", pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"urlLists":[{"name":"lists/a"}]}');
    expect(calls[0]?.url.searchParams.get("pageSize")).toBe("2");
  });

  test("get_url_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "permission denied" }, 403));
    const server = createMcpServer(new NetworkSecurityClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_url_list", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_url_list", { name: "projects/p/locations/global/urlLists/a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("set_iam_policy posts the policy body to the custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [{ role: "roles/viewer" }] }));
    const server = createMcpServer(new NetworkSecurityClient({ fetch }));
    const result = await server.callTool("set_iam_policy", {
      resource: "projects/p/locations/global/serverTlsPolicies/a",
      body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/v1beta1/projects/p/locations/global/serverTlsPolicies/a:setIamPolicy");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new NetworkSecurityClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(37);
  });
});

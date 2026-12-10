import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(28);
    expect(new Set(keys).size).toBe(28);
    expect(keys).toContain("GET /v3/effectiveTags");
    expect(keys).toContain("POST /v3/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("cloudresourcemanager."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("foldersList hits /v3/folders with query params and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ folders: [{ name: "folders/1" }] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.foldersList({ parent: "organizations/123", pageSize: 5 });
    expect(result.folders).toEqual([{ name: "folders/1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudresourcemanager.googleapis.com");
    expect(url.pathname).toBe("/v3/folders");
    expect(url.searchParams.get("parent")).toBe("organizations/123");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("projectsCreate posts a JSON body to /v3/projects", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: false }));
    const client = createClient({ fetch });
    const operation = await client.projectsCreate({
      projectId: "tokyo-rain-123",
      displayName: "Tokyo Rain",
    });
    expect(operation.name).toBe("operations/abc");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/projects");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      projectId: "tokyo-rain-123",
      displayName: "Tokyo Rain",
    });
  });

  test("tagValuesGet expands the {name} path placeholder", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tagValues/456" }));
    const client = new OrchidClient({ fetch });
    await client.tagValuesGet({ name: "tagValues/456" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/tagValues/456");
  });

  test("path placeholders are expanded and bodies serialized for move", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.projectsMove(
      { name: "projects/415104041262" },
      { destinationParent: "folders/876" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/projects/415104041262:move");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ destinationParent: "folders/876" });
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.tagValuesGet({ name: undefined as unknown as string })
    ).rejects.toThrow("Missing path parameter: name");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ tagKeys: [{ name: "tagKeys/1" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagKeysList({})).resolves.toEqual({ tagKeys: [{ name: "tagKeys/1" }] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagValuesList({}).catch((err: unknown) => err);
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
    await expect(client.liensList({})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tagBindingsList({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tagKeysList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and path traversal segments", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/v3/tagKeys")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://cloudresourcemanager.googleapis.com" });
    expect(() => client.buildUrl("/v3/{name}", { name: "tagValues/../../admin" })).toThrow(
      "Invalid path segment"
    );
    expect(client.buildUrl("/v3/{name}", { name: "tagValues/a b" }).pathname).toBe(
      "/v3/tagValues/a%20b"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.tagKeysList({})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(28);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tagKeys_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ tagKeys: [{ name: "tagKeys/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tagKeys_list");
    if (!tool) {
      throw new Error("tagKeys_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"tagKeys":[{"name":"tagKeys/1"}]}');
  });

  test("tagValues_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tagValues_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tagValues_get", { name: "tagValues/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(28);
  });
});

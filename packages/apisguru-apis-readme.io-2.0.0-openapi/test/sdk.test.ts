import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ReadmeClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { changelog } from "./changelog_fixture";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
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
      body: init?.body,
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

const project = { name: "Orchid", subdomain: "orchid", baseUrl: "https://orchid.readme.io" };

const versionModel = { version: "v2.0", from: "v1.0", is_beta: false };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /");
    expect(keys).toContain("POST /api-specification");
    expect(keys).toContain("PUT /api-specification/{id}");
    expect(keys).toContain("POST /docs/search");
    expect(keys).toContain("PUT /version/{versionId}");
    expect(SDK_ENDPOINTS).toHaveLength(31);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ReadmeClient", () => {
  test("getProject hits the API root and sends basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json(project));
    const client = new ReadmeClient({ fetch, apiKey: "secret-key" });
    const result = await client.getProject();
    expect(result.name).toBe("Orchid");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dash.readme.io/api/v1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("secret-key:")}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("paginated endpoints forward page/perPage and the version header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "1" }]));
    const client = createClient({ fetch });
    await client.getChangelogs({ page: 2, perPage: 50 });
    await client.getApiSpecification({ page: 1, version: "v3.0" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/v1/changelogs");
    expect(first.searchParams.get("page")).toBe("2");
    expect(first.searchParams.get("perPage")).toBe("50");
    expect(calls[1]?.headers.get("x-readme-version")).toBe("v3.0");
  });

  test("createChangelog sends a JSON body and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc", ...changelog }, 201));
    const client = new ReadmeClient({ fetch });
    const created = await client.createChangelog(changelog);
    expect(created.id).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(changelog);
  });

  test("path parameters are encoded for docs, custom pages and versions", async () => {
    const { fetch, calls } = mockFetch(() => json(versionModel));
    const client = new ReadmeClient({ fetch });
    await client.getDoc("new-features", { version: "v2.0" });
    await client.getCustomPage("about-us");
    await client.getVersion("v2.0");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/docs/new-features",
      "/api/v1/custompages/about-us",
      "/api/v1/version/v2.0",
    ]);
    expect(calls[0]?.headers.get("x-readme-version")).toBe("v2.0");
  });

  test("delete endpoints resolve with no payload on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ReadmeClient({ fetch });
    await expect(client.deleteChangelog("old-news")).resolves.toBeUndefined();
    await expect(client.deleteSwagger("spec-1")).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /api/v1/changelogs/old-news",
      "DELETE /api/v1/swagger/spec-1",
    ]);
  });

  test("uploadApiSpecification posts multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "spec" }, 201));
    const client = new ReadmeClient({ fetch });
    await client.uploadApiSpecification("openapi: 3.0.0");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.has("spec")).toBe(true);
    }
    expect(calls[0]?.method).toBe("POST");
  });

  test("rejects path traversal, control characters and missing parameters", async () => {
    const client = new ReadmeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getDoc("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDoc("a/b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDoc("%2e%2e")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/docs/{slug}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols", () => {
    expect(() => new ReadmeClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    const client = new ReadmeClient({ baseUrl: "https://example.test/api/v1" });
    expect(client.buildUrl("/docs/x").toString()).toBe("https://example.test/api/v1/docs/x");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(project)
    );
    const client = new ReadmeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProject()).resolves.toEqual(project);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ReadmeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVersions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ReadmeClient({ fetch, maxRetries: 3 });
    await expect(client.getChangelog("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ReadmeClient({ fetch, maxRetries: 0 });
    await expect(client.getErrors()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ReadmeClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getErrors({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ReadmeClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getErrors()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_project handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(project));
    const tools = createMcpTools(new ReadmeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_project");
    if (!tool) {
      throw new Error("get_project tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(project));
  });

  test("update_doc validates input, strips the slug and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ReadmeClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("update_doc", { slug: "new-features" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("update_doc", {
      slug: "../secret",
      title: "Title",
      category: "cat-1",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("update_doc", {
      slug: "new-features",
      title: "Title",
      category: "cat-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/docs/new-features");
  });

  test("create_version forwards the version model as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(versionModel));
    const server = createMcpServer(new ReadmeClient({ fetch }));
    const result = await server.callTool("create_version", { version: "v2.0", from: "v1.0" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ version: "v2.0", from: "v1.0" });
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ReadmeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-readme.io-2.0.0-openapi");
  });
});

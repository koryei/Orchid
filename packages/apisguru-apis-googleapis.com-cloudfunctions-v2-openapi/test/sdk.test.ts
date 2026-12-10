import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudFunctionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const PARENT = "projects/demo/locations/us-central1";
const FUNCTION_NAME = `${PARENT}/functions/hello`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("DELETE /v2/{name}");
    expect(keys).toContain("GET /v2/{name}");
    expect(keys).toContain("PATCH /v2/{name}");
    expect(keys).toContain("GET /v2/{name}/locations");
    expect(keys).toContain("GET /v2/{name}/operations");
    expect(keys).toContain("POST /v2/{name}:abortFunctionUpgrade");
    expect(keys).toContain("POST /v2/{name}:commitFunctionUpgrade");
    expect(keys).toContain("POST /v2/{name}:generateDownloadUrl");
    expect(keys).toContain("POST /v2/{name}:redirectFunctionUpgradeTraffic");
    expect(keys).toContain("POST /v2/{name}:rollbackFunctionUpgradeTraffic");
    expect(keys).toContain("POST /v2/{name}:setupFunctionUpgradeConfig");
    expect(keys).toContain("GET /v2/{parent}/functions");
    expect(keys).toContain("POST /v2/{parent}/functions");
    expect(keys).toContain("POST /v2/{parent}/functions:generateUploadUrl");
    expect(keys).toContain("GET /v2/{parent}/runtimes");
    expect(keys).toContain("GET /v2/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v2/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v2/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("cloudfunctions."))).toBe(true);
  });
});

describe("CloudFunctionsClient", () => {
  test("listFunctions encodes the parent path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ functions: [{ name: FUNCTION_NAME }], nextPageToken: "n" }));
    const client = new CloudFunctionsClient({ fetch });
    const page = await client.listFunctions(PARENT, { pageSize: 10, filter: "state=ACTIVE" });
    expect(page.functions?.[0]?.name).toBe(FUNCTION_NAME);
    expect(page.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v2/projects/demo/locations/us-central1/functions");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createFunction sends a JSON body and the functionId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: false }));
    const client = createClient({ fetch, accessToken: "token-1" });
    const operation = await client.createFunction(PARENT, { name: FUNCTION_NAME }, { functionId: "hello" });
    expect(operation.name).toBe("operations/abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("functionId")).toBe("hello");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: FUNCTION_NAME });
  });

  test("deleteFunction uses DELETE on /v2/{name} and injects the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/del" }));
    const client = new CloudFunctionsClient({ fetch, apiKey: "client-key" });
    await client.deleteFunction(FUNCTION_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(`/v2/${FUNCTION_NAME}`);
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate" } }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new CloudFunctionsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 with jittered exponential backoff then surfaces ApiError", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new CloudFunctionsClient({ fetch, baseDelayMs: 1, maxRetries: 1, random: () => 0.5 });
    const error = await client.getOperation("operations/x").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new CloudFunctionsClient({ fetch, maxRetries: 3 });
    await expect(client.listRuntimes(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudFunctionsClient({ fetch, maxRetries: 0 });
    await expect(client.listRuntimes(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudFunctionsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getIamPolicy("projects/demo", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl blocks unsupported protocols, cross-origin bases and traversal", () => {
    const ftpClient = new CloudFunctionsClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/v2/projects")).toThrow("Unsupported protocol");
    const client = new CloudFunctionsClient();
    expect(() => client.buildUrl("/v2/../admin")).toThrow("Path traversal segment rejected");
    expect(client.buildUrl("/v2/projects", { pageSize: 2, pageToken: undefined }).search).toBe("?pageSize=2");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_functions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ functions: [{ name: FUNCTION_NAME }] }));
    const tools = createMcpTools(new CloudFunctionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_functions");
    if (!tool) {
      throw new Error("list_functions tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ functions: [{ name: FUNCTION_NAME }] }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("parent")).toBeNull();
    expect(url.pathname).toBe(`/v2/${PARENT}/functions`);
  });

  test("set_iam_policy forwards the policy body and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, etag: "abc" }));
    const server = createMcpServer(new CloudFunctionsClient({ fetch }));
    const ok = await server.callTool("set_iam_policy", {
      resource: FUNCTION_NAME,
      body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/${FUNCTION_NAME}:setIamPolicy`);
    expect(url.searchParams.get("resource")).toBeNull();
    const invalid = await server.callTool("set_iam_policy", { resource: "" });
    expect(invalid.isError).toBe(true);
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new CloudFunctionsClient({ fetch }));
    const failure = await server.callTool("generate_download_url", { name: FUNCTION_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new CloudFunctionsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
    expect(server.listTools().every((entry) => entry.description.length > 0)).toBe(true);
  });
});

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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const apiItem = { name: "petstore", title: "Pet Store", kind: "rest" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /apis");
    expect(keys).toContain("GET /environments");
    expect(keys).toContain("GET /workspaces/{workspaceName}/apis");
    expect(keys).toContain("GET /workspaces/{workspaceName}/apis/{apiName}");
    expect(keys).toContain("GET /workspaces/{workspaceName}/apis/{apiName}/deployments");
    expect(keys).toContain(
      "GET /workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}"
    );
    expect(keys).toContain("GET /workspaces/{workspaceName}/apis/{apiName}/versions");
    expect(keys).toContain("GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}");
    expect(keys).toContain(
      "GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions"
    );
    expect(keys).toContain(
      "GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}"
    );
    expect(keys).toContain(
      "POST /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}:exportSpecification"
    );
    expect(keys).toContain(
      "GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/operations/{operationId}"
    );
    expect(keys).toContain("GET /workspaces/{workspaceName}/environments");
    expect(keys).toContain("GET /workspaces/{workspaceName}/environments/{environmentName}");
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApisAcrossWorkspaces sends api-version and pagination, decodes the page", async () => {
    const payload = { value: [apiItem], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const page = await client.listApisAcrossWorkspaces({ top: 5, skip: 1, maxPageSize: 2 });
    expect(page).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis");
    expect(url.searchParams.get("api-version")).toBe("2024-02-01-preview");
    expect(url.searchParams.get("top")).toBe("5");
    expect(url.searchParams.get("skip")).toBe("1");
    expect(url.searchParams.get("maxpagesize")).toBe("2");
  });

  test("getApi expands and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(apiItem));
    const client = createClient({ fetch, apiVersion: "2099-01-01" });
    const api = await client.getApi("my workspace", "pet/store");
    expect(api.name).toBe("petstore");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/workspaces/my%20workspace/apis/pet%2Fstore");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("exportApiSpecification issues a POST and getExportSpecificationOperation polls it", async () => {
    const started = { id: "op-1", status: "Running" };
    const finished = { id: "op-1", status: "Succeeded", result: { value: "https://blob/x", format: "link" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? started : finished));
    const client = new OrchidClient({ fetch });

    const first = await client.exportApiSpecification("ws", "petstore", "v1", "openapi");
    expect(first.id).toBe("op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/workspaces/ws/apis/petstore/versions/v1/definitions/openapi:exportSpecification"
    );

    const second = await client.getExportSpecificationOperation("ws", "petstore", "v1", "openapi", "op-1");
    expect(second.status).toBe("Succeeded");
    expect(second.result?.value).toBe("https://blob/x");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/workspaces/ws/apis/petstore/versions/v1/definitions/openapi/operations/op-1"
    );
  });

  test("attaches a bearer token resolved from a provider, and omits it when absent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const authed = new OrchidClient({ fetch, accessToken: async () => "token-abc" });
    await authed.listEnvironments("ws");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    const anon = new OrchidClient({ fetch });
    await anon.listEnvironments("ws");
    expect(calls[1]?.headers.get("Authorization")).toBeNull();
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listEnvironmentsAcrossWorkspaces({ top: undefined, skip: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests", message: "slow" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApis("ws")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const body = { error: { code: "Unavailable", message: "down" } };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEnvironment("ws", "prod").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest", message: "bad" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getApi("ws", "missing")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listApisAcrossWorkspaces()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listApisAcrossWorkspaces({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/apis")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.listApisAcrossWorkspaces()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("apis_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(apiItem));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "apis_get");
    if (!tool) {
      throw new Error("apis_get tool missing");
    }
    const result = await tool.handler({ workspaceName: "ws", apiName: "petstore" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(apiItem);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/workspaces/ws/apis/petstore");
  });

  test("environments_list validates input and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("environments_list", { workspaceName: "ws", top: "many" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("environments_list", { workspaceName: "ws", top: 3, maxPageSize: 7 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("top")).toBe("3");
    expect(url.searchParams.get("maxpagesize")).toBe("7");
  });

  test("api_definitions_get_export_operation reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound", message: "gone" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("api_definitions_get_export_operation", {
      workspaceName: "ws",
      apiName: "petstore",
      versionName: "v1",
      definitionName: "openapi",
      operationId: "op-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

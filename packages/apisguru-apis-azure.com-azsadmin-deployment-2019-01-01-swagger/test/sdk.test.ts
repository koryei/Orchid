import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  DeploymentAdminClient,
  OPERATIONS_PATH,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const OPERATIONS: OperationList = {
  value: [
    {
      name: "Microsoft.Deployment.Admin/Operations/read",
      origin: "user,system",
      display: {
        provider: "Microsoft Deployment Provider",
        resource: "Operation",
        operation: "List Supported Operations",
        description: "Returns the list of supported operations.",
      },
    },
    {
      name: "Microsoft.Deployment.Admin/locations/productDeployments/bootstrap/action",
      origin: "user,system",
      display: {
        provider: "Microsoft Deployment Provider",
        resource: "Product Deployment",
        operation: "Execute Bootstrap Deployment Phase",
        description: "Executes 'bootstrap' deployment phase.",
      },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${OPERATIONS_PATH}`]);
    expect(OPERATIONS_PATH).toBe("/providers/Microsoft.Deployment.Admin/operations");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("DeploymentAdminClient", () => {
  test("operationsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new DeploymentAdminClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Deployment.Admin/operations");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("operationsList honours per-call and client api version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.operationsList({ apiVersion: "2019-02-02" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-02-02");
    await client.operationsList();
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new DeploymentAdminClient({ fetch, accessToken: "token-value" });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(OPERATIONS)
    );
    const client = new DeploymentAdminClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new DeploymentAdminClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new DeploymentAdminClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DeploymentAdminClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and unsafe path values", () => {
    const client = new DeploymentAdminClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/operations")).toThrow("Unsupported protocol");
    expect(() => new DeploymentAdminClient().buildPath("/locations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new DeploymentAdminClient().buildPath("/locations/{location}", { location: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      new DeploymentAdminClient().buildPath("/locations/{location}", { location: "a/b" })
    ).toThrow("Unsafe path parameter");
    expect(new DeploymentAdminClient().buildPath("/locations/{location}", { location: "local" })).toBe(
      "/locations/local"
    );
  });

  test("keeps protocol-relative paths on the configured origin (SSRF guard)", () => {
    const url = new DeploymentAdminClient().buildUrl("//evil.test/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toBe("//evil.test/operations");
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const injected = new DeploymentAdminClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DeploymentAdminClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out stalled requests through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new DeploymentAdminClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${OPERATIONS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new DeploymentAdminClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Deployment.Admin/operations"
    );
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new DeploymentAdminClient({ fetch }));
    const invalid = await server.callTool("operations_list", { apiVersion: 5 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const server = createMcpServer(new DeploymentAdminClient({ fetch }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.tools).toHaveLength(MCP_TOOLS.length);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("operations_list", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new DeploymentAdminClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

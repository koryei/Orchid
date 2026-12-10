import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DiagnosticSettingsCategoryResource,
  type DiagnosticSettingsCategoryResourceCollection,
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const RESOURCE_URI =
  "subscriptions/1a66ce04-b633-4a0b-b2bc-a912ec8986a6/resourcegroups/viruela1/providers/microsoft.logic/workflows/viruela6";

const CATEGORY: DiagnosticSettingsCategoryResource = {
  id: `/${RESOURCE_URI}/providers/microsoft.insights/diagnosticSettingsCategories/WorkflowRuntime`,
  name: "WorkflowRuntime",
  properties: { categoryType: "Logs" },
  type: "microsoft.insights/diagnosticSettingsCategories",
};

const CATEGORY_COLLECTION: DiagnosticSettingsCategoryResourceCollection = { value: [CATEGORY] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories",
      "GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("diagnosticSettingsCategoryList hits the categories path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(CATEGORY_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticSettingsCategoryList({ resourceUri: RESOURCE_URI });
    expect(result).toEqual(CATEGORY_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${RESOURCE_URI}/providers/microsoft.insights/diagnosticSettingsCategories`);
    expect(url.searchParams.get("api-version")).toBe("2017-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("diagnosticSettingsCategoryGet appends the encoded name segment", async () => {
    const { fetch, calls } = mockFetch(() => json(CATEGORY));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.diagnosticSettingsCategoryGet({
      resourceUri: `/${RESOURCE_URI}/`,
      name: "Workflow Runtime",
      apiVersion: "2017-05-01-preview",
    });
    expect(result).toEqual(CATEGORY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${RESOURCE_URI}/providers/microsoft.insights/diagnosticSettingsCategories/Workflow%20Runtime`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CATEGORY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.diagnosticSettingsCategoryGet({ resourceUri: RESOURCE_URI, name: "WorkflowRuntime" })
    ).resolves.toEqual(CATEGORY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.diagnosticSettingsCategoryList({ resourceUri: RESOURCE_URI }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.diagnosticSettingsCategoryList({ resourceUri: RESOURCE_URI })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.diagnosticSettingsCategoryList({ resourceUri: RESOURCE_URI })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing parameters, traversal attempts and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/microsoft.insights/diagnosticSettingsCategories")).toThrow(
      "Unsupported protocol"
    );
    const ok = new OrchidClient();
    expect(() =>
      ok.diagnosticSettingsCategoryList({ resourceUri: "../../etc/passwd" })
    ).toThrow("Invalid resourceUri");
    expect(() => ok.diagnosticSettingsCategoryList({ resourceUri: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      ok.diagnosticSettingsCategoryGet({ resourceUri: RESOURCE_URI, name: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(CATEGORY_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.diagnosticSettingsCategoryList({ resourceUri: RESOURCE_URI })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.diagnosticSettingsCategoryList({ resourceUri: RESOURCE_URI }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(2);
    expect(keys).toContain("GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories");
    expect(keys).toContain(
      "GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories/{name}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_settings_category_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CATEGORY_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_settings_category_list");
    if (!tool) {
      throw new Error("diagnostic_settings_category_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CATEGORY_COLLECTION));
  });

  test("diagnostic_settings_category_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("diagnostic_settings_category_get", { resourceUri: RESOURCE_URI });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("diagnostic_settings_category_get", {
      resourceUri: RESOURCE_URI,
      name: "WorkflowRuntime",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

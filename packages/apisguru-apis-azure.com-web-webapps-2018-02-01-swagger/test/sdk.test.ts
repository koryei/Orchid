import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationParams,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SUB = "sub-123";
const RG = "rg-abc";
const SITE = "my-app";

function siteParams(): OperationParams {
  return { path: { subscriptionId: SUB, resourceGroupName: RG, name: SITE } };
}

describe("endpoint manifest", () => {
  test("matches every (METHOD, path) of the OpenAPI document", async () => {
    const specPath = `${import.meta.dir}/../../../specs/valid/apisguru-apis-azure.com-web-webapps-2018-02-01-swagger.json`;
    const doc = (await Bun.file(specPath).json()) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [path, ops] of Object.entries(doc.paths)) {
      for (const method of methods) {
        if (ops[method]) expected.push(`${method.toUpperCase()} ${path}`);
      }
    }
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual).toEqual(expected);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("every operation id is callable through the operations map", () => {
    const client = new OrchidClient();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof client.operations[endpoint.operationId]).toBe("function");
    }
    expect(Object.keys(client.operations)).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("buildUrl injects api-version and query parameters", () => {
    const client = createClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Web/sites", {
      "subscriptionId": SUB,
      "$top": 5,
      "empty": "",
      "skipped": undefined,
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("skipped")).toBe(false);
  });

  test("GET resolves path parameters and sends JSON accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: SITE }] }));
    const client = new OrchidClient({ fetch, headers: { Authorization: "Bearer token" } });
    const result = await client.call<{ value: { name: string }[] }>("WebApps_Get", siteParams());
    expect(result.value[0]?.name).toBe(SITE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${SITE}`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.body).toBeNull();
  });

  test("POST serialises the request body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.call("WebApps_Restart", { ...siteParams(), body: { softRestart: true } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ softRestart: true }));
  });

  test("DELETE forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.call("WebApps_Delete", {
      ...siteParams(),
      query: { deleteMetrics: true, deleteEmptyServerFarm: false },
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.searchParams.get("deleteMetrics")).toBe("true");
    expect(calls[0]?.url.searchParams.get("deleteEmptyServerFarm")).toBe("false");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("WebApps_Get", { path: { subscriptionId: SUB } })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects path traversal and prototype pollution vectors", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("WebApps_Get", { path: { subscriptionId: SUB, resourceGroupName: RG, name: "../secrets" } })
    ).rejects.toThrow("Rejected unsafe path parameter");
    const hostile = JSON.parse('{"__proto__": "polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/sites", hostile)).toThrow("Rejected unsafe parameter name");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("WebApps_List", {
        path: { subscriptionId: SUB },
        headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      })
    ).rejects.toThrow("Rejected CRLF");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("WebApps_List", { path: { subscriptionId: SUB } })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("WebApps_List", { path: { subscriptionId: SUB } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("WebApps_List", { path: { subscriptionId: SUB } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("WebApps_List", { path: { subscriptionId: SUB } })).rejects.toThrow(
      "Malformed JSON response"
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
      client.call("WebApps_List", { path: { subscriptionId: SUB }, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sites")).toThrow("Unsupported protocol");
  });

  test("describe rejects unknown operation ids", () => {
    const client = new OrchidClient();
    expect(() => client.describe("WebApps_NotReal")).toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call using path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SITE }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "WebApps_Get");
    if (!tool) {
      throw new Error("WebApps_Get tool missing");
    }
    const result = await tool.handler({
      path: { subscriptionId: SUB, resourceGroupName: RG, name: SITE },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: SITE }));
    expect(calls[0]?.url.pathname.endsWith(`/sites/${SITE}`)).toBe(true);
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("web_apps_list", { path: { subscriptionId: SUB } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("handler rejects invalid input with a tool error", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("no tools created");
    }
    const result = await tool.handler({ extra: 1 });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { ENDPOINTS } from "../src/endpoints.generated";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SUB = "00000000-0000-0000-0000-000000000001";
const RG = "my-rg";
const APP = "my-app";
const SITE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, name: APP };

describe("SDK endpoint manifest", () => {
  test("mirrors every operation of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINTS.length);
    expect(SDK_ENDPOINTS).toHaveLength(349);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/"))).toBe(true);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("exposes list and get for the sites collection", () => {
    const client = createClient({ subscriptionId: SUB });
    expect(client.endpoint("WebApps_List").path).toBe("/subscriptions/{subscriptionId}/providers/Microsoft.Web/sites");
    expect(client.endpoint("WebApps_Get").method).toBe("GET");
    expect(client.endpoint("WebApps_CreateOrUpdate").method).toBe("PUT");
    expect(client.endpoint("WebApps_Delete").method).toBe("DELETE");
  });
});

describe("OrchidClient", () => {
  test("WebApps_List hits the subscription-scoped collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: APP }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.call<{ value: { name: string }[] }>("WebApps_List");
    expect(result.value[0]?.name).toBe(APP);
    expect(calls).toHaveLength(1);
    const url = calls[0]?.url as URL;
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/sites`);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("WebApps_Get substitutes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: APP, location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const site = await client.call<{ name: string }>("WebApps_Get", {
      path: { resourceGroupName: RG, name: APP },
    });
    expect(site.name).toBe(APP);
    const url = calls[0]?.url as URL;
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${APP}`
    );
  });

  test("WebApps_CreateOrUpdate sends a JSON body with the right method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: APP }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.call("WebApps_CreateOrUpdate", {
      path: { resourceGroupName: RG, name: APP },
      body: { location: "westus", kind: "app" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", kind: "app" });
  });

  test("WebApps_Delete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.call("WebApps_Delete", {
      path: { resourceGroupName: RG, name: APP },
      query: { deleteMetrics: true },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.searchParams.get("deleteMetrics")).toBe("true");
  });

  test("sends the bearer token from client options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "test-token" });
    await client.call("WebApps_List");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("WebApps_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("WebApps_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.call("WebApps_List")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.call("WebApps_List")).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies untouched", async () => {
    const { fetch } = mockFetch(() => new Response("raw-log", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.call("WebApps_GetWebSiteContainerLogs", { path: SITE_PARAMS })).resolves.toBe("raw-log");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.call("WebApps_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsafe protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Web/sites", { subscriptionId: SUB })
    ).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ subscriptionId: SUB });
    expect(() => httpsClient.buildUrl("/sites/{name}")).toThrow("Missing path parameter: name");
  });

  test("blocks path traversal and CRLF injection in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("/sites/{name}", { name: ".." })).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/sites/{name}", { name: "a\r\nHost: evil" })).toThrow(
      "Invalid control character"
    );
  });

  test("blocks CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "a\r\nX-Evil: 1" });
    await expect(client.call("WebApps_List")).rejects.toThrow("Invalid control character");
  });

  test("paginate follows nextLink across pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [1, 2], nextLink: "https://management.azure.com/next?page=2" })
        : json({ value: [3] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const collected: number[] = [];
    for await (const item of client.paginate<number>("WebApps_List")) {
      collected.push(item);
    }
    expect(collected).toEqual([1, 2, 3]);
    expect(calls).toHaveLength(2);
  });

  test("paginate rejects a cross-origin nextLink", async () => {
    const { fetch } = mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const iterate = async (): Promise<void> => {
      for await (const _item of client.paginate("WebApps_List")) {
        // draining the generator triggers the nextLink fetch
      }
    };
    await expect(iterate()).rejects.toThrow("Untrusted nextLink origin");
  });
});

describe("MCP server", () => {
  test("exposes exactly one tool per OpenAPI operation with strict schemas", () => {
    expect(MCP_TOOLS).toHaveLength(349);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(349);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("required path parameters are enforced by the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "WebApps_Get");
    if (!tool) {
      throw new Error("WebApps_Get tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    const ok = tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, name: APP });
    expect(ok.success).toBe(true);
  });

  test("tool handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: APP }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.operationId === "WebApps_List");
    if (!tool) {
      throw new Error("WebApps_List tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: APP }] });
    expect(calls).toHaveLength(1);
  });

  test("server reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("web_apps_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("HTTP 403");
  });

  test("invalid input is rejected before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("web_apps_get", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(349);
  });
});

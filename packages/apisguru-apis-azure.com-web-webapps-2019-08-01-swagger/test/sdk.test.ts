import { describe, expect, test } from "bun:test";
import { ENDPOINT_TABLE, ENDPOINTS } from "../src/endpoints";
import { OPERATION_META } from "../src/operations";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, listTools, pathParamNames, toolName } from "../src/mcp";
import { DEFAULT_API_VERSION, DEFAULT_BASE_URL, SDK_ENDPOINTS, WebAppsClient, WebAppsError } from "../src/client";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-rg";
const SITE = "my-site";

interface Captured {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockReply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

/** Deterministic fetch double recording every request and replaying queued replies. */
function mockFetch(replies: MockReply[]): { calls: Captured[]; fetch: typeof globalThis.fetch } {
  const calls: Captured[] = [];
  let index = 0;
  const impl = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const reply = replies[index] ?? replies[replies.length - 1] ?? {};
    index++;
    return Promise.resolve(
      new Response(reply.body ?? "", {
        status: reply.status ?? 200,
        headers: { "content-type": "application/json", ...(reply.headers ?? {}) },
      })
    );
  };
  return { calls, fetch: impl as typeof globalThis.fetch };
}

function clientWith(fetchImpl: typeof globalThis.fetch, extra: { maxRetries?: number; baseDelayMs?: number } = {}): WebAppsClient {
  return new WebAppsClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("manifest parity", () => {
  test("SDK_ENDPOINTS covers every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/sites")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/webjobs/{webJobName}"
      )
    ).toBe(true);
  });

  test("MCP tools mirror every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS_BY_NAME.size).toBe(MCP_TOOLS.length);
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("every operation has metadata", () => {
    for (const endpoint of ENDPOINTS) {
      const meta = OPERATION_META[endpoint.operationId];
      expect(meta).toBeDefined();
      if (meta) expect(meta.summary.length).toBeGreaterThan(0);
    }
  });

  test("pathParamNames and toolName helpers", () => {
    expect(pathParamNames("/a/{x}/b/{y}/c/{x}")).toEqual(["x", "y"]);
    expect(pathParamNames("/static")).toEqual([]);
    expect(toolName("WebApps_GetMSDeployStatus")).toBe("web_apps_get_ms_deploy_status");
    expect(toolName("WebApps_List")).toBe("web_apps_list");
  });

  test("listTools returns descriptors for all tools", () => {
    const descriptors = listTools();
    expect(descriptors.length).toBe(MCP_TOOLS.length);
    expect(descriptors[0]?.name).toBe(MCP_TOOLS[0]?.name ?? "");
  });
});

describe("WebAppsClient transport", () => {
  test("GET builds the URL, sends headers and parses JSON", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ value: [{ name: SITE }] }) }]);
    const client = clientWith(mock.fetch);
    const result = await client.request("WebApps_List", { pathParams: { subscriptionId: SUB } });

    expect(result).toEqual({ value: [{ name: SITE }] });
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/sites`);
    expect(call?.url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(call?.headers.get("authorization")).toBe("Bearer test-token");
  });

  test("query parameters, nested path parameters and undefined values", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = clientWith(mock.fetch);
    await client.request("WebApps_GetSlot", {
      pathParams: { subscriptionId: SUB, resourceGroupName: RG, name: SITE, slot: "staging" },
      query: { hostName: "example.test", skip: undefined },
    });
    const url = mock.calls[0]?.url;
    expect(url?.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${SITE}/slots/staging`);
    expect(url?.searchParams.get("hostName")).toBe("example.test");
    expect(url?.searchParams.has("skip")).toBe(false);
  });

  test("PATCH serialises the body as JSON with a content type", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ id: "site-id" }) }]);
    const client = clientWith(mock.fetch);
    const result = await client.updateSite({ subscriptionId: SUB, resourceGroupName: RG, name: SITE }, { httpsOnly: true });
    expect(result).toEqual({ id: "site-id" });
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ httpsOnly: true }));
  });

  test("boolean query flags are stringified", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const client = clientWith(mock.fetch);
    await client.request("WebApps_Restart", {
      pathParams: { subscriptionId: SUB, resourceGroupName: RG, name: SITE },
      query: { softRestart: true, synchronous: false },
    });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url.searchParams.get("softRestart")).toBe("true");
    expect(mock.calls[0]?.url.searchParams.get("synchronous")).toBe("false");
  });

  test("DELETE tolerates an empty response body", async () => {
    const mock = mockFetch([{ status: 204 }]);
    const client = clientWith(mock.fetch);
    const response = await client.send("WebApps_Delete", {
      pathParams: { subscriptionId: SUB, resourceGroupName: RG, name: SITE },
    });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries 503 then succeeds", async () => {
    const mock = mockFetch([{ status: 503, body: "busy" }, { body: JSON.stringify({ ok: true }) }]);
    const client = clientWith(mock.fetch, { maxRetries: 2 });
    const result = await client.request("WebApps_List", { pathParams: { subscriptionId: SUB } });
    expect(result).toEqual({ ok: true });
    expect(mock.calls.length).toBe(2);
  });

  test("honours Retry-After on 429", async () => {
    const mock = mockFetch([{ status: 429, headers: { "retry-after": "0" }, body: "{}" }, { body: JSON.stringify({ ok: 1 }) }]);
    const client = clientWith(mock.fetch, { maxRetries: 1 });
    const result = await client.request("WebApps_List", { pathParams: { subscriptionId: SUB } });
    expect(result).toEqual({ ok: 1 });
    expect(mock.calls.length).toBe(2);
  });

  test("throws WebAppsError with status and body on 404", async () => {
    const mock = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: "NotFound" } }) }]);
    const client = clientWith(mock.fetch);
    const failure = client.request("WebApps_Get", { pathParams: { subscriptionId: SUB, resourceGroupName: RG, name: SITE } });
    await expect(failure).rejects.toBeInstanceOf(WebAppsError);
    await expect(failure).rejects.toMatchObject({ status: 404, body: { error: { code: "NotFound" } } });
  });

  test("rejects unknown operations and missing path parameters", async () => {
    const mock = mockFetch([{}]);
    const client = clientWith(mock.fetch);
    await expect(client.request("Nope_Missing")).rejects.toBeInstanceOf(WebAppsError);
    await expect(client.request("WebApps_Get", { pathParams: { subscriptionId: SUB } })).rejects.toThrow(
      /Missing required path parameter/
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects traversal and header injection", async () => {
    const mock = mockFetch([{}]);
    const client = clientWith(mock.fetch);
    await expect(
      client.request("WebApps_Get", { pathParams: { subscriptionId: SUB, resourceGroupName: RG, name: "../../etc" } })
    ).rejects.toThrow(/Unsafe path parameter/);
    await expect(
      client.request("WebApps_List", { pathParams: { subscriptionId: SUB }, headers: { "x-evil": "a\r\nb" } })
    ).rejects.toThrow(/CR or LF/);
    expect(mock.calls.length).toBe(0);
  });

  test("getToken is awaited on each request and apiVersion can be overridden", async () => {
    const mock = mockFetch([{ body: "{}" }, { body: "{}" }]);
    let issued = 0;
    const client = new WebAppsClient({
      fetch: mock.fetch,
      maxRetries: 0,
      getToken: () => {
        issued++;
        return `tok-${issued}`;
      },
    });
    await client.request("WebApps_List", { pathParams: { subscriptionId: SUB } });
    await client.request("WebApps_List", { pathParams: { subscriptionId: SUB }, apiVersion: "2020-01-01" });
    expect(issued).toBe(2);
    expect(mock.calls[0]?.headers.get("authorization")).toBe("Bearer tok-1");
    expect(mock.calls[1]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("exposes defaults and the operation lookup", () => {
    const client = new WebAppsClient({ token: "t" });
    expect(client.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(client.apiVersion).toBe(DEFAULT_API_VERSION);
    expect(client.operation("WebApps_List")?.path).toBe("/subscriptions/{subscriptionId}/providers/Microsoft.Web/sites");
    expect(client.operation("does_not_exist")).toBeUndefined();
    expect(client.buildUrl("/x/{y}", { pathParams: { y: "z z" } })).toBe(
      `https://management.azure.com/x/z%20z?api-version=${DEFAULT_API_VERSION}`
    );
  });
});

describe("MCP tool handlers", () => {
  test("handler runs the underlying operation", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ value: [{ name: SITE }] }) }]);
    const client = clientWith(mock.fetch);
    const result = await callMcpTool("web_apps_list", { subscriptionId: SUB }, client);
    expect(result).toEqual({ value: [{ name: SITE }] });
    expect(mock.calls[0]?.url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/sites`);
  });

  test("handler forwards path, query and body arguments", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ id: "updated" }) }]);
    const client = clientWith(mock.fetch);
    const result = await callMcpTool(
      "web_apps_update",
      { subscriptionId: SUB, resourceGroupName: RG, name: SITE, body: { httpsOnly: true } },
      client
    );
    expect(result).toEqual({ id: "updated" });
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ httpsOnly: true }));
  });

  test("handler forwards query parameters", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ hostName: "example.test" }) }]);
    const client = clientWith(mock.fetch);
    const result = await callMcpTool(
      "web_apps_analyze_custom_hostname",
      { subscriptionId: SUB, resourceGroupName: RG, name: SITE, hostName: "example.test" },
      client
    );
    expect(result).toEqual({ hostName: "example.test" });
    expect(mock.calls[0]?.url.searchParams.get("hostName")).toBe("example.test");
  });

  test("handler rejects invalid arguments", async () => {
    const mock = mockFetch([{}]);
    const client = clientWith(mock.fetch);
    await expect(callMcpTool("web_apps_list", {}, client)).rejects.toThrow();
    await expect(callMcpTool("web_apps_list", { subscriptionId: SUB, extra: 1 }, client)).rejects.toThrow();
    await expect(callMcpTool("missing_tool", {}, client)).rejects.toThrow(/Unknown MCP tool/);
    expect(mock.calls.length).toBe(0);
  });

  test("every tool schema accepts a minimal valid argument set", () => {
    for (let i = 0; i < ENDPOINTS.length; i++) {
      const endpoint = ENDPOINTS[i];
      const tool = MCP_TOOLS[i];
      if (!endpoint || !tool) throw new Error("endpoint and tool lists must be aligned");
      const meta = OPERATION_META[endpoint.operationId];
      const args: Record<string, unknown> = {};
      for (const name of pathParamNames(endpoint.path)) args[name] = "value";
      if (meta?.body) args["body"] = { example: true };
      expect(tool.inputSchema.safeParse(args).success).toBe(true);
    }
  });
});

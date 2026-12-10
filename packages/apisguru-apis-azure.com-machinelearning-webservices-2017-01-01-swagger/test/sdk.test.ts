import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ASYNC_STATUS,
  KEYS,
  OPERATIONS,
  OPERATIONS_PATH,
  PAGINATED,
  REGION,
  RG,
  RG_BASE,
  RG_PARAMS,
  SKIP_TOKEN,
  SUB_BASE,
  SUB_ID,
  WEB_SERVICE,
  WS_NAME,
  WS_PARAMS,
  WS_PATH,
} from "./fixtures";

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
    calls.push({
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method+path and operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
    });
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "WebServices_ListBySubscriptionId",
      "WebServices_ListByResourceGroup",
      "WebServices_Remove",
      "WebServices_Get",
      "WebServices_Patch",
      "WebServices_CreateOrUpdate",
      "WebServices_CreateRegionalProperties",
      "WebServices_ListKeys",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("list operations forward the $skiptoken query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGINATED));
    const client = createClient({ fetch });
    const bySub = await client.webServicesListBySubscriptionId(SUB_ID, SKIP_TOKEN);
    const byRg = await client.webServicesListByResourceGroup(RG_PARAMS, SKIP_TOKEN);
    expect(bySub.nextLink).toBe("https://the.next/link");
    expect(byRg.value?.[0]?.name).toBe(WS_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_BASE, RG_BASE]);
    for (const call of calls) {
      expect(call.url.searchParams.get("$skiptoken")).toBe(SKIP_TOKEN);
    }
  });

  test("get passes the optional region query and interpolates the path", async () => {
    const { fetch, calls } = mockFetch(() => json(WEB_SERVICE));
    const client = new OrchidClient({ fetch });
    const result = await client.webServicesGet(WS_PARAMS, REGION);
    expect(result.properties.packageType).toBe("Graph");
    expect(calls[0]?.url.pathname).toBe(WS_PATH);
    expect(calls[0]?.url.searchParams.get("region")).toBe(REGION);
  });

  test("createOrUpdate uses PUT and patch uses PATCH with JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(WEB_SERVICE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.webServicesCreateOrUpdate(WS_PARAMS, WEB_SERVICE);
    expect(created.name).toBe(WS_NAME);
    await client.webServicesPatch(WS_PARAMS, { tags: { tag1: "value1" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(WEB_SERVICE);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("remove and createRegionalProperties target their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/CreateRegionalBlob") ? json(ASYNC_STATUS) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const removed = await client.webServicesRemove(WS_PARAMS);
    expect(removed).toBeUndefined();
    const status = await client.webServicesCreateRegionalProperties(WS_PARAMS, REGION);
    expect(status.provisioningState).toBe("Succeeded");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([WS_PATH, `${WS_PATH}/CreateRegionalBlob`]);
    expect(calls[1]?.url.searchParams.get("region")).toBe(REGION);
  });

  test("listKeys returns the access keys", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const keys = await client.webServicesListKeys(WS_PARAMS);
    expect(keys.primary).toBe("The Primary key");
    expect(keys.secondary).toBe("The Secondary key");
    expect(calls[0]?.url.pathname).toBe(`${WS_PATH}/listKeys`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(WEB_SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.webServicesGet(WS_PARAMS)).resolves.toEqual(WEB_SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.webServicesGet(WS_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/webServices", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(OPERATIONS_PATH).toString()).toContain(OPERATIONS_PATH);

    const { fetch } = mockFetch(() => json(OPERATIONS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("web_services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("web_services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      webServiceName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("web_services_get", WS_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and remove handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WEB_SERVICE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("web_services_create_or_update", {
      ...WS_PARAMS,
      body: { location: "West US", properties: { packageType: "Graph" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(WS_NAME);
    const deleted = await server.callTool("web_services_remove", WS_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("listKeys and regional blob tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/CreateRegionalBlob") ? json(ASYNC_STATUS) : json(KEYS)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const keys = await server.callTool("web_services_list_keys", WS_PARAMS);
    expect(keys.isError).toBeUndefined();
    expect(JSON.parse(keys.content[0]?.text ?? "{}").primary).toBe("The Primary key");
    const regional = await server.callTool("web_services_create_regional_properties", {
      ...WS_PARAMS,
      region: REGION,
    });
    expect(regional.isError).toBeUndefined();
    expect(JSON.parse(regional.content[0]?.text ?? "{}").provisioningState).toBe("Succeeded");
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_COLLECTION,
  API_CONTRACT,
  API_PARAMS,
  API_PATH,
  API_TEMPLATE,
  APIS_TEMPLATE,
  EXPORT_RESULT,
  OPERATION_COLLECTION,
  OPERATION_CONTRACT,
  OPERATION_PARAMS,
  OPERATION_PATH,
  OPERATION_TEMPLATE,
  OPERATIONS_TEMPLATE,
  POLICY_XML,
  PRODUCT_COLLECTION,
  SERVICE_PARAMS,
  SERVICE_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    const body = typeof init?.body === "string" ? init.body : null;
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

function text(body: string, status = 200, contentType = "application/vnd.ms-azure-apim.policy+xml"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

const EXPECTED_ENDPOINTS = [
  `GET ${APIS_TEMPLATE}`,
  `DELETE ${API_TEMPLATE}`,
  `GET ${API_TEMPLATE}`,
  `PATCH ${API_TEMPLATE}`,
  `PUT ${API_TEMPLATE}`,
  `GET ${OPERATIONS_TEMPLATE}`,
  `DELETE ${OPERATION_TEMPLATE}`,
  `GET ${OPERATION_TEMPLATE}`,
  `PATCH ${OPERATION_TEMPLATE}`,
  `PUT ${OPERATION_TEMPLATE}`,
  `DELETE ${OPERATION_TEMPLATE}/policy`,
  `GET ${OPERATION_TEMPLATE}/policy`,
  `PUT ${OPERATION_TEMPLATE}/policy`,
  `DELETE ${API_TEMPLATE}/policy`,
  `GET ${API_TEMPLATE}/policy`,
  `PUT ${API_TEMPLATE}/policy`,
  `GET ${API_TEMPLATE}/products`,
  `GET ${API_TEMPLATE}?export=true`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("apisListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(API_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apisListByService(SERVICE_PARAMS, { top: 10, skip: 5, filter: "name eq 'a'" });
    expect(result).toEqual(API_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${SERVICE_PATH}/apis`);
    expect(call?.url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("apisGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.apisGet({ ...API_PARAMS, apiId: "echo api" });
    expect(result).toEqual(API_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${API_PARAMS.subscriptionId}/resourceGroups/${API_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${API_PARAMS.serviceName}/apis/echo%20api`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("apisCreateOrUpdate PUTs the JSON body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.apisCreateOrUpdate(API_PARAMS, API_CONTRACT, "*");
    await client.apisCreateOrUpdate(API_PARAMS, API_CONTRACT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(API_CONTRACT);
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("apiOperationsListByApis and apiProductsListByApis hit their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/products") ? json(PRODUCT_COLLECTION) : json(OPERATION_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const operations = await client.apiOperationsListByApis(API_PARAMS);
    const products = await client.apiProductsListByApis(API_PARAMS, { top: 1 });
    expect(operations).toEqual(OPERATION_COLLECTION);
    expect(products).toEqual(PRODUCT_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${API_PATH}/operations`);
    expect(calls[1]?.url.pathname).toBe(`${API_PATH}/products`);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("1");
  });

  test("apiOperationsGet returns the operation contract", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_CONTRACT));
    const client = new OrchidClient({ fetch });
    const result = await client.apiOperationsGet(OPERATION_PARAMS);
    expect(result.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(OPERATION_PATH);
  });

  test("apiPolicyCreateOrUpdate sends the XML policy body with its content type", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.apiPolicyCreateOrUpdate(API_PARAMS, POLICY_XML, "*");
    expect(calls[0]?.url.pathname).toBe(`${API_PATH}/policy`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.ms-azure-apim.policy+xml");
    expect(calls[0]?.body).toBe(POLICY_XML);
  });

  test("apiPolicyGet returns the raw policy text", async () => {
    const { fetch } = mockFetch(() => text(POLICY_XML));
    const client = new OrchidClient({ fetch });
    await expect(client.apiPolicyGet(API_PARAMS)).resolves.toBe(POLICY_XML);
  });

  test("apiExportGet appends export=true to the API path", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.apiExportGet(API_PARAMS);
    expect(result.statusCode).toBe("OK");
    expect(calls[0]?.url.pathname).toBe(API_PATH);
    expect(calls[0]?.url.searchParams.get("export")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(API_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apisGet(API_PARAMS)).resolves.toEqual(API_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apisGet(API_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.apisDelete(API_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apisGet(API_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.apisDelete(API_PARAMS, "*")).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apisGet(API_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("apis_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(API_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "apis_list_by_service");
    if (!tool) {
      throw new Error("apis_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(API_COLLECTION));
  });

  test("apis_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("apis_get", { ...API_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("apis_get", API_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("api_operations_policy_create_or_update forwards the policy and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_operations_policy_create_or_update", {
      ...OPERATION_PARAMS,
      ifMatch: "*",
      policy: POLICY_XML,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${OPERATION_PATH}/policy`);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(POLICY_XML);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

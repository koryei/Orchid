import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_PARAMS,
  API_PATH,
  API_TAG_PARAMS,
  API_TEMPLATE,
  OPERATION_PARAMS,
  OPERATION_PATH,
  OPERATION_TAG_PARAMS,
  OPERATION_TEMPLATE,
  PRODUCT_PARAMS,
  PRODUCT_PATH,
  PRODUCT_TAG_PARAMS,
  PRODUCT_TEMPLATE,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SERVICE_TEMPLATE,
  TAG_COLLECTION,
  TAG_CONTRACT,
  TAG_CREATE_PARAMS,
  TAG_DESCRIPTION_COLLECTION,
  TAG_DESCRIPTION_CONTRACT,
  TAG_DESCRIPTION_CREATE_PARAMS,
  TAG_ID,
  TAG_PARAMS,
  TAG_PATH,
  TAG_RESOURCE_COLLECTION,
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

const SERVICE_TAGS = `${SERVICE_TEMPLATE}/tags`;
const TAG_TEMPLATE = `${SERVICE_TAGS}/{tagId}`;
const API_TAGS = `${API_TEMPLATE}/tags`;
const API_TAG_TEMPLATE = `${API_TAGS}/{tagId}`;
const API_TAG_DESCRIPTIONS = `${API_TEMPLATE}/tagDescriptions`;
const API_TAG_DESCRIPTION_TEMPLATE = `${API_TAG_DESCRIPTIONS}/{tagId}`;
const OPERATIONS_BY_TAGS = `${API_TEMPLATE}/operationsByTags`;
const OP_TAGS = `${OPERATION_TEMPLATE}/tags`;
const OP_TAG_TEMPLATE = `${OP_TAGS}/{tagId}`;
const PRODUCT_TAGS = `${PRODUCT_TEMPLATE}/tags`;
const PRODUCT_TAG_TEMPLATE = `${PRODUCT_TAGS}/{tagId}`;

const EXPECTED_ENDPOINTS = [
  `GET ${OP_TAGS}`,
  `DELETE ${OP_TAG_TEMPLATE}`,
  `GET ${OP_TAG_TEMPLATE}`,
  `HEAD ${OP_TAG_TEMPLATE}`,
  `PUT ${OP_TAG_TEMPLATE}`,
  `GET ${OPERATIONS_BY_TAGS}`,
  `GET ${API_TAG_DESCRIPTIONS}`,
  `DELETE ${API_TAG_DESCRIPTION_TEMPLATE}`,
  `GET ${API_TAG_DESCRIPTION_TEMPLATE}`,
  `HEAD ${API_TAG_DESCRIPTION_TEMPLATE}`,
  `PUT ${API_TAG_DESCRIPTION_TEMPLATE}`,
  `GET ${API_TAGS}`,
  `DELETE ${API_TAG_TEMPLATE}`,
  `GET ${API_TAG_TEMPLATE}`,
  `HEAD ${API_TAG_TEMPLATE}`,
  `PUT ${API_TAG_TEMPLATE}`,
  `GET ${PRODUCT_TAGS}`,
  `DELETE ${PRODUCT_TAG_TEMPLATE}`,
  `GET ${PRODUCT_TAG_TEMPLATE}`,
  `HEAD ${PRODUCT_TAG_TEMPLATE}`,
  `PUT ${PRODUCT_TAG_TEMPLATE}`,
  `GET ${SERVICE_TAGS}`,
  `DELETE ${TAG_TEMPLATE}`,
  `GET ${TAG_TEMPLATE}`,
  `HEAD ${TAG_TEMPLATE}`,
  `PATCH ${TAG_TEMPLATE}`,
  `PUT ${TAG_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });

  test("every manifest entry has a matching SDK method on the client", () => {
    const client = new OrchidClient();
    const methods = new Set(
      Object.getOwnPropertyNames(OrchidClient.prototype).filter(
        (name) => name !== "constructor" && name !== "buildUrl"
      )
    );
    for (const endpoint of SDK_ENDPOINTS) {
      const camel = endpoint.operationId
        .split("_")
        .map((part, index) =>
          index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part.charAt(0).toUpperCase() + part.slice(1)
        )
        .join("");
      expect(methods.has(camel)).toBe(true);
    }
    expect(typeof client.buildUrl).toBe("function");
  });
});

describe("OrchidClient", () => {
  test("tagListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.tagListByService(SERVICE_PARAMS, { top: 10, skip: 5, filter: "name eq 'a'" });
    expect(result).toEqual(TAG_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${SERVICE_PATH}/tags`);
    expect(call?.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("tagGet interpolates every path parameter and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.tagGet({ ...TAG_PARAMS, tagId: "my tag" });
    expect(result).toEqual(TAG_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SERVICE_PARAMS.subscriptionId}/resourceGroups/${SERVICE_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE_PARAMS.serviceName}/tags/my%20tag`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("tagCreateOrUpdate PUTs the JSON body and parses the tag contract", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.tagCreateOrUpdate(TAG_PARAMS, TAG_CREATE_PARAMS);
    expect(created).toEqual(TAG_CONTRACT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(TAG_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(TAG_CREATE_PARAMS);
  });

  test("tagUpdate PATCHes with If-Match and returns undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.tagUpdate(TAG_PARAMS, TAG_CREATE_PARAMS, "*")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify(TAG_CREATE_PARAMS));
  });

  test("tagDescriptionCreateOrUpdate PUTs to the nested description path", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_DESCRIPTION_CONTRACT));
    const client = new OrchidClient({ fetch });
    const result = await client.tagDescriptionCreateOrUpdate(
      API_TAG_PARAMS,
      TAG_DESCRIPTION_CREATE_PARAMS,
      "*"
    );
    expect(result).toEqual(TAG_DESCRIPTION_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${API_PATH}/tagDescriptions/${TAG_ID}`);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("tagDescriptionListByApi and operationListByTags hit their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operationsByTags") ? json(TAG_RESOURCE_COLLECTION) : json(TAG_DESCRIPTION_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const descriptions = await client.tagDescriptionListByApi(API_PARAMS);
    const operations = await client.operationListByTags(API_PARAMS, { top: 1 });
    expect(descriptions).toEqual(TAG_DESCRIPTION_COLLECTION);
    expect(operations).toEqual(TAG_RESOURCE_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${API_PATH}/tagDescriptions`);
    expect(calls[1]?.url.pathname).toBe(`${API_PATH}/operationsByTags`);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("1");
  });

  test("tagListByProduct and tagListByApi use their product and API scopes", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_COLLECTION));
    const client = new OrchidClient({ fetch });
    await client.tagListByProduct(PRODUCT_PARAMS);
    await client.tagListByApi(API_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/tags`);
    expect(calls[1]?.url.pathname).toBe(`${API_PATH}/tags`);
  });

  test("tagListByOperation and tagGetByOperation target the operation scope", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${TAG_ID}`) ? json(TAG_CONTRACT) : json(TAG_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.tagListByOperation(OPERATION_PARAMS);
    const single = await client.tagGetByOperation(OPERATION_TAG_PARAMS);
    expect(list).toEqual(TAG_COLLECTION);
    expect(single).toEqual(TAG_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${OPERATION_PATH}/tags`);
    expect(calls[1]?.url.pathname).toBe(`${OPERATION_PATH}/tags/${TAG_ID}`);
  });

  test("tagAssignToProduct sends If-Match only when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.tagAssignToProduct(PRODUCT_TAG_PARAMS, "*");
    await client.tagAssignToProduct(PRODUCT_TAG_PARAMS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("HEAD entity-state calls return undefined", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-value" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.tagGetEntityState(TAG_PARAMS)).resolves.toBeUndefined();
    await expect(client.tagGetEntityStateByApi(API_TAG_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls.map((call) => call.url.pathname)).toEqual([TAG_PATH, `${API_PATH}/tags/${TAG_ID}`]);
  });

  test("detach calls send If-Match and delete the assignment", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.tagDetachFromOperation(OPERATION_TAG_PARAMS, "*");
    await client.tagDetachFromApi(API_TAG_PARAMS, "*");
    await client.tagDetachFromProduct(PRODUCT_TAG_PARAMS, "*");
    await client.tagDescriptionDelete(API_TAG_PARAMS, "*");
    expect(calls.every((call) => call.method === "DELETE")).toBe(true);
    expect(calls.every((call) => call.headers.get("If-Match") === "*")).toBe(true);
    expect(calls[0]?.url.pathname).toBe(`${OPERATION_PATH}/tags/${TAG_ID}`);
    expect(calls[3]?.url.pathname).toBe(`${API_PATH}/tagDescriptions/${TAG_ID}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(TAG_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagGet(TAG_PARAMS)).resolves.toEqual(TAG_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagGet(TAG_PARAMS).catch((err: unknown) => err);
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
    await expect(client.tagDelete(TAG_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS)).rejects.toThrow("Malformed JSON response");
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
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tagGet(TAG_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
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

  test("tag_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TAG_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_list_by_service");
    if (!tool) {
      throw new Error("tag_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TAG_COLLECTION));
  });

  test("tag_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_get", { ...TAG_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_get", TAG_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("tag_create_or_update forwards the body and returns the tag contract", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_create_or_update", { ...TAG_PARAMS, body: TAG_CREATE_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(TAG_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(TAG_CREATE_PARAMS);
    expect(result.content[0]?.text).toBe(JSON.stringify(TAG_CONTRACT));
  });

  test("tag_description_delete forwards ifMatch and hits the API description path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_description_delete", { ...API_TAG_PARAMS, ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${API_PATH}/tagDescriptions/${TAG_ID}`);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

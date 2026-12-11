import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_COLLECTION,
  API_CONTRACT,
  API_DIAGNOSTICS_TEMPLATE,
  API_DIAGNOSTIC_LOGGERS_TEMPLATE,
  API_DIAGNOSTIC_LOGGER_TEMPLATE,
  API_DIAGNOSTIC_TEMPLATE,
  API_EXPORT_TEMPLATE,
  API_ISSUES_TEMPLATE,
  API_ISSUE_ATTACHMENTS_TEMPLATE,
  API_ISSUE_ATTACHMENT_TEMPLATE,
  API_ISSUE_COMMENTS_TEMPLATE,
  API_ISSUE_COMMENT_TEMPLATE,
  API_ISSUE_TEMPLATE,
  API_PARAMS,
  API_PATH,
  API_POLICIES_TEMPLATE,
  API_POLICY_TEMPLATE,
  API_PRODUCTS_TEMPLATE,
  API_RELEASES_TEMPLATE,
  API_RELEASE_TEMPLATE,
  API_REVISIONS_TEMPLATE,
  API_SCHEMAS_TEMPLATE,
  API_SCHEMA_TEMPLATE,
  API_TEMPLATE,
  APIS_BY_TAGS_TEMPLATE,
  APIS_TEMPLATE,
  ATTACHMENT_COLLECTION,
  ATTACHMENT_PARAMS,
  ATTACHMENT_PATH,
  COMMENT_COLLECTION,
  COMMENT_PARAMS,
  COMMENT_PATH,
  DIAGNOSTIC_COLLECTION,
  DIAGNOSTIC_PARAMS,
  DIAGNOSTIC_PATH,
  EXPORT_RESULT,
  ISSUE_COLLECTION,
  ISSUE_PARAMS,
  ISSUE_PATH,
  LOGGER_COLLECTION,
  LOGGER_CONTRACT,
  LOGGER_PARAMS,
  LOGGER_PATH,
  OPERATION_COLLECTION,
  OPERATION_PARAMS,
  OPERATION_PATH,
  OPERATION_POLICIES_TEMPLATE,
  OPERATION_POLICY_TEMPLATE,
  OPERATION_TEMPLATE,
  OPERATIONS_TEMPLATE,
  POLICY_COLLECTION,
  POLICY_XML,
  PRODUCT_COLLECTION,
  RELEASE_COLLECTION,
  RELEASE_PARAMS,
  RELEASE_PATH,
  REVISION_COLLECTION,
  SCHEMA_COLLECTION,
  SCHEMA_PARAMS,
  SCHEMA_PATH,
  SERVICE_PARAMS,
  SERVICE_PATH,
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

function policyText(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/vnd.ms-azure-apim.policy+xml" },
  });
}

const EXPECTED_ENDPOINTS = [
  `GET ${APIS_TEMPLATE}`,
  `DELETE ${API_TEMPLATE}`,
  `GET ${API_TEMPLATE}`,
  `HEAD ${API_TEMPLATE}`,
  `PATCH ${API_TEMPLATE}`,
  `PUT ${API_TEMPLATE}`,
  `GET ${API_DIAGNOSTICS_TEMPLATE}`,
  `DELETE ${API_DIAGNOSTIC_TEMPLATE}`,
  `GET ${API_DIAGNOSTIC_TEMPLATE}`,
  `HEAD ${API_DIAGNOSTIC_TEMPLATE}`,
  `PATCH ${API_DIAGNOSTIC_TEMPLATE}`,
  `PUT ${API_DIAGNOSTIC_TEMPLATE}`,
  `GET ${API_DIAGNOSTIC_LOGGERS_TEMPLATE}`,
  `DELETE ${API_DIAGNOSTIC_LOGGER_TEMPLATE}`,
  `HEAD ${API_DIAGNOSTIC_LOGGER_TEMPLATE}`,
  `PUT ${API_DIAGNOSTIC_LOGGER_TEMPLATE}`,
  `GET ${API_ISSUES_TEMPLATE}`,
  `DELETE ${API_ISSUE_TEMPLATE}`,
  `GET ${API_ISSUE_TEMPLATE}`,
  `HEAD ${API_ISSUE_TEMPLATE}`,
  `PUT ${API_ISSUE_TEMPLATE}`,
  `GET ${API_ISSUE_ATTACHMENTS_TEMPLATE}`,
  `DELETE ${API_ISSUE_ATTACHMENT_TEMPLATE}`,
  `GET ${API_ISSUE_ATTACHMENT_TEMPLATE}`,
  `HEAD ${API_ISSUE_ATTACHMENT_TEMPLATE}`,
  `PUT ${API_ISSUE_ATTACHMENT_TEMPLATE}`,
  `GET ${API_ISSUE_COMMENTS_TEMPLATE}`,
  `DELETE ${API_ISSUE_COMMENT_TEMPLATE}`,
  `GET ${API_ISSUE_COMMENT_TEMPLATE}`,
  `HEAD ${API_ISSUE_COMMENT_TEMPLATE}`,
  `PUT ${API_ISSUE_COMMENT_TEMPLATE}`,
  `GET ${OPERATIONS_TEMPLATE}`,
  `DELETE ${OPERATION_TEMPLATE}`,
  `GET ${OPERATION_TEMPLATE}`,
  `HEAD ${OPERATION_TEMPLATE}`,
  `PATCH ${OPERATION_TEMPLATE}`,
  `PUT ${OPERATION_TEMPLATE}`,
  `GET ${OPERATION_POLICIES_TEMPLATE}`,
  `DELETE ${OPERATION_POLICY_TEMPLATE}`,
  `GET ${OPERATION_POLICY_TEMPLATE}`,
  `HEAD ${OPERATION_POLICY_TEMPLATE}`,
  `PUT ${OPERATION_POLICY_TEMPLATE}`,
  `GET ${API_POLICIES_TEMPLATE}`,
  `DELETE ${API_POLICY_TEMPLATE}`,
  `GET ${API_POLICY_TEMPLATE}`,
  `HEAD ${API_POLICY_TEMPLATE}`,
  `PUT ${API_POLICY_TEMPLATE}`,
  `GET ${API_PRODUCTS_TEMPLATE}`,
  `GET ${API_RELEASES_TEMPLATE}`,
  `DELETE ${API_RELEASE_TEMPLATE}`,
  `GET ${API_RELEASE_TEMPLATE}`,
  `PATCH ${API_RELEASE_TEMPLATE}`,
  `PUT ${API_RELEASE_TEMPLATE}`,
  `GET ${API_REVISIONS_TEMPLATE}`,
  `GET ${API_SCHEMAS_TEMPLATE}`,
  `DELETE ${API_SCHEMA_TEMPLATE}`,
  `GET ${API_SCHEMA_TEMPLATE}`,
  `HEAD ${API_SCHEMA_TEMPLATE}`,
  `PUT ${API_SCHEMA_TEMPLATE}`,
  `GET ${APIS_BY_TAGS_TEMPLATE}`,
  `GET ${API_EXPORT_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS).toHaveLength(61);
  });
});

describe("OrchidClient", () => {
  test("apiListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(API_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiListByService(SERVICE_PARAMS, { top: 10, skip: 5, filter: "name eq 'a'" });
    expect(result).toEqual(API_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${SERVICE_PATH}/apis`);
    expect(call?.url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("apiGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.apiGet({ ...API_PARAMS, apiId: "echo api" });
    expect(result).toEqual(API_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${API_PARAMS.subscriptionId}/resourceGroups/${API_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${API_PARAMS.serviceName}/apis/echo%20api`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("apiCreateOrUpdate PUTs the JSON body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    await client.apiCreateOrUpdate(API_PARAMS, { properties: { path: "echo" } }, "*");
    await client.apiCreateOrUpdate(API_PARAMS, { properties: { path: "echo" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { path: "echo" } });
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("nested list operations hit their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/products") ? json(PRODUCT_COLLECTION) : json(OPERATION_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const operations = await client.apiOperationListByApi(API_PARAMS);
    const products = await client.apiProductListByApis(API_PARAMS, { top: 1 });
    expect(operations).toEqual(OPERATION_COLLECTION);
    expect(products).toEqual(PRODUCT_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${API_PATH}/operations`);
    expect(calls[1]?.url.pathname).toBe(`${API_PATH}/products`);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("1");
  });

  test("apiOperationGet returns the operation contract", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_COLLECTION.value?.[0]));
    const client = new OrchidClient({ fetch });
    const result = await client.apiOperationGet(OPERATION_PARAMS);
    expect(result.properties?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(OPERATION_PATH);
  });

  test("HEAD operations return the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc123"' } }));
    const client = new OrchidClient({ fetch });
    await expect(client.apiGetEntityTag(API_PARAMS)).resolves.toEqual({ etag: '"abc123"' });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(API_PATH);
  });

  test("diagnostic, logger, issue, attachment and comment routes resolve their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/loggers")) return json(LOGGER_COLLECTION);
      if (url.pathname.endsWith("/attachments")) return json(ATTACHMENT_COLLECTION);
      if (url.pathname.endsWith("/comments")) return json(COMMENT_COLLECTION);
      if (url.pathname.endsWith("/issues")) return json(ISSUE_COLLECTION);
      return json(DIAGNOSTIC_COLLECTION);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.apiDiagnosticListByService(API_PARAMS)).toEqual(DIAGNOSTIC_COLLECTION);
    expect(await client.apiDiagnosticLoggerListByService(DIAGNOSTIC_PARAMS)).toEqual(LOGGER_COLLECTION);
    expect(await client.apiIssuesListByService(API_PARAMS)).toEqual(ISSUE_COLLECTION);
    expect(await client.apiIssueAttachmentsListByService(ISSUE_PARAMS)).toEqual(ATTACHMENT_COLLECTION);
    expect(await client.apiIssueCommentsListByService(ISSUE_PARAMS)).toEqual(COMMENT_COLLECTION);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${API_PATH}/diagnostics`,
      `${DIAGNOSTIC_PATH}/loggers`,
      `${API_PATH}/issues`,
      `${ISSUE_PATH}/attachments`,
      `${ISSUE_PATH}/comments`,
    ]);
  });

  test("release, revision and schema routes resolve their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/releases")) return json(RELEASE_COLLECTION);
      if (url.pathname.endsWith("/revisions")) return json(REVISION_COLLECTION);
      if (url.pathname.endsWith("/schemas")) return json(SCHEMA_COLLECTION);
      return json(RELEASE_COLLECTION.value?.[0]);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.apiReleaseList(API_PARAMS)).toEqual(RELEASE_COLLECTION);
    expect(await client.apiRevisionsList(API_PARAMS)).toEqual(REVISION_COLLECTION);
    expect(await client.apiSchemaListByApi(API_PARAMS)).toEqual(SCHEMA_COLLECTION);
    expect(await client.apiReleaseGet(RELEASE_PARAMS)).toEqual(RELEASE_COLLECTION.value?.[0] ?? {});
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${API_PATH}/releases`,
      `${API_PATH}/revisions`,
      `${API_PATH}/schemas`,
      RELEASE_PATH,
    ]);
  });

  test("apiListByTags hits the apisByTags collection", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_RESOURCE_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.apiListByTags(SERVICE_PARAMS, { filter: "name eq 'echo'" });
    expect(result).toEqual(TAG_RESOURCE_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/apisByTags`);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'echo'");
  });

  test("policy create sends the XML policy body with its content type", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_COLLECTION.value?.[0], 201));
    const client = new OrchidClient({ fetch });
    await client.apiPolicyCreateOrUpdate({ ...API_PARAMS, policyId: "policy" }, POLICY_XML, "*");
    expect(calls[0]?.url.pathname).toBe(`${API_PATH}/policies/policy`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.ms-azure-apim.policy+xml");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(POLICY_XML);
  });

  test("policy get returns the raw policy text and policy list returns the collection", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/policies") ? json(POLICY_COLLECTION) : policyText(POLICY_XML)
    );
    const client = new OrchidClient({ fetch });
    await expect(client.apiOperationPolicyGet({ ...OPERATION_PARAMS, policyId: "policy" })).resolves.toBe(
      POLICY_XML
    );
    await expect(client.apiPolicyListByApi(API_PARAMS)).resolves.toEqual(POLICY_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${OPERATION_PATH}/policies/policy`);
  });

  test("apiExportGet sends export=true and the Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.apiExportGet(API_PARAMS, "application/vnd.swagger.link+json");
    expect(result.link).toBe(EXPORT_RESULT.link);
    expect(calls[0]?.url.pathname).toBe(API_PATH);
    expect(calls[0]?.url.searchParams.get("export")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.swagger.link+json");
  });

  test("delete operations return undefined for 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.apiDelete(API_PARAMS, "*")).resolves.toBeUndefined();
    await expect(client.apiDiagnosticLoggerDelete(LOGGER_PARAMS)).resolves.toBeUndefined();
    await expect(client.apiIssueAttachmentDelete(ATTACHMENT_PARAMS, "*")).resolves.toBeUndefined();
    await expect(client.apiIssueCommentDelete(COMMENT_PARAMS, "*")).resolves.toBeUndefined();
    await expect(client.apiSchemaDelete(SCHEMA_PARAMS, "*")).resolves.toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      API_PATH,
      LOGGER_PATH,
      ATTACHMENT_PATH,
      COMMENT_PATH,
      SCHEMA_PATH,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(API_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiGet(API_PARAMS)).resolves.toEqual(API_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiGet(API_PARAMS).catch((err: unknown) => err);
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
    await expect(client.apiDelete(API_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apiGet(API_PARAMS)).rejects.toThrow();
  });

  test("blocks path traversal and rejects unsafe base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(API_CONTRACT));
    const client = new OrchidClient({ fetch });
    await expect(client.apiDelete(API_PARAMS, "*\r\nX-Injected: 1")).rejects.toThrow("Invalid CRLF");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiGet(API_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual([...EXPECTED_ENDPOINTS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("api_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(API_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_list_by_service");
    if (!tool) {
      throw new Error("api_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(API_COLLECTION));
  });

  test("api_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_get", { ...API_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_get", API_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("api_operation_policy_create_or_update forwards the policy and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_COLLECTION.value?.[0]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_operation_policy_create_or_update", {
      ...OPERATION_PARAMS,
      policyId: "policy",
      ifMatch: "*",
      policy: POLICY_XML,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${OPERATION_PATH}/policies/policy`);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(POLICY_XML);
  });

  test("api_diagnostic_logger_create_or_update calls the logger route", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER_CONTRACT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_diagnostic_logger_create_or_update", LOGGER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(LOGGER_PATH);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

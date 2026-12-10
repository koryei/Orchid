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
  CREATE_PARAMETERS,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SUBSCRIPTIONS_PATH,
  SUBSCRIPTIONS_TEMPLATE,
  SUBSCRIPTION_COLLECTION,
  SUBSCRIPTION_CONTRACT,
  SUBSCRIPTION_PARAMS,
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_TEMPLATE,
  UPDATE_PARAMETERS,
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

const EXPECTED_ENDPOINTS = [
  `GET ${SUBSCRIPTIONS_TEMPLATE}`,
  `DELETE ${SUBSCRIPTION_TEMPLATE}`,
  `GET ${SUBSCRIPTION_TEMPLATE}`,
  `PATCH ${SUBSCRIPTION_TEMPLATE}`,
  `PUT ${SUBSCRIPTION_TEMPLATE}`,
  `POST ${SUBSCRIPTION_TEMPLATE}/regeneratePrimaryKey`,
  `POST ${SUBSCRIPTION_TEMPLATE}/regenerateSecondaryKey`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("subscriptionsList sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.subscriptionsList(SERVICE_PARAMS, {
      top: 10,
      skip: 5,
      filter: "name eq 'a'",
    });
    expect(result).toEqual(SUBSCRIPTION_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(SUBSCRIPTIONS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("subscriptionsGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.subscriptionsGet({ ...SUBSCRIPTION_PARAMS, sid: "orchid sub" });
    expect(result).toEqual(SUBSCRIPTION_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_PARAMS.subscriptionId}/resourceGroups/${SUBSCRIPTION_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SUBSCRIPTION_PARAMS.serviceName}/subscriptions/orchid%20sub`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("subscriptionsCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.subscriptionsCreateOrUpdate(SUBSCRIPTION_PARAMS, CREATE_PARAMETERS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_PARAMETERS);
  });

  test("subscriptionsUpdate PATCHes with an If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.subscriptionsUpdate(SUBSCRIPTION_PARAMS, UPDATE_PARAMETERS, "*");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPDATE_PARAMETERS);
  });

  test("subscriptionsDelete sends If-Match and resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.subscriptionsDelete(SUBSCRIPTION_PARAMS, "etag-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("regenerate key operations POST to their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.subscriptionsRegeneratePrimaryKey(SUBSCRIPTION_PARAMS);
    await client.subscriptionsRegenerateSecondaryKey(SUBSCRIPTION_PARAMS);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${SUBSCRIPTION_PATH}/regeneratePrimaryKey`);
    expect(calls[1]?.url.pathname).toBe(`${SUBSCRIPTION_PATH}/regenerateSecondaryKey`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SUBSCRIPTION_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.subscriptionsGet(SUBSCRIPTION_PARAMS)).resolves.toEqual(SUBSCRIPTION_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionsGet(SUBSCRIPTION_PARAMS).catch((err: unknown) => err);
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
    await expect(client.subscriptionsDelete(SUBSCRIPTION_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionsGet(SUBSCRIPTION_PARAMS)).rejects.toThrow("Malformed JSON response");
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
    await expect(client.subscriptionsGet(SUBSCRIPTION_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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

  test("subscriptions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SUBSCRIPTION_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_list");
    if (!tool) {
      throw new Error("subscriptions_list tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SUBSCRIPTION_COLLECTION));
  });

  test("subscriptions_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_get", {
      ...SUBSCRIPTION_PARAMS,
      serviceName: "1invalid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_get", SUBSCRIPTION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("subscriptions_regenerate_primary_key POSTs the nested path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscriptions_regenerate_primary_key", SUBSCRIPTION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${SUBSCRIPTION_PATH}/regeneratePrimaryKey`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("service path", () => {
  test("service path matches the OpenAPI template expansion", () => {
    expect(SERVICE_PATH).toBe(
      `/subscriptions/${SERVICE_PARAMS.subscriptionId}/resourceGroups/${SERVICE_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE_PARAMS.serviceName}`
    );
  });
});

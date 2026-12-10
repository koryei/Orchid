import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyFragmentCollection,
  type PolicyFragmentContract,
  type ResourceCollection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SERVICE_PARAMS = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
} as const;

const FRAGMENT_PARAMS = { ...SERVICE_PARAMS, id: "fragment-a" } as const;

const SERVICE_PATH = `/subscriptions/${SERVICE_PARAMS.subscriptionId}/resourceGroups/${SERVICE_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE_PARAMS.serviceName}`;
const FRAGMENTS_PATH = `${SERVICE_PATH}/policyFragments`;
const FRAGMENT_PATH = `${FRAGMENTS_PATH}/${FRAGMENT_PARAMS.id}`;

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const FRAGMENTS_TEMPLATE = `${SERVICE_TEMPLATE}/policyFragments`;
const FRAGMENT_TEMPLATE = `${FRAGMENTS_TEMPLATE}/{id}`;

const FRAGMENT: PolicyFragmentContract = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/policyFragments/fragment-a",
  name: "fragment-a",
  type: "Microsoft.ApiManagement/service/policyFragments",
  properties: { description: "rate limiting", format: "xml", value: "<fragment/>" },
};

const FRAGMENT_COLLECTION: PolicyFragmentCollection = {
  count: 1,
  value: [FRAGMENT],
};

const RESOURCE_COLLECTION: ResourceCollection = {
  count: 1,
  value: [{ id: "policy-1", name: "policy-1", type: "policy" }],
};

const EXPECTED_ENDPOINTS = [
  `GET ${FRAGMENTS_TEMPLATE}`,
  `HEAD ${FRAGMENT_TEMPLATE}`,
  `GET ${FRAGMENT_TEMPLATE}`,
  `PUT ${FRAGMENT_TEMPLATE}`,
  `DELETE ${FRAGMENT_TEMPLATE}`,
  `POST ${FRAGMENT_TEMPLATE}/listReferences`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("policyFragmentListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(FRAGMENT_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.policyFragmentListByService(SERVICE_PARAMS, {
      filter: "name eq 'a'",
      orderBy: "name asc",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(FRAGMENT_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(FRAGMENTS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.url.searchParams.get("$orderby")).toBe("name asc");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("policyFragmentGetEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"0x8D9"' } }));
    const client = new OrchidClient({ fetch });
    await expect(client.policyFragmentGetEntityTag(FRAGMENT_PARAMS)).resolves.toBe('"0x8D9"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(FRAGMENT_PATH);
  });

  test("policyFragmentGet interpolates the id and forwards the content format", async () => {
    const { fetch, calls } = mockFetch(() => json(FRAGMENT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.policyFragmentGet(FRAGMENT_PARAMS, "rawxml");
    expect(result).toEqual(FRAGMENT);
    expect(calls[0]?.url.pathname).toBe(FRAGMENT_PATH);
    expect(calls[0]?.url.searchParams.get("format")).toBe("rawxml");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("policyFragmentCreateOrUpdate PUTs the JSON body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(FRAGMENT, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.policyFragmentCreateOrUpdate(FRAGMENT_PARAMS, FRAGMENT, "*");
    await client.policyFragmentCreateOrUpdate(FRAGMENT_PARAMS, FRAGMENT);
    expect(created).toEqual(FRAGMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FRAGMENT);
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("policyFragmentDelete sends If-Match and resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.policyFragmentDelete(FRAGMENT_PARAMS, '"etag"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
    expect(calls[0]?.url.pathname).toBe(FRAGMENT_PATH);
  });

  test("policyFragmentListReferences POSTs to the listReferences sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(RESOURCE_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.policyFragmentListReferences(FRAGMENT_PARAMS, { top: 2, skip: 1 });
    expect(result).toEqual(RESOURCE_COLLECTION);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${FRAGMENT_PATH}/listReferences`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(FRAGMENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policyFragmentGet(FRAGMENT_PARAMS)).resolves.toEqual(FRAGMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyFragmentGet(FRAGMENT_PARAMS).catch((err: unknown) => err);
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
    await expect(client.policyFragmentDelete(FRAGMENT_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.policyFragmentGet(FRAGMENT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing path parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "s" })).toThrow(
      "Unsupported protocol"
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
    await expect(
      client.policyFragmentGet(FRAGMENT_PARAMS, undefined, { signal: controller.signal })
    ).rejects.toThrow("aborted");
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

  test("policy_fragment_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FRAGMENT_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_fragment_list_by_service");
    if (!tool) {
      throw new Error("policy_fragment_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FRAGMENT_COLLECTION));
  });

  test("policy_fragment_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_fragment_get", { ...FRAGMENT_PARAMS, id: "bad id!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_fragment_get", FRAGMENT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("policy_fragment_create_or_update forwards the body and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => json(FRAGMENT, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("policy_fragment_create_or_update", {
      ...FRAGMENT_PARAMS,
      ifMatch: "*",
      body: FRAGMENT,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(FRAGMENT_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FRAGMENT);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

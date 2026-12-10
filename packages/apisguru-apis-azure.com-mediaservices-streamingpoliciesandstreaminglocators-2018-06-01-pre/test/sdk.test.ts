import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListContentKeysResponse,
  type ListPathsResponse,
  type StreamingLocator,
  type StreamingLocatorCollection,
  type StreamingPolicy,
  type StreamingPolicyCollection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "contoso";
const ACCOUNT = "contosomedia";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaServices/${ACCOUNT}`;
const SPEC_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}";

const LOCATOR: StreamingLocator = {
  id: `${BASE}/streamingLocators/clearStreamingLocator`,
  name: "clearStreamingLocator",
  type: "Microsoft.Media/mediaservices/streamingLocators",
  properties: {
    assetName: "ClimbingMountRainier",
    streamingPolicyName: "clearStreamingPolicy",
    created: "2018-05-31T21:08:50.153589Z",
  },
};

const LOCATOR_COLLECTION: StreamingLocatorCollection = { value: [LOCATOR] };

const POLICY: StreamingPolicy = {
  id: `${BASE}/streamingPolicies/clearStreamingPolicy`,
  name: "clearStreamingPolicy",
  type: "Microsoft.Media/mediaservices/streamingPolicies",
  properties: {
    noEncryption: {
      enabledProtocols: { dash: true, download: true, hls: true, smoothStreaming: true },
    },
  },
};

const POLICY_COLLECTION: StreamingPolicyCollection = { value: [POLICY] };

const CONTENT_KEYS: ListContentKeysResponse = {
  contentKeys: [{ id: "b005b37f-3fbc-4c1f-87a9-36cea4098ab8", label: "aesDefaultKey" }],
};

const PATHS: ListPathsResponse = {
  downloadPaths: ["/3e4570a3/video1.mp4"],
  streamingPaths: [
    {
      encryptionScheme: "NoEncryption",
      streamingProtocol: "Hls",
      paths: ["/3e4570a3/videoManifest1.ism/manifest(format=m3u8-aapl)"],
    },
  ],
};

const scope = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SPEC_BASE}/streamingLocators`,
      `DELETE ${SPEC_BASE}/streamingLocators/{streamingLocatorName}`,
      `GET ${SPEC_BASE}/streamingLocators/{streamingLocatorName}`,
      `PUT ${SPEC_BASE}/streamingLocators/{streamingLocatorName}`,
      `POST ${SPEC_BASE}/streamingLocators/{streamingLocatorName}/listContentKeys`,
      `POST ${SPEC_BASE}/streamingLocators/{streamingLocatorName}/listPaths`,
      `GET ${SPEC_BASE}/streamingPolicies`,
      `DELETE ${SPEC_BASE}/streamingPolicies/{streamingPolicyName}`,
      `GET ${SPEC_BASE}/streamingPolicies/{streamingPolicyName}`,
      `PUT ${SPEC_BASE}/streamingPolicies/{streamingPolicyName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("streamingLocatorsList sends odata query params and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATOR_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.streamingLocatorsList({ ...scope, top: 5, orderby: "name", filter: "x eq 1" });
    expect(result).toEqual(LOCATOR_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${BASE}/streamingLocators`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("name");
    expect(url.searchParams.get("$filter")).toBe("x eq 1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("streamingLocatorsGet interpolates and encodes path params, sending the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATOR));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.streamingLocatorsGet({ ...scope, streamingLocatorName: "clear locator" });
    expect(result).toEqual(LOCATOR);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/streamingLocators/clear%20locator`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("streamingLocatorsCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATOR, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.streamingLocatorsCreate({
      ...scope,
      streamingLocatorName: "clearStreamingLocator",
      body: LOCATOR,
    });
    expect(result).toEqual(LOCATOR);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LOCATOR);
  });

  test("streamingLocatorsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.streamingLocatorsDelete({ ...scope, streamingLocatorName: "clearStreamingLocator" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/streamingLocators/clearStreamingLocator`);
  });

  test("streamingLocatorsListContentKeys and listPaths POST to the action paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listContentKeys") ? json(CONTENT_KEYS) : json(PATHS)
    );
    const client = new OrchidClient({ fetch });
    const keys = await client.streamingLocatorsListContentKeys({
      ...scope,
      streamingLocatorName: "secureStreamingLocator",
    });
    const paths = await client.streamingLocatorsListPaths({
      ...scope,
      streamingLocatorName: "secureStreamingLocator",
    });
    expect(keys).toEqual(CONTENT_KEYS);
    expect(paths).toEqual(PATHS);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${BASE}/streamingLocators/secureStreamingLocator/listContentKeys`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${BASE}/streamingLocators/secureStreamingLocator/listPaths`
    );
  });

  test("streamingPoliciesList and streamingPoliciesGet hit the policy paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/streamingPolicies") ? json(POLICY_COLLECTION) : json(POLICY)
    );
    const client = new OrchidClient({ fetch });
    const collection = await client.streamingPoliciesList(scope);
    const single = await client.streamingPoliciesGet({ ...scope, streamingPolicyName: "clearStreamingPolicy" });
    expect(collection).toEqual(POLICY_COLLECTION);
    expect(single).toEqual(POLICY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/streamingPolicies`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/streamingPolicies/clearStreamingPolicy`);
  });

  test("streamingPoliciesCreate issues PUT and streamingPoliciesDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(POLICY, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.streamingPoliciesCreate({
      ...scope,
      streamingPolicyName: "clearStreamingPolicy",
      body: POLICY,
    });
    const deleted = await client.streamingPoliciesDelete({
      ...scope,
      streamingPolicyName: "clearStreamingPolicy",
    });
    expect(created).toEqual(POLICY);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(LOCATOR)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.streamingLocatorsGet({ ...scope, streamingLocatorName: "l" })).resolves.toEqual(LOCATOR);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.streamingPoliciesList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.streamingPoliciesGet({ ...scope, streamingPolicyName: "missing" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.streamingLocatorsList(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(`${BASE}/streamingLocators`)).toThrow("Unsupported protocol");
    await expect(
      new OrchidClient({ fetch: mockFetch(() => json(LOCATOR)).fetch }).streamingLocatorsGet({
        subscriptionId: "",
        resourceGroupName: RG,
        accountName: ACCOUNT,
        streamingLocatorName: "l",
      })
    ).rejects.toThrow("Missing required path parameter");
    const crlfClient = new OrchidClient({
      accessToken: "bad\r\nInjected: 1",
      fetch: mockFetch(() => json(LOCATOR)).fetch,
    });
    await expect(crlfClient.streamingLocatorsGet({ ...scope, streamingLocatorName: "l" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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
    await expect(client.streamingLocatorsList(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain(`GET ${SPEC_BASE}/streamingLocators`);
    expect(keys).toContain(`PUT ${SPEC_BASE}/streamingLocators/{streamingLocatorName}`);
    expect(keys).toContain(`POST ${SPEC_BASE}/streamingLocators/{streamingLocatorName}/listContentKeys`);
    expect(keys).toContain(`POST ${SPEC_BASE}/streamingLocators/{streamingLocatorName}/listPaths`);
    expect(keys).toContain(`DELETE ${SPEC_BASE}/streamingPolicies/{streamingPolicyName}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("streaming_locators_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LOCATOR_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "streaming_locators_list");
    if (!tool) {
      throw new Error("streaming_locators_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOCATOR_COLLECTION));
  });

  test("streaming_policies_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("streaming_policies_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("streaming_policies_get", {
      ...scope,
      streamingPolicyName: "clearStreamingPolicy",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("streaming_locators_create serializes the payload and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATOR, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("streaming_locators_create", {
      ...scope,
      streamingLocatorName: "clearStreamingLocator",
      body: LOCATOR,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOCATOR));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("streaming_locators_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "streaming_locators_delete");
    if (!tool) {
      throw new Error("streaming_locators_delete tool missing");
    }
    const result = await tool.handler({ ...scope, streamingLocatorName: "clearStreamingLocator" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("streaming_locators_list_paths handler returns the streaming paths", async () => {
    const { fetch } = mockFetch(() => json(PATHS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("streaming_locators_list_paths", {
      ...scope,
      streamingLocatorName: "clearStreamingLocator",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PATHS));
  });
});

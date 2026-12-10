import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListPathsResponse,
  type StreamingPolicy,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const ACCOUNT = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "contoso",
  accountName: "contosomedia",
};

const ACCOUNT_BASE =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/contoso/providers/Microsoft.Media/mediaServices/contosomedia";

const SPEC_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}";

const LOCATOR = {
  id: `${ACCOUNT_BASE}/streamingLocators/clearStreamingLocator`,
  name: "clearStreamingLocator",
  properties: {
    assetName: "ClimbingMountRainier",
    contentKeys: [],
    streamingLocatorId: "2a7bd2f4-6675-45fd-a94a-4b7cec995591",
    streamingPolicyName: "clearStreamingPolicy",
  },
  type: "Microsoft.Media/mediaservices/streamingLocators",
};

const POLICY: StreamingPolicy = {
  id: `${ACCOUNT_BASE}/streamingPolicies/clearStreamingPolicy`,
  name: "clearStreamingPolicy",
  properties: {
    noEncryption: { enabledProtocols: { dash: true, download: true, hls: true, smoothStreaming: true } },
  },
  type: "Microsoft.Media/mediaservices/streamingPolicies",
};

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
  test("streamingLocatorsList forwards OData query parameters", async () => {
    const payload = { value: [LOCATOR] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.streamingLocatorsList({ ...ACCOUNT, $top: 5, $filter: "name eq 'x'" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`${ACCOUNT_BASE}/streamingLocators`);
    expect(url.searchParams.get("api-version")).toBe("2018-03-30-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.has("$orderby")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("streamingLocatorsGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATOR));
    const client = createClient({ fetch });
    const result = await client.streamingLocatorsGet({ ...ACCOUNT, streamingLocatorName: "clear locator" });
    expect(result).toEqual(LOCATOR);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${ACCOUNT_BASE}/streamingLocators/clear%20locator`
    );
  });

  test("streamingLocatorsCreate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATOR, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.streamingLocatorsCreate({
      ...ACCOUNT,
      streamingLocatorName: "clearStreamingLocator",
      body: LOCATOR,
    });
    expect(result).toEqual(LOCATOR);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LOCATOR);
  });

  test("streamingLocatorsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.streamingLocatorsDelete({ ...ACCOUNT, streamingLocatorName: "clear" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("streamingLocatorsListPaths posts to the listPaths action", async () => {
    const payload: ListPathsResponse = {
      downloadPaths: ["/asset/video.mp4"],
      streamingPaths: [
        { encryptionScheme: "NoEncryption", paths: ["/asset/manifest"], streamingProtocol: "Dash" },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.streamingLocatorsListPaths({ ...ACCOUNT, streamingLocatorName: "clear" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_BASE}/streamingLocators/clear/listPaths`);
  });

  test("streamingPoliciesCreate issues PUT on the policy path", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.streamingPoliciesCreate({
      ...ACCOUNT,
      streamingPolicyName: "clearStreamingPolicy",
      body: POLICY,
    });
    expect(result).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_BASE}/streamingPolicies/clearStreamingPolicy`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.streamingPoliciesGet({ ...ACCOUNT, streamingPolicyName: "clearStreamingPolicy" })
    ).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.streamingPoliciesList(ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.streamingPoliciesGet({ ...ACCOUNT, streamingPolicyName: "p" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.streamingPoliciesList(ACCOUNT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers")).toThrow("Unsupported protocol");
    expect(() =>
      client.streamingLocatorsGet({ ...ACCOUNT, subscriptionId: "", streamingLocatorName: "x" })
    ).toThrow("Missing required path parameter");
    const crlf = new OrchidClient({ accessToken: "bad\r\nInjected: 1", maxRetries: 0 });
    expect(() => crlf.buildUrl("/x")).not.toThrow();
    await expect(crlf.streamingPoliciesList(ACCOUNT)).rejects.toThrow(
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
    await expect(client.streamingPoliciesList(ACCOUNT, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("streaming_locators_list handler executes the SDK call with query params", async () => {
    const payload = { value: [LOCATOR] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "streaming_locators_list");
    if (!tool) {
      throw new Error("streaming_locators_list tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT, $top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
  });

  test("streaming_policies_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("streaming_policies_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("streaming_policies_get", {
      ...ACCOUNT,
      streamingPolicyName: "clearStreamingPolicy",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("streaming_locators_list_content_keys returns serialized data and unknown tools error", async () => {
    const payload = {
      contentKeys: [{ id: "88424f84-3309-430d-aab4-25be8dba8540", type: "EnvelopeEncryption" }],
    };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("streaming_locators_list_content_keys", {
      ...ACCOUNT,
      streamingLocatorName: "secureStreamingLocator",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("streaming_policies_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "streaming_policies_delete");
    if (!tool) {
      throw new Error("streaming_policies_delete tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT, streamingPolicyName: "clearStreamingPolicy" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "contoso",
  accountName: "contosomedia",
};

const BASE_PATH =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/contoso/providers/Microsoft.Media/mediaServices/contosomedia";

const TEMPLATE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_BASE}/streamingLocators`,
      `DELETE ${TEMPLATE_BASE}/streamingLocators/{streamingLocatorName}`,
      `GET ${TEMPLATE_BASE}/streamingLocators/{streamingLocatorName}`,
      `PUT ${TEMPLATE_BASE}/streamingLocators/{streamingLocatorName}`,
      `POST ${TEMPLATE_BASE}/streamingLocators/{streamingLocatorName}/listContentKeys`,
      `POST ${TEMPLATE_BASE}/streamingLocators/{streamingLocatorName}/listPaths`,
      `GET ${TEMPLATE_BASE}/streamingPolicies`,
      `DELETE ${TEMPLATE_BASE}/streamingPolicies/{streamingPolicyName}`,
      `GET ${TEMPLATE_BASE}/streamingPolicies/{streamingPolicyName}`,
      `PUT ${TEMPLATE_BASE}/streamingPolicies/{streamingPolicyName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listStreamingLocators sends api-version and OData query options", async () => {
    const payload = {
      value: [{ name: "clearStreamingLocator", type: "Microsoft.Media/mediaservices/streamingLocators" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...SCOPE, accessToken: "token-1" });
    const result = await client.listStreamingLocators({ filter: "name eq 'clear'", top: 5, orderby: "name" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${BASE_PATH}/streamingLocators`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'clear'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("name");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getStreamingLocator interpolates and encodes the locator name", async () => {
    const payload = { name: "secureStreamingLocator", properties: { assetName: "a", streamingPolicyName: "p" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, ...SCOPE });
    const locator = await client.getStreamingLocator("secure Streaming Locator");
    expect(locator).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/streamingLocators/secure%20Streaming%20Locator")).toBe(
      true
    );
  });

  test("createStreamingLocator PUTs the JSON body", async () => {
    const body = { properties: { assetName: "ClimbingMountRainier", streamingPolicyName: "clearStreamingPolicy" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "UserCreatedClearStreamingLocator" }, 201));
    const client = new OrchidClient({ fetch, ...SCOPE });
    const created = await client.createStreamingLocator("UserCreatedClearStreamingLocator", body);
    expect(created.name).toBe("UserCreatedClearStreamingLocator");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listContentKeys and listPaths POST to the action sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listPaths")
        ? json({
            downloadPaths: ["/a/video1.mp4"],
            streamingPaths: [
              { encryptionScheme: "NoEncryption", streamingProtocol: "Hls", paths: ["/a/manifest"] },
            ],
          })
        : json({ contentKeys: [{ id: "9259eb06-eeee-4f77-987f-48f4ea5c649f", type: "EnvelopeEncryption" }] })
    );
    const client = new OrchidClient({ fetch, ...SCOPE });
    const keys = await client.listContentKeys("secureStreamingLocator");
    const paths = await client.listPaths("clearStreamingLocator");
    expect(keys.contentKeys?.[0]?.type).toBe("EnvelopeEncryption");
    expect(paths.streamingPaths?.[0]?.streamingProtocol).toBe("Hls");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(
      new URL(calls[0]?.url ?? "").pathname.endsWith("/streamingLocators/secureStreamingLocator/listContentKeys")
    ).toBe(true);
  });

  test("deleteStreamingPolicy resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, ...SCOPE });
    await expect(client.deleteStreamingPolicy("clearStreamingPolicy")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, ...SCOPE, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStreamingPolicies()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, ...SCOPE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStreamingPolicy("clearStreamingPolicy").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, ...SCOPE, maxRetries: 3 });
    await expect(client.getStreamingLocator("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, ...SCOPE, maxRetries: 0 });
    await expect(client.listStreamingPolicies()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, ...SCOPE, maxRetries: 0 });
    await expect(client.listPaths("clearStreamingLocator", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and path traversal in parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", ...SCOPE });
    expect(() => client.buildUrl("/streamingPolicies")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ ...SCOPE, fetch: mockFetch(() => json({})).fetch });
    await expect(safe.getStreamingPolicy("..")).rejects.toThrow("Invalid path parameter");
    await expect(safe.getStreamingPolicy("a/b")).rejects.toThrow("Invalid path parameter");
    expect(() => safe.buildUrl("/streamingPolicies", {})).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("streaming_policies_get handler executes the SDK call", async () => {
    const payload = {
      name: "clearStreamingPolicy",
      properties: { noEncryption: { enabledProtocols: { dash: true } } },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch, ...SCOPE }));
    const tool = tools.find((entry) => entry.name === "streaming_policies_get");
    if (!tool) {
      throw new Error("streaming_policies_get tool missing");
    }
    const result = await tool.handler({ streamingPolicyName: "clearStreamingPolicy" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(calls[0]?.method).toBe("GET");
  });

  test("streaming_locators_create validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE, maxRetries: 0 }));
    const invalid = await server.callTool("streaming_locators_create", { streamingLocatorName: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("streaming_locators_create", {
      streamingLocatorName: "UserCreatedClearStreamingLocator",
      body: { properties: { assetName: "ClimbingMountRainier", streamingPolicyName: "clearStreamingPolicy" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("list tools accept pagination input and delete tools report 204", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/streamingLocators") ? json({ value: [] }) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE }));
    const listed = await server.callTool("streaming_locators_list", { top: 10 });
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({ value: [] });
    const deleted = await server.callTool("streaming_policies_delete", {
      streamingPolicyName: "clearStreamingPolicy",
    });
    expect(deleted.content[0]?.text).toBe("204 No Content");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, ...SCOPE }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});

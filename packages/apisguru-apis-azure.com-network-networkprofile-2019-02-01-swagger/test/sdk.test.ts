import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkProfile,
  type NetworkProfileListResult,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const PROFILE_PATH = `${RESOURCE_GROUP_PATH}/{networkProfileName}`;

const PROFILE: NetworkProfile = {
  etag: 'W/"4d705a71-752f-4e0a-8057-c02b125b1c08"',
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles/networkProfile1",
  location: "centraluseuap",
  name: "networkProfile1",
  properties: {
    containerNetworkInterfaces: [],
    provisioningState: "Succeeded",
    resourceGuid: "1570d8b6-ab8a-4ad2-81d6-d2799b429cbf",
  },
  type: "Microsoft.Network/networkProfiles",
};

const PROFILE_LIST: NetworkProfileListResult = { value: [PROFILE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_PATH}`,
      `GET ${RESOURCE_GROUP_PATH}`,
      `DELETE ${PROFILE_PATH}`,
      `GET ${PROFILE_PATH}`,
      `PATCH ${PROFILE_PATH}`,
      `PUT ${PROFILE_PATH}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkProfiles targets the subscription collection", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listAllNetworkProfiles({ subscriptionId: "subid" });
    expect(result).toEqual(PROFILE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkProfiles");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listNetworkProfiles targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_LIST));
    const client = createClient({ fetch });
    await client.listNetworkProfiles({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles"
    );
  });

  test("getNetworkProfile encodes path segments and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    const result = await client.getNetworkProfile({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      networkProfileName: "profile 1",
      expand: "containerNetworkInterfaces",
    });
    expect(result).toEqual(PROFILE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/networkProfiles/profile%201"
    );
    expect(url.searchParams.get("$expand")).toBe("containerNetworkInterfaces");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateNetworkProfile issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateNetworkProfile({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { location: "centraluseuap" },
    });
    expect(result.name).toBe("networkProfile1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "centraluseuap" });
  });

  test("updateNetworkProfileTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...PROFILE, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateNetworkProfileTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "test-np",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteNetworkProfile tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteNetworkProfile({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(PROFILE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).resolves.toEqual(
      PROFILE_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNetworkProfiles({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(PROFILE));
    const guarded = new OrchidClient({ fetch });
    await expect(
      guarded.getNetworkProfile({ subscriptionId: "subid", resourceGroupName: "", networkProfileName: "p" })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(PROFILE_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(
      client.listAllNetworkProfiles({ subscriptionId: "subid", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(`GET ${PROFILE_PATH}`);
    expect(keys).toContain(`PUT ${PROFILE_PATH}`);
    expect(keys).toContain(`PATCH ${PROFILE_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_profiles_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_get");
    if (!tool) {
      throw new Error("network_profiles_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROFILE));
  });

  test("network_profiles_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_profiles_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "p",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_profiles_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "p",
      body: { location: "centraluseuap" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_profiles_delete serialises the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_profiles_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

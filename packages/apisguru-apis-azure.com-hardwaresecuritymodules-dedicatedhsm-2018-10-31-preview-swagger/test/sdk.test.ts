import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DedicatedHsm,
  type FetchLike,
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const HSM: DedicatedHsm = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/hsm-group/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/hsm1`,
  location: "westus",
  name: "hsm1",
  sku: { name: "SafeNet Luna Network HSM A790" },
  tags: { Dept: "hsm" },
  type: "Microsoft.HardwareSecurityModules/dedicatedHSMs",
  properties: { provisioningState: "Succeeded", stampId: "stamp01" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("dedicatedHsmListBySubscription sends api-version and $top", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [HSM] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.dedicatedHsmListBySubscription({ top: 5 });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs`
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("dedicatedHsmListByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "next", value: [] }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.dedicatedHsmListByResourceGroup({ resourceGroupName: "hsm group" });
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/hsm%20group/providers/");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("dedicatedHsmGet targets the named HSM and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(HSM));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, accessToken: "token-abc" });
    const hsm = await client.dedicatedHsmGet({ resourceGroupName: "hsm-group", name: "hsm1" });
    expect(hsm.name).toBe("hsm1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/hsm-group/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/hsm1`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("dedicatedHsmCreateOrUpdate PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(HSM, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const created = await client.dedicatedHsmCreateOrUpdate({
      resourceGroupName: "hsm-group",
      name: "hsm1",
      body: HSM,
    });
    expect(created.id).toBe(HSM.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(HSM);
  });

  test("dedicatedHsmUpdate PATCHes tags and dedicatedHsmDelete accepts 204", async () => {
    const patch = mockFetch(() => json({ ...HSM, tags: { Env: "dogfood" } }));
    const patcher = new OrchidClient({ fetch: patch.fetch, subscriptionId: SUBSCRIPTION });
    const updated = await patcher.dedicatedHsmUpdate({
      resourceGroupName: "hsm-group",
      name: "hsm1",
      body: { tags: { Env: "dogfood" } },
    });
    expect(updated.tags).toEqual({ Env: "dogfood" });
    expect(patch.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(patch.calls[0]?.body ?? "{}")).toEqual({ tags: { Env: "dogfood" } });

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const deleter = new OrchidClient({ fetch: del.fetch, subscriptionId: SUBSCRIPTION });
    await expect(
      deleter.dedicatedHsmDelete({ resourceGroupName: "hsm-group", name: "hsm1" })
    ).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [HSM] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.dedicatedHsmListBySubscription();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .dedicatedHsmGet({ resourceGroupName: "rg", name: "hsm1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.dedicatedHsmListBySubscription()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.dedicatedHsmListBySubscription()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(
      client.dedicatedHsmListBySubscription({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, missing subscription ids and CRLF headers", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/x")).not.toThrow();
    await expect(client.dedicatedHsmListBySubscription()).rejects.toThrow(
      "Missing required subscriptionId"
    );
    const crlf = new OrchidClient({
      baseUrl: "https://management.azure.com",
      headers: { "X-Bad": "a\r\nb" },
    });
    await expect(crlf.dedicatedHsmListBySubscription({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("dedicated_hsm_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(HSM));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "dedicated_hsm_get");
    if (!tool) {
      throw new Error("dedicated_hsm_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "hsm-group", name: "hsm1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("hsm1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("dedicated_hsm_get", { resourceGroupName: "rg", name: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dedicated_hsm_get", { resourceGroupName: "rg", name: "hsm1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the mock server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 200 })
        : json(HSM, init?.method === "PUT" ? 201 : 200)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const created = await server.callTool("dedicated_hsm_create_or_update", {
      resourceGroupName: "hsm-group",
      name: "hsm1",
      body: HSM,
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("dedicated_hsm_update", {
      resourceGroupName: "hsm-group",
      name: "hsm1",
      body: { tags: { Env: "dogfood" } },
    });
    expect(updated.isError).toBeUndefined();
    const removed = await server.callTool("dedicated_hsm_delete", {
      resourceGroupName: "hsm-group",
      name: "hsm1",
    });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("list tools return paged payloads and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({ value: [HSM] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const byGroup = await server.callTool("dedicated_hsm_list_by_resource_group", {
      resourceGroupName: "hsm-group",
    });
    expect(byGroup.isError).toBeUndefined();
    const bySub = await server.callTool("dedicated_hsm_list_by_subscription", {});
    expect(bySub.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

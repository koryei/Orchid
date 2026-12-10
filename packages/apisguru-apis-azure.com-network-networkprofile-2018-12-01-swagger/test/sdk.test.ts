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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body as string | undefined });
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

const TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const BASE = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles";
const PROFILE = {
  id: `${BASE}/networkProfile1`,
  name: "networkProfile1",
  location: "centraluseuap",
  type: "Microsoft.Network/networkProfiles",
};

const EXPECTED_ENDPOINTS = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
  `GET ${TEMPLATE}`,
  `DELETE ${TEMPLATE}/{networkProfileName}`,
  `GET ${TEMPLATE}/{networkProfileName}`,
  `PATCH ${TEMPLATE}/{networkProfileName}`,
  `PUT ${TEMPLATE}/{networkProfileName}`,
].sort();

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()).toEqual(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkProfilesListAll hits the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PROFILE] }));
    const client = new OrchidClient({ fetch, accessToken: "Bearer tok" });
    const result = await client.networkProfilesListAll({ subscriptionId: "subid" });
    expect(result.value).toEqual([PROFILE]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkProfiles");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkProfilesList scopes to a resource group and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.networkProfilesList({ subscriptionId: "subid", resourceGroupName: "rg1", apiVersion: "2019-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("networkProfilesGet forwards $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    const profile = await client.networkProfilesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      expand: "containerNetworkInterfaces",
    });
    expect(profile.name).toBe("networkProfile1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/networkProfile1`);
    expect(url.searchParams.get("$expand")).toBe("containerNetworkInterfaces");
  });

  test("networkProfilesCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch });
    const body = { location: "westus", properties: {} };
    await client.networkProfilesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("networkProfilesUpdateTags patches tags only", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...PROFILE, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.networkProfilesUpdateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("networkProfilesDelete resolves on 204 with empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.networkProfilesDelete({ subscriptionId: "subid", resourceGroupName: "rg1", networkProfileName: "np1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkProfilesListAll({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkProfilesListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkProfilesListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkProfilesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("resolves async token providers per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let n = 0;
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        n += 1;
        return `Bearer token-${n}`;
      },
    });
    await client.networkProfilesListAll({ subscriptionId: "subid" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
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
      client.networkProfilesListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(TEMPLATE, { subscriptionId: "subid", resourceGroupName: "rg1" })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => safe.buildUrl(TEMPLATE, { subscriptionId: "subid", resourceGroupName: "../../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl(TEMPLATE, { subscriptionId: "subid" })).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(EXPECTED_ENDPOINTS);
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
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("networkProfile1");
  });

  test("network_profiles_delete handler reports a successful deletion", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_delete");
    if (!tool) {
      throw new Error("network_profiles_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "np1",
    });
    expect(result.content[0]?.text).toBe(JSON.stringify({ deleted: true }));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_profiles_list_all", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_profiles_list_all", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

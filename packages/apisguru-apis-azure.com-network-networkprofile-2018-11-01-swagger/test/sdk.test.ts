import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkProfileClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkProfile,
  type TagsObject,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const PROFILE_NAME = "networkProfile1";
const PROFILE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}";
const PROFILE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkProfiles/${PROFILE_NAME}`;

const SAMPLE_PROFILE: NetworkProfile = {
  etag: "W/\"4d705a71\"",
  id: PROFILE_PATH,
  location: "centraluseuap",
  name: PROFILE_NAME,
  properties: { provisioningState: "Succeeded", resourceGuid: "1570d8b6-ab8a-4ad2-81d6-d2799b429cbf" },
  type: "Microsoft.Network/networkProfiles",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      `DELETE ${PROFILE_TEMPLATE}`,
      `GET ${PROFILE_TEMPLATE}`,
      `PATCH ${PROFILE_TEMPLATE}`,
      `PUT ${PROFILE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkProfileClient", () => {
  test("listNetworkProfiles targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [SAMPLE_PROFILE], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkProfileClient({ fetch, token: "secret-token" });
    const result = await client.listNetworkProfiles(SUBSCRIPTION, RESOURCE_GROUP);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkProfiles`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listNetworkProfilesAll and getNetworkProfile hit the subscription and profile routes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : json(SAMPLE_PROFILE)
    );
    const client = createClient({ fetch });
    await expect(client.listNetworkProfilesAll(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    await expect(
      client.getNetworkProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE_NAME, { expand: "containerNetworkInterfaces" })
    ).resolves.toEqual(SAMPLE_PROFILE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/networkProfiles`
    );
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(PROFILE_PATH);
    expect(second.searchParams.get("$expand")).toBe("containerNetworkInterfaces");
  });

  test("createOrUpdateNetworkProfile sends a JSON body and returns the created profile", async () => {
    const body: NetworkProfile = {
      location: "westus",
      properties: { containerNetworkInterfaceConfigurations: [] },
    };
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROFILE, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateNetworkProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE_NAME, body);
    expect(result).toEqual(SAMPLE_PROFILE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PROFILE_PATH);
  });

  test("updateNetworkProfileTags patches tags and deleteNetworkProfile resolves on 204", async () => {
    const tags: TagsObject = { tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SAMPLE_PROFILE) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.updateNetworkProfileTags(SUBSCRIPTION, RESOURCE_GROUP, PROFILE_NAME, tags)
    ).resolves.toEqual(SAMPLE_PROFILE);
    await expect(client.deleteNetworkProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(tags);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(PROFILE_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [SAMPLE_PROFILE] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new NetworkProfileClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listNetworkProfilesAll(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkProfileClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getNetworkProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE_NAME).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new NetworkProfileClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getNetworkProfile(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkProfileClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listNetworkProfilesAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkProfileClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_profiles_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: PROFILE_NAME }] }));
    const tools = createMcpTools(new NetworkProfileClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_list");
    if (!tool) {
      throw new Error("network_profiles_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${PROFILE_NAME}"}]}`);
  });

  test("network_profiles_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkProfileClient({ fetch }));
    const invalid = await server.callTool("network_profiles_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkProfileName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_profiles_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkProfileName: PROFILE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("network_profiles_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROFILE, 201));
    const server = createMcpServer(new NetworkProfileClient({ fetch }));
    const result = await server.callTool("network_profiles_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkProfileName: PROFILE_NAME,
      body: { location: "westus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkProfileClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkProfile,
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

const SUB = "subid";
const RG = "rg1";
const NAME = "networkProfile1";
const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkProfiles`;

const profile: NetworkProfile = {
  id: `${BASE}/${NAME}`,
  location: "centraluseuap",
  name: NAME,
  type: "Microsoft.Network/networkProfiles",
  properties: { provisioningState: "Succeeded", resourceGuid: "1570d8b6-ab8a-4ad2-81d6-d2799b429cbf" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect([...SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)].sort()).toEqual(
      [
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
        `GET ${TEMPLATE}`,
        `DELETE ${TEMPLATE}/{networkProfileName}`,
        `GET ${TEMPLATE}/{networkProfileName}`,
        `PATCH ${TEMPLATE}/{networkProfileName}`,
        `PUT ${TEMPLATE}/{networkProfileName}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkProfileClient", () => {
  test("listAllNetworkProfiles hits the subscription-scoped collection", async () => {
    const payload = { value: [profile] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkProfileClient({ fetch });
    const result = await client.listAllNetworkProfiles(SUB);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkProfiles");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkProfiles scopes to a resource group and honours a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.listNetworkProfiles(SUB, RG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getNetworkProfile forwards $expand and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new NetworkProfileClient({ fetch, accessToken: "token-abc" });
    const result = await client.getNetworkProfile(SUB, "rg 1", NAME, { expand: "subnets" });
    expect(result.name).toBe(NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE.replace("rg1", "rg%201")}/${NAME}`);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("createOrUpdateNetworkProfile sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(profile, 201));
    const client = new NetworkProfileClient({ fetch });
    const body: NetworkProfile = { location: "westus", properties: {} };
    const result = await client.createOrUpdateNetworkProfile(SUB, RG, NAME, body);
    expect(result).toEqual(profile);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateNetworkProfileTags sends the tags object with PATCH", async () => {
    const tagged: NetworkProfile = { ...profile, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new NetworkProfileClient({ fetch });
    const result = await client.updateNetworkProfileTags(SUB, RG, NAME, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteNetworkProfile tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NetworkProfileClient({ fetch });
    await expect(client.deleteNetworkProfile(SUB, RG, NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/${NAME}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new NetworkProfileClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkProfiles(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NetworkProfileClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllNetworkProfiles(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NetworkProfileClient({ fetch, maxRetries: 3 });
    await expect(client.getNetworkProfile(SUB, RG, NAME)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkProfileClient({ fetch, maxRetries: 0 });
    await expect(client.listAllNetworkProfiles(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkProfileClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAllNetworkProfiles(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new NetworkProfileClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() => client.buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new NetworkProfileClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listAllNetworkProfiles(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect([...MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)].sort()).toEqual(
      [...SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [profile] }));
    const tools = createMcpTools(new NetworkProfileClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "networkProfiles_list");
    if (!tool) {
      throw new Error("networkProfiles_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [profile] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE);
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new NetworkProfileClient({ fetch }));
    const invalid = await server.callTool("networkProfiles_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("networkProfiles_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkProfileName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create, update and delete handlers execute their SDK calls", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(profile)
    );
    const server = createMcpServer(new NetworkProfileClient({ fetch }));
    const base = { subscriptionId: SUB, resourceGroupName: RG, networkProfileName: NAME };
    const created = await server.callTool("networkProfiles_createOrUpdate", {
      ...base,
      body: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("networkProfiles_updateTags", {
      ...base,
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("networkProfiles_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new NetworkProfileClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

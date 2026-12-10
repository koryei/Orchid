import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { itemPath, templatedItemPath } from "./paths.fixture";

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
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof rawBody === "string" ? rawBody : null,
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

const profile = {
  id: itemPath,
  location: "centraluseuap",
  name: "networkProfile1",
  type: "Microsoft.Network/networkProfiles",
  properties: { provisioningState: "Succeeded" },
};

const listResult = { value: [profile] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      `DELETE ${templatedItemPath}`,
      `GET ${templatedItemPath}`,
      `PATCH ${templatedItemPath}`,
      `PUT ${templatedItemPath}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkProfiles hits the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(listResult));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllNetworkProfiles({ subscriptionId: "subid" });
    expect(result).toEqual(listResult);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/networkProfiles?api-version=2019-04-01"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkProfiles targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json(listResult));
    const client = createClient({ fetch });
    const result = await client.listNetworkProfiles({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(result.value?.[0]?.name).toBe("networkProfile1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles"
    );
  });

  test("getNetworkProfile forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch });
    await client.getNetworkProfile({
      subscriptionId: "sub id",
      resourceGroupName: "rg1",
      networkProfileName: "np/1",
      expand: "containerNetworkInterfaces",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles/np%2F1"
    );
    expect(url.searchParams.get("$expand")).toBe("containerNetworkInterfaces");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("createOrUpdateNetworkProfile sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(profile, 201));
    const client = new OrchidClient({ fetch, apiVersion: "2020-01-01" });
    const created = await client.createOrUpdateNetworkProfile({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { location: "westus" },
    });
    expect(created.name).toBe("networkProfile1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("updateNetworkProfileTags PATCHes tags and deleteNetworkProfile resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : json({ ...profile, tags: { tag1: "value1" } })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateNetworkProfileTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    const deleted = await client.deleteNetworkProfile({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(itemPath);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(listResult)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).resolves.toEqual(
      listResult
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listNetworkProfiles({ subscriptionId: "s", resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 401"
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

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAllNetworkProfiles({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(profile));
    const secure = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      secure.getNetworkProfile({
        subscriptionId: "subid",
        resourceGroupName: "..",
        networkProfileName: "np1",
      })
    ).rejects.toThrow('Invalid path parameter: ".."');
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(listResult));
    const client = new OrchidClient({ fetch, headers: { "x-tenant": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(`GET ${templatedItemPath}`);
    expect(keys).toContain(`DELETE ${templatedItemPath}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(listResult));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_list_all");
    if (!tool) {
      throw new Error("network_profiles_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(listResult);
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_profiles_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_profiles_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create, update and delete tools reach their handlers", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(profile)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    };
    const created = await server.callTool("network_profiles_create_or_update", {
      ...base,
      body: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    const patched = await server.callTool("network_profiles_update_tags", {
      ...base,
      body: { tags: { tag1: "value1" } },
    });
    expect(patched.isError).toBeUndefined();
    const removed = await server.callTool("network_profiles_delete", base);
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("list tool uses the resource group scope and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(listResult));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_profiles_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/resourceGroups/rg1/");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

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

const profile = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles/networkProfile1",
  location: "centraluseuap",
  name: "networkProfile1",
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/networkProfiles",
};

const base =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles`,
        `GET ${base}`,
        `DELETE ${base}/{networkProfileName}`,
        `GET ${base}/{networkProfileName}`,
        `PATCH ${base}/{networkProfileName}`,
        `PUT ${base}/{networkProfileName}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkProfiles hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [profile] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listAllNetworkProfiles({ subscriptionId: "subid" });
    expect(result.value).toEqual([profile]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkProfiles");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkProfiles encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listNetworkProfiles({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/networkProfiles"
    );
  });

  test("getNetworkProfile forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch });
    const result = await client.getNetworkProfile({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      expand: "containerNetworkInterfaces",
    });
    expect(result.location).toBe("centraluseuap");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles/networkProfile1"
    );
    expect(url.searchParams.get("$expand")).toBe("containerNetworkInterfaces");
  });

  test("createOrUpdateNetworkProfile sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(profile, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateNetworkProfile({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { location: "westus" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateNetworkProfileTags sends a PATCH with tags", async () => {
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch });
    await client.updateNetworkProfileTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { tags: { tag1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteNetworkProfile resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteNetworkProfile({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkProfileName: "networkProfile1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNetworkProfiles({ subscriptionId: "s", resourceGroupName: "g" }).catch(
      (err: unknown) => err
    );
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
    await expect(client.listAllNetworkProfiles({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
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

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.listAllNetworkProfiles({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_profiles_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [profile] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_list_all");
    if (!tool) {
      throw new Error("network_profiles_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [profile] });
  });

  test("network_profiles_create_or_update validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(profile, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_profiles_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("network_profiles_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("network_profiles_delete reports success and HTTP failures as tool errors", async () => {
    const okFetch = mockFetch(() => new Response(null, { status: 200 }));
    const okServer = createMcpServer(new OrchidClient({ fetch: okFetch.fetch }));
    const ok = await okServer.callTool("network_profiles_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");

    const failFetch = mockFetch(() => json({ message: "not found" }, 404));
    const failServer = createMcpServer(new OrchidClient({ fetch: failFetch.fetch }));
    const failure = await failServer.callTool("network_profiles_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

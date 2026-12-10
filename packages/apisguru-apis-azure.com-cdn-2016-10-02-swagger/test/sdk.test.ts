import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Endpoint,
  type FetchLike,
  type Profile,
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

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile1",
  location: "westus",
  name: "profile1",
  sku: { name: "Standard_Verizon" },
  properties: { resourceState: "Active", provisioningState: "Succeeded" },
};

const ENDPOINT: Endpoint = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1",
  location: "westus",
  name: "endpoint1",
  properties: {
    hostName: "endpoint1.azureedge.net",
    origins: [{ name: "origin1", properties: { hostName: "contoso.example", httpPort: 80, httpsPort: 443 } }],
    isHttpAllowed: true,
    isHttpsAllowed: true,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(33);
    expect(keys).toContain("POST /providers/Microsoft.Cdn/checkNameAvailability");
    expect(keys).toContain("GET /providers/Microsoft.Cdn/edgenodes");
    expect(keys).toContain("GET /providers/Microsoft.Cdn/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/validateCustomDomain"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes"
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/profiles/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Cdn/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-10-02");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("profilesList encodes path params and sends the bearer token", async () => {
    const payload = { value: [PROFILE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.profilesList({ subscriptionId: "sub id" });
    expect(result.value?.[0]?.name).toBe("profile1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Cdn/profiles");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("profilesCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.profilesCreate(
      { subscriptionId: "sub", resourceGroupName: "rg", profileName: "profile1" },
      { location: "westus", sku: { name: "Standard_Verizon" } }
    );
    expect(result.name).toBe("profile1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Standard_Verizon" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile1"
    );
  });

  test("endpointsGet addresses nested endpoints and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ENDPOINT) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "profile1",
      endpointName: "endpoint1",
    };
    const endpoint = await client.endpointsGet(params);
    expect(endpoint.properties?.hostName).toBe("endpoint1.azureedge.net");
    const started = await client.endpointsStart(params);
    expect(started).toBeUndefined();
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1/start"
    );
  });

  test("customDomainsEnableCustomHttps posts to the enable path", async () => {
    const domain = { name: "www", properties: { hostName: "www.contoso.com" } };
    const { fetch, calls } = mockFetch(() => json(domain, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.customDomainsEnableCustomHttps({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "p",
      endpointName: "e",
      customDomainName: "www",
    });
    expect(result?.properties?.hostName).toBe("www.contoso.com");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/customDomains/www/enableCustomHttps")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.profilesGet({ subscriptionId: "s", resourceGroupName: "rg", profileName: "p" })
    ).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, traversal and unsupported protocols", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("Unsupported protocol");
    const client = new OrchidClient({});
    expect(() => client.profilesGet({ subscriptionId: "", resourceGroupName: "rg", profileName: "p" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.profilesGet({ subscriptionId: "s", resourceGroupName: "..", profileName: "p" })
    ).toThrow("traversal blocked");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(33);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(33);
    expect(keys.has("GET /providers/Microsoft.Cdn/edgenodes")).toBe(true);
    expect(keys.has("PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}")).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/operations/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("profiles_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("profiles_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      profileName: "p",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("profiles_create forwards the validated body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("profiles_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "profile1",
      body: { location: "westus", sku: { name: "Standard_Verizon" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Standard_Verizon" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(33);
  });

  test("endpoints_purge_content posts the content paths and serializes an empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "endpoints_purge_content");
    if (!tool) {
      throw new Error("endpoints_purge_content tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "p",
      endpointName: "e",
      body: { contentPaths: ["/pictures/city.png"] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contentPaths: ["/pictures/city.png"] });
  });

  test("check_name_availability rejects an unknown resource type", async () => {
    const { fetch } = mockFetch(() => json({ nameAvailable: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("check_name_availability", {
      body: { name: "cdn", type: "Microsoft.Cdn/Other" },
    });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("check_name_availability", {
      body: { name: "cdn", type: "Microsoft.Cdn/Profiles/Endpoints" },
    });
    expect(good.isError).toBeUndefined();
    expect(good.content[0]?.text).toBe(JSON.stringify({ nameAvailable: true }));
  });
});

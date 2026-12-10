import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CustomDomain,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  id: "/subscriptions/sub/resourcegroups/RG/providers/Microsoft.Cdn/profiles/profile1",
  location: "WestCentralUs",
  name: "profile1",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
  sku: { name: "Standard_Verizon" },
  tags: {},
  type: "Microsoft.Cdn/profiles",
};

const ENDPOINT: Endpoint = {
  id: "/subscriptions/sub/resourcegroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1",
  location: "CentralUs",
  name: "endpoint1",
  properties: {
    hostName: "endpoint1.azureedge.net",
    origins: [{ name: "www-bing-com", properties: { hostName: "www.bing.com", httpPort: 80, httpsPort: 443 } }],
    provisioningState: "Succeeded",
    resourceState: "Running",
  },
  tags: {},
  type: "Microsoft.Cdn/profiles/endpoints",
};

const CUSTOM_DOMAIN: CustomDomain = {
  id: "/subscriptions/sub/resourcegroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1/customdomains/www-someDomain-net",
  name: "www-someDomain-net",
  properties: {
    customHttpsProvisioningState: "Disabled",
    hostName: "www.someDomain.net",
    provisioningState: "Succeeded",
    resourceState: "Active",
  },
  type: "Microsoft.Cdn/profiles/endpoints/customdomains",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(34);
    expect(keys).toContain("POST /providers/Microsoft.Cdn/checkNameAvailability");
    expect(keys).toContain("GET /providers/Microsoft.Cdn/edgenodes");
    expect(keys).toContain("GET /providers/Microsoft.Cdn/operations");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList and edgeNodesList hit the provider paths with api-version", async () => {
    const operations = { value: [{ name: "Microsoft.Cdn/profiles/read" }] };
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/edgenodes") ? { value: [] } : operations)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.operationsList()).toEqual(operations);
    expect(await client.edgeNodesList()).toEqual({ value: [] });
    const first = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(first.origin).toBe("https://management.azure.com");
    expect(first.pathname).toBe("/providers/Microsoft.Cdn/operations");
    expect(first.searchParams.get("api-version")).toBe("2017-04-02");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/providers/Microsoft.Cdn/edgenodes");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkNameAvailability posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "Name is already in use" }));
    const client = createClient({ fetch });
    const result = await client.checkNameAvailability({
      body: { name: "endpoint1", type: "Microsoft.Cdn/Profiles/Endpoints" },
    });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "endpoint1",
      type: "Microsoft.Cdn/Profiles/Endpoints",
    });
  });

  test("profile-scoped calls interpolate and encode every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.profilesGet({
      subscriptionId: "sub id",
      resourceGroupName: "RG/1",
      profileName: "profile 1",
    });
    expect(result).toEqual(PROFILE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/RG%2F1/providers/Microsoft.Cdn/profiles/profile%201"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-04-02");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("profilesCreate issues PUT with the profile body and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.profilesCreate({
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
      body: { location: "WestCentralUs", sku: { name: "Standard_Verizon" } },
      apiVersion: "2017-04-02",
    });
    expect(created.name).toBe("profile1");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-04-02");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "WestCentralUs",
      sku: { name: "Standard_Verizon" },
    });
  });

  test("profilesDelete tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.profilesDelete({ subscriptionId: "s", resourceGroupName: "RG", profileName: "p" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("endpointsUpdate patches with endpoint update parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT));
    const client = new OrchidClient({ fetch });
    const updated = await client.endpointsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
      endpointName: "endpoint1",
      body: { tags: { env: "test" }, properties: { isHttpAllowed: false } },
    });
    expect(updated.properties?.hostName).toBe("endpoint1.azureedge.net");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1"
    );
  });

  test("custom domain and origin operations target their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("/origins/") ? { name: "origin1", properties: { hostName: "a.b" } } : CUSTOM_DOMAIN)
    );
    const client = new OrchidClient({ fetch });
    const nested = {
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
      endpointName: "endpoint1",
    };
    await client.customDomainsGet({ ...nested, customDomainName: "www-someDomain-net" });
    await client.customDomainsEnableCustomHttps({ ...nested, customDomainName: "www-someDomain-net" });
    await client.originsGet({ ...nested, originName: "origin1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1/customDomains/www-someDomain-net"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toEndWith("/customDomains/www-someDomain-net/enableCustomHttps");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toEndWith("/endpoints/endpoint1/origins/origin1");
  });

  test("content load and purge post contentPaths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "RG", profileName: "p", endpointName: "e" };
    await client.endpointsLoadContent({ ...base, body: { contentPaths: ["/pictures/city.png"] } });
    await client.endpointsPurgeContent({ ...base, body: { contentPaths: ["/pictures/*"] } });
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/endpoints/e/load");
    expect(new URL(calls[1]?.url ?? "").pathname).toEndWith("/endpoints/e/purge");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ contentPaths: ["/pictures/*"] });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ENDPOINT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.endpointsStart({ subscriptionId: "s", resourceGroupName: "RG", profileName: "p", endpointName: "e" })
    ).resolves.toEqual(ENDPOINT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.profilesList({ subscriptionId: "s" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, bad protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("Unsupported protocol");
    expect(() => client.profilesGet({ subscriptionId: "", resourceGroupName: "RG", profileName: "p" })).toThrow(
      "Missing required path parameter"
    );
    const injected = new OrchidClient({ accessToken: "bad\r\nX-Injected: 1" });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(34);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(34);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}"
      )
    ).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/profiles/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("profiles_create validates its body and forwards it to the API", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_create", {
      subscriptionId: "s",
      resourceGroupName: "RG",
      profileName: "p",
      body: { sku: { name: "Not_A_Sku" } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("profiles_create", {
      subscriptionId: "s",
      resourceGroupName: "RG",
      profileName: "profile1",
      body: { location: "WestCentralUs", sku: { name: "Standard_Verizon" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(PROFILE);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("endpoints_purge_content reports HTTP failures with their status", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("endpoints_purge_content", {
      subscriptionId: "s",
      resourceGroupName: "RG",
      profileName: "p",
      endpointName: "e",
      body: { contentPaths: ["/a"] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("custom_domains_delete serializes an empty result as null and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("custom_domains_delete", {
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
      endpointName: "endpoint1",
      customDomainName: "www-someDomain-net",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(34);
  });

  test("every tool handler is executable against a mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const pathValues: Record<string, string> = {
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "p",
      endpointName: "e",
      customDomainName: "d",
      originName: "o",
    };
    const bodies: Record<string, unknown> = {
      CheckNameAvailability: { name: "n", type: "Microsoft.Cdn/Profiles/Endpoints" },
      Profiles_Create: { location: "l", sku: {} },
      Profiles_Update: { tags: { a: "b" } },
      Endpoints_Create: { location: "l" },
      Endpoints_Update: { tags: { a: "b" } },
      CustomDomains_Create: {},
      Origins_Update: { properties: { hostName: "a.b" } },
      Endpoints_LoadContent: { contentPaths: ["/a"] },
      Endpoints_PurgeContent: { contentPaths: ["/a"] },
      Endpoints_ValidateCustomDomain: { hostName: "www.example.test" },
      ValidateProbe: { probeURL: "https://example.test/probe" },
    };
    for (const tool of tools) {
      const input: Record<string, unknown> = {};
      for (const [placeholder, value] of Object.entries(pathValues)) {
        if (tool.path.includes(`{${placeholder}}`)) {
          input[placeholder] = value;
        }
      }
      const body = bodies[tool.operationId];
      if (body !== undefined) {
        input.body = body;
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(34);
  });
});

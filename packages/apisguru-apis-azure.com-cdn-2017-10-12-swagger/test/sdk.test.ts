import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EdgeNode,
  type Endpoint,
  type FetchLike,
  type PageResult,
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
  sku: { name: "Standard_Akamai" },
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
  type: "Microsoft.Cdn/profiles/endpoints",
};

const PROFILE_PAGE: PageResult<Profile> = { value: [PROFILE], nextLink: "https://next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(35);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("GET /providers/Microsoft.Cdn/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/profiles/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Cdn/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-10-12");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("edgeNodesList returns the edge node page", async () => {
    const payload: PageResult<EdgeNode> = {
      value: [{ name: "Standard_Verizon", properties: { ipAddressGroups: [{ deliveryRegion: "All" }] } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.edgeNodesList({ apiVersion: "2017-10-12" });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Cdn/edgenodes");
  });

  test("profilesList interpolates the subscription and keeps the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.profilesList({ subscriptionId: "sub id" });
    expect(result).toEqual(PROFILE_PAGE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Cdn/profiles");
  });

  test("profilesCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.profilesCreate(
      { subscriptionId: "sub", resourceGroupName: "RG", profileName: "profile1" },
      PROFILE
    );
    expect(result).toEqual(PROFILE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PROFILE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/RG/providers/Microsoft.Cdn/profiles/profile1"
    );
  });

  test("profilesUpdate issues PATCH and profilesDelete tolerates 202", async () => {
    const updateMock = mockFetch(() => json(PROFILE));
    const updateClient = new OrchidClient({ fetch: updateMock.fetch });
    await updateClient.profilesUpdate(
      { subscriptionId: "sub", resourceGroupName: "RG", profileName: "profile1" },
      { tags: { env: "test" } }
    );
    expect(updateMock.calls[0]?.method).toBe("PATCH");

    const deleteMock = mockFetch(() => new Response(null, { status: 202 }));
    const deleteClient = new OrchidClient({ fetch: deleteMock.fetch });
    const deleted = await deleteClient.profilesDelete({
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
    });
    expect(deleted).toBeUndefined();
    expect(deleteMock.calls[0]?.method).toBe("DELETE");
  });

  test("endpointsGet targets the nested endpoint path", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT));
    const client = new OrchidClient({ fetch });
    const result = await client.endpointsGet({
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
      endpointName: "endpoint1",
    });
    expect(result).toEqual(ENDPOINT);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1"
    );
  });

  test("customDomainsEnableCustomHttps posts the HTTPS parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.customDomainsEnableCustomHttps(
      {
        subscriptionId: "sub",
        resourceGroupName: "RG",
        profileName: "profile1",
        endpointName: "endpoint1",
        customDomainName: "www-someDomain-net",
      },
      {
        certificateSource: "Cdn",
        protocolType: "ServerNameIndication",
        certificateSourceParameters: {
          "@odata.type": "#Microsoft.Azure.Cdn.Models.CdnCertificateSourceParameters",
          certificateType: "Shared",
        },
      }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/enableCustomHttps")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}").certificateSource).toBe("Cdn");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROFILE_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.profilesList({ subscriptionId: "sub" })).resolves.toEqual(PROFILE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.profilesGet({ subscriptionId: "", resourceGroupName: "RG", profileName: "p" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(35);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("GET /providers/Microsoft.Cdn/edgenodes");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique", () => {
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/register/action" }] };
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

  test("profiles_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("profiles_get", {
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("profiles_create forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("profiles_create", {
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
      body: { location: "WestCentralUs", sku: { name: "Standard_Akamai" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PROFILE));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });

  test("endpoints_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "endpoints_delete");
    if (!tool) {
      throw new Error("endpoints_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "profile1",
      endpointName: "endpoint1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

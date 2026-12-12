import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Profile,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn",
  name: "cdn",
  type: "Microsoft.Cdn/profiles",
  location: "westus",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
};

const BASE = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "cdn" };
const ENDPOINT = { ...BASE, endpointName: "www" };

describe("route dispatch surface", () => {
  test("every SDK endpoint is callable on the client and exposed as an MCP tool", () => {
    const client = createClient();
    const operations = client as unknown as Record<string, unknown>;
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof operations[endpoint.operationId]).toBe("function");
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("an apiVersion override replaces the client default in the query", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await client.profilesGet({ ...BASE, apiVersion: "2099-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("profilesListBySubscriptionId omits the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PROFILE] }));
    const client = new OrchidClient({ fetch });
    const result = await client.profilesListBySubscriptionId({ subscriptionId: "sub" });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Cdn/profiles"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("customDomainsUpdate PATCHes its body to the custom domain path", async () => {
    const { fetch, calls } = mockFetch(() => json({ hostName: "cdn.contoso.example" }));
    const client = new OrchidClient({ fetch });
    const result = await client.customDomainsUpdate({
      ...ENDPOINT,
      customDomainName: "cdn",
      body: { properties: { hostName: "cdn.contoso.example" } },
    });
    expect(result).toEqual({ hostName: "cdn.contoso.example" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn/endpoints/www/customDomains/cdn"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { hostName: "cdn.contoso.example" },
    });
  });

  test("originsUpdate and endpointsStop target their own routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "origin1" }));
    const client = new OrchidClient({ fetch });
    await client.originsUpdate({
      ...ENDPOINT,
      originName: "origin1",
      body: { properties: { hostName: "contoso.example" } },
    });
    await client.endpointsStop(ENDPOINT);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn/endpoints/www/origins/origin1"
    );
    expect(paths[1]).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn/endpoints/www/stop"
    );
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST"]);
  });

  test("endpointsValidateCustomDomain returns the validation verdict", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ customDomainValidated: true, reason: "Ok", message: "validated" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.endpointsValidateCustomDomain({
      ...ENDPOINT,
      body: { hostName: "cdn.contoso.example" },
    });
    expect(result.customDomainValidated).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/validateCustomDomain")).toBe(true);
  });

  test("a 401 keeps the parsed error body on the ApiError", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "expired" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.profilesGet(BASE).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ code: "Unauthorized", message: "expired" });
    }
  });
});

describe("MCP schema bounds", () => {
  test("contentPaths arrays are bounded and must not be empty", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.name === "endpoints_purge_content");
    if (tool === undefined) {
      throw new Error("endpoints_purge_content tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...ENDPOINT, body: { contentPaths: [] } }).success).toBe(false);
    const oversized = { contentPaths: Array.from({ length: 300 }, () => "/a") };
    expect(tool.inputSchema.safeParse({ ...ENDPOINT, body: oversized }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...ENDPOINT, body: { contentPaths: ["/*"] } }).success).toBe(
      true
    );
    const empty = await server.callTool("endpoints_purge_content", {
      ...ENDPOINT,
      body: { contentPaths: [] },
    });
    expect(empty.isError).toBe(true);
    expect(empty.content[0]?.text).toContain("Invalid input");
  });

  test("path segments reject traversal and control characters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "profiles_get");
    if (tool === undefined) {
      throw new Error("profiles_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...BASE, profileName: "../other" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...BASE, profileName: "a\u0000b" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...BASE, profileName: "cdn" }).success).toBe(true);
  });

  test("an origin body with an out-of-range port is rejected", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "origins_create");
    if (tool === undefined) {
      throw new Error("origins_create tool missing");
    }
    const params = { ...ENDPOINT, originName: "origin1" };
    expect(
      tool.inputSchema.safeParse({ ...params, body: { properties: { hostName: "a.example", httpPort: 0 } } })
        .success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...params, body: { properties: { hostName: "a.example", httpPort: 8080 } } })
        .success
    ).toBe(true);
  });

  test("a custom domain body with a whitespace host name is rejected", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "custom_domains_create");
    if (tool === undefined) {
      throw new Error("custom_domains_create tool missing");
    }
    const params = { ...ENDPOINT, customDomainName: "cdn" };
    expect(
      tool.inputSchema.safeParse({ ...params, body: { properties: { hostName: "cdn contoso" } } }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...params, body: { properties: { hostName: "cdn.contoso.example" } } })
        .success
    ).toBe(true);
  });
});

import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ManagedIdentitiesApiError, ManagedIdentitiesClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ManagedIdentitiesClient {
  return new ManagedIdentitiesClient({
    baseUrl: "https://managedidentities.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const DOMAIN = "projects/demo/locations/global/domains/ad.example.com";

describe("ManagedIdentitiesClient", () => {
  test("listDomains issues a bearer-authenticated GET and forwards paging params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { domains: [{ name: DOMAIN }] }));
    const client = makeClient(fetch);
    const res = await client.listDomains("projects/demo/locations/global", { pageSize: 5, filter: "fqdn=x" });
    expect(res.domains?.[0]?.name).toBe(DOMAIN);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://managedidentities.googleapis.com/v1/projects/demo/locations/global/domains?filter=fqdn%3Dx&pageSize=5"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createDomain sends a JSON body with the domainName query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createDomain(
      "projects/demo/locations/global",
      { name: DOMAIN, locations: ["us-east1"] },
      { domainName: "ad.example.com" }
    );
    expect(op.name).toBe("operations/1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(String(calls[0]?.url)).toContain("domainName=ad.example.com");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: DOMAIN, locations: ["us-east1"] });
  });

  test("checkMigrationPermission posts to the custom verb path of a domain", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { state: "ENABLED" }));
    const client = makeClient(fetch);
    const res = await client.checkMigrationPermission(DOMAIN);
    expect(res.state).toBe("ENABLED");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `https://managedidentities.googleapis.com/v1/${DOMAIN}:checkMigrationPermission`
    );
  });

  test("getPeering interpolates a full resource name into the path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "projects/demo/locations/global/peerings/p1" })
    );
    const client = makeClient(fetch);
    const peering = await client.getPeering("projects/demo/locations/global/peerings/p1");
    expect(peering.name).toBe("projects/demo/locations/global/peerings/p1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://managedidentities.googleapis.com/v1/projects/demo/locations/global/peerings/p1"
    );
  });

  test("deletePeering tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deletePeering("projects/demo/locations/global/peerings/p1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("updateLdapsSettings patches with the updateMask query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/2" }));
    const client = makeClient(fetch);
    await client.updateLdapsSettings(DOMAIN, { certificatePassword: "pw" }, { updateMask: "certificatePfx" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(String(calls[0]?.url)).toContain("/ldapssettings?updateMask=certificatePfx");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ certificatePassword: "pw" });
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy("projects/demo", { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    expect(calls[0]?.url).toBe(
      "https://managedidentities.googleapis.com/v1/projects/demo:getIamPolicy?options.requestedPolicyVersion=3"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { locations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listLocations("projects/demo");
    expect(res.locations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ManagedIdentitiesApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Domain not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const caught = await client
      .getPeering("projects/demo/locations/global/peerings/missing")
      .catch((err: unknown) => err);
    expect(caught instanceof ManagedIdentitiesApiError).toBe(true);
    const apiError = caught as ManagedIdentitiesApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Domain not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ManagedIdentitiesClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/demo");
    await client.listLocations("projects/demo");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes each resource segment and appends query values", () => {
    const url = buildUrl(
      "https://managedidentities.googleapis.com",
      "/v1/{parent}/domains",
      { parent: "projects/demo/locations/global" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://managedidentities.googleapis.com/v1/projects/demo/locations/global/domains?pageSize=10");
  });

  test("rejects path traversal segments", () => {
    expect(() =>
      buildUrl("https://managedidentities.googleapis.com", "/v1/{name}", { name: "projects/../../etc/passwd" })
    ).toThrow();
  });

  test("rejects non-http protocols and missing parameters", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
    expect(() => buildUrl("https://managedidentities.googleapis.com", "/v1/{name}/locations")).toThrow(
      "Missing required path parameter: name"
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_domains handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { domains: [{ name: DOMAIN }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_domains", { parent: "projects/demo/locations/global" }, client);
    expect(result).toEqual({ domains: [{ name: DOMAIN }] });
    expect(calls[0]?.url).toBe(
      "https://managedidentities.googleapis.com/v1/projects/demo/locations/global/domains"
    );
  });

  test("create_peering handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/3" }));
    const client = makeClient(fetch);
    const body = { authorizedNetwork: "projects/demo/global/networks/default" };
    const result = await callMcpTool(
      "create_peering",
      { parent: "projects/demo/locations/global", peeringId: "p1", body },
      client
    );
    expect(result).toEqual({ name: "operations/3" });
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url)).toContain("peeringId=p1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("reset_admin_password handler interpolates the resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { password: "generated" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("reset_admin_password", { name: DOMAIN }, client);
    expect(result).toEqual({ password: "generated" });
    expect(calls[0]?.url).toBe(`https://managedidentities.googleapis.com/v1/${DOMAIN}:resetAdminPassword`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_peering");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/demo", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/demo" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-managedidentities-v1-openapi", "test"))
    ).toBe(true);
  });
});

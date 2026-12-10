import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { MyBusinessApiError, MyBusinessClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): MyBusinessClient {
  return new MyBusinessClient({
    baseUrl: "https://mybusinessbusinessinformation.googleapis.com",
    accessToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const BASE = "https://mybusinessbusinessinformation.googleapis.com";

describe("MyBusinessClient", () => {
  test("listAttributes issues an authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { attributeMetadata: [] }));
    const client = makeClient(fetch);
    const result = await client.listAttributes({ categoryName: "categories/gcid:test", regionCode: "US" });
    expect(result).toEqual({ attributeMetadata: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/attributes?categoryName=categories%2Fgcid%3Atest&regionCode=US`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("batchGetCategories repeats the names query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { categories: [] }));
    const client = makeClient(fetch);
    await client.batchGetCategories({ languageCode: "en", names: ["gcid:a", "gcid:b"] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/categories:batchGet?languageCode=en&names=gcid%3Aa&names=gcid%3Ab`);
  });

  test("searchGoogleLocations posts the request body as JSON", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { googleLocations: [] }));
    const client = makeClient(fetch);
    const body = { query: "Joe's Pizza", pageSize: 3 };
    const result = await client.searchGoogleLocations(body);
    expect(result).toEqual({ googleLocations: [] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/googleLocations:search`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateLocationAttributes patches a nested resource name with an attribute mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "locations/1/attributes" }));
    const client = makeClient(fetch);
    await client.updateLocationAttributes(
      "locations/1/attributes",
      { name: "locations/1/attributes", attributes: [{ name: "attributes/has_wifi", values: [true] }] },
      { attributeMask: "attributes/has_wifi" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`${BASE}/v1/locations/1/attributes?attributeMask=attributes%2Fhas_wifi`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("getGoogleUpdatedAttributes encodes the custom method suffix", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { attributes: [] }));
    const client = makeClient(fetch);
    await client.getGoogleUpdatedAttributes("locations/1/attributes", { readMask: "name" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/locations/1/attributes:getGoogleUpdated?readMask=name`);
  });

  test("createAccountLocation posts a location under the account parent", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "locations/9", title: "Shop" }));
    const client = makeClient(fetch);
    const created = await client.createAccountLocation(
      "accounts/42",
      { title: "Shop", storefrontAddress: { regionCode: "US" } },
      { requestId: "req-1", validateOnly: true }
    );
    expect(created.title).toBe("Shop");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/accounts/42/locations?requestId=req-1&validateOnly=true`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ title: "Shop", storefrontAddress: { regionCode: "US" } });
  });

  test("deleteLocation accepts an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteLocation("locations/1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v1/locations/1`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { chains: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.searchChains({ chainName: "walmart" });
    expect(result).toEqual({ chains: [] });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { categories: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listCategories({ languageCode: "en", regionCode: "US" });
    expect(result).toEqual({ categories: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a MyBusinessApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Requested entity was not found.", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getLocationAttributes("locations/404/attributes").catch((caught: unknown) => caught);
    expect(err instanceof MyBusinessApiError).toBe(true);
    const apiError = err as MyBusinessApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Requested entity was not found.");
  });

  test("refreshes the bearer token through getAccessToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new MyBusinessClient({
      fetch,
      maxRetries: 0,
      getAccessToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listAccountLocations("accounts/1");
    await client.listAccountLocations("accounts/1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      `${BASE}/v1`,
      "/{parent}/locations",
      { parent: "accounts/7" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe(`${BASE}/v1/accounts/7/locations?pageSize=10`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "locations/%2e%2e" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/attributes")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl(BASE, "/v1/{parent}/locations")).toThrow("Missing required path parameter: parent");
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl(BASE, "/v1/attributes", undefined, { fields: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("list_account_locations handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [{ name: "locations/1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "list_account_locations",
      { parent: "accounts/1", readMask: "name,title", pageSize: 5 },
      client
    );
    expect(result).toEqual({ locations: [{ name: "locations/1" }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/accounts/1/locations?pageSize=5&readMask=name%2Ctitle`);
  });

  test("create_account_location handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "locations/5", title: "Bakery" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_account_location",
      { parent: "accounts/2", body: { title: "Bakery", phoneNumbers: { primaryPhone: "+1 415 555 0132" } } },
      client
    );
    expect(result).toEqual({ name: "locations/5", title: "Bakery" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      title: "Bakery",
      phoneNumbers: { primaryPhone: "+1 415 555 0132" },
    });
  });

  test("update_location_attributes handler forwards the mask and body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "locations/3/attributes" }));
    const client = makeClient(fetch);
    const body = { name: "locations/3/attributes", attributes: [{ name: "attributes/has_wifi", values: [true] }] };
    await callMcpTool(
      "update_location_attributes",
      { name: "locations/3/attributes", attributeMask: "attributes/has_wifi", body },
      client
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`${BASE}/v1/locations/3/attributes?attributeMask=attributes%2Fhas_wifi`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("search_google_locations handler posts the validated request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { googleLocations: [{ name: "googleLocations/1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("search_google_locations", { body: { query: "bakery" } }, client);
    expect(result).toEqual({ googleLocations: [{ name: "googleLocations/1" }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/googleLocations:search`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ query: "bakery" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_account_locations");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "accounts/1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "accounts/1" }).success).toBe(true);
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
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-mybusinessbusinessinformation-v1-openapi", "test"))
    ).toBe(true);
  });
});

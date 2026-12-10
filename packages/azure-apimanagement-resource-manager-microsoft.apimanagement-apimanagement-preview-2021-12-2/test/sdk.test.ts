import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_CONFIGS_PATH = `${SERVICE_PATH}/portalconfigs`;
const PORTAL_CONFIG_PATH = `${PORTAL_CONFIGS_PATH}/{portalConfigId}`;

const SERVICE = {
  subscriptionId: "0000-1111",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
};

const PORTAL = { ...SERVICE, portalConfigId: "default" };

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a non-empty operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${PORTAL_CONFIGS_PATH}`,
      `HEAD ${PORTAL_CONFIG_PATH}`,
      `GET ${PORTAL_CONFIG_PATH}`,
      `PATCH ${PORTAL_CONFIG_PATH}`,
      `PUT ${PORTAL_CONFIG_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPortalConfigs builds the ARM path with api-version and paging params", async () => {
    const payload = { value: [{ id: "default", name: "default" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listPortalConfigs({ ...SERVICE, top: 10, skip: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/0000-1111/resourceGroups/orchid-rg/providers/Microsoft.ApiManagement/service/orchid-apim/portalconfigs"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPortalConfigEntityTag returns the ETag of a HEAD response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"abc123"' } })
    );
    const client = createClient({ fetch });
    const result = await client.getPortalConfigEntityTag(PORTAL);
    expect(result.etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/portalconfigs/default")).toBe(true);
  });

  test("getPortalConfig decodes the contract and its ETag", async () => {
    const contract = { id: "default", properties: { enableBasicAuth: true } };
    const { fetch } = mockFetch(() => json(contract, 200, { ETag: '"v1"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.getPortalConfig(PORTAL);
    expect(result.etag).toBe('"v1"');
    expect(result.config).toEqual(contract);
  });

  test("updatePortalConfig sends If-Match and a JSON PATCH body", async () => {
    const body = { properties: { enableBasicAuth: false } };
    const { fetch, calls } = mockFetch(() => json(body, 200, { ETag: '"v2"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.updatePortalConfig({ ...PORTAL, ifMatch: '"v1"', body });
    expect(result.etag).toBe('"v2"');
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdatePortalConfig issues a PUT with the contract payload", async () => {
    const body = { properties: { cors: { allowedOrigins: ["https://example.test"] } } };
    const { fetch, calls } = mockFetch(() => json(body, 200));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdatePortalConfig({ ...PORTAL, ifMatch: "*", body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPortalConfigs(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPortalConfig(PORTAL).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPortalConfig(PORTAL)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPortalConfigs(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPortalConfig(PORTAL, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/portalconfigs")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.listPortalConfigs({ ...SERVICE, serviceName: "../../etc" })).toThrow(
      "Invalid path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${PORTAL_CONFIGS_PATH}`,
      `HEAD ${PORTAL_CONFIG_PATH}`,
      `GET ${PORTAL_CONFIG_PATH}`,
      `PATCH ${PORTAL_CONFIG_PATH}`,
      `PUT ${PORTAL_CONFIG_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_config_get handler executes the SDK call", async () => {
    const contract = { id: "default", properties: { enableBasicAuth: true } };
    const { fetch } = mockFetch(() => json(contract));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_config_get");
    if (!tool) {
      throw new Error("portal_config_get tool missing");
    }
    const result = await tool.handler(PORTAL);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      etag: null,
      config: contract,
    });
  });

  test("portal_config_get_entity_tag handler returns the ETag envelope", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"tag-9"' } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("portal_config_get_entity_tag", PORTAL);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: '"tag-9"' });
  });

  test("portal_config_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("portal_config_update", { ...PORTAL, ifMatch: '"v1"' });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("portal_config_update", {
      ...PORTAL,
      ifMatch: '"v1"',
      body: { properties: { enableBasicAuth: true } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("portal_config_list_by_service and create_or_update handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json({ id: "default" }) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("portal_config_list_by_service", SERVICE);
    expect(listed.isError).toBeUndefined();
    const put = await server.callTool("portal_config_create_or_update", {
      ...PORTAL,
      ifMatch: "*",
      body: { properties: { enableBasicAuth: false } },
    });
    expect(put.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

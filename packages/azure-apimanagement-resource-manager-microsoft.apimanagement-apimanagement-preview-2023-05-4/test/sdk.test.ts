import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string | null;
}

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;
const PORTAL_CONFIGS = `${SERVICE_BASE}/portalconfigs`;
const PORTAL_CONFIG = `${PORTAL_CONFIGS}/default`;

const TEMPLATE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TEMPLATE_PORTAL_CONFIGS = `${TEMPLATE_BASE}/portalconfigs`;
const TEMPLATE_PORTAL_CONFIG = `${TEMPLATE_PORTAL_CONFIGS}/{portalConfigId}`;

const PORTAL_CONFIG_BODY = {
  id: PORTAL_CONFIG,
  name: "default",
  type: "Microsoft.ApiManagement/service/portalconfigs",
  properties: {
    enableBasicAuth: true,
    delegations: { delegateRegistration: false, delegationUrl: "https://contoso.example/delegate" },
    signin: { enabled: true },
    signup: { enabled: true, termsOfService: { consentRequired: true, enabled: true, text: "Terms" } },
  },
};

const PORTAL_CONFIG_COLLECTION = { nextLink: "", value: [PORTAL_CONFIG_BODY] };

const SERVICE_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;
const CONFIG_PARAMS = { ...SERVICE_PARAMS, portalConfigId: "default" } as const;

const EXPECTED_ENDPOINTS = [
  `GET ${TEMPLATE_PORTAL_CONFIGS}`,
  `HEAD ${TEMPLATE_PORTAL_CONFIG}`,
  `GET ${TEMPLATE_PORTAL_CONFIG}`,
  `PATCH ${TEMPLATE_PORTAL_CONFIG}`,
  `PUT ${TEMPLATE_PORTAL_CONFIG}`,
].sort();

const recorded: Recorded[] = [];
let failures = 0;
let server: ReturnType<typeof Bun.serve>;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const headers = new Headers(request.headers);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      recorded.push({ method: request.method, pathname: url.pathname, search: url.searchParams, headers, body });

      if (url.pathname.startsWith("/fail")) {
        failures += 1;
        return failures === 1
          ? jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
          : jsonResponse(PORTAL_CONFIG_BODY);
      }
      if (url.pathname.startsWith("/missing")) {
        return jsonResponse({ error: { code: "NotFound", message: "missing" } }, 404);
      }
      if (url.pathname === PORTAL_CONFIGS && request.method === "GET") {
        return jsonResponse(PORTAL_CONFIG_COLLECTION);
      }
      if (url.pathname === PORTAL_CONFIG) {
        if (request.method === "HEAD") {
          return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
        }
        if (request.method === "GET" || request.method === "PATCH" || request.method === "PUT") {
          return jsonResponse(PORTAL_CONFIG_BODY, 200, { ETag: '"etag-2"' });
        }
      }
      return jsonResponse({ error: { code: "Unhandled" } }, 500);
    },
  });
});

afterAll(() => {
  server.stop(true);
});

function clientFor(path = ""): OrchidClient {
  return new OrchidClient({ baseUrl: `http://localhost:${server.port}${path}`, accessToken: "token-abc" });
}

function lastCall(): Recorded {
  const call = recorded[recorded.length - 1];
  if (!call) {
    throw new Error("no request was recorded");
  }
  return call;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(actual).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient against a local mock server", () => {
  test("portalConfigListByService sends api-version, bearer auth and reads the collection", async () => {
    const client = clientFor();
    const result = await client.portalConfigListByService(SERVICE_PARAMS);
    expect(result.value?.[0]?.name).toBe("default");
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.pathname).toBe(PORTAL_CONFIGS);
    expect(call.search.get("api-version")).toBe("2023-05-01-preview");
    expect(call.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("portalConfigGet and portalConfigGetEntityTag hit the same path with different methods", async () => {
    const client = clientFor();
    const config = await client.portalConfigGet(CONFIG_PARAMS);
    expect(config.properties?.enableBasicAuth).toBe(true);
    expect(lastCall().method).toBe("GET");
    expect(lastCall().pathname).toBe(PORTAL_CONFIG);

    const tag = await client.portalConfigGetEntityTag(CONFIG_PARAMS);
    expect(tag.etag).toBe('"etag-1"');
    expect(lastCall().method).toBe("HEAD");
  });

  test("portalConfigUpdate sends a PATCH body with If-Match", async () => {
    const client = clientFor();
    const updated = await client.portalConfigUpdate(
      { ...CONFIG_PARAMS, body: { properties: { signin: { enabled: false } } } },
      { ifMatch: '"etag-1"' }
    );
    expect(updated.name).toBe("default");
    const call = lastCall();
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("If-Match")).toBe('"etag-1"');
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ properties: { signin: { enabled: false } } });
  });

  test("portalConfigCreateOrUpdate sends a PUT body and resolves a lazy token", async () => {
    const client = createClient({
      baseUrl: `http://localhost:${server.port}`,
      accessToken: async () => "lazy-token",
    });
    const created = await client.portalConfigCreateOrUpdate({
      ...CONFIG_PARAMS,
      body: { properties: { enableBasicAuth: false } },
    });
    expect(created.id).toBe(PORTAL_CONFIG);
    const call = lastCall();
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Authorization")).toBe("Bearer lazy-token");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ properties: { enableBasicAuth: false } });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const client = new OrchidClient({
      baseUrl: `http://localhost:${server.port}/fail`,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.portalConfigGet(CONFIG_PARAMS);
    expect(result.name).toBe("default");
    expect(failures).toBe(2);
  });

  test("throws ApiError with the parsed body for a 404", async () => {
    const client = new OrchidClient({ baseUrl: `http://localhost:${server.port}/missing`, maxRetries: 0 });
    const error = await client.portalConfigGet(CONFIG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound", message: "missing" } });
    }
  });

  test("rejects path traversal, missing parameters and non-http base URLs", () => {
    const client = clientFor();
    expect(() => client.buildUrl(TEMPLATE_PORTAL_CONFIG, { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(TEMPLATE_PORTAL_CONFIG, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATE_PORTAL_CONFIGS)).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_config_list_by_service handler executes the SDK call", async () => {
    const tools = createMcpTools(clientFor());
    const tool = tools.find((entry) => entry.name === "portal_config_list_by_service");
    if (!tool) {
      throw new Error("portal_config_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("default");
  });

  test("portal_config_get validates input and reports HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl: `http://localhost:${server.port}/missing` }));
    const invalid = await mcp.callTool("portal_config_get", { ...CONFIG_PARAMS, portalConfigId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("portal_config_get", CONFIG_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("update, create_or_update and entity tag round-trip through the SDK", async () => {
    const mcp = createMcpServer(clientFor());
    const updated = await mcp.callTool("portal_config_update", {
      ...CONFIG_PARAMS,
      body: { properties: { signin: { enabled: true } } },
      ifMatch: '"etag-1"',
    });
    expect(updated.isError).toBeUndefined();
    const put = await mcp.callTool("portal_config_create_or_update", {
      ...CONFIG_PARAMS,
      body: { properties: { enableBasicAuth: true } },
    });
    expect(put.isError).toBeUndefined();
    const tag = await mcp.callTool("portal_config_get_entity_tag", CONFIG_PARAMS);
    expect(tag.isError).toBeUndefined();
    expect(JSON.parse(tag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    expect(recorded.slice(-3).map((call) => call.method)).toEqual(["PATCH", "PUT", "HEAD"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const mcp = createMcpServer(clientFor());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

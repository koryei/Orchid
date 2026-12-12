import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { ENDPOINTS, pathParams } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import type { FetchLike } from "../src/types";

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

const PARAM_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  applicationGatewayName: "appgw",
  predefinedPolicyName: "AppGwSslPolicy20150501",
};

function expectedPath(template: string): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, name: string) => PARAM_VALUES[name] ?? name);
}

const gatewayPathTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const gatewayPath = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain(`GET ${gatewayPathTemplate}`);
    expect(keys).toContain(`DELETE ${gatewayPathTemplate}/{applicationGatewayName}`);
    expect(keys).toContain(`POST ${gatewayPathTemplate}/{applicationGatewayName}/backendhealth`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("the table is the single source of every manifest entry", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINTS.length);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(ENDPOINTS.length);
    expect(new Set(ENDPOINTS.map((e) => e.alias)).size).toBe(ENDPOINTS.length);
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch }) as unknown as Record<string, unknown>;
    for (const row of ENDPOINTS) {
      expect(typeof client[row.alias]).toBe("function");
    }
  });

  test("path parameters are derived from the template", () => {
    expect(pathParams(gatewayPathTemplate)).toEqual(["subscriptionId", "resourceGroupName"]);
    expect(pathParams("/a/{x}/b/{y}")).toEqual(["x", "y"]);
    expect(pathParams("/plain")).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("listAllApplicationGateways decodes JSON and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "appgw" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllApplicationGateways("subid");
    expect(result.value?.[0]?.name).toBe("appgw");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/applicationGateways");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getApplicationGateway encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "appgw" }));
    const client = createClient({ fetch });
    await client.getApplicationGateway("subid", "rg 1", "appgw/a");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/applicationGateways/appgw%2Fa"
    );
  });

  test("createOrUpdateApplicationGateway serializes the body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "appgw" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateApplicationGateway("subid", "rg1", "appgw", { location: "southcentralus" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "southcentralus" });
  });

  test("updateApplicationGatewayTags issues a PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateApplicationGatewayTags("subid", "rg1", "appgw", {
      tags: { tag1: "value1" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(result.tags).toEqual({ tag1: "value1" });
  });

  test("backendHealth forwards $expand as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendHealth("subid", "rg1", "appgw", "BackendAddressPool,BackendHttpSettings");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool,BackendHttpSettings");
  });

  test("backendHealth omits $expand when it is not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendHealth("subid", "rg1", "appgw");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$expand")).toBe(false);
  });

  test("deleteApplicationGateway resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteApplicationGateway("subid", "rg1", "appgw")).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${gatewayPath}/appgw`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllApplicationGateways("subid")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.startApplicationGateway("subid", "rg1", "appgw").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getApplicationGateway("subid", "rg1", "appgw")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAvailableSslOptions("subid")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getApplicationGateway("subid", "", "appgw")).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listAllApplicationGateways("subid")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("every generated method reaches its table path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const row of ENDPOINTS) {
      const args: unknown[] = pathParams(row.path).map((name) => PARAM_VALUES[name] ?? name);
      if (row.kind !== "") {
        args.push(row.kind === "q" ? "BackendAddressPool" : {});
      }
      const method = (client as unknown as Record<string, (...rest: unknown[]) => Promise<unknown>>)[row.alias];
      if (method) {
        await method.apply(client, args);
      }
    }
    expect(calls).toHaveLength(ENDPOINTS.length);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(ENDPOINTS.map((row) => expectedPath(row.path)));
    expect(calls.map((call) => call.method)).toEqual(ENDPOINTS.map((row) => row.method));
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool schemas are generated from the path parameters", () => {
    for (const tool of MCP_TOOLS) {
      const shape = Object.keys((tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape);
      for (const name of pathParams(tool.path)) {
        expect(shape).toContain(name);
      }
      expect(shape).not.toContain("unexpected");
    }
  });

  test("application_gateways_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "appgw" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_get");
    if (!tool) {
      throw new Error("application_gateways_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"appgw\"}");
    expect(calls).toHaveLength(1);
  });

  test("application_gateways_stop returns an empty object result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_gateways_stop", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${gatewayPath}/appgw/stop`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});

describe("resilience and MCP handler coverage", () => {
  test("retries network failures and succeeds on the next attempt", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("socket hang up");
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllApplicationGateways("subid")).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("a slow response is aborted by the per-attempt timeout", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listAllApplicationGateways("subid")).rejects.toThrow("aborted");
  });

  test("an async token provider is resolved once per client", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      token: async () => {
        issued += 1;
        return "tok";
      },
    });
    await client.listAllApplicationGateways("subid");
    await client.listAllApplicationGateways("subid");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(issued).toBe(1);
  });

  test("an empty non-OK body still raises an ApiError with the status", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 404 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getApplicationGateway("subid", "rg1", "appgw").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toBeUndefined();
    }
  });

  test("the backend health tool forwards the optional expand argument", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_gateways_backend_health", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      expand: "BackendAddressPool",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("the delete tool sends a DELETE and returns an empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_gateways_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(result.content[0]?.text).toBe("{}");
  });

  test("tool arguments with control characters are refused by the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "application_gateways_get");
    if (!tool) {
      throw new Error("application_gateways_get tool missing");
    }
    const parse = tool.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg\r\n1",
      applicationGatewayName: "appgw",
    });
    expect(parse.success).toBe(false);
  });
});

describe("defensive primitives", () => {
  test("buildUrl rejects query keys that would pollute the prototype", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    for (const key of ["__proto__", "constructor", "prototype"]) {
      expect(() => client.buildUrl("/subscriptions", { [key]: "x" })).toThrow("Forbidden query parameter");
    }
  });

  test("buildUrl keeps the origin of the configured base URL", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/", fetch: mockFetch(() => json({})).fetch });
    expect(client.buildUrl("/subscriptions").origin).toBe("https://management.azure.com");
  });

  test("a serialized body never carries dangerous keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"tags":{"a":"b"},"constructor":{"x":1}}');
    await client.createOrUpdateApplicationGateway("subid", "rg1", "appgw", body);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("path parameters that look like absolute URLs are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getSslPredefinedPolicy("subid", "https://evil.example.test")).rejects.toThrow(
      /path parameter/i
    );
    expect(calls).toHaveLength(0);
  });
});

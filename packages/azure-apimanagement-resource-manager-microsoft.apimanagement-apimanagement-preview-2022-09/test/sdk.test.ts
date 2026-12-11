import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SUBSCRIPTION = "sub-123";
const scope = { resourceGroupName: "rg-apim", serviceName: "apim-svc" };
const configScope = { ...scope, portalConfigId: "default" };
const collectionTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs";
const configTemplate = `${collectionTemplate}/{portalConfigId}`;
const collectionPath =
  `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-svc/portalconfigs`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${collectionTemplate}`,
      `HEAD ${configTemplate}`,
      `GET ${configTemplate}`,
      `PATCH ${configTemplate}`,
      `PUT ${configTemplate}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPortalConfigs issues a GET with api-version and decodes the collection", async () => {
    const payload = { value: [{ id: "cfg-1", name: "default" }], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.listPortalConfigs(scope);

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(collectionPath);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPortalConfig reads a single configuration and honours a per-call subscription", async () => {
    const contract = { id: "cfg-1", properties: { enableBasicAuth: true } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = createClient({ fetch, apiVersion: "2022-09-01-preview" });
    const result = await client.getPortalConfig({ ...configScope, subscriptionId: "other-sub" });

    expect(result).toEqual(contract);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/other-sub/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-svc/portalconfigs/default"
    );
  });

  test("getPortalConfigEntityTag performs HEAD and exposes the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"abc123"' } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.getPortalConfigEntityTag(configScope);

    expect(result).toEqual({ etag: '"abc123"', status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${collectionPath}/default`);
  });

  test("updatePortalConfig sends a PATCH body with If-Match", async () => {
    const body = { properties: { enableBasicAuth: false } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.updatePortalConfig(configScope, body, { ifMatch: '"etag-1"' });

    expect(result).toEqual(body);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("createOrUpdatePortalConfig sends a PUT", async () => {
    const body = { properties: { enableBasicAuth: true } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.createOrUpdatePortalConfig(configScope, body);

    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });
    await expect(client.listPortalConfigs(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listPortalConfigs(scope).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.getPortalConfig(configScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listPortalConfigs(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listPortalConfigs(scope)).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUBSCRIPTION,
      maxRetries: 0,
    });
    await expect(client.listPortalConfigs(scope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs and unresolved path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/portalconfigs")).toThrow("Unsupported protocol");
    expect(() => buildPath("/a/{b}", {})).toThrow("Missing path parameter: b");
    expect(buildPath("/a/{b}", { b: "x/y" })).toBe("/a/x%2Fy");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      headers: { "x-trace": "ok\r\nx-evil: 1" },
      maxRetries: 0,
    });
    await expect(client.listPortalConfigs(scope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${collectionTemplate}`,
      `HEAD ${configTemplate}`,
      `GET ${configTemplate}`,
      `PATCH ${configTemplate}`,
      `PUT ${configTemplate}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_config_list_by_service executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "default" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "portal_config_list_by_service");
    if (!tool) {
      throw new Error("portal_config_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"default"}]}');
    expect(calls).toHaveLength(1);
  });

  test("mutation tools forward the body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("portal_config_update", {
      ...configScope,
      body: { properties: { enableBasicAuth: true } },
      ifMatch: '"etag-9"',
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-9"');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));

    const invalid = await server.callTool("portal_config_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("portal_config_get", configScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

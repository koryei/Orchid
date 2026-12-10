import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const service = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const servicePrefix =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalsettings";
const templatePrefix =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(`POST ${templatePrefix}/delegation/listSecrets`);
    expect(keys).toContain(`HEAD ${templatePrefix}/signin`);
    expect(keys).toContain(`GET ${templatePrefix}`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPortalSettings hits the collection path with api-version", async () => {
    const payload = { value: [{ id: "s1", name: "signin" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listPortalSettings(service);
    expect(result).toEqual(payload as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(servicePrefix);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("GET sign-in settings forwards the bearer token", async () => {
    const payload = { properties: { enabled: true } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const result = await client.getSignInSettings(service);
    expect(result).toEqual(payload as never);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePrefix}/signin`);
  });

  test("HEAD returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } })
    );
    const client = new OrchidClient({ fetch });
    const tag = await client.getSignInSettingsEntityTag(service);
    expect(tag).toEqual({ etag: "\"abc123\"" });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("PUT sends the JSON body and optional If-Match", async () => {
    const body = { properties: { enabled: false } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateSignUpSettings({ ...service, body, ifMatch: "\"v1\"" });
    expect(result).toEqual(body as never);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"v1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("PATCH requires If-Match and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.updateDelegationSettings({ ...service, ifMatch: "\"v2\"", body: { properties: {} } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"v2\"");
  });

  test("POST listSecrets returns the validation key", async () => {
    const payload = { validationKey: "key-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listDelegationSecrets(service);
    expect(result).toEqual(payload as never);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePrefix}/delegation/listSecrets`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPortalSettings(service)).resolves.toEqual({ value: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSignInSettings(service).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDelegationSettings(service)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSignUpSettings(service)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getSignInSettings(service)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../../etc" })
    ).toThrow("Invalid path parameter");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).toThrow("Missing path parameter");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/portalsettings")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSignInSettings(service, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "signin" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_settings_list_by_service");
    if (!tool) {
      throw new Error("portal_settings_list_by_service tool missing");
    }
    const result = await tool.handler(service);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"signin\"}]}");
  });

  test("HEAD tool surfaces the etag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"t1\"" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sign_up_settings_get_entity_tag", service);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"etag\":\"\\\"t1\\\"\"}");
  });

  test("PATCH tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sign_in_settings_update", { ...service, body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sign_in_settings_update", {
      ...service,
      ifMatch: "\"v1\"",
      body: {},
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("POST listSecrets tool returns the validation key", async () => {
    const { fetch } = mockFetch(() => json({ validationKey: "k" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delegation_settings_list_secrets", service);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"validationKey\":\"k\"}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

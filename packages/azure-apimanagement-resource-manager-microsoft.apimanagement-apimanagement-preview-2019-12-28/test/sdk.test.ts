import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceScope,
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

const scope: ServiceScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const basePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalsettings";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `HEAD ${SERVICE}/signin`,
      `GET ${SERVICE}/signin`,
      `PATCH ${SERVICE}/signin`,
      `PUT ${SERVICE}/signin`,
      `HEAD ${SERVICE}/signup`,
      `GET ${SERVICE}/signup`,
      `PATCH ${SERVICE}/signup`,
      `PUT ${SERVICE}/signup`,
      `HEAD ${SERVICE}/delegation`,
      `GET ${SERVICE}/delegation`,
      `PATCH ${SERVICE}/delegation`,
      `PUT ${SERVICE}/delegation`,
      `POST ${SERVICE}/delegation/listSecrets`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("signInSettingsGet sends GET with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: true }));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.signInSettingsGet(scope);
    expect(result).toEqual({ enabled: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/signin`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("signInSettingsGetEntityTag returns the ETag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = new OrchidClient({ fetch });
    const etag = await client.signInSettingsGetEntityTag(scope);
    expect(etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("signUpSettingsCreateOrUpdate PUTs the body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: false }));
    const client = new OrchidClient({ fetch });
    const result = await client.signUpSettingsCreateOrUpdate(scope, { enabled: false }, { ifMatch: "\"tag\"" });
    expect(result).toEqual({ enabled: false });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"tag\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enabled: false });
  });

  test("update operations resolve void on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.signInSettingsUpdate(scope, { enabled: true })).resolves.toBeUndefined();
    await expect(client.delegationSettingsUpdate(scope, { url: "https://x.test" })).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "PATCH"]);
  });

  test("delegationSettingsListSecrets POSTs and returns the validation key", async () => {
    const { fetch, calls } = mockFetch(() => json({ validationKey: "secret-key" }));
    const client = createClient({ fetch });
    const result = await client.delegationSettingsListSecrets(scope);
    expect(result).toEqual({ validationKey: "secret-key" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/delegation/listSecrets`);
  });

  test("entity-tag and get helpers hit the right paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/delegation") ? new Response(null, { status: 200 }) : json({ enabled: true })
    );
    const client = new OrchidClient({ fetch });
    const tag = await client.delegationSettingsGetEntityTag(scope);
    expect(tag).toBeNull();
    const settings = await client.signUpSettingsGet(scope);
    expect(settings).toEqual({ enabled: true });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `${basePath}/delegation`,
      `${basePath}/signup`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ enabled: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.signInSettingsGet(scope)).resolves.toEqual({ enabled: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.delegationSettingsGet(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.signInSettingsGet(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.delegationSettingsGet(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.signInSettingsGet(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/signin")).toThrow("Unsupported protocol");
  });

  test("rejects empty path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.signInSettingsGet({ subscriptionId: "", resourceGroupName: "rg", serviceName: "svc" })
    ).rejects.toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sign_in_settings_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ enabled: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sign_in_settings_get");
    if (!tool) {
      throw new Error("sign_in_settings_get tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"enabled\":true}");
  });

  test("delegation_settings_list_secrets handler returns the validation key", async () => {
    const { fetch } = mockFetch(() => json({ validationKey: "k1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delegation_settings_list_secrets", scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"validationKey\":\"k1\"}");
  });

  test("write tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sign_in_settings_update", { ...scope, body: { bogus: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sign_in_settings_update", { ...scope, body: { enabled: true } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("sign_up_settings_create_or_update handler returns the updated settings", async () => {
    const { fetch } = mockFetch(() => json({ enabled: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sign_up_settings_create_or_update");
    if (!tool) {
      throw new Error("sign_up_settings_create_or_update tool missing");
    }
    const result = await tool.handler({ ...scope, body: { enabled: true } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"enabled\":true}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServicePathParams,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const PARAMS: ServicePathParams = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const SETTINGS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const SETTINGS_PATH = `/subscriptions/${PARAMS.subscriptionId}/resourceGroups/${PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${PARAMS.serviceName}/portalsettings`;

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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SETTINGS_TEMPLATE}`,
      `HEAD ${SETTINGS_TEMPLATE}/signin`,
      `GET ${SETTINGS_TEMPLATE}/signin`,
      `PATCH ${SETTINGS_TEMPLATE}/signin`,
      `PUT ${SETTINGS_TEMPLATE}/signin`,
      `HEAD ${SETTINGS_TEMPLATE}/signup`,
      `GET ${SETTINGS_TEMPLATE}/signup`,
      `PATCH ${SETTINGS_TEMPLATE}/signup`,
      `PUT ${SETTINGS_TEMPLATE}/signup`,
      `HEAD ${SETTINGS_TEMPLATE}/delegation`,
      `GET ${SETTINGS_TEMPLATE}/delegation`,
      `PATCH ${SETTINGS_TEMPLATE}/delegation`,
      `PUT ${SETTINGS_TEMPLATE}/delegation`,
      `POST ${SETTINGS_TEMPLATE}/delegation/listSecrets`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("portalSettingsListByService expands path params and sends api-version", async () => {
    const collection = { value: [{ id: "signin", name: "signin" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.portalSettingsListByService(PARAMS);
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SETTINGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("signInSettingsGetEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } })
    );
    const client = createClient({ fetch });
    const result = await client.signInSettingsGetEntityTag(PARAMS);
    expect(result).toEqual({ etag: "\"abc123\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SETTINGS_PATH}/signin`);
  });

  test("signInSettingsCreateOrUpdate sends PUT with If-Match and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.signInSettingsCreateOrUpdate({ ...PARAMS, ifMatch: "\"etag\"" }, { enabled: true });
    expect(result).toEqual({ enabled: true });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{\"enabled\":true}");
  });

  test("signUpSettingsUpdate resolves on 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.signUpSettingsUpdate({ ...PARAMS, ifMatch: "\"etag\"" }, { enabled: false })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SETTINGS_PATH}/signup`);
  });

  test("delegationSettingsGet decodes nested delegation payload", async () => {
    const payload = { url: "https://delegation.test", subscriptions: { enabled: true } };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.delegationSettingsGet(PARAMS)).resolves.toEqual(payload);
  });

  test("delegationSettingsListSecrets issues POST without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ validationKey: "secret-key" }));
    const client = new OrchidClient({ fetch });
    const result = await client.delegationSettingsListSecrets(PARAMS);
    expect(result).toEqual({ validationKey: "secret-key" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SETTINGS_PATH}/delegation/listSecrets`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ enabled: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.signInSettingsGet(PARAMS)).resolves.toEqual({ enabled: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.delegationSettingsGet(PARAMS).catch((err: unknown) => err);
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
    await expect(client.signUpSettingsGet(PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.signInSettingsGet(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SETTINGS_TEMPLATE, { ...PARAMS, serviceName: "" })).toThrow(
      "Missing path parameter: serviceName"
    );
  });

  test("rejects non-HTTP protocol base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SETTINGS_TEMPLATE, PARAMS)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection from configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.signInSettingsGet(PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.signInSettingsGet(PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_settings_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_settings_list_by_service");
    if (!tool) {
      throw new Error("portal_settings_list_by_service tool missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
  });

  test("delegation_settings_list_secrets handler returns the validation key", async () => {
    const { fetch } = mockFetch(() => json({ validationKey: "k" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delegation_settings_list_secrets", PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"validationKey\":\"k\"}");
  });

  test("sign_in_settings_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad etag" }, 412));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sign_in_settings_update", { ...PARAMS });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sign_in_settings_update", {
      ...PARAMS,
      ifMatch: "\"stale\"",
      body: { enabled: true },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const BASE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalsettings";

describe("SDK endpoint manifest", () => {
  test("covers all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `HEAD ${TEMPLATE_PATH}/signin`,
      `GET ${TEMPLATE_PATH}/signin`,
      `PATCH ${TEMPLATE_PATH}/signin`,
      `PUT ${TEMPLATE_PATH}/signin`,
      `HEAD ${TEMPLATE_PATH}/signup`,
      `GET ${TEMPLATE_PATH}/signup`,
      `PATCH ${TEMPLATE_PATH}/signup`,
      `PUT ${TEMPLATE_PATH}/signup`,
      `HEAD ${TEMPLATE_PATH}/delegation`,
      `GET ${TEMPLATE_PATH}/delegation`,
      `PATCH ${TEMPLATE_PATH}/delegation`,
      `PUT ${TEMPLATE_PATH}/delegation`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(12);
  });
});

describe("ApiManagementClient", () => {
  test("signInSettingsGet decodes JSON and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: true }, 200, { ETag: "etag-1" }));
    const client = new ApiManagementClient({ fetch });
    const response = await client.signInSettingsGet(PARAMS);
    expect(response.status).toBe(200);
    expect(response.etag).toBe("etag-1");
    expect(response.data).toEqual({ enabled: true });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${BASE_PATH}/signin`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("head operations return the ETag without a body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"tag\"" } })
    );
    const client = createClient({ fetch });
    const response = await client.signUpSettingsGetEntityTag(PARAMS);
    expect(response.etag).toBe("W/\"tag\"");
    expect(response.data).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/signup`);
  });

  test("patch operations send If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApiManagementClient({ fetch, token: "token-abc" });
    const body: JsonObject = { enabled: false };
    const response = await client.delegationSettingsUpdate({ ...PARAMS, ifMatch: "etag-9", body });
    expect(response.status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/delegation`);
  });

  test("put operations accept a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/", apiVersion: "2099-01-01" });
    await client.signInSettingsCreateOrUpdate({ ...PARAMS, body: { enabled: true } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api${BASE_PATH}/signin`);
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ enabled: true })
    );
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.signUpSettingsGet(PARAMS)).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.signInSettingsGet(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });
    await expect(client.delegationSettingsGet(PARAMS)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });
    await expect(client.signUpSettingsGet(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.signInSettingsGet(PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and unsafe path params", () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/portalsettings/signin", PARAMS)).toThrow("Unsupported protocol");
    const safe = new ApiManagementClient();
    expect(() => safe.buildUrl("/portalsettings/{serviceName}", { ...PARAMS, serviceName: "../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      safe.buildUrl("/portalsettings/{serviceName}", { ...PARAMS, serviceName: "" })
    ).toThrow("Missing path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.signInSettingsGet(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      const isWrite = tool.method === "PATCH" || tool.method === "PUT";
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(PARAMS).success).toBe(!isWrite);
      expect(tool.inputSchema.safeParse({ ...PARAMS, body: { enabled: true } }).success).toBe(isWrite);
    }
  });

  test("sign_in_settings_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: true }, 200, { ETag: "e1" }));
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sign_in_settings_get");
    if (!tool) {
      throw new Error("sign_in_settings_get tool missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      etag: "e1",
      data: { enabled: true },
    });
    expect(calls[0]?.method).toBe("GET");
  });

  test("write tool validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: false }, 200));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const invalid = await server.callTool("sign_up_settings_update", { ...PARAMS });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("sign_up_settings_update", { ...PARAMS, ifMatch: "e2", body: { enabled: false } });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("e2");
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const failure = await server.callTool("delegation_settings_get", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ApiManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});

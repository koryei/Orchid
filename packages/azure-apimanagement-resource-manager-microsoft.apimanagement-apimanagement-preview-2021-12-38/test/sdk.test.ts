import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  DELEGATION_SETTINGS,
  DELEGATION_TEMPLATE,
  PORTAL_SETTINGS,
  RESOURCE_GROUP,
  SECRETS_TEMPLATE,
  SERVICE_NAME,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SERVICE_TEMPLATE,
  SIGNIN_SETTINGS,
  SIGNIN_TEMPLATE,
  SIGNUP_SETTINGS,
  SIGNUP_TEMPLATE,
  SUB_ID,
  VALIDATION_KEY,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const SIGNIN_PATH = `${SERVICE_PATH}/signin`;
const SIGNUP_PATH = `${SERVICE_PATH}/signup`;
const DELEGATION_PATH = `${SERVICE_PATH}/delegation`;
const SECRETS_PATH = `${DELEGATION_PATH}/listSecrets`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `HEAD ${SIGNIN_TEMPLATE}`,
      `GET ${SIGNIN_TEMPLATE}`,
      `PATCH ${SIGNIN_TEMPLATE}`,
      `PUT ${SIGNIN_TEMPLATE}`,
      `HEAD ${SIGNUP_TEMPLATE}`,
      `GET ${SIGNUP_TEMPLATE}`,
      `PATCH ${SIGNUP_TEMPLATE}`,
      `PUT ${SIGNUP_TEMPLATE}`,
      `HEAD ${DELEGATION_TEMPLATE}`,
      `GET ${DELEGATION_TEMPLATE}`,
      `PATCH ${DELEGATION_TEMPLATE}`,
      `PUT ${DELEGATION_TEMPLATE}`,
      `POST ${SECRETS_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("portalSettingsListByService hits the collection path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PORTAL_SETTINGS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.portalSettingsListByService(SERVICE_PARAMS);
    expect(result).toEqual(PORTAL_SETTINGS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("signIn settings read, write and entity-tag operations", async () => {
    const { fetch, calls } = mockFetch(() => json(SIGNIN_SETTINGS, 200, { ETag: "\"etag-signin\"" }));
    const client = createClient({ fetch });

    const tag = await client.signInSettingsGetEntityTag(SERVICE_PARAMS);
    expect(tag).toEqual({ etag: "\"etag-signin\"" });
    expect(await client.signInSettingsGet(SERVICE_PARAMS)).toEqual(SIGNIN_SETTINGS);
    await client.signInSettingsUpdate(SERVICE_PARAMS, SIGNIN_SETTINGS, { ifMatch: "\"etag-signin\"" });
    expect(await client.signInSettingsCreateOrUpdate(SERVICE_PARAMS, SIGNIN_SETTINGS)).toEqual(SIGNIN_SETTINGS);

    expect(calls.map((call) => call.method)).toEqual(["HEAD", "GET", "PATCH", "PUT"]);
    expect(calls[2]?.headers.get("If-Match")).toBe("\"etag-signin\"");
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[2]?.body).toBe(JSON.stringify(SIGNIN_SETTINGS));
    expect(calls[0]?.url.pathname).toBe(SIGNIN_PATH);
  });

  test("signUp settings round trip includes the terms of service payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SIGNUP_SETTINGS));
    const client = new OrchidClient({ fetch });
    expect(await client.signUpSettingsGetEntityTag(SERVICE_PARAMS)).toEqual({});
    expect(await client.signUpSettingsGet(SERVICE_PARAMS)).toEqual(SIGNUP_SETTINGS);
    await client.signUpSettingsUpdate(SERVICE_PARAMS, SIGNUP_SETTINGS);
    expect(await client.signUpSettingsCreateOrUpdate(SERVICE_PARAMS, SIGNUP_SETTINGS)).toEqual(SIGNUP_SETTINGS);
    expect(calls[3]?.url.pathname).toBe(SIGNUP_PATH);
    expect(JSON.parse(calls[3]?.body ?? "null")).toEqual(SIGNUP_SETTINGS);
  });

  test("delegation settings operations including listSecrets", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets") ? json(VALIDATION_KEY) : json(DELEGATION_SETTINGS)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.delegationSettingsGetEntityTag(SERVICE_PARAMS)).toEqual({});
    expect(await client.delegationSettingsGet(SERVICE_PARAMS)).toEqual(DELEGATION_SETTINGS);
    await client.delegationSettingsUpdate(SERVICE_PARAMS, DELEGATION_SETTINGS);
    expect(await client.delegationSettingsCreateOrUpdate(SERVICE_PARAMS, DELEGATION_SETTINGS)).toEqual(
      DELEGATION_SETTINGS
    );
    expect(await client.delegationSettingsListSecrets(SERVICE_PARAMS)).toEqual(VALIDATION_KEY);

    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `HEAD ${DELEGATION_PATH}`,
      `GET ${DELEGATION_PATH}`,
      `PATCH ${DELEGATION_PATH}`,
      `PUT ${DELEGATION_PATH}`,
      `POST ${SECRETS_PATH}`,
    ]);
  });

  test("resolves a lazy access token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(PORTAL_SETTINGS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.portalSettingsListByService(SERVICE_PARAMS);
    await client.portalSettingsListByService(SERVICE_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PORTAL_SETTINGS));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.portalSettingsListByService({ ...SERVICE_PARAMS, serviceName: "apim service" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/apim%20service/portalsettings`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(PORTAL_SETTINGS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.portalSettingsListByService(SERVICE_PARAMS)).resolves.toEqual(PORTAL_SETTINGS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.delegationSettingsListSecrets(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.signInSettingsGet(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.signUpSettingsGet(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delegationSettingsUpdate(SERVICE_PARAMS, DELEGATION_SETTINGS)).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(PORTAL_SETTINGS));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.portalSettingsListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.portalSettingsListByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_settings_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PORTAL_SETTINGS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_settings_list_by_service");
    if (!tool) {
      throw new Error("portal_settings_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PORTAL_SETTINGS));
  });

  test("write tools forward the body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(SIGNIN_SETTINGS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sign_in_settings_create_or_update", {
      ...SERVICE_PARAMS,
      ifMatch: "\"etag\"",
      body: { properties: { enabled: false } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { enabled: false } }));
  });

  test("delegation secrets tool reports HTTP failures with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("delegation_settings_list_secrets", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("rejects invalid input and unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("sign_up_settings_update", {
      ...SERVICE_PARAMS,
      serviceName: "-bad name-",
    });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

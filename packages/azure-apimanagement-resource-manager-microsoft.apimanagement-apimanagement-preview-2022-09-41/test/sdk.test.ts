import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DELEGATION_SETTINGS,
  PORTAL_SETTINGS,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SERVICE_PATH,
  SETTINGS_PATH,
  SETTINGS_TEMPLATE,
  SIGN_IN_SETTINGS,
  SUB_ID,
  VALIDATION_KEY,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const SIGN_IN_PATH = `${SETTINGS_PATH}/signin`;
const SIGN_UP_PATH = `${SETTINGS_PATH}/signup`;
const DELEGATION_PATH = `${SETTINGS_PATH}/delegation`;
const SECRETS_PATH = `${DELEGATION_PATH}/listSecrets`;

const EXPECTED_ENDPOINTS = [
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
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("portalSettingsListByService hits the settings path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PORTAL_SETTINGS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.portalSettingsListByService(SERVICE_PARAMS);
    expect(result).toEqual(PORTAL_SETTINGS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SETTINGS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("signInSettingsGet returns the settings and resolves tokens lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(SIGN_IN_SETTINGS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.signInSettingsGet(SERVICE_PARAMS);
    expect(result.enabled).toBe(true);
    expect(calls[0]?.url.pathname).toBe(SIGN_IN_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("HEAD entity-tag operations surface the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abcdef\"" } })
    );
    const client = new OrchidClient({ fetch });
    const tag = await client.signInSettingsGetEntityTag(SERVICE_PARAMS);
    expect(tag.etag).toBe("\"abcdef\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(SIGN_IN_PATH);
  });

  test("PUT sign-in settings sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(SIGN_IN_SETTINGS));
    const client = new OrchidClient({ fetch });
    const result = await client.signInSettingsCreateOrUpdate(
      { ...SERVICE_PARAMS, settings: SIGN_IN_SETTINGS },
      { ifMatch: "\"etag-1\"" }
    );
    expect(result).toEqual(SIGN_IN_SETTINGS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SIGN_IN_SETTINGS);
  });

  test("PATCH delegation settings resolves undefined for 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delegationSettingsUpdate({ ...SERVICE_PARAMS, settings: DELEGATION_SETTINGS })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(DELEGATION_PATH);
  });

  test("delegationSettingsListSecrets posts to listSecrets and parses the validation key", async () => {
    const { fetch, calls } = mockFetch(() => json(VALIDATION_KEY));
    const client = new OrchidClient({ fetch });
    const result = await client.delegationSettingsListSecrets(SERVICE_PARAMS);
    expect(result.validationKey).toBe("secret-validation-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(SECRETS_PATH);
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PORTAL_SETTINGS));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.portalSettingsListByService({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/portalsettings`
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
    const error = await client.signUpSettingsGet(SERVICE_PARAMS).catch((err: unknown) => err);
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
    await expect(client.delegationSettingsGet(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.signUpSettingsGet(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    await expect(
      client.portalSettingsListByService(SERVICE_PARAMS, { ifMatch: "etag\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.signInSettingsGet(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sign_in_settings_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SIGN_IN_SETTINGS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sign_in_settings_get");
    if (!tool) {
      throw new Error("sign_in_settings_get tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SIGN_IN_SETTINGS));
  });

  test("write tools validate payloads and report HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sign_up_settings_create_or_update", {
      ...SERVICE_PARAMS,
      settings: { enabled: "yes" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sign_up_settings_create_or_update", {
      ...SERVICE_PARAMS,
      settings: { enabled: true },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(SIGN_UP_PATH);
  });

  test("listSecrets tool returns the validation key", async () => {
    const { fetch } = mockFetch(() => json(VALIDATION_KEY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delegation_settings_list_secrets", SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VALIDATION_KEY));
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

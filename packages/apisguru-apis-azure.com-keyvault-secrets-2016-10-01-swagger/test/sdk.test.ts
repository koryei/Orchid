import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "sample-group";
const VAULT_NAME = "sample-vault";
const SECRET_NAME = "secret-name";

const VAULT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}";
const SECRETS_TEMPLATE = `${VAULT_TEMPLATE}/secrets`;
const SECRET_TEMPLATE = `${VAULT_TEMPLATE}/secrets/{secretName}`;

const VAULT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.KeyVault/vaults/${VAULT_NAME}`;
const SECRET_PATH = `${VAULT_PATH}/secrets/${SECRET_NAME}`;

const SECRET = {
  id: SECRET_PATH,
  location: "westus",
  name: SECRET_NAME,
  properties: {
    attributes: { created: 1514940950, enabled: true, updated: 1514940950 },
    secretUri: `https://${VAULT_NAME}.vault.azure.net/secrets/${SECRET_NAME}`,
    secretUriWithVersion: `https://${VAULT_NAME}.vault.azure.net/secrets/${SECRET_NAME}/77445834f7de41bab81d0723bf996860`,
  },
  type: "Microsoft.KeyVault/vaults/secrets",
};

const SECRET_LIST = {
  value: [SECRET, { ...SECRET, name: `${SECRET_NAME}2` }],
};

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

const VAULT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  vaultName: VAULT_NAME,
} as const;

const SECRET_PARAMS = { ...VAULT_PARAMS, secretName: SECRET_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SECRETS_TEMPLATE}`,
      `GET ${SECRET_TEMPLATE}`,
      `PATCH ${SECRET_TEMPLATE}`,
      `PUT ${SECRET_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("secretsList hits the secrets path with api-version, $top and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.secretsList({ ...VAULT_PARAMS, top: 5 });
    expect(result).toEqual(SECRET_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${VAULT_PATH}/secrets`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-10-01");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("secretsGet resolves tokens lazily and omits $top when absent", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.secretsGet(SECRET_PARAMS);
    expect(result.name).toBe(SECRET_NAME);
    expect(calls[0]?.url.pathname).toBe(SECRET_PATH);
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("secretsUpdate sends a PATCH with a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const client = new OrchidClient({ fetch });
    await client.secretsUpdate(SECRET_PARAMS, {
      properties: { contentType: "text/plain", value: "updated" },
      tags: { env: "test" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(SECRET_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { contentType: "text/plain", value: "updated" },
      tags: { env: "test" },
    });
  });

  test("secretsCreateOrUpdate sends a PUT and honours a 201 response", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.secretsCreateOrUpdate(SECRET_PARAMS, {
      properties: { value: "super-secret" },
    });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { value: "super-secret" } }));
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.secretsGet({ ...SECRET_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.KeyVault/vaults/${VAULT_NAME}/secrets/${SECRET_NAME}`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(SECRET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.secretsGet(SECRET_PARAMS)).resolves.toEqual(SECRET);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.secretsList(VAULT_PARAMS).catch((err: unknown) => err);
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
    await expect(client.secretsGet(SECRET_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.secretsList(VAULT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.secretsUpdate(SECRET_PARAMS, {})).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault", {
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

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.secretsList(VAULT_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${SECRETS_TEMPLATE}`,
      `GET ${SECRET_TEMPLATE}`,
      `PATCH ${SECRET_TEMPLATE}`,
      `PUT ${SECRET_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("secrets_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SECRET));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "secrets_get");
    if (!tool) {
      throw new Error("secrets_get tool missing");
    }
    const result = await tool.handler(SECRET_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SECRET));
  });

  test("secrets_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("secrets_create_or_update", {
      ...SECRET_PARAMS,
      properties: { value: "x" },
      extra: true,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("secrets_create_or_update", {
      ...SECRET_PARAMS,
      properties: { value: "x" },
      tags: { env: "prod" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("secrets_update forwards patch properties and attributes", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("secrets_update", {
      ...SECRET_PARAMS,
      properties: { attributes: { enabled: false }, contentType: "application/json" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { attributes: { enabled: false }, contentType: "application/json" },
    });
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IdentityProviderContract,
  type IdentityProviderList,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status: number): Response {
  return new Response(null, { status });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders";
const ITEM = `${COLLECTION}/{identityProviderName}`;
const SECRETS = `${ITEM}/listSecrets`;

const PROVIDER: IdentityProviderContract = {
  allowedTenants: ["tenant1"],
  clientId: "client-id",
  clientSecret: "client-secret",
  type: "aad",
};

const LIST: IdentityProviderList = { value: [{ ...PROVIDER, id: "/id", name: "Aad" }] };

const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `DELETE ${ITEM}`,
      `GET ${ITEM}`,
      `HEAD ${ITEM}`,
      `PATCH ${ITEM}`,
      `PUT ${ITEM}`,
      `POST ${SECRETS}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "IdentityProvider_ListByService",
      "IdentityProvider_Delete",
      "IdentityProvider_Get",
      "IdentityProvider_GetEntityTag",
      "IdentityProvider_Update",
      "IdentityProvider_CreateOrUpdate",
      "IdentityProvider_ListSecrets",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listIdentityProviders hits the collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listIdentityProviders(base);
    expect(result.value?.[0]?.clientId).toBe("client-id");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/identityProviders`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getIdentityProvider returns the body and the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 200, { ETag: "etag-7" }));
    const client = createClient({ fetch });
    const result = await client.getIdentityProvider({ ...base, identityProviderName: "aad" });
    expect(result.etag).toBe("etag-7");
    expect(result.body.clientSecret).toBe("client-secret");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/identityProviders/aad")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("getIdentityProviderEntityTag sends a HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-9" } })
    );
    const client = new OrchidClient({ fetch });
    const etag = await client.getIdentityProviderEntityTag({ ...base, identityProviderName: "aadB2C" });
    expect(etag).toBe("etag-9");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/identityProviders/aadB2C")).toBe(true);
  });

  test("getIdentityProviderEntityTag surfaces ApiError on failure", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch });
    const error = await client
      .getIdentityProviderEntityTag({ ...base, identityProviderName: "aad" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("createOrUpdateIdentityProvider sends a PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...PROVIDER, id: "/id" }, 201, { ETag: "etag-1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateIdentityProvider({
      ...base,
      identityProviderName: "google",
      parameters: { clientId: "id", clientSecret: "secret" },
    });
    expect(result?.id).toBe("/id");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "id", clientSecret: "secret" });
  });

  test("createOrUpdateIdentityProvider forwards If-Match when updating", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateIdentityProvider({
      ...base,
      identityProviderName: "google",
      ifMatch: "etag-2",
      parameters: { clientId: "id", clientSecret: "secret" },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("updateIdentityProvider sends a PATCH with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.updateIdentityProvider({
      ...base,
      identityProviderName: "aad",
      ifMatch: "*",
      parameters: { clientId: "new-id" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "new-id" });
  });

  test("deleteIdentityProvider sends a DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.deleteIdentityProvider({ ...base, identityProviderName: "twitter", ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/identityProviders/twitter")).toBe(true);
  });

  test("listIdentityProviderSecrets posts to listSecrets and returns the secret", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "XXXXXXX" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listIdentityProviderSecrets({ ...base, identityProviderName: "aadB2C" });
    expect(result.clientSecret).toBe("XXXXXXX");
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/identityProviders/aadB2C/listSecrets")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    await client.listIdentityProviders(base, { apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listIdentityProviders(base);
    expect(result).toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIdentityProviders(base).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listIdentityProviders(base)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listIdentityProviders(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listIdentityProviders({ ...base, resourceGroupName: "../other" })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects unknown identity provider names", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getIdentityProvider({ ...base, identityProviderName: "okta" as "aad" })
    ).rejects.toThrow("Invalid identityProviderName");
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listIdentityProviders({ ...base, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listIdentityProviders(base)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listIdentityProviders(base, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_identity_provider_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(base);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("put handler forwards the identity provider contract", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_identity_provider_create_or_update");
    if (!tool) {
      throw new Error("create-or-update tool missing");
    }
    const result = await tool.handler({
      ...base,
      identityProviderName: "facebook",
      parameters: { clientId: "fb-id", clientSecret: "fb-secret" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "fb-id", clientSecret: "fb-secret" });
  });

  test("head handler returns the entity tag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-5" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_identity_provider_get_entity_tag", {
      ...base,
      identityProviderName: "aad",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("etag-5");
  });

  test("secrets handler posts to listSecrets and returns the secret", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "XXXXXXX" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_identity_provider_list_secrets", {
      ...base,
      identityProviderName: "aadB2C",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ clientSecret: "XXXXXXX" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/identityProviders/aadB2C/listSecrets")).toBe(
      true
    );
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST)).fetch }));
    const invalid = await server.callTool("api_management_identity_provider_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_identity_provider_delete", {
      ...base,
      identityProviderName: "aad",
      ifMatch: "*",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});

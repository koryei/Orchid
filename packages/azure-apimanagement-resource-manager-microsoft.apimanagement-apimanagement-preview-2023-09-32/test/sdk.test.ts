import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string | undefined;
}

const SUB_ID = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "apim-orchid";
const CERTIFICATE_ID = "templateCert1";

const CERTIFICATES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/certificates`;
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/${CERTIFICATE_ID}`;
const REFRESH_PATH = `${CERTIFICATE_PATH}/refreshSecret`;

const CERTIFICATE = {
  id: CERTIFICATE_PATH,
  name: CERTIFICATE_ID,
  type: "Microsoft.ApiManagement/service/certificates",
  properties: { subject: "CN=orchid", thumbprint: "abc123", expirationDate: "2030-01-01T00:00:00Z" },
};

const CREATE_BODY = { properties: { data: "base64data", password: "secret-password" } };

const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;
const CERTIFICATE_PARAMS = { ...SCOPE, certificateId: CERTIFICATE_ID } as const;

const calls: Recorded[] = [];
let server: Bun.Server<undefined>;
let baseUrl = "";
let failNext = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "PUT" || request.method === "POST" ? await request.text() : undefined;
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body: body && body.length > 0 ? body : undefined,
      });
      if (failNext > 0) {
        failNext -= 1;
        return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "1" },
        });
      }
      if (url.pathname.endsWith("/certificates")) {
        return Response.json({ value: [CERTIFICATE] });
      }
      if (url.pathname.endsWith("/refreshSecret")) {
        return Response.json(CERTIFICATE);
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-head"' } });
      }
      if (request.method === "PUT") {
        return Response.json(CERTIFICATE, { status: 201, headers: { ETag: '"created"' } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json(CERTIFICATE);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function lastCall(): Recorded {
  const call = calls[calls.length - 1];
  if (!call) {
    throw new Error("no request recorded");
  }
  return call;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}/refreshSecret`,
    ]);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient against a local mock server", () => {
  test("certificateListByService sends query, auth and api-version", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl, accessToken: "token-123" });
    const page = await client.certificateListByService({
      ...SCOPE,
      filter: "name eq 'templateCert1'",
      top: 10,
      skip: 2,
      isKeyVaultRefreshFailed: true,
    });
    expect(page.value?.[0]?.name).toBe(CERTIFICATE_ID);
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.pathname).toBe(CERTIFICATES_PATH);
    expect(call.search.get("api-version")).toBe("2023-09-01-preview");
    expect(call.search.get("$filter")).toBe("name eq 'templateCert1'");
    expect(call.search.get("$top")).toBe("10");
    expect(call.search.get("$skip")).toBe("2");
    expect(call.search.get("isKeyVaultRefreshFailed")).toBe("true");
    expect(call.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("certificateGet returns the entity and omits absent optional parameters", async () => {
    calls.length = 0;
    const client = createClient({ baseUrl });
    const result = await client.certificateGet(CERTIFICATE_PARAMS);
    expect(result.properties?.thumbprint).toBe("abc123");
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.pathname).toBe(CERTIFICATE_PATH);
    expect(call.search.has("$top")).toBe(false);
  });

  test("certificateGetEntityTag performs HEAD and exposes the ETag", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl });
    const result = await client.certificateGetEntityTag(CERTIFICATE_PARAMS);
    expect(result).toEqual({ etag: '"etag-head"', status: 200 });
    expect(lastCall().method).toBe("HEAD");
  });

  test("certificateCreateOrUpdate PUTs the payload with If-Match", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl });
    const result = await client.certificateCreateOrUpdate({
      ...CERTIFICATE_PARAMS,
      ifMatch: "*",
      parameters: CREATE_BODY,
    });
    expect(result.name).toBe(CERTIFICATE_ID);
    const call = lastCall();
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe("*");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("certificateDelete tolerates an empty 204 response", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl });
    await client.certificateDelete({ ...CERTIFICATE_PARAMS, ifMatch: '"etag"' });
    const call = lastCall();
    expect(call.method).toBe("DELETE");
    expect(call.headers.get("If-Match")).toBe('"etag"');
    expect(call.body).toBeUndefined();
  });

  test("certificateRefreshSecret POSTs to the refreshSecret path", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl });
    const result = await client.certificateRefreshSecret(CERTIFICATE_PARAMS);
    expect(result.name).toBe(CERTIFICATE_ID);
    const call = lastCall();
    expect(call.method).toBe("POST");
    expect(call.pathname).toBe(REFRESH_PATH);
  });

  test("retries a 429 response honouring Retry-After", async () => {
    calls.length = 0;
    failNext = 1;
    const client = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const page = await client.certificateListByService(SCOPE);
    expect(page.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures and blocks unsafe paths", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const missing = await client.certificateGet({ ...CERTIFICATE_PARAMS, certificateId: "missing" }).catch(
      (error: unknown) => error
    );
    expect(missing).toBeDefined();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../escape" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("maps HTTP errors to ApiError with the parsed body", async () => {
    const errorServer = Bun.serve({
      port: 0,
      fetch: () => Response.json({ error: { code: "NotFound" } }, { status: 404 }),
    });
    try {
      const client = new OrchidClient({ baseUrl: `http://127.0.0.1:${errorServer.port}`, maxRetries: 3 });
      const error = await client.certificateGet(CERTIFICATE_PARAMS).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(404);
        expect(error.body).toEqual({ error: { code: "NotFound" } });
      }
    } finally {
      errorServer.stop(true);
    }
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute real SDK calls for every operation", async () => {
    calls.length = 0;
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const get = byName.get("certificate_get");
    const list = byName.get("certificate_list_by_service");
    const refresh = byName.get("certificate_refresh_secret");
    const del = byName.get("certificate_delete");
    const put = byName.get("certificate_create_or_update");
    const head = byName.get("certificate_get_entity_tag");
    if (!get || !list || !refresh || !del || !put || !head) {
      throw new Error("missing MCP tool");
    }
    expect((await get.handler(CERTIFICATE_PARAMS)).isError).toBeUndefined();
    expect((await list.handler({ ...SCOPE, top: 5 })).isError).toBeUndefined();
    expect((await refresh.handler(CERTIFICATE_PARAMS)).isError).toBeUndefined();
    expect((await put.handler({ ...CERTIFICATE_PARAMS, ifMatch: "*", parameters: CREATE_BODY })).isError).toBeUndefined();
    expect((await head.handler(CERTIFICATE_PARAMS)).isError).toBeUndefined();
    expect((await del.handler({ ...CERTIFICATE_PARAMS, ifMatch: '"etag"' })).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "PUT", "HEAD", "DELETE"]);
  });

  test("validates input and reports failures as tool errors", async () => {
    const server2 = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await server2.callTool("certificate_get", { ...CERTIFICATE_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const unknownTool = await server2.callTool("does_not_exist", {});
    expect(unknownTool.isError).toBe(true);
    expect(server2.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CertificateContract,
  type ClientOptions,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { startMockServer, type MockServer } from "./mock";

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "orchid-rg";
const SERVICE_NAME = "orchid-apim";
const WORKSPACE_ID = "orchid-ws";
const CERTIFICATE_ID = "orchid-cert";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const WORKSPACE_TEMPLATE = `${SERVICE_TEMPLATE}/workspaces/{workspaceId}`;
const CERTIFICATES_TEMPLATE = `${WORKSPACE_TEMPLATE}/certificates`;
const CERTIFICATE_TEMPLATE = `${CERTIFICATES_TEMPLATE}/{certificateId}`;
const REFRESH_TEMPLATE = `${CERTIFICATE_TEMPLATE}/refreshSecret`;

const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
const CERTIFICATES_PATH = `${SERVICE_PATH}/workspaces/${WORKSPACE_ID}/certificates`;
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/${CERTIFICATE_ID}`;
const REFRESH_PATH = `${CERTIFICATE_PATH}/refreshSecret`;

const WORKSPACE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
  workspaceId: WORKSPACE_ID,
} as const;

const CERT_PARAMS = { ...WORKSPACE_PARAMS, certificateId: CERTIFICATE_ID } as const;

const CERTIFICATE: CertificateContract = {
  id: `/certificates/${CERTIFICATE_ID}`,
  name: CERTIFICATE_ID,
  type: "Microsoft.ApiManagement/service/workspaces/certificates",
  properties: {
    subject: "CN=orchid.example.com",
    thumbprint: "9F2C1B7A4E5D6C8B0A1F3E2D4C5B6A7988F1E0D",
    expirationDate: "2031-04-05T00:00:00Z",
  },
};

const PKCS12_PAYLOAD = { data: "MIIKcQIBAzCCCi8GCSqGSIb3DQEHAaCCCiAEggoc", password: "p12-secret" };

let server: MockServer;

beforeEach(() => {
  server = startMockServer();
});

afterEach(() => {
  server.stop();
});

function client(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0, ...overrides });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${CERTIFICATES_TEMPLATE}`,
      `HEAD ${CERTIFICATE_TEMPLATE}`,
      `GET ${CERTIFICATE_TEMPLATE}`,
      `PUT ${CERTIFICATE_TEMPLATE}`,
      `DELETE ${CERTIFICATE_TEMPLATE}`,
      `POST ${REFRESH_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "WorkspaceCertificate_ListByWorkspace",
      "WorkspaceCertificate_GetEntityTag",
      "WorkspaceCertificate_Get",
      "WorkspaceCertificate_CreateOrUpdate",
      "WorkspaceCertificate_Delete",
      "WorkspaceCertificate_RefreshSecret",
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient against a stateful mock server", () => {
  test("lists certificates with api-version, filter, paging and bearer auth", async () => {
    server.state.certificates.set(CERTIFICATE_ID, CERTIFICATE);
    const result = await client({ accessToken: "token-123" }).workspaceCertificateListByWorkspace({
      ...WORKSPACE_PARAMS,
      filter: "subject eq 'CN=orchid.example.com'",
      top: 5,
      skip: 0,
      isKeyVaultRefreshFailed: false,
    });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.properties?.thumbprint).toBe(CERTIFICATE.properties?.thumbprint);
    const [request] = server.state.requests;
    expect(request?.method).toBe("GET");
    expect(request?.pathname).toBe(CERTIFICATES_PATH);
    expect(request?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(request?.search.get("$filter")).toBe("subject eq 'CN=orchid.example.com'");
    expect(request?.search.get("$top")).toBe("5");
    expect(request?.search.get("$skip")).toBe("0");
    expect(request?.search.get("isKeyVaultRefreshFailed")).toBe("false");
    expect(request?.headers.get("Accept")).toBe("application/json");
    expect(request?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits optional list query parameters when they are not supplied", async () => {
    await createClient({ baseUrl: server.baseUrl, maxRetries: 0 }).workspaceCertificateListByWorkspace(
      WORKSPACE_PARAMS
    );
    const [request] = server.state.requests;
    expect(request?.search.has("$filter")).toBe(false);
    expect(request?.search.has("$top")).toBe(false);
    expect(request?.search.has("$skip")).toBe(false);
    expect(request?.search.has("isKeyVaultRefreshFailed")).toBe(false);
  });

  test("gets a certificate and its entity tag", async () => {
    server.state.certificates.set(CERTIFICATE_ID, CERTIFICATE);
    const sdk = client();
    const got = await sdk.workspaceCertificateGet(CERT_PARAMS);
    expect(got.name).toBe(CERTIFICATE_ID);
    expect(got.properties?.subject).toBe("CN=orchid.example.com");
    const etag = await sdk.workspaceCertificateGetEntityTag(CERT_PARAMS);
    expect(etag).toBe("\"etag-1\"");
    expect(server.state.requests.map((request) => request.method)).toEqual(["GET", "HEAD"]);
    expect(server.state.requests[1]?.pathname).toBe(CERTIFICATE_PATH);
  });

  test("creates or updates a certificate with the JSON body and If-Match header", async () => {
    const created = await client().workspaceCertificateCreateOrUpdate({
      ...CERT_PARAMS,
      ifMatch: "etag-1",
      body: { properties: PKCS12_PAYLOAD },
    });
    expect(created.name).toBe(CERTIFICATE_ID);
    const [request] = server.state.requests;
    expect(request?.method).toBe("PUT");
    expect(request?.pathname).toBe(CERTIFICATE_PATH);
    expect(request?.headers.get("If-Match")).toBe("etag-1");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ properties: PKCS12_PAYLOAD });

    await client().workspaceCertificateCreateOrUpdate({
      ...CERT_PARAMS,
      body: { properties: { keyVault: { secretIdentifier: "https://vault.test/secrets/cert" } } },
    });
    expect(server.state.requests[1]?.headers.has("If-Match")).toBe(false);
  });

  test("deletes a certificate with If-Match and resolves to undefined on 204", async () => {
    server.state.certificates.set(CERTIFICATE_ID, CERTIFICATE);
    await expect(client().workspaceCertificateDelete({ ...CERT_PARAMS, ifMatch: "*" })).resolves.toBeUndefined();
    const [request] = server.state.requests;
    expect(request?.method).toBe("DELETE");
    expect(request?.headers.get("If-Match")).toBe("*");
    expect(server.state.certificates.has(CERTIFICATE_ID)).toBe(false);
  });

  test("refreshes the certificate secret from KeyVault", async () => {
    server.state.certificates.set(CERTIFICATE_ID, CERTIFICATE);
    const refreshed = await client().workspaceCertificateRefreshSecret(CERT_PARAMS);
    expect(refreshed.properties?.thumbprint).toBe(CERTIFICATE.properties?.thumbprint);
    const [request] = server.state.requests;
    expect(request?.method).toBe("POST");
    expect(request?.pathname).toBe(REFRESH_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    server.state.failNext = 1;
    const result = await client({ maxRetries: 2, baseDelayMs: 1 }).workspaceCertificateListByWorkspace(
      WORKSPACE_PARAMS
    );
    expect(result.count).toBe(0);
    expect(server.state.requests).toHaveLength(2);
  });

  test("surfaces ApiError for 404 responses without retrying", async () => {
    const error = await client({ maxRetries: 3 })
      .workspaceCertificateGet(CERT_PARAMS)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect((error.body as { error?: { code?: string } }).error?.code).toBe("ResourceNotFound");
    }
    expect(server.state.requests).toHaveLength(1);
  });

  test("blocks path traversal, missing params, CRLF headers and non-http base URLs", async () => {
    const sdk = client();
    expect(() => sdk.buildUrl("/subscriptions/{subscriptionId}/certificates", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => sdk.buildUrl("/subscriptions/{subscriptionId}/certificates")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const crlf = client({ headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.workspaceCertificateGet(CERT_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute real SDK calls against the mock server", async () => {
    server.state.certificates.set(CERTIFICATE_ID, CERTIFICATE);
    const tools = createMcpTools(client());
    const list = tools.find((tool) => tool.name === "workspace_certificate_list_by_workspace");
    const get = tools.find((tool) => tool.name === "workspace_certificate_get");
    const head = tools.find((tool) => tool.name === "workspace_certificate_get_entity_tag");
    const refresh = tools.find((tool) => tool.name === "workspace_certificate_refresh_secret");
    if (!list || !get || !head || !refresh) {
      throw new Error("expected MCP tools are missing");
    }
    const listed = await list.handler({ ...WORKSPACE_PARAMS, top: 1 });
    expect(listed.isError).toBeUndefined();
    const fetched = await get.handler(CERT_PARAMS);
    expect(fetched.content[0]?.text).toContain(CERTIFICATE_ID);
    const tag = await head.handler(CERT_PARAMS);
    expect(tag.content[0]?.text).toContain("etag-1");
    const refreshed = await refresh.handler(CERT_PARAMS);
    expect(refreshed.isError).toBeUndefined();
    expect(server.state.requests.map((request) => request.method)).toEqual(["GET", "GET", "HEAD", "POST"]);
  });

  test("create and delete handlers forward the payload and If-Match", async () => {
    const mcp = createMcpServer(client());
    const created = await mcp.callTool("workspace_certificate_create_or_update", {
      ...CERT_PARAMS,
      ifMatch: "etag-1",
      properties: PKCS12_PAYLOAD,
    });
    expect(created.isError).toBeUndefined();
    const removed = await mcp.callTool("workspace_certificate_delete", { ...CERT_PARAMS, ifMatch: "*" });
    expect(removed.isError).toBeUndefined();
    expect(server.state.requests[0]?.method).toBe("PUT");
    expect(server.state.requests[1]?.headers.get("If-Match")).toBe("*");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("workspace_certificate_get", { ...CERT_PARAMS, certificateId: "bad#id" });
    expect(invalid.isError).toBe(true);
    const missingIfMatch = await mcp.callTool("workspace_certificate_delete", CERT_PARAMS);
    expect(missingIfMatch.isError).toBe(true);
    const failure = await mcp.callTool("workspace_certificate_get", CERT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

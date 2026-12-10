import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AutomationCertificateClient,
  SDK_ENDPOINTS,
  createClient,
  type CertificateCreateOrUpdateParameters,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCOUNT_NAME,
  ACCOUNT_PATH,
  CERTIFICATE,
  CERTIFICATE_LIST,
  CERTIFICATE_PATH,
  CERT_NAME,
  RESOURCE_GROUP,
  SUB_ID,
  UPDATE_PARAMETERS,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const CERT_TEMPLATE = `${ACCOUNT_TEMPLATE}/certificates/{certificateName}`;

const ACCOUNT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  automationAccountName: ACCOUNT_NAME,
} as const;

const CERT_PARAMS = { ...ACCOUNT_PARAMS, certificateName: CERT_NAME } as const;

const CREATE_PARAMETERS: CertificateCreateOrUpdateParameters = {
  name: CERT_NAME,
  properties: { base64Value: "MIIC...base64", description: "Sample Cert", isExportable: false },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${ACCOUNT_TEMPLATE}/certificates`,
      `DELETE ${CERT_TEMPLATE}`,
      `GET ${CERT_TEMPLATE}`,
      `PATCH ${CERT_TEMPLATE}`,
      `PUT ${CERT_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(5);
  });
});

describe("AutomationCertificateClient", () => {
  test("listByAutomationAccount sends api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE_LIST));
    const client = new AutomationCertificateClient({ fetch, accessToken: "token-123" });
    const result = await client.listByAutomationAccount(ACCOUNT_PARAMS);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/certificates`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getCertificate interpolates every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new AutomationCertificateClient({ fetch });
    const certificate = await client.getCertificate(CERT_PARAMS);
    expect(certificate.properties?.thumbprint).toBe("thumbprint of cert");
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateCertificate sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE, 201));
    const client = new AutomationCertificateClient({ fetch });
    const created = await client.createOrUpdateCertificate(CERT_PARAMS, CREATE_PARAMETERS);
    expect(created.name).toBe(CERT_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_PARAMETERS);
  });

  test("updateCertificate uses PATCH and deleteCertificate tolerates 200 with no body", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(CERTIFICATE)
    );
    const client = new AutomationCertificateClient({ fetch });
    const updated = await client.updateCertificate(CERT_PARAMS, UPDATE_PARAMETERS);
    expect(updated.properties?.description).toBe("Sample Cert");
    const deleted = await client.deleteCertificate(CERT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(CERTIFICATE)
    );
    const client = new AutomationCertificateClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCertificate(CERT_PARAMS)).resolves.toEqual(CERTIFICATE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new AutomationCertificateClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByAutomationAccount(ACCOUNT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new AutomationCertificateClient({ fetch, maxRetries: 3 });
    await expect(client.getCertificate(CERT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AutomationCertificateClient({ fetch, maxRetries: 0 });
    await expect(client.listByAutomationAccount(ACCOUNT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new AutomationCertificateClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new AutomationCertificateClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/certificates")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AutomationCertificateClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByAutomationAccount(ACCOUNT_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getCertificate(CERT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("certificate_list_by_automation_account executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CERTIFICATE_LIST));
    const tools = createMcpTools(new AutomationCertificateClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_list_by_automation_account");
    if (!tool) {
      throw new Error("certificate_list_by_automation_account tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CERTIFICATE_LIST));
  });

  test("certificate_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new AutomationCertificateClient({ fetch }));
    const invalid = await server.callTool("certificate_get", { ...ACCOUNT_PARAMS, certificateName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificate_get", { ...CERT_PARAMS });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("certificate_create_or_update, certificate_update and certificate_delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(CERTIFICATE)
    );
    const server = createMcpServer(new AutomationCertificateClient({ fetch }));
    const created = await server.callTool("certificate_create_or_update", {
      ...CERT_PARAMS,
      parameters: CREATE_PARAMETERS,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CERT_NAME);
    const updated = await server.callTool("certificate_update", {
      ...CERT_PARAMS,
      parameters: UPDATE_PARAMETERS,
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("certificate_delete", { ...CERT_PARAMS });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new AutomationCertificateClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

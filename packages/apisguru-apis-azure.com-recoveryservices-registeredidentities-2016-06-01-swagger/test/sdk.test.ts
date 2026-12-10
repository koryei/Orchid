import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VaultCertificateResponse,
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

const CERTIFICATE: VaultCertificateResponse = {
  id: "/Subscriptions/sub/resourceGroups/rg/providers/Microsoft.RecoveryServices/vaults/vault/certificates/cert",
  name: "cert",
  type: "Microsoft.RecoveryServices/vaults/certificates",
  properties: {
    authType: "AzureActiveDirectory",
    friendlyName: "",
    issuer: "CN=Windows Azure Tools",
    resourceId: 8726350008099341000,
    subject: "CN=Windows Azure Tools",
    thumbprint: "019FE9BAD18A5A09A5CA53B593AF66331F3054AF",
    validFrom: "2017-12-18T14:47:53+05:30",
    validTo: "2017-12-23T14:57:53+05:30",
  },
};

const SCOPE = {
  subscriptionId: "77777777-d41f-4550-9f70-7708a3a2283b",
  resourceGroupName: "BCDRIbzRG",
  vaultName: "BCDRIbzVault",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/certificates/{certificateName}",
      "DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/registeredIdentities/{identityName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("vaultCertificatesCreate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    const result = await client.vaultCertificatesCreate({
      ...SCOPE,
      certificateName: "vault credentials",
      body: { properties: { authType: "AzureActiveDirectory", certificate: "Zm9v" } },
    });
    expect(result).toEqual(CERTIFICATE);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/Subscriptions/${SCOPE.subscriptionId}/resourceGroups/BCDRIbzRG/providers/Microsoft.RecoveryServices/vaults/BCDRIbzVault/certificates/vault%20credentials`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      properties: { authType: "AzureActiveDirectory", certificate: "Zm9v" },
    });
  });

  test("registeredIdentitiesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const result = await client.registeredIdentitiesDelete({ ...SCOPE, identityName: "dpmcontainer01" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/Subscriptions/${SCOPE.subscriptionId}/resourceGroups/BCDRIbzRG/providers/Microsoft.RecoveryServices/vaults/BCDRIbzVault/registeredIdentities/dpmcontainer01`
    );
  });

  test("sends the bearer token and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.vaultCertificatesCreate({
      ...SCOPE,
      certificateName: "cert",
      body: {},
      apiVersion: "2016-06-01",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-06-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CERTIFICATE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.vaultCertificatesCreate({ ...SCOPE, certificateName: "cert", body: {} })
    ).resolves.toEqual(CERTIFICATE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .registeredIdentitiesDelete({ ...SCOPE, identityName: "identity" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.registeredIdentitiesDelete({ ...SCOPE, identityName: "identity" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.vaultCertificatesCreate({ ...SCOPE, certificateName: "cert", body: {} })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Subscriptions/sub")).toThrow("Unsupported protocol");
    expect(() =>
      client.registeredIdentitiesDelete({ ...SCOPE, vaultName: "", identityName: "identity" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects a non-object certificate body", async () => {
    const { fetch } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    await expect(
      client.vaultCertificatesCreate({
        ...SCOPE,
        certificateName: "cert",
        body: "not-an-object" as unknown as Record<string, never>,
      })
    ).rejects.toThrow("certificate request body must be an object");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.registeredIdentitiesDelete({ ...SCOPE, identityName: "identity" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(2);
    expect(keys).toContain(
      "PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/certificates/{certificateName}"
    );
    expect(keys).toContain(
      "DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/registeredIdentities/{identityName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vault_certificates_create handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vault_certificates_create");
    if (!tool) {
      throw new Error("vault_certificates_create tool missing");
    }
    const result = await tool.handler({
      ...SCOPE,
      certificateName: "cert",
      body: { properties: { authType: "AAD" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CERTIFICATE));
    expect(calls[0]?.method).toBe("PUT");
  });

  test("registered_identities_delete validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("registered_identities_delete", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("registered_identities_delete", {
      ...SCOPE,
      identityName: "identity",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("registered_identities_delete", {
      ...SCOPE,
      identityName: "identity",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(server.listTools()).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});

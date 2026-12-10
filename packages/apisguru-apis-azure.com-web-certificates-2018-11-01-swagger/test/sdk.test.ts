import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Certificate,
  type CertificateCollection,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const CERTIFICATE: Certificate = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/certificates/testc6282",
  location: "East US",
  name: "testc6282",
  properties: {
    password: "cert-password",
    hostNames: ["ServerCert"],
    subjectName: "ServerCert",
    thumbprint: "FE703D7411A44163B6D32B3AD9B03E175886EBFE",
    expirationDate: "2039-12-31T23:59:59+00:00",
  },
  type: "Microsoft.Web/certificates",
};

const COLLECTION: CertificateCollection = { value: [CERTIFICATE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("certificatesList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesList({ subscriptionId: "sub-id" });
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-id/providers/Microsoft.Web/certificates");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("certificatesListByResourceGroup interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = createClient({ fetch });
    const result = await client.certificatesListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg one",
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Web/certificates"
    );
  });

  test("certificatesGet uses GET on the certificate path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.certificatesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "testc6282",
    });
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/certificates/testc6282"
    );
  });

  test("certificatesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "testc6282",
      body: CERTIFICATE,
    });
    expect(result.name).toBe("testc6282");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CERTIFICATE);
  });

  test("certificatesUpdate issues PATCH with the patch body", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "testc6282",
      body: { properties: { password: "cert-password" } },
    });
    expect(result.properties?.password).toBe("cert-password");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { password: "cert-password" } });
  });

  test("certificatesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "testc6282",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CERTIFICATE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.certificatesGet({ subscriptionId: "s", resourceGroupName: "rg", name: "n" })
    ).resolves.toEqual(CERTIFICATE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.certificatesList({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.certificatesList({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.certificatesList({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Web/certificates")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() =>
      httpClient.certificatesGet({ subscriptionId: "", resourceGroupName: "rg", name: "n" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.certificatesList({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.certificatesList({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("certificates_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificates_list");
    if (!tool) {
      throw new Error("certificates_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("certificates_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificates_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("certificates_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      name: "n",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("certificates_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(COLLECTION)).fetch }));
    const ok = await server.callTool("certificates_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(COLLECTION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("certificates_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificates_delete");
    if (!tool) {
      throw new Error("certificates_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "testc6282",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("certificates_create_or_update and certificates_update forward bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("certificates_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "testc6282",
      body: CERTIFICATE,
    });
    expect(created.isError).toBeUndefined();
    const patched = await server.callTool("certificates_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "testc6282",
      body: { properties: { password: "cert-password" } },
    });
    expect(patched.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { password: "cert-password" } });
  });
});

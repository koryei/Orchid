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

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const RG = "testrg123";

const CERTIFICATE: Certificate = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/certificates/testc6282`,
  location: "East US",
  name: "testc6282",
  type: "Microsoft.Web/certificates",
  properties: { hostNames: ["ServerCert"], thumbprint: "FE703D7411A44163B6D32B3AD9B03E175886EBFE" },
};

const COLLECTION: CertificateCollection = { value: [CERTIFICATE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("certificatesList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesList({ subscriptionId: SUB });
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/certificates`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("certificatesListByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = createClient({ fetch });
    const result = await client.certificatesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      apiVersion: "2018-02-01",
    });
    expect(result).toEqual(COLLECTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Web/certificates"
    );
  });

  test("certificatesGet uses GET and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.certificatesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
    });
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/certificates/testc6282`
    );
  });

  test("certificatesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
      body: { location: "East US", properties: { password: "secret", serverFarmId: "plan" } },
    });
    expect(result.location).toBe("East US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US",
      properties: { password: "secret", serverFarmId: "plan" },
    });
  });

  test("certificatesUpdate issues PATCH with the patch resource", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
      body: { properties: { hostNames: ["ServerCert"] } },
    });
    expect(result.name).toBe("testc6282");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { hostNames: ["ServerCert"] } });
  });

  test("certificatesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.certificatesList({ subscriptionId: SUB })).resolves.toEqual(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.certificatesList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.certificatesGet({ subscriptionId: SUB, resourceGroupName: RG, name: "testc6282" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.certificatesList({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Web/certificates")).toThrow(
      "Unsupported protocol"
    );
    const https = new OrchidClient({ fetch: mockFetch(() => json(COLLECTION)).fetch });
    expect(() => https.certificatesList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({
      fetch: mockFetch(() => json(COLLECTION)).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    return expect(crlf.certificatesList({ subscriptionId: SUB })).rejects.toThrow(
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
      client.certificatesList({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(6);
    expect(new Set(keys).size).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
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
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("certificates_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "404", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificates_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("certificates_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("certificates_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(COLLECTION)).fetch }));
    const ok = await server.callTool("certificates_list_by_resource_group", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(COLLECTION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("create_or_update, update and delete handlers issue the right verbs", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("certificates_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
      body: { location: "East US" },
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe("null");
    const updated = await server.callTool("certificates_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
      body: { kind: "certificate" },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("certificates_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: "testc6282",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });
});

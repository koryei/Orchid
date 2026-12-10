import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const RG = "testrg123";
const NAME = "testc6282";

const collection: CertificateCollection = {
  value: [
    {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/certificates/${NAME}`,
      location: "East US",
      name: NAME,
      properties: { hostNames: ["ServerCert"], thumbprint: "FE703D7411A44163B6D32B3AD9B03E175886EBFE" },
      type: "Microsoft.Web/certificates",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCertificates hits the subscription route with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.listCertificates({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/certificates`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listCertificatesByResourceGroup encodes the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = createClient({ fetch });
    await client.listCertificatesByResourceGroup({ subscriptionId: SUB, resourceGroupName: "rg with space" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.Web/certificates`
    );
  });

  test("getCertificate serializes the certificate name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(collection.value[0]));
    const client = new OrchidClient({ fetch, bearerToken: "token-123" });
    const certificate = await client.getCertificate({ subscriptionId: SUB, resourceGroupName: RG, name: NAME });
    expect(certificate.name).toBe(NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/certificates/${NAME}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createOrUpdateCertificate sends a PUT body and parses the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...collection.value[0], location: "West US" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateCertificate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: NAME,
      body: { location: "West US", properties: { hostNames: ["ServerCert"] } },
    });
    expect(result.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { hostNames: ["ServerCert"] },
    });
  });

  test("updateCertificate sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json(collection.value[0]));
    const client = new OrchidClient({ fetch });
    await client.updateCertificate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: NAME,
      body: { properties: { password: "secret" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { password: "secret" } });
  });

  test("deleteCertificate resolves for 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCertificate({ subscriptionId: SUB, resourceGroupName: RG, name: NAME })).resolves.toBe(
      undefined
    );
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCertificates({ subscriptionId: SUB })).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCertificate({ subscriptionId: SUB, resourceGroupName: RG, name: NAME }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCertificates({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCertificates({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCertificates({ subscriptionId: SUB }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/certificates")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ bearerToken: "abc\r\nX-Evil: 1", maxRetries: 0 });
    await expect(injected.listCertificates({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("skips empty query values and honours the per-call apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await client.listCertificates({ subscriptionId: SUB, apiVersion: "2021-02-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2021-02-01");
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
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

  test("certificates_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificates_list");
    if (!tool) {
      throw new Error("certificates_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(collection);
  });

  test("certificates_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificates_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificates_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("certificates_delete handler reports ok for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificates_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("certificates_update handler rejects a body with wrong field types", async () => {
    const { fetch, calls } = mockFetch(() => json(collection.value[0]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("certificates_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: NAME,
      body: { properties: { password: 42 } },
    });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("certificates_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: NAME,
      body: { properties: { password: "secret" } },
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("certificates_create_or_update handler forwards the certificate body", async () => {
    const { fetch, calls } = mockFetch(() => json(collection.value[0]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificates_create_or_update");
    if (!tool) {
      throw new Error("certificates_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: NAME,
      body: { location: "East US", properties: { password: "secret" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US",
      properties: { password: "secret" },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

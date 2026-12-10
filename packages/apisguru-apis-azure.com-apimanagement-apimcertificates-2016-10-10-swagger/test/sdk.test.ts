import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CERTIFICATE,
  CERTIFICATE_ID,
  CERTIFICATES,
  CERTIFICATES_TEMPLATE,
  CERTIFICATE_PAYLOAD,
  CERTIFICATE_PATH,
  CERTIFICATES_PATH,
  CERTIFICATE_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";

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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const CERT_PARAMS = { ...SERVICE_PARAMS, certificateId: CERTIFICATE_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${CERTIFICATES_TEMPLATE}`,
      `DELETE ${CERTIFICATE_TEMPLATE}`,
      `GET ${CERTIFICATE_TEMPLATE}`,
      `PUT ${CERTIFICATE_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("certificatesListByService hits the certificates path with api-version, filter and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATES));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.certificatesListByService({
      ...SERVICE_PARAMS,
      filter: "subject eq 'CN=orchid.example.com'",
      top: 5,
      skip: 0,
    });
    expect(result).toEqual(CERTIFICATES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CERTIFICATES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("subject eq 'CN=orchid.example.com'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits optional list query parameters when they are not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATES));
    await createClient({ fetch }).certificatesListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$skip")).toBe(false);
  });

  test("certificatesGet returns the certificate contract", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    const result = await client.certificatesGet(CERT_PARAMS);
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("certificatesDelete sends If-Match and resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.certificatesDelete({ ...CERT_PARAMS, ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);
  });

  test("certificatesCreateOrUpdate PUTs the JSON body with optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.certificatesCreateOrUpdate({
      ...CERT_PARAMS,
      ifMatch: "etag-1",
      body: CERTIFICATE_PAYLOAD,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CERTIFICATE_PAYLOAD);
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);

    const second = mockFetch(() => new Response(null, { status: 204 }));
    await new OrchidClient({ fetch: second.fetch }).certificatesCreateOrUpdate({
      ...CERT_PARAMS,
      body: CERTIFICATE_PAYLOAD,
    });
    expect(second.calls[0]?.headers.has("If-Match")).toBe(false);
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.certificatesGet({ ...SERVICE_PARAMS, resourceGroupName: "rg name", certificateId: "c er t" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/certificates/c%20er%20t`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CERTIFICATES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.certificatesListByService(SERVICE_PARAMS)).resolves.toEqual(CERTIFICATES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.certificatesGet(CERT_PARAMS).catch((err: unknown) => err);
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
    await expect(client.certificatesGet(CERT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.certificatesListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, CRLF headers, missing params and non-http base URLs", async () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/certificates", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/certificates")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(CERTIFICATE));
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(crlf.certificatesGet(CERT_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.certificatesListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${CERTIFICATES_TEMPLATE}`,
      `DELETE ${CERTIFICATE_TEMPLATE}`,
      `GET ${CERTIFICATE_TEMPLATE}`,
      `PUT ${CERTIFICATE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("certificates_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CERTIFICATE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificates_get");
    if (!tool) {
      throw new Error("certificates_get tool missing");
    }
    const result = await tool.handler(CERT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CERTIFICATE));
  });

  test("certificates_list_by_service forwards paging options", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATES));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificates_list_by_service", { ...SERVICE_PARAMS, top: 2, skip: 1 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("1");
  });

  test("certificates_create_or_update and delete handlers reach the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("certificates_create_or_update", {
      ...CERT_PARAMS,
      ...CERTIFICATE_PAYLOAD,
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CERTIFICATE_PAYLOAD);

    const removed = await server.callTool("certificates_delete", { ...CERT_PARAMS, ifMatch: "*" });
    expect(removed.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificates_get", { ...CERT_PARAMS, certificateId: "bad#id" });
    expect(invalid.isError).toBe(true);
    const missingIfMatch = await server.callTool("certificates_delete", CERT_PARAMS);
    expect(missingIfMatch.isError).toBe(true);
    const failure = await server.callTool("certificates_get", CERT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

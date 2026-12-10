import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const CERTIFICATES =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/certificates";
const CERTIFICATE = `${CERTIFICATES}/templateCert1`;
const CERTIFICATES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_TEMPLATE = `${CERTIFICATES_TEMPLATE}/{certificateId}`;

const SAMPLE_CERT = {
  id: `${CERTIFICATE}`,
  name: "templateCert1",
  type: "Microsoft.ApiManagement/service/certificates",
  properties: {
    expirationDate: "2017-04-23T17:03:41Z",
    subject: "CN=mutual-authcert",
    thumbprint: "EBA**********************8594A6",
  },
};

const SAMPLE_PAGE = {
  nextLink: "",
  value: [SAMPLE_CERT],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${CERTIFICATES_TEMPLATE}`,
      `DELETE ${CERTIFICATE_TEMPLATE}`,
      `GET ${CERTIFICATE_TEMPLATE}`,
      `HEAD ${CERTIFICATE_TEMPLATE}`,
      `PUT ${CERTIFICATE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Certificate_ListByService",
      "Certificate_Delete",
      "Certificate_Get",
      "Certificate_GetEntityTag",
      "Certificate_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("certificateListByService decodes the page and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.certificateListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(CERTIFICATES);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("certificateListByService forwards $filter, $top and $skip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.certificateListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'cert'",
      top: 10,
      skip: 5,
      apiVersion: "2018-06-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'cert'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("certificateGet returns the entity and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_CERT, 200, { ETag: "etag-1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "s/1" });
    const cert = await client.certificateGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      certificateId: "templateCert1",
    });
    expect(cert).toEqual(SAMPLE_CERT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/certificates/templateCert1")).toBe(true);
  });

  test("certificateGetEntityTag issues HEAD and reads the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"etag-42\"" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const etag = await client.certificateGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "svc",
      certificateId: "templateCert1",
    });
    expect(etag).toBe('W/"etag-42"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("certificateCreateOrUpdate sends the body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_CERT, 201, { ETag: "etag-new" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.certificateCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      certificateId: "tempcert",
      ifMatch: "*",
      body: { properties: { data: "Y2VydA==", password: "secret" } },
    });
    expect(created).toEqual(SAMPLE_CERT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { data: "Y2VydA==", password: "secret" },
    });
  });

  test("certificateDelete returns the status code", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const status = await client.certificateDelete({
      resourceGroupName: "rg1",
      serviceName: "svc",
      certificateId: "tempcert",
      ifMatch: "*",
    });
    expect(status).toBe(204);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.certificateListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .certificateGet({ resourceGroupName: "rg1", serviceName: "svc", certificateId: "c1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.certificateGet({ resourceGroupName: "rg1", serviceName: "svc", certificateId: "c1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.certificateListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.certificateListByService(
        { resourceGroupName: "rg1", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/certificates")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.certificateListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${CERTIFICATES_TEMPLATE}`,
      `GET ${CERTIFICATE_TEMPLATE}`,
      `HEAD ${CERTIFICATE_TEMPLATE}`,
      `PUT ${CERTIFICATE_TEMPLATE}`,
      `DELETE ${CERTIFICATE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("certificate_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "certificate_list_by_service");
    if (!tool) {
      throw new Error("certificate_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
  });

  test("certificate_get, certificate_get_entity_tag, certificate_create_or_update and certificate_delete handlers run", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-7" } });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return json(SAMPLE_CERT);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const base = { resourceGroupName: "rg1", serviceName: "svc", certificateId: "templateCert1" };

    const got = await server.callTool("certificate_get", base);
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(SAMPLE_CERT);

    const tag = await server.callTool("certificate_get_entity_tag", base);
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ etag: "etag-7" });

    const put = await server.callTool("certificate_create_or_update", {
      ...base,
      ifMatch: "*",
      body: { properties: { data: "Y2VydA==", password: "secret" } },
    });
    expect(put.isError).toBeUndefined();
    expect(JSON.parse(put.content[0]?.text ?? "{}")).toEqual(SAMPLE_CERT);

    const del = await server.callTool("certificate_delete", { ...base, ifMatch: "*" });
    expect(JSON.parse(del.content[0]?.text ?? "{}")).toEqual({ status: 200 });

    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD", "PUT", "DELETE"]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("certificate_get", { resourceGroupName: "", serviceName: "svc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificate_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      certificateId: "c1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

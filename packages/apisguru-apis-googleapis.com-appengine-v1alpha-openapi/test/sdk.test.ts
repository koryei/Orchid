import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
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

const SPEC_ENDPOINTS = [
  "GET /v1alpha/apps/{appsId}/authorizedCertificates",
  "POST /v1alpha/apps/{appsId}/authorizedCertificates",
  "DELETE /v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
  "GET /v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
  "PATCH /v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
  "GET /v1alpha/apps/{appsId}/authorizedDomains",
  "GET /v1alpha/apps/{appsId}/domainMappings",
  "POST /v1alpha/apps/{appsId}/domainMappings",
  "DELETE /v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}",
  "GET /v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}",
  "PATCH /v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}",
  "GET /v1alpha/apps/{appsId}/locations",
  "GET /v1alpha/apps/{appsId}/locations/{locationsId}",
  "GET /v1alpha/apps/{appsId}/operations",
  "GET /v1alpha/apps/{appsId}/operations/{operationsId}",
  "GET /v1alpha/projects/{projectsId}/locations",
  "GET /v1alpha/projects/{projectsId}/locations/{locationsId}",
  "GET /v1alpha/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
  "GET /v1alpha/projects/{projectsId}/locations/{locationsId}/operations",
  "GET /v1alpha/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SPEC_ENDPOINTS);
    expect(new Set(keys).size).toBe(SPEC_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("appengine."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("appsLocationsList hits the templated path with query params", async () => {
    const payload = { locations: [{ locationId: "us-central" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.appsLocationsList({ appsId: "myapp", pageSize: 5, filter: "displayName=tokyo" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appengine.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/apps/myapp/locations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are percent-encoded and never leak into the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "example.com" }));
    const client = createClient({ fetch });
    await client.appsDomainMappingsGet({ appsId: "my app", domainMappingsId: "a/b?c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/apps/my%20app/domainMappings/a%2Fb%3Fc");
    expect(url.search).toBe("");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.appsOperationsGet({ appsId: "", operationsId: "op-1" })
    ).rejects.toThrow("Missing required path parameter: appsId");
    expect(calls).toHaveLength(0);
  });

  test("bearer token and api key are applied to writes", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "apps/myapp/domainMappings/example.com" }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token", apiKey: "client-key" });
    const created = await client.appsDomainMappingsCreate(
      { appsId: "myapp", overrideStrategy: "OVERRIDE" },
      { id: "example.com" }
    );
    expect(created.name).toBe("apps/myapp/domainMappings/example.com");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ id: "example.com" }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("overrideStrategy")).toBe("OVERRIDE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.appsOperationsList({ appsId: "myapp" })).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.appsAuthorizedDomainsList({ appsId: "myapp" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.appsAuthorizedCertificatesList({ appsId: "myapp" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.appsOperationsGet({ appsId: "myapp", operationsId: "op" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.projectsLocationsList({ projectsId: "p" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha/apps")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("header values containing CRLF are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.appsLocationsGet({ appsId: "a", locationsId: "b" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call for a path-parameterised GET", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "apps/myapp/locations/us-central" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "apps_locations_get");
    if (!tool) {
      throw new Error("apps_locations_get tool missing");
    }
    const result = await tool.handler({ appsId: "myapp", locationsId: "us-central" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "apps/myapp/locations/us-central" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/apps/myapp/locations/us-central");
  });

  test("handler forwards request bodies for mutating operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("apps_domain_mappings_create", {
      appsId: "myapp",
      noManagedCertificate: true,
      body: { id: "example.com" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ id: "example.com" }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("noManagedCertificate")).toBe("true");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("apps_domain_mappings_patch", { appsId: "myapp" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("apps_domain_mappings_patch", {
      appsId: "myapp",
      domainMappingsId: "example.com",
      updateMask: "ssl_settings.certificate_id",
      body: {},
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-appengine-v1alpha-openapi");
  });
});

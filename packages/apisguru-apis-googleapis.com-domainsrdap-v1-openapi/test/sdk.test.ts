import { describe, expect, test } from "bun:test";
import { DomainsRdapClient, OrchidApiError, SDK_ENDPOINTS } from "../src/client";
import { DomainsRdapMcpServer, MCP_TOOLS } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  signal: AbortSignal | null;
}

interface MockTransport {
  fetch: typeof fetch;
  calls: RecordedCall[];
}

function mockTransport(handler: (url: URL, init: RequestInit) => Response): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw);
    const requestInit = init ?? {};
    calls.push({
      url: url.toString(),
      method: requestInit.method ?? "GET",
      headers: new Headers(requestInit.headers),
      body: typeof requestInit.body === "string" ? requestInit.body : null,
      signal: requestInit.signal ?? null,
    });
    return handler(url, requestInit);
  };
  return { fetch: impl as typeof fetch, calls };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const BASE = "https://domainsrdap.googleapis.com";

describe("SDK_ENDPOINTS manifest", () => {
  test("covers all 10 Domains RDAP v1 operations and matches MCP tools", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const expected = [
      "GET /v1/autnum/{autnumId}",
      "GET /v1/domain/{domainName}",
      "GET /v1/domains",
      "GET /v1/entities",
      "GET /v1/entity/{entityId}",
      "GET /v1/help",
      "GET /v1/ip",
      "GET /v1/ip/{ipId}/{ipId1}",
      "GET /v1/nameserver/{nameserverId}",
      "GET /v1/nameservers",
    ];
    for (const key of expected) expect(sdkKeys.has(key)).toBe(true);
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcpKeys).toEqual(sdkKeys);
  });
});

describe("DomainsRdapClient", () => {
  test("domainGet encodes the path segment and forwards global query params", async () => {
    const transport = mockTransport(() => jsonResponse({ contentType: "application/json+rdap", data: "abc" }));
    const client = new DomainsRdapClient({ fetch: transport.fetch });
    const body = await client.domainGet({ domainName: "example.com", key: "k-1", prettyPrint: true, xgafv: "2" });
    expect(body.contentType).toBe("application/json+rdap");
    expect(body.data).toBe("abc");
    const call = transport.calls[0];
    expect(call).toBeDefined();
    const url = new URL(call!.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1/domain/example.com");
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(call!.method).toBe("GET");
    expect(call!.headers.get("accept")).toBe("application/json");
  });

  test("list endpoints send no query string when no params are supplied", async () => {
    const transport = mockTransport(() => jsonResponse({ title: "501", errorCode: 501 }));
    const client = new DomainsRdapClient({ fetch: transport.fetch });
    const result = await client.getDomains();
    expect(result.errorCode).toBe(501);
    expect(transport.calls[0]!.url).toBe(`${BASE}/v1/domains`);
  });

  test("ipGet fills both path parameters with percent-encoded values", async () => {
    const transport = mockTransport(() => jsonResponse({ lang: "en" }));
    const client = new DomainsRdapClient({ fetch: transport.fetch });
    await client.ipGet({ ipId: "2001:db8::1", ipId1: "32" });
    const url = new URL(transport.calls[0]!.url);
    expect(url.pathname).toBe("/v1/ip/2001%3Adb8%3A%3A1/32");
  });

  test("every SDK method hits its declared endpoint path and method", async () => {
    const transport = mockTransport(() => jsonResponse({}));
    const client = new DomainsRdapClient({ fetch: transport.fetch });
    const invocations: Array<() => Promise<unknown>> = [
      () => client.autnumGet({ autnumId: "64512" }),
      () => client.domainGet({ domainName: "example.org" }),
      () => client.getDomains(),
      () => client.getEntities(),
      () => client.entityGet({ entityId: "ENTITY-1" }),
      () => client.getHelp(),
      () => client.getIp(),
      () => client.ipGet({ ipId: "10.0.0.1", ipId1: "24" }),
      () => client.nameserverGet({ nameserverId: "ns1.example.com" }),
      () => client.getNameservers(),
    ];
    for (const invoke of invocations) await invoke();
    expect(transport.calls.length).toBe(10);
    const seen = transport.calls.map((c) => {
      const url = new URL(c.url);
      const path = url.pathname
        .replace("/v1/autnum/64512", "/v1/autnum/{autnumId}")
        .replace("/v1/domain/example.org", "/v1/domain/{domainName}")
        .replace("/v1/entity/ENTITY-1", "/v1/entity/{entityId}")
        .replace("/v1/ip/10.0.0.1/24", "/v1/ip/{ipId}/{ipId1}")
        .replace("/v1/nameserver/ns1.example.com", "/v1/nameserver/{nameserverId}");
      return `${c.method} ${path}`;
    });
    expect(new Set(seen)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
  });

  test("throws OrchidApiError carrying status and body on HTTP failure", async () => {
    const transport = mockTransport(() => new Response("quota exceeded", { status: 429 }));
    const client = new DomainsRdapClient({ fetch: transport.fetch });
    let caught: unknown = null;
    try {
      await client.getHelp();
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof OrchidApiError).toBe(true);
    const apiError = caught as OrchidApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.body).toBe("quota exceeded");
    expect(apiError.name).toBe("OrchidApiError");
  });

  test("propagates the AbortSignal and custom headers, and returns text bodies verbatim", async () => {
    const transport = mockTransport(() => new Response("<html>rdap</html>", { status: 200 }));
    const client = new DomainsRdapClient({ fetch: transport.fetch });
    const controller = new AbortController();
    const result = await client.getIp({}, { signal: controller.signal, headers: { "x-trace": "t-9" } });
    expect(result as unknown as string).toBe("<html>rdap</html>");
    expect(transport.calls[0]!.signal).toBe(controller.signal);
    expect(transport.calls[0]!.headers.get("x-trace")).toBe("t-9");
  });

  test("respects a custom base URL and trims trailing slashes", async () => {
    const transport = mockTransport(() => jsonResponse({ ok: true }));
    const client = new DomainsRdapClient({ baseUrl: "https://rdap.example.net/", fetch: transport.fetch });
    await client.getNameservers({ quotaUser: "worker-60" });
    const url = new URL(transport.calls[0]!.url);
    expect(url.origin).toBe("https://rdap.example.net");
    expect(url.pathname).toBe("/v1/nameservers");
    expect(url.searchParams.get("quotaUser")).toBe("worker-60");
  });
});

describe("MCP server", () => {
  test("every tool exposes a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(10);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(10);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("domain tool handler executes the SDK call through the MCP server client", async () => {
    const transport = mockTransport(() => jsonResponse({ contentType: "application/json+rdap", data: "eyJ9" }));
    const server = new DomainsRdapMcpServer({ fetch: transport.fetch });
    const result = await server.callTool("domainsrdap_domain_get", { domainName: "example.com", altJson: true });
    const body = result as { contentType?: string; data?: string };
    expect(body.data).toBe("eyJ9");
    const url = new URL(transport.calls[0]!.url);
    expect(url.pathname).toBe("/v1/domain/example.com");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("schemas reject unknown keys and missing required path params", () => {
    const domainTool = MCP_TOOLS.find((t) => t.name === "domainsrdap_domain_get");
    expect(domainTool).toBeDefined();
    expect(domainTool!.inputSchema.safeParse({ domainName: "example.com" }).success).toBe(true);
    expect(domainTool!.inputSchema.safeParse({}).success).toBe(false);
    expect(domainTool!.inputSchema.safeParse({ domainName: "example.com", surprise: 1 }).success).toBe(false);
    const ipTool = MCP_TOOLS.find((t) => t.name === "domainsrdap_ip_get");
    expect(ipTool!.inputSchema.safeParse({ ipId: "1.2.3.4" }).success).toBe(false);
    expect(ipTool!.inputSchema.safeParse({ ipId: "1.2.3.4", ipId1: "32" }).success).toBe(true);
  });

  test("callTool surfaces unknown tools and handler validation errors", async () => {
    const server = new DomainsRdapMcpServer({ fetch: mockTransport(() => jsonResponse({})).fetch });
    let unknownError: unknown = null;
    try {
      await server.callTool("does_not_exist", {});
    } catch (error) {
      unknownError = error;
    }
    expect((unknownError as Error).message).toBe("Unknown MCP tool: does_not_exist");
    let validationError: unknown = null;
    try {
      await server.callTool("domainsrdap_entity_get", { entityId: "" });
    } catch (error) {
      validationError = error;
    }
    expect(validationError instanceof Error).toBe(true);
    expect(server.listTools().length).toBe(10);
    expect(server.findTool("domainsrdap_help")?.operationId).toBe("domainsrdap.getHelp");
  });

  test("each tool handler performs a real HTTP call with its declared method and path", async () => {
    const transport = mockTransport(() => jsonResponse({}));
    const server = new DomainsRdapMcpServer({ fetch: transport.fetch });
    const inputs: Record<string, unknown> = {
      domainsrdap_autnum_get: { autnumId: "64512" },
      domainsrdap_domain_get: { domainName: "example.com" },
      domainsrdap_domains_list: {},
      domainsrdap_entities_list: {},
      domainsrdap_entity_get: { entityId: "E-1" },
      domainsrdap_help: {},
      domainsrdap_ip_list: {},
      domainsrdap_ip_get: { ipId: "10.0.0.1", ipId1: "24" },
      domainsrdap_nameserver_get: { nameserverId: "ns1.example.com" },
      domainsrdap_nameservers_list: {},
    };
    for (const entry of MCP_TOOLS) {
      await server.callTool(entry.name, inputs[entry.name]);
    }
    expect(transport.calls.length).toBe(10);
    for (const call of transport.calls) expect(call.method).toBe("GET");
    const paths = transport.calls.map((c) => new URL(c.url).pathname);
    expect(paths).toContain("/v1/autnum/64512");
    expect(paths).toContain("/v1/domain/example.com");
    expect(paths).toContain("/v1/ip/10.0.0.1/24");
    expect(paths).toContain("/v1/nameserver/ns1.example.com");
  });
});

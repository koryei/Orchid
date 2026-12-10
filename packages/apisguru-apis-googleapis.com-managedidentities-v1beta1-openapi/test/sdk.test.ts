import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_SERVER,
  MCP_TOOLS,
  ManagedIdentitiesClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(
  handler: (call: RecordedCall, attempt: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: RecordedCall = {
      url: input instanceof URL ? input.toString() : String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return handler(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK_ENDPOINTS parity manifest", () => {
  test("exposes all 28 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(28);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(28);
    expect(keys).toContain("POST /v1beta1/{domain}:checkMigrationPermission");
    expect(keys).toContain("DELETE /v1beta1/{name}");
    expect(keys).toContain("GET /v1beta1/{parent}/sqlIntegrations");
    expect(keys).toContain("POST /v1beta1/{resource}:setIamPolicy");
  });
});

describe("ManagedIdentitiesClient request building", () => {
  test("buildUrl substitutes path parameters and appends query values", () => {
    const client = new ManagedIdentitiesClient();
    const url = client.buildUrl(
      "/v1beta1/{parent}/domains",
      { parent: "projects/my-project/locations/global" },
      { pageSize: 10, pageToken: "abc", empty: "" }
    );
    expect(url.origin).toBe("https://managedidentities.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/my-project/locations/global/domains");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("buildUrl rejects traversal segments and missing parameters", () => {
    const client = new ManagedIdentitiesClient();
    expect(() => client.buildUrl("/v1beta1/{name}", { name: ".." })).toThrow();
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "a\\b" })).toThrow();
    expect(() => client.buildUrl("/v1beta1/{name}", {})).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("rejects a non-HTTP base URL protocol", () => {
    const client = new ManagedIdentitiesClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "x" })).toThrow(
      "Unsupported protocol: file:"
    );
  });
});

describe("ManagedIdentitiesClient HTTP behaviour", () => {
  test("GET peering returns the parsed JSON payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ name: "projects/p/locations/global/peerings/p1", state: "CONNECTED" })
    );
    const client = new ManagedIdentitiesClient({ fetch });
    const peering = await client.peeringsGet("projects/p/locations/global/peerings/p1");
    expect(peering.state).toBe("CONNECTED");
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://managedidentities.googleapis.com/v1beta1/projects/p/locations/global/peerings/p1"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

    test("POST domain serializes the body and sets the content type", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "operations/op-1", done: false }));
    const client = new ManagedIdentitiesClient({ fetch });
    const operation = await client.domainsCreate("projects/p/locations/global", {
      name: "projects/p/locations/global/domains/example.com",
      reservedIpRange: "10.0.0.0/24",
    });
    expect(operation.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "projects/p/locations/global/domains/example.com",
      reservedIpRange: "10.0.0.0/24",
    });
  });

  test("retries 503 responses before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0
        ? jsonResponse({ error: "unavailable" }, 503, { "Retry-After": "0" })
        : jsonResponse({ name: "projects/p/locations/global/domains/example.com" })
    );
    const client = new ManagedIdentitiesClient({ fetch, baseDelayMs: 1 });
    const domain = await client.getLdapssettings("projects/p/locations/global/domains/example.com");
    expect(domain.name).toBe("projects/p/locations/global/domains/example.com");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable client error", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: 404 } }, 404));
    const client = new ManagedIdentitiesClient({ fetch });
    await expect(client.peeringsDelete("projects/p/locations/global/peerings/missing")).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("forwards list filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ domains: [] }));
    const client = new ManagedIdentitiesClient({ fetch });
    await client.domainsList("projects/p/locations/global", {
      query: { filter: "Domain.fqdn=\"example.com\"", pageSize: 5 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("Domain.fqdn=\"example.com\"");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });
});

describe("MCP tool catalogue", () => {
  test("every tool has a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(28);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ name: "projects/p/locations/global", unknownParam: 1 }).success).toBe(
        false
      );
    }
  });

  test("handler calls the SDK and returns text content", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ domains: [{ name: "projects/p/locations/global/domains/example.com" }] })
    );
    const server = createMcpServer(new ManagedIdentitiesClient({ fetch }));
    const result = await server.callTool("domains_list", {
      parent: "projects/p/locations/global",
      pageSize: 3,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { domains: { name: string }[] };
    expect(payload.domains[0]?.name).toBe("projects/p/locations/global/domains/example.com");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("3");
  });

  test("handler reports validation errors without performing a request", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const server = createMcpServer(new ManagedIdentitiesClient({ fetch }));
    const result = await server.callTool("peerings_get", {});
    expect(result.isError).toBe(true);
    expect(calls.length).toBe(0);
  });

  test("handler surfaces API errors as isError results", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: 500 } }, 500));
    const server = createMcpServer(new ManagedIdentitiesClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("peerings_get", {
      name: "projects/p/locations/global/peerings/p1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tool names are rejected", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("IAM policy tool posts the body to the templated resource path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ version: 3, etag: "abc" }));
    const server = createMcpServer(new ManagedIdentitiesClient({ fetch }));
    const result = await server.callTool("peerings_get_iam_policy", {
      resource: "projects/p/locations/global/peerings/p1",
      "options.requestedPolicyVersion": 3,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://managedidentities.googleapis.com/v1beta1/projects/p/locations/global/peerings/p1:getIamPolicy?options.requestedPolicyVersion=3"
    );
  });
});

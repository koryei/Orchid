import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DnsClient,
  MCP_SERVER,
  MCP_TOOLS,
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
  test("exposes all 40 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(40);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /dns/v1/projects/{project}/managedZones/{managedZone}/rrsets");
    expect(keys).toContain("POST /dns/v1/{resource}:setIamPolicy");
    expect(keys).toContain("DELETE /dns/v1/projects/{project}/responsePolicies/{responsePolicy}");
  });
});

describe("DnsClient request building", () => {
  test("buildUrl substitutes path parameters and appends query values", () => {
    const client = new DnsClient();
    const url = client.buildUrl(
      "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}",
      { project: "my-project", managedZone: "zone-1", name: "sub.example.com.", type: "A" },
      { maxResults: 10, pageToken: "abc", empty: "" }
    );
    expect(url.origin).toBe("https://dns.googleapis.com");
    expect(url.pathname).toBe(
      "/dns/v1/projects/my-project/managedZones/zone-1/rrsets/sub.example.com./A"
    );
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("buildUrl rejects traversal segments in path parameters", () => {
    const client = new DnsClient();
    expect(() => client.buildUrl("/dns/v1/projects/{project}", { project: ".." })).toThrow();
    expect(() => client.buildUrl("/dns/v1/projects/{project}", { project: "a\\b" })).toThrow();
    expect(() => client.buildUrl("/dns/v1/projects/{project}", {})).toThrow(
      "Missing required path parameter: project"
    );
  });

  test("rejects a non-HTTP base URL protocol", () => {
    const client = new DnsClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/dns/v1/projects/{project}", { project: "p" })).toThrow(
      "Unsupported protocol: file:"
    );
  });
});

describe("DnsClient HTTP behaviour", () => {
  test("GET project returns the parsed JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ id: "my-project", number: "42" }));
    const client = new DnsClient({ fetch });
    const project = await client.projectsGet("my-project");
    expect(project.id).toBe("my-project");
    expect(project.number).toBe("42");
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://dns.googleapis.com/dns/v1/projects/my-project");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST managed zone serializes the body and sets the content type", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "example-zone" }));
    const client = new DnsClient({ fetch });
    const zone = await client.managedZonesCreate("my-project", { name: "example-zone", dnsName: "example.com." });
    expect(zone.name).toBe("example-zone");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "example-zone",
      dnsName: "example.com.",
    });
  });

  test("retries 503 responses and honours Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0
        ? jsonResponse({ error: "unavailable" }, 503, { "Retry-After": "0" })
        : jsonResponse({ name: "zone-1" })
    );
    const client = new DnsClient({ fetch, baseDelayMs: 1 });
    const zone = await client.managedZonesGet("my-project", "zone-1");
    expect(zone.name).toBe("zone-1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable client error", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: 404 } }, 404));
    const client = new DnsClient({ fetch });
    await expect(client.changesGet("my-project", "zone-1", "7")).rejects.toBeInstanceOf(ApiError);
  });

  test("forwards list filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ rrsets: [] }));
    const client = new DnsClient({ fetch });
    await client.resourceRecordSetsList("my-project", "zone-1", {
      query: { maxResults: 5, name: "www.example.com.", type: "A" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("type")).toBe("A");
  });
});

describe("MCP tool catalogue", () => {
  test("every tool has a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(40);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ project: "p", unknownParam: 1 }).success).toBe(false);
    }
  });

  test("handler calls the SDK and returns text content", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ managedZones: [{ name: "zone-1" }], kind: "dns#managedZonesListResponse" })
    );
    const server = createMcpServer(new DnsClient({ fetch }));
    const result = await server.callTool("managed_zones_list", { project: "my-project", maxResults: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
      managedZones: { name: string }[];
    };
    expect(payload.managedZones[0]?.name).toBe("zone-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("3");
  });

  test("handler reports validation errors without performing a request", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const server = createMcpServer(new DnsClient({ fetch }));
    const result = await server.callTool("managed_zones_get", { project: "my-project" });
    expect(result.isError).toBe(true);
    expect(calls.length).toBe(0);
  });

  test("handler surfaces API errors as isError results", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: 500 } }, 500));
    const server = createMcpServer(new DnsClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("changes_get", {
      project: "my-project",
      managedZone: "zone-1",
      changeId: "1",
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
    const server = createMcpServer(new DnsClient({ fetch }));
    const result = await server.callTool("managed_zones_get_iam_policy", {
      resource: "projects/my-project/managedZones/zone-1",
      body: { options: { requestedPolicyVersion: 3 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://dns.googleapis.com/dns/v1/projects/my-project/managedZones/zone-1:getIamPolicy"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ options: { requestedPolicyVersion: 3 } });
  });
});

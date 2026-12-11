import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudDnsClient,
  SDK_ENDPOINTS,
  createClient,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "GET /dns/v2/projects/{project}/locations/{location}"
    );
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "POST /dns/v2/{resource}:testIamPermissions"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("dns."))).toBe(true);
  });

  test("every endpoint method is a supported HTTP verb", () => {
    const allowed = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
    expect(SDK_ENDPOINTS.every((entry) => allowed.has(entry.method))).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.method))).toEqual(
      new Set(["GET", "POST", "PUT", "PATCH", "DELETE"])
    );
  });

  test("operation ids and routes are unique", () => {
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(
      SDK_ENDPOINTS.length
    );
  });
});

describe("CloudDnsClient", () => {
  test("getProject hits the project location path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "demo", kind: "dns#project" }));
    const client = createClient({ fetch });
    const project = await client.projectsGet!({ project: "demo", location: "global" });
    expect(project.id).toBe("demo");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dns.googleapis.com/dns/v2/projects/demo/locations/global");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listManagedZones forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ managedZones: [], kind: "dns#managedZonesListResponse" }));
    const client = createClient({ fetch });
    const result = await client.managedZonesList!(
      { project: "demo", location: "global" },
      { query: { maxResults: 10, dnsName: "example.com.", pageToken: undefined } }
    );
    expect(result.managedZones).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dns/v2/projects/demo/locations/global/managedZones");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("dnsName")).toBe("example.com.");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("createManagedZone sends a JSON body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "zone1", dnsName: "example.com." }));
    const client = createClient({ fetch });
    const zone = await client.managedZonesCreate!(
      { project: "demo", location: "global" },
      { body: { name: "zone1", dnsName: "example.com." } }
    );
    expect(zone.name).toBe("zone1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "zone1", dnsName: "example.com." });
  });

  test("getChange resolves nested path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", status: "DONE" }));
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    const change = await client.changesGet!({
      project: "demo",
      location: "global",
      managedZone: "zone1",
      changeId: "42",
    });
    expect(change.status).toBe("DONE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/dns/v2/projects/demo/locations/global/managedZones/zone1/changes/42"
    );
  });

  test("deleteManagedZone returns an empty payload for 200 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(
      client.managedZonesDelete!({ project: "demo", location: "global", managedZone: "zone1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("resource record set paths encode the FQDN segment safely", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "www.example.com.", type: "A" }));
    const client = createClient({ fetch });
    await client.resourceRecordSetsGet!({
      project: "demo",
      location: "global",
      managedZone: "zone1",
      name: "www.example.com.",
      type: "A",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/dns/v2/projects/demo/locations/global/managedZones/zone1/rrsets/www.example.com./A"
    );
  });

  test("IAM endpoints accept a deep resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = createClient({ fetch });
    const policy = await client.managedZonesGetIamPolicy!(
      { resource: "projects/demo/locations/global/managedZones/zone1" },
      { body: { options: { requestedPolicyVersion: 3 } } }
    );
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dns/v2/projects/demo/locations/global/managedZones/zone1:getIamPolicy");
    expect(calls[0]?.method).toBe("POST");
  });

  test("typed methods reject missing path parameters", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.managedZonesGet!({ project: "demo", location: "global" })).toThrow(
      "Missing required path parameter: managedZone"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new CloudDnsClient({ fetch: mockFetch(() => json({})).fetch });
    const zone = "/dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}";
    await expect(
      client.call("GET", zone, { project: "demo", location: "global", managedZone: "../../secret" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("GET", zone, { project: "demo", location: "global", managedZone: "a%2fb" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/dns/v2/projects/{project}/locations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    expect(() => new CloudDnsClient({ baseUrl: "ftp://example.test" }).buildUrl("/dns/v2/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new CloudDnsClient({ baseUrl: "https://example.test/root/" });
    expect(client.buildUrl("/dns/v2/x").toString()).toBe("https://example.test/root/dns/v2/x");
  });

  test("applies bearer token header and api key query", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "demo" }));
    const client = createClient({ fetch, token: "secret-token", apiKey: "abc123" });
    await client.projectsGet!({ project: "demo", location: "global" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("abc123");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "demo" })
    );
    const client = new CloudDnsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("GET", "/dns/v2/projects/{project}/locations/{location}", {
        project: "demo",
        location: "global",
      })
    ).resolves.toEqual({ id: "demo" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CloudDnsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("GET", "/dns/v2/projects/{project}/locations/{location}", { project: "demo", location: "global" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new CloudDnsClient({ fetch, maxRetries: 3 });
    await expect(
      client.call("GET", "/dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}", {
        project: "demo",
        location: "global",
        managedZone: "nope",
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudDnsClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("GET", "/dns/v2/projects/{project}/locations/{location}", {
        project: "demo",
        location: "global",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new CloudDnsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(
      client.call("GET", "/dns/v2/projects/{project}/locations/{location}", {
        project: "demo",
        location: "global",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("honours the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudDnsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call(
        "GET",
        "/dns/v2/projects/{project}/locations/{location}",
        { project: "demo", location: "global" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique", () => {
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("dns_managedZones_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ managedZones: [{ name: "z1" }] }));
    const tools = createMcpTools(new CloudDnsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dns_managedZones_list");
    if (!tool) {
      throw new Error("dns_managedZones_list tool missing");
    }
    const result = await tool.handler({ project: "demo", location: "global" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"managedZones":[{"name":"z1"}]}');
    expect(calls).toHaveLength(1);
  });

  test("dns_changes_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new CloudDnsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("dns_changes_get", { project: "demo" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const traversal = await server.callTool("dns_changes_get", {
      project: "demo",
      location: "global",
      managedZone: "z1",
      changeId: "../secret",
    });
    expect(traversal.isError).toBe(true);
    const failure = await server.callTool("dns_changes_get", {
      project: "demo",
      location: "global",
      managedZone: "z1",
      changeId: "42",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("dns_managedZones_create posts the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "zone1" }));
    const server = createMcpServer(new CloudDnsClient({ fetch }));
    const result = await server.callTool("dns_managedZones_create", {
      project: "demo",
      location: "global",
      body: { name: "zone1", dnsName: "example.com." },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "zone1", dnsName: "example.com." });
    const rejected = await server.callTool("dns_managedZones_create", {
      project: "demo",
      location: "global",
      body: { visibility: "SIDEWAYS" },
    });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new CloudDnsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-dns-v2-openapi");
    expect(server.version).toBe("v2");
  });
});

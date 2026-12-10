import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, expandPath, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SPEC_OPERATIONS: readonly string[] = [
  "DELETE /v1/{name}",
  "GET /v1/{name}",
  "PATCH /v1/{name}",
  "POST /v1/{name}",
  "GET /v1/{name}/vpcServiceControls",
  "POST /v1/{name}:cancel",
  "GET /v1/{parent}/connections",
  "POST /v1/{parent}/connections",
  "POST /v1/{parent}/dnsRecordSets:add",
  "GET /v1/{parent}/dnsRecordSets:get",
  "GET /v1/{parent}/dnsRecordSets:list",
  "POST /v1/{parent}/dnsRecordSets:remove",
  "POST /v1/{parent}/dnsRecordSets:update",
  "POST /v1/{parent}/dnsZones:add",
  "GET /v1/{parent}/dnsZones:list",
  "POST /v1/{parent}/dnsZones:remove",
  "GET /v1/{parent}/peeredDnsDomains",
  "POST /v1/{parent}/peeredDnsDomains",
  "POST /v1/{parent}/roles:add",
  "POST /v1/{parent}:addSubnetwork",
  "PATCH /v1/{parent}:disableVpcServiceControls",
  "PATCH /v1/{parent}:enableVpcServiceControls",
  "POST /v1/{parent}:searchRange",
  "PATCH /v1/{parent}:updateConsumerConfig",
  "POST /v1/{parent}:validate",
];

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([...SPEC_OPERATIONS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("expands and encodes path templates", () => {
    expect(expandPath("/v1/{parent}:validate", { parent: "services/a b" })).toBe("/v1/services/a%20b:validate");
    expect(expandPath("/v1/{parent}/dnsZones:list", { parent: "services/x/projects/1/global/networks/n" })).toBe(
      "/v1/services/x/projects/1/global/networks/n/dnsZones:list"
    );
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("OrchidClient", () => {
  test("dnsZonesList issues GET against the server root", async () => {
    const { fetch, calls } = mockFetch(() => json({ dnsZonePairs: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.dnsZonesList({ parent: "services/servicenetworking.googleapis.com" });
    expect(result).toEqual({ dnsZonePairs: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://servicenetworking.googleapis.com/v1/services/servicenetworking.googleapis.com/dnsZones:list"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("connectionsCreate sends JSON body and Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: false }));
    const client = createClient({ fetch, accessToken: "token-123" });
    await client.connectionsCreate({ parent: "services/sn" }, { network: "projects/1/global/networks/vpc" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ network: "projects/1/global/networks/vpc" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/services/sn/connections");
  });

  test("dnsRecordSetsGet forwards required query parameters and common parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ domain: "example.com." }));
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    await client.dnsRecordSetsGet({
      parent: "services/sn",
      consumerNetwork: "projects/1/global/networks/vpc",
      domain: "example.com.",
      type: "A",
      zone: "zone-1",
      prettyPrint: false,
      alt: "json",
      quotaUser: "quota",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("consumerNetwork")).toBe("projects/1/global/networks/vpc");
    expect(url.searchParams.get("domain")).toBe("example.com.");
    expect(url.searchParams.get("type")).toBe("A");
    expect(url.searchParams.get("zone")).toBe("zone-1");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("connectionsPatch applies force and updateMask query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/patch" }));
    const client = new OrchidClient({ fetch });
    await client.connectionsPatch(
      { name: "services/sn/connections/vpc", force: true, updateMask: "reservedPeeringRanges" },
      { reservedPeeringRanges: ["range-1"] }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1/services/sn/connections/vpc");
    expect(url.searchParams.get("force")).toBe("true");
    expect(url.searchParams.get("updateMask")).toBe("reservedPeeringRanges");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ isValid: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.validate(
      { parent: "services/sn" },
      { consumerNetwork: "projects/1/global/networks/vpc" }
    );
    expect(result).toEqual({ isValid: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchRange({ parent: "services/sn" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.peeredDnsDomainsList({ parent: "services/sn" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.dnsZonesList({ parent: "services/sn" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.dnsZonesList({ parent: "services/sn", signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.dnsZonesList({ parent: "services/sn" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([...SPEC_OPERATIONS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("dns_zones_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ dnsZonePairs: [{ consumerPeeringZone: { name: "z" } }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dns_zones_list");
    if (!tool) {
      throw new Error("dns_zones_list tool missing");
    }
    const result = await tool.handler({ parent: "services/sn" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"dnsZonePairs\":[{\"consumerPeeringZone\":{\"name\":\"z\"}}]}");
  });

  test("validate handler sends the body and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("validate", { parent: "services/sn", body: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("validate", { parent: "services/sn", body: { consumerNetwork: "n" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.body).toBe(JSON.stringify({ consumerNetwork: "n" }));
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "GET /v1beta/{name}",
      "PATCH /v1beta/{name}/connections",
      "GET /v1beta/{parent}/connections",
      "POST /v1beta/{parent}/connections",
      "POST /v1beta/{parent}:addSubnetwork",
      "POST /v1beta/{parent}:searchRange",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation expands the resource name and forwards global query params", async () => {
    const payload = { name: "operations/op-1", done: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getOperation("operations/op-1", { prettyPrint: true, quotaUser: "q" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://servicenetworking.googleapis.com");
    expect(url.pathname).toBe("/v1beta/operations/op-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("q");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateConnections sends a PATCH body with force and updateMask", async () => {
    const payload = { name: "operations/op-2", done: false };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.updateConnections(
      "services/servicenetworking.googleapis.com",
      { network: "projects/1/global/networks/default", reservedPeeringRanges: ["range-a"] },
      { force: true, updateMask: "reservedPeeringRanges" }
    );
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1beta/services/servicenetworking.googleapis.com/connections");
    expect(url.searchParams.get("force")).toBe("true");
    expect(url.searchParams.get("updateMask")).toBe("reservedPeeringRanges");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      network: "projects/1/global/networks/default",
      reservedPeeringRanges: ["range-a"],
    });
  });

  test("listConnections forwards the network filter", async () => {
    const payload = { connections: [{ network: "projects/1/global/networks/default" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listConnections("services/servicenetworking.googleapis.com", {
      network: "projects/1/global/networks/default",
    });
    expect(result.connections).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1beta/services/servicenetworking.googleapis.com/connections");
    expect(url.searchParams.get("network")).toBe("projects/1/global/networks/default");
  });

  test("createConnection posts the connection document", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-3" }));
    const client = new OrchidClient({ fetch });
    await client.createConnection("services/servicenetworking.googleapis.com", {
      network: "projects/1/global/networks/default",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1beta/services/servicenetworking.googleapis.com/connections");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      network: "projects/1/global/networks/default",
    });
  });

  test("addSubnetwork and searchRange target custom verb paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-4" }));
    const client = new OrchidClient({ fetch });
    await client.addSubnetwork("services/peering.example.com/projects/123", {
      consumer: "projects/123456",
      consumerNetwork: "projects/123456/global/networks/default",
      ipPrefixLength: 30,
      region: "europe-west1",
      subnetwork: "subnet-a",
    });
    await client.searchRange("services/peering.example.com", {
      ipPrefixLength: 24,
      network: "projects/123456/global/networks/default",
    });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1beta/services/peering.example.com/projects/123:addSubnetwork",
      "/v1beta/services/peering.example.com:searchRange",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      ipPrefixLength: 24,
      network: "projects/123456/global/networks/default",
    });
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-5" }));
    const client = new OrchidClient({ fetch });
    await client.getOperation("operations/op-5", { quotaUser: "", alt: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("sets a bearer Authorization header from the access token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-6" }));
    const client = new OrchidClient({ fetch, accessToken: "ya29.token" });
    await client.getOperation("operations/op-6");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer ya29.token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ name: "operations/op-7", done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/op-7")).resolves.toEqual({
      name: "operations/op-7",
      done: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("operations/op-8").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/missing")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/op-9")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("operations/op-10", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/operations/op-1")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal segments in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getOperation("operations/../../etc/passwd")).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getOperation("operations/op-11")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1beta/{name}",
      "PATCH /v1beta/{name}/connections",
      "GET /v1beta/{parent}/connections",
      "POST /v1beta/{parent}/connections",
      "POST /v1beta/{parent}:addSubnetwork",
      "POST /v1beta/{parent}:searchRange",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_operation handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-12", done: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_operation");
    if (!tool) {
      throw new Error("get_operation tool missing");
    }
    const result = await tool.handler({ name: "operations/op-12" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"operations/op-12","done":true}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/operations/op-12");
  });

  test("add_subnetwork handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-13" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("add_subnetwork", {
      parent: "services/peering.example.com",
      subnetwork: { requestedAddress: "not-an-ip" },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("add_subnetwork", {
      parent: "services/peering.example.com",
      subnetwork: { ipPrefixLength: 30, region: "europe-west1", subnetwork: "subnet-b" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ipPrefixLength: 30,
      region: "europe-west1",
      subnetwork: "subnet-b",
    });
  });

  test("list_connections handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_connections", {
      parent: "services/servicenetworking.googleapis.com",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("search_range handler forwards prefix length and network", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-14" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_range", {
      parent: "services/peering.example.com",
      range: { ipPrefixLength: 28, network: "projects/1/global/networks/default" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ipPrefixLength: 28,
      network: "projects/1/global/networks/default",
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe("apisguru-apis-googleapis.com-servicenetworking-v1beta-openapi");
  });
});

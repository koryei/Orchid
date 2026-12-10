import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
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

const BASE = "https://mediapackage.us-east-1.amazonaws.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("PUT /channels/{id}/configure_logs");
    expect(keys).toContain("POST /channels");
    expect(keys).toContain("GET /channels");
    expect(keys).toContain("POST /harvest_jobs");
    expect(keys).toContain("GET /harvest_jobs");
    expect(keys).toContain("POST /origin_endpoints");
    expect(keys).toContain("GET /origin_endpoints");
    expect(keys).toContain("DELETE /channels/{id}");
    expect(keys).toContain("GET /channels/{id}");
    expect(keys).toContain("PUT /channels/{id}");
    expect(keys).toContain("DELETE /origin_endpoints/{id}");
    expect(keys).toContain("GET /origin_endpoints/{id}");
    expect(keys).toContain("PUT /origin_endpoints/{id}");
    expect(keys).toContain("GET /harvest_jobs/{id}");
    expect(keys).toContain("GET /tags/{resource-arn}");
    expect(keys).toContain("POST /tags/{resource-arn}");
    expect(keys).toContain("PUT /channels/{id}/credentials");
    expect(keys).toContain("PUT /channels/{id}/ingest_endpoints/{ingest_endpoint_id}/credentials");
    expect(keys).toContain("DELETE /tags/{resource-arn}#tagKeys");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("derives the regional base URL and lists channels", async () => {
    const { fetch, calls } = mockFetch(() => json({ Channels: [{ Id: "chan-1" }], NextToken: "n1" }));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listChannels({ maxResults: 10 });
    expect(result).toEqual({ Channels: [{ Id: "chan-1" }], NextToken: "n1" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://mediapackage.eu-west-1.amazonaws.com/channels?maxResults=10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createChannel posts a JSON body to /channels", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "chan-1", Arn: "arn:aws:mediapackage:us-east-1:1:channels/chan-1" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createChannel({ id: "chan-1", description: "live" });
    expect(created.Id).toBe("chan-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/channels`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "chan-1", description: "live" });
  });

  test("path parameters are encoded and nested channel routes resolve", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "chan 1" }));
    const client = new OrchidClient({ fetch });
    await client.describeChannel("chan 1");
    expect(calls[0]?.url).toBe(`${BASE}/channels/chan%201`);
  });

  test("rejects unsafe path parameters before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/channels/{id}", { id: "../admin" })).toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("configureLogs sends the log configuration via PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "chan-1", EgressAccessLogs: { LogGroupName: "eg" } }));
    const client = new OrchidClient({ fetch });
    await client.configureLogs("chan-1", { egressAccessLogs: { LogGroupName: "eg" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${BASE}/channels/chan-1/configure_logs`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ egressAccessLogs: { LogGroupName: "eg" } });
  });

  test("rotateIngestEndpointCredentials targets the nested credentials route", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "chan-1" }));
    const client = new OrchidClient({ fetch });
    await client.rotateIngestEndpointCredentials("chan-1", "ing-2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${BASE}/channels/chan-1/ingest_endpoints/ing-2/credentials`);
    expect(calls[0]?.body).toBeNull();
  });

  test("untagResource drops the OpenAPI fragment and repeats tagKeys query values", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.untagResource("arn:aws:mediapackage:us-east-1:1:channels/chan-1", ["env", "team"]);
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tags/arn%3Aaws%3Amediapackage%3Aus-east-1%3A1%3Achannels%2Fchan-1");
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("resolves an async auth provider into the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, auth: async () => "AWS4-HMAC-SHA256 Credential=abc" });
    await client.listTagsForResource("arn:aws:mediapackage:us-east-1:1:channels/chan-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Channels: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listChannels()).resolves.toEqual({ Channels: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOriginEndpoints().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteChannel("chan-1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.describeHarvestJob("job-1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/channels")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_channels handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Channels: [{ Id: "chan-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_channels");
    if (!tool) {
      throw new Error("list_channels tool missing");
    }
    const result = await tool.handler({ maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Channels\":[{\"Id\":\"chan-1\"}]}");
  });

  test("describe_channel validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("describe_channel", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("describe_channel", { id: "chan-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("untag_resource tool forwards tag keys and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("untag_resource", {
      resourceArn: "arn:aws:mediapackage:us-east-1:1:channels/chan-1",
      tagKeys: ["env"],
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("tagKeys")).toEqual(["env"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});

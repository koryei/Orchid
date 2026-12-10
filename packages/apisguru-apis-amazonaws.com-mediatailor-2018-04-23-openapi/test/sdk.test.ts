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

const BASE = "https://api.mediatailor.us-east-1.amazonaws.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(44);
    expect(new Set(keys).size).toBe(44);
    expect(keys).toContain("PUT /configureLogs/channel");
    expect(keys).toContain("PUT /configureLogs/playbackConfiguration");
    expect(keys).toContain("POST /channel/{ChannelName}");
    expect(keys).toContain("DELETE /channel/{ChannelName}");
    expect(keys).toContain("GET /channel/{ChannelName}");
    expect(keys).toContain("PUT /channel/{ChannelName}");
    expect(keys).toContain("POST /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}");
    expect(keys).toContain("DELETE /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}");
    expect(keys).toContain("GET /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}");
    expect(keys).toContain("PUT /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}");
    expect(keys).toContain("POST /prefetchSchedule/{PlaybackConfigurationName}/{Name}");
    expect(keys).toContain("DELETE /prefetchSchedule/{PlaybackConfigurationName}/{Name}");
    expect(keys).toContain("GET /prefetchSchedule/{PlaybackConfigurationName}/{Name}");
    expect(keys).toContain("POST /channel/{ChannelName}/program/{ProgramName}");
    expect(keys).toContain("DELETE /channel/{ChannelName}/program/{ProgramName}");
    expect(keys).toContain("GET /channel/{ChannelName}/program/{ProgramName}");
    expect(keys).toContain("PUT /channel/{ChannelName}/program/{ProgramName}");
    expect(keys).toContain("POST /sourceLocation/{SourceLocationName}");
    expect(keys).toContain("DELETE /sourceLocation/{SourceLocationName}");
    expect(keys).toContain("GET /sourceLocation/{SourceLocationName}");
    expect(keys).toContain("PUT /sourceLocation/{SourceLocationName}");
    expect(keys).toContain("POST /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}");
    expect(keys).toContain("DELETE /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}");
    expect(keys).toContain("GET /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}");
    expect(keys).toContain("PUT /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}");
    expect(keys).toContain("DELETE /channel/{ChannelName}/policy");
    expect(keys).toContain("GET /channel/{ChannelName}/policy");
    expect(keys).toContain("PUT /channel/{ChannelName}/policy");
    expect(keys).toContain("DELETE /playbackConfiguration/{Name}");
    expect(keys).toContain("GET /playbackConfiguration/{Name}");
    expect(keys).toContain("GET /channel/{ChannelName}/schedule");
    expect(keys).toContain("GET /alerts#resourceArn");
    expect(keys).toContain("GET /channels");
    expect(keys).toContain("GET /sourceLocation/{SourceLocationName}/liveSources");
    expect(keys).toContain("GET /playbackConfigurations");
    expect(keys).toContain("POST /prefetchSchedule/{PlaybackConfigurationName}");
    expect(keys).toContain("GET /sourceLocations");
    expect(keys).toContain("GET /tags/{ResourceArn}");
    expect(keys).toContain("POST /tags/{ResourceArn}");
    expect(keys).toContain("GET /sourceLocation/{SourceLocationName}/vodSources");
    expect(keys).toContain("PUT /playbackConfiguration");
    expect(keys).toContain("PUT /channel/{ChannelName}/start");
    expect(keys).toContain("PUT /channel/{ChannelName}/stop");
    expect(keys).toContain("DELETE /tags/{ResourceArn}#tagKeys");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("derives the regional base URL and lists channels", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [{ ChannelName: "chan-1" }], NextToken: "n1" }));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listChannels({ maxResults: 10 });
    expect(result).toEqual({ Items: [{ ChannelName: "chan-1" }], NextToken: "n1" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.mediatailor.eu-west-1.amazonaws.com/channels?maxResults=10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createChannel posts a JSON body to the named channel route", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChannelName: "chan-1", ChannelState: "STOPPED" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createChannel("chan-1", { Outputs: [], PlaybackMode: "LINEAR" });
    expect(created.ChannelName).toBe("chan-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/channel/chan-1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Outputs: [], PlaybackMode: "LINEAR" });
  });

  test("path parameters are encoded and nested live-source routes resolve", async () => {
    const { fetch, calls } = mockFetch(() => json({ LiveSourceName: "live 1" }));
    const client = new OrchidClient({ fetch });
    await client.describeLiveSource("src-1", "live 1");
    expect(calls[0]?.url).toBe(`${BASE}/sourceLocation/src-1/liveSource/live%201`);
  });

  test("rejects unsafe path parameters before any network call", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/channel/{ChannelName}", { ChannelName: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("putChannelPolicy sends the policy document via PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.putChannelPolicy("chan-1", { Policy: "{\"Version\":\"2012-10-17\"}" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${BASE}/channel/chan-1/policy`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Policy: "{\"Version\":\"2012-10-17\"}" });
  });

  test("startChannel sends no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.startChannel("chan-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${BASE}/channel/chan-1/start`);
    expect(calls[0]?.body).toBeNull();
  });

  test("untagResource drops the OpenAPI fragment and repeats tagKeys query values", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.untagResource("arn:aws:mediatailor:us-east-1:1:channel/chan-1", ["env", "team"]);
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tags/arn%3Aaws%3Amediatailor%3Aus-east-1%3A1%3Achannel%2Fchan-1");
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("resolves an async auth provider into the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, auth: async () => "AWS4-HMAC-SHA256 Credential=abc" });
    await client.listTagsForResource("arn:aws:mediatailor:us-east-1:1:channel/chan-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listChannels()).resolves.toEqual({ Items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSourceLocations().catch((err: unknown) => err);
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
    await expect(client.getPlaybackConfiguration("pc-1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/channels")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(44);
    expect(new Set(keys).size).toBe(44);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(44);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_channels handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Items: [{ ChannelName: "chan-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_channels");
    if (!tool) {
      throw new Error("list_channels tool missing");
    }
    const result = await tool.handler({ maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Items\":[{\"ChannelName\":\"chan-1\"}]}");
  });

  test("describe_channel validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("describe_channel", { ChannelName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("describe_channel", { ChannelName: "chan-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("untag_resource tool forwards tag keys and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("untag_resource", {
      ResourceArn: "arn:aws:mediatailor:us-east-1:1:channel/chan-1",
      tagKeys: ["env"],
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("tagKeys")).toEqual(["env"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(44);
  });

  test("get_channel_schedule forwards duration and pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_channel_schedule");
    if (!tool) {
      throw new Error("get_channel_schedule tool missing");
    }
    const result = await tool.handler({ ChannelName: "chan-1", durationMinutes: "60", nextToken: "tok" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/channel/chan-1/schedule");
    expect(url.searchParams.get("durationMinutes")).toBe("60");
    expect(url.searchParams.get("nextToken")).toBe("tok");
  });
});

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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SPEC_OPERATION_COUNT = 34;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(SPEC_OPERATION_COUNT);
    expect(new Set(keys).size).toBe(SPEC_OPERATION_COUNT);
    expect(keys).toContain("POST /messages/batch");
    expect(keys).toContain("DELETE /tags#resourceArn&tagKeys");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("derives the regional endpoint and blocks cross-origin bases", () => {
    expect(new OrchidClient({ region: "eu-west-1" }).baseUrl).toBe("https://iotanalytics.eu-west-1.amazonaws.com");
    expect(new OrchidClient({ region: "cn-north-1" }).baseUrl).toBe("https://iotanalytics.cn-north-1.amazonaws.com.cn");
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/channels")).toThrow("Unsupported protocol");
  });
});

describe("OrchidClient", () => {
  test("listChannels sends GET with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ channelSummaries: [{ channelName: "c1" }], nextToken: null }));
    const client = new OrchidClient({ fetch });
    const result = await client.listChannels({ nextToken: "tok", maxResults: 10 });

    expect(result).toEqual({ channelSummaries: [{ channelName: "c1" }], nextToken: null });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://iotanalytics.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/channels");
    expect(url.searchParams.get("nextToken")).toBe("tok");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createChannel encodes the JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ channelName: "mychannel", channelArn: "arn:aws:iotanalytics" }, 201));
    const client = createClient({ fetch });
    const result = await client.createChannel({ channelName: "mychannel" });

    expect(result).toEqual({ channelName: "mychannel", channelArn: "arn:aws:iotanalytics" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ channelName: "mychannel" });
  });

  test("path parameters are URL encoded and query arrays repeat", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelPipelineReprocessing("my pipeline/1", "reprocess 1");
    await client.untagResource("arn:aws:iotanalytics:us-east-1:1:channel/a", ["k1", "k2"]);

    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/pipelines/my%20pipeline%2F1/reprocessing/reprocess%201");

    const second = new URL(calls[1]?.url ?? "");
    expect(calls[1]?.method).toBe("DELETE");
    expect(second.pathname).toBe("/tags%23resourceArn&tagKeys");
    expect(second.searchParams.get("resourceArn")).toBe("arn:aws:iotanalytics:us-east-1:1:channel/a");
    expect(second.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ pipelines: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPipelines()).resolves.toEqual({ pipelines: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.describeLoggingOptions().catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.describeDataset("ds1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("returns undefined for empty 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteChannel("c1")).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDatastores()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDatasets({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { Authorization: "bad\r\nX-Injected: 1" } });
    await expect(client.listChannels()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(MCP_TOOLS).toHaveLength(SPEC_OPERATION_COUNT);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("describe_logging_options handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ loggingOptions: { enabled: false, level: "ERROR" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "describe_logging_options");
    if (!entry) {
      throw new Error("describe_logging_options tool missing");
    }
    const result = await entry.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"loggingOptions":{"enabled":false,"level":"ERROR"}}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("describe_channel forwards path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ channel: { name: "c1" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("describe_channel", { channelName: "c1", includeStatistics: true });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/channels/c1");
    expect(url.searchParams.get("includeStatistics")).toBe("true");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("delete_channel", {});
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("delete_channel", { channelName: "c1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATION_COUNT);
  });
});

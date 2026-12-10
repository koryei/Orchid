import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  OrchidClient,
  createClient,
  fillPath,
  type AugmentationData,
  type FetchLike,
  type Venue,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const body = typeof init?.body === "string" ? init.body : null;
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

const venue: Venue = { type: "venue", names: { "en-us": "The Hall" } };

const augmentation: AugmentationData = {
  changes: [{ op: "replace", path: "/names/en-us", value: { "en-us": "New Hall" } }],
  relatedEntityId: "venue-1",
  relatedEntityType: "venue",
  source: "orchid",
  versionNumber: 2,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /publish/v2/attractions");
    expect(keys).toContain("PATCH /publish/v2/attractions/{id}");
    expect(keys).toContain("POST /publish/v2/attractions/{id}/videos");
    expect(keys).toContain("POST /publish/v2/entitlements");
    expect(keys).toContain("POST /publish/v2/events");
    expect(keys).toContain("PATCH /publish/v2/events/{id}");
    expect(keys).toContain("POST /publish/v2/events/{id}/videos");
    expect(keys).toContain("POST /publish/v2/extensions");
    expect(keys).toContain("POST /publish/v2/venues");
    expect(keys).toContain("PATCH /publish/v2/venues/{id}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("publishVenue posts JSON with correlation header and returns the ingestion result", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "v1", status: "Success" }));
    const client = new OrchidClient({ fetch, correlationId: "corr-42" });
    const result = await client.publishVenue(venue);
    expect(result).toEqual({ id: "v1", status: "Success" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://www.ticketmaster.com/publish/v2/venues");
    expect(calls[0]?.headers.get("TMPS-Correlation-Id")).toBe("corr-42");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(venue);
  });

  test("patchVenue interpolates and encodes the path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "SuccessWarning" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.patchVenue("venue 1/2", augmentation);
    expect(result.status).toBe("SuccessWarning");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://example.test/publish/v2/venues/venue%201%2F2");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(augmentation);
  });

  test("per-call correlation id overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Success" }));
    const client = new OrchidClient({ fetch, correlationId: "default-id" });
    await client.publishEventVideos("evt-9", {
      url: "https://video.test/1.mp4",
      source: { id: "tm", name: "ticketmaster" },
      licensingInformation: { license: "TM" },
    });
    expect(calls[0]?.url).toBe("https://www.ticketmaster.com/publish/v2/events/evt-9/videos");
    expect(calls[0]?.headers.get("TMPS-Correlation-Id")).toBe("default-id");
    await client.publishEntitlements(
      { data: { seats: 2 }, relatedEntityType: "event", source: "ticketmaster" },
      { correlationId: "call-id" }
    );
    expect(calls[1]?.headers.get("TMPS-Correlation-Id")).toBe("call-id");
    expect(calls[1]?.url).toBe("https://www.ticketmaster.com/publish/v2/entitlements");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "Success" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.publishVenue(venue)).resolves.toEqual({ status: "Success" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.publishEvent({ type: "event" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.publishExtension({ data: {}, relatedEntityType: "venue", source: "tm", type: "x" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.publishAttraction({ type: "attraction" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.publishVenue(venue, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/publish/v2/venues")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "value\r\nInjected: 1" } });
    expect(
      injected.publishVenue(venue, {}).catch((error: unknown) => (error instanceof Error ? error.message : ""))
    ).resolves.toBe("Invalid CRLF sequence in header value");
  });

  test("fillPath leaves unknown placeholders untouched", () => {
    expect(fillPath("/a/{id}/b/{other}", { id: "1" })).toBe("/a/1/b/{other}");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("publish_venue handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "v1", status: "Success" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "publish_venue");
    if (!tool) {
      throw new Error("publish_venue tool missing");
    }
    const result = await tool.handler({ body: venue, correlationId: "mcp-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"v1","status":"Success"}');
    expect(calls[0]?.headers.get("TMPS-Correlation-Id")).toBe("mcp-1");
  });

  test("patch_attraction validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("patch_attraction", { id: "a1", body: { changes: [] } });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("patch_attraction", { id: "a1", body: augmentation });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("default server lists every tool and rejects unknown tool names", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(10);
    expect(MCP_SERVER.name).toBe("apisguru-apis-ticketmaster.com-publish-v2-openapi");
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});

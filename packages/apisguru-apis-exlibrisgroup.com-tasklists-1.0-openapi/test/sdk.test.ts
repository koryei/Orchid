import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TaskListsClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const samplePrintouts = {
  printout: [
    {
      id: "129313760000121",
      printout: "Testing",
      letter: "<div> Welcome to...</div>",
      date: "2019-11-07T08:08:38.614Z",
      size: "3.6kb",
      source: "Implementor, Ex Libris",
      status: { desc: "Pending", value: "Pending" },
    },
  ],
  total_record_count: 1,
};

const sampleRequestedResources = {
  requested_resource: [
    {
      location: { call_number: "BD450 .T266 1989", shelving_location: "STACK" },
      request: [{ id: "1117421001021", request_type: "HOLD", printed: true, reported: true }],
      resource_metadata: { title: "Sources of the self", mms_id: { value: "99102122810001021" } },
    },
  ],
  total_record_count: 1,
};

const sampleLendingRequest = {
  request_id: "1001966830001021",
  title: "Harry Potter",
  format: { value: "PHYSICAL" },
  status: { value: "ACTIVE" },
  printed: true,
  reported: false,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /almaws/v1/task-lists/printouts",
      "POST /almaws/v1/task-lists/printouts",
      "GET /almaws/v1/task-lists/printouts/{printout_id}",
      "POST /almaws/v1/task-lists/printouts/{printout_id}",
      "GET /almaws/v1/task-lists/requested-resources",
      "POST /almaws/v1/task-lists/requested-resources",
      "GET /almaws/v1/task-lists/rs/lending-requests",
      "POST /almaws/v1/task-lists/rs/lending-requests",
      "GET /almaws/v1/task-lists/test",
      "POST /almaws/v1/task-lists/test",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TaskListsClient", () => {
  test("getPrintouts hits the printouts path with query filters", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePrintouts));
    const client = new TaskListsClient({ fetch });
    const result = await client.getPrintouts({ letter: "SHORT", limit: 10, offset: 0 });
    expect(result.total_record_count).toBe(1);
    expect(result.printout?.[0]?.id).toBe("129313760000121");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/almaws/v1/task-lists/printouts");
    expect(url.searchParams.get("letter")).toBe("SHORT");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("actOnPrintouts posts the op query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePrintouts));
    const client = createClient({ fetch });
    const result = await client.actOnPrintouts({ op: "mark_as_printed", status: "Pending" });
    expect(result.printout).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("op")).toBe("mark_as_printed");
    expect(url.searchParams.get("status")).toBe("Pending");
  });

  test("getPrintout and actOnPrintout encode the printout id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePrintouts.printout[0]));
    const client = new TaskListsClient({ fetch });
    const printout = await client.getPrintout("129313760000121");
    expect(printout.printout).toBe("Testing");
    await client.actOnPrintout("129313760000121", "mark_as_canceled");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/almaws/v1/task-lists/printouts/129313760000121",
      "/almaws/v1/task-lists/printouts/129313760000121",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("op")).toBe("mark_as_canceled");
  });

  test("getRequestedResources requires library and circ_desk and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRequestedResources));
    const client = new TaskListsClient({ fetch, baseUrl: "https://api-na.hosted.exlibrisgroup.com" });
    const result = await client.getRequestedResources({
      library: "TML",
      circ_desk: "DEFAULT_CIRC_DESK",
      limit: 25,
      offset: 50,
    });
    expect(result.requested_resource?.[0]?.request?.[0]?.request_type).toBe("HOLD");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api-na.hosted.exlibrisgroup.com");
    expect(url.searchParams.get("library")).toBe("TML");
    expect(url.searchParams.get("circ_desk")).toBe("DEFAULT_CIRC_DESK");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("offset")).toBe("50");
  });

  test("actOnRequestedResources posts and getLendingRequests reads the lending path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/rs/lending-requests") && url.searchParams.get("op") === null
        ? json({ user_resource_sharing_request: [sampleLendingRequest], total_record_count: 1 })
        : json(sampleRequestedResources)
    );
    const client = new TaskListsClient({ fetch });
    const acted = await client.actOnRequestedResources({ op: "mark_reported", library: "TML" });
    expect(acted.total_record_count).toBe(1);
    const lending = await client.getLendingRequests({ library: "RS", printed: "Y" });
    expect(lending.user_resource_sharing_request?.[0]?.request_id).toBe("1001966830001021");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/almaws/v1/task-lists/requested-resources",
      "/almaws/v1/task-lists/rs/lending-requests",
    ]);
  });

  test("actOnLendingRequests returns a single request object", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleLendingRequest));
    const client = new TaskListsClient({ fetch });
    const result = await client.actOnLendingRequests({ op: "mark_reported", library: "RS" });
    expect(result.status?.value).toBe("ACTIVE");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("op")).toBe("mark_reported");
  });

  test("getTest and postTest hit the test endpoint with their own methods", async () => {
    const { fetch, calls } = mockFetch(() => json({ test: "OK" }));
    const client = new TaskListsClient({ fetch });
    await client.getTest();
    await client.postTest();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /almaws/v1/task-lists/test",
      "POST /almaws/v1/task-lists/test",
    ]);
  });

  test("sends the Alma apikey query parameter when configured", () => {
    const client = new TaskListsClient({ apiKey: "secret-key", baseUrl: "https://api-ap.hosted.exlibrisgroup.com" });
    const url = client.buildUrl("/almaws/v1/task-lists/test");
    expect(url.searchParams.get("apikey")).toBe("secret-key");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new TaskListsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getPrintout("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getPrintout("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/printouts/{printout_id}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new TaskListsClient({ baseUrl: "ftp://example.test" }).buildUrl("/almaws/v1/task-lists/test")).toThrow(
      "Unsupported protocol"
    );
    const client = new TaskListsClient({ baseUrl: "https://example.test/almaws/v1" });
    expect(client.buildUrl("/task-lists/test").toString()).toBe("https://example.test/almaws/v1/task-lists/test");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(samplePrintouts)
    );
    const client = new TaskListsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPrintouts();
    expect(result.total_record_count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TaskListsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPrintouts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new TaskListsClient({ fetch, maxRetries: 3 });
    await expect(client.getPrintout("1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TaskListsClient({ fetch, maxRetries: 0 });
    await expect(client.getTest()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new TaskListsClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getTest({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new TaskListsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getTest()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("get_printouts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(samplePrintouts));
    const tools = createMcpTools(new TaskListsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_printouts");
    if (!tool) {
      throw new Error("get_printouts tool missing");
    }
    const result = await tool.handler({ limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(samplePrintouts));
  });

  test("get_requested_resources validates mandatory input before calling HTTP", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRequestedResources));
    const server = createMcpServer(new TaskListsClient({ fetch }));
    const invalid = await server.callTool("get_requested_resources", { library: "TML" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("get_requested_resources", { library: "TML", circ_desk: "DESK" });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("act_on_printout rejects traversal ids and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new TaskListsClient({ fetch, maxRetries: 0 }));
    const injected = await server.callTool("act_on_printout", { printout_id: "../secret", op: "mark_as_printed" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("act_on_printout", { printout_id: "1", op: "mark_as_printed" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TaskListsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-exlibrisgroup.com-tasklists-1.0-openapi");
  });
});

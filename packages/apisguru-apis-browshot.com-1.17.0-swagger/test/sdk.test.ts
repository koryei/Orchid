import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Batch,
  type FetchLike,
  type Screenshot,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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
  "GET /account/info",
  "POST /batch/ceate",
  "GET /batch/info",
  "GET /browser/info",
  "GET /browser/list",
  "GET /instance/info",
  "GET /instance/list",
  "GET /screenshot/create",
  "GET /screenshot/delete",
  "GET /screenshot/host",
  "GET /screenshot/html",
  "GET /screenshot/info",
  "GET /screenshot/list",
  "GET /screenshot/multiple",
  "GET /screenshot/search",
  "GET /screenshot/share",
  "GET /screenshot/thumbnail",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([...SPEC_OPERATIONS]);
    expect(new Set(keys).size).toBe(SPEC_OPERATIONS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAccountInfo sends the API key and details query parameters", async () => {
    const account = { balance: 10, free_screenshots_left: 3, private_instances: 0, hosting_browshot: 1 };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getAccountInfo(2);
    expect(result).toEqual(account);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.browshot.com");
    expect(url.pathname).toBe("/api/v1/account/info");
    expect(url.searchParams.get("details")).toBe("2");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listBrowsers and listInstances decode JSON maps", async () => {
    const browsers = { default: 12, "12": { id: 12, name: "Firefox 45" } };
    const instances = { free: [{ id: 1, width: 1024, height: 768 }], shared: [], private: [] };
    let call = 0;
    const { fetch } = mockFetch(() => {
      call += 1;
      return call === 1 ? json(browsers) : json(instances);
    });
    const client = createClient({ fetch });
    await expect(client.listBrowsers()).resolves.toEqual(browsers);
    await expect(client.listInstances()).resolves.toEqual(instances);
  });

  test("createScreenshot maps camelCase parameters onto the OpenAPI query names", async () => {
    const screenshot: Screenshot = { id: 42, status: "in_queue", url: "https://example.com", instance_id: 65 };
    const { fetch, calls } = mockFetch(() => json(screenshot));
    const client = new OrchidClient({ fetch });
    const result = await client.createScreenshot({
      url: "https://example.com",
      instanceId: 65,
      flashDelay: 0,
      screenWidth: 1280,
      shots: 2,
    });
    expect(result).toEqual(screenshot);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("url")).toBe("https://example.com");
    expect(url.searchParams.get("instance_id")).toBe("65");
    expect(url.searchParams.get("flash_delay")).toBe("0");
    expect(url.searchParams.get("screen_width")).toBe("1280");
    expect(url.searchParams.get("shots")).toBe("2");
  });

  test("createMultipleScreenshots repeats url and instance_id for every value", async () => {
    const { fetch, calls } = mockFetch(() => json({ default: 0 }));
    const client = new OrchidClient({ fetch });
    await client.createMultipleScreenshots({
      url: ["https://a.test", "https://b.test"],
      instanceId: [1, 2],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("url")).toEqual(["https://a.test", "https://b.test"]);
    expect(url.searchParams.getAll("instance_id")).toEqual(["1", "2"]);
  });

  test("createBatch posts multipart form data with the instance and file", async () => {
    const batch: Batch[] = [{ id: 7, status: "in_queue", count: 2 }];
    const { fetch, calls } = mockFetch(() => json(batch));
    const client = new OrchidClient({ fetch });
    const result = await client.createBatch({
      instanceId: 65,
      file: "https://a.test\nhttps://b.test\n",
      name: "my-batch",
      hostingBucket: "bucket-name",
    });
    expect(result).toEqual(batch);
    expect(calls[0]?.method).toBe("POST");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.get("instance_id")).toBe("65");
      expect(body.get("name")).toBe("my-batch");
      expect(body.get("file")).toBeInstanceOf(Blob);
    }
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/batch/ceate");
    expect(url.searchParams.get("hosting_bucket")).toBe("bucket-name");
  });

  test("getThumbnail returns a Blob for binary responses", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const { fetch, calls } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "image/png" } })
    );
    const client = new OrchidClient({ fetch });
    const blob = await client.getThumbnail({ id: 42, width: 300, ratio: "fill" });
    expect(blob.size).toBe(4);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("id")).toBe("42");
    expect(url.searchParams.get("width")).toBe("300");
    expect(url.searchParams.get("ratio")).toBe("fill");
  });

  test("getHtml returns raw text", async () => {
    const { fetch } = mockFetch(() => new Response("<html><body>ok</body></html>", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getHtml(42)).resolves.toBe("<html><body>ok</body></html>");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "slow down" }, 429, { "Retry-After": "0" })
        : json({ id: 1, status: "finished" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBatchInfo(1)).resolves.toEqual({ id: 1, status: "finished" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBrowsers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBrowserInfo(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBrowsers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBrowsers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/browser/list")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([...SPEC_OPERATIONS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_browsers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ default: 12 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_browsers");
    if (!tool) {
      throw new Error("list_browsers tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"default\":12}");
  });

  test("get_thumbnail handler base64-encodes the binary payload", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_thumbnail", { id: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(btoa("\u0001\u0002\u0003"));
  });

  test("tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_screenshot_info", { id: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_screenshot_info", { id: 42 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});

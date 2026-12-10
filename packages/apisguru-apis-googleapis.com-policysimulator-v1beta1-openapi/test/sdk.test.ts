import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathValue,
  type FetchLike,
  type Operation,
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

const OPERATION: Operation = {
  name: "projects/demo/locations/global/replays/r1/operations/op-1",
  done: true,
  metadata: { "@type": "type.googleapis.com/GoogleCloudPolicysimulatorV1beta1ReplayOperationMetadata" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "policysimulator.projects.locations.replays.operations.list",
    });
  });
});

describe("OrchidClient", () => {
  test("listOperations hits GET /v1beta1/{name} with filter and paging params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ operations: [OPERATION], nextPageToken: "tok-2" })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listOperations({
      name: "projects/demo/locations/global/replays/r1",
      filter: "done=true",
      pageSize: 10,
      pageToken: "tok-1",
    });
    expect(page.operations).toEqual([OPERATION]);
    expect(page.nextPageToken).toBe("tok-2");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://policysimulator.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/demo/locations/global/replays/r1");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the API key query param and bearer token header", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = createClient({ fetch, apiKey: "api-key-1", accessToken: "token-1" });
    await client.listOperations({ name: "folders/123" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/folders/123");
    expect(url.searchParams.get("key")).toBe("api-key-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listOperationsRaw forwards Google discovery query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listOperationsRaw({
      name: "organizations/77/locations/global",
      dollarXgafv: "2",
      alt: "json",
      fields: "operations(name,done)",
      prettyPrint: true,
      quotaUser: "tester",
      callback: "cb",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/organizations/77/locations/global");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("operations(name,done)");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("iterateOperations walks pages until nextPageToken is absent", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ operations: [OPERATION], nextPageToken: "tok-2" })
        : json({ operations: [{ name: "op-2" }] })
    );
    const client = new OrchidClient({ fetch });
    const names: string[] = [];
    for await (const operation of client.iterateOperations({ name: "projects/demo/locations/global" })) {
      names.push(String(operation.name));
    }
    expect(names).toEqual([String(OPERATION.name), "op-2"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pageToken")).toBe("tok-2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate" } }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations({ name: "projects/demo" })).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ name: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations({ name: "projects/demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ name: "projects/demo" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listOperations({ name: "projects/demo" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects traversal segments and empty path values", () => {
    expect(() => encodePathValue("../secrets")).toThrow("traversal");
    expect(() => encodePathValue("")).toThrow("must not be empty");
    expect(encodePathValue("/projects/demo/")).toBe("projects/demo");
    expect(encodePathValue("projects/a b")).toBe("projects/a%20b");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listOperations({ name: "projects/demo" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /v1beta1/{name}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [OPERATION] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({ name: "projects/demo/locations/global/replays/r1" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.operations).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/demo/locations/global/replays/r1"
    );
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_operations", { name: "not-a-resource" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_operations", { name: "projects/demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-googleapis.com-policysimulator-v1beta1-openapi");
  });
});

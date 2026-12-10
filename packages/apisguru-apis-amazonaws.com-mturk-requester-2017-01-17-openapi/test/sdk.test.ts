import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MturkClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface Mock {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): Mock {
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
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

function first(mock: Mock): Recorded {
  const call = mock.calls[0];
  if (!call) {
    throw new Error("expected at least one recorded call");
  }
  return call;
}

const hitId = "3ABC123DEF456";
const workerId = "A1B2C3D4E5F6G7";
const qualTypeId = "3QUAL99XYZ";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    expect(SDK_ENDPOINTS).toHaveLength(39);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "POST")).toBe(true);
    expect(
      SDK_ENDPOINTS.every((endpoint) =>
        endpoint.path.startsWith("/#X-Amz-Target=MTurkRequesterServiceV20170117.")
      )
    ).toBe(true);
    const operationIds = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(operationIds.has("CreateHIT")).toBe(true);
    expect(operationIds.has("GetAccountBalance")).toBe(true);
    expect(operationIds.has("UpdateQualificationType")).toBe(true);
    expect(operationIds.size).toBe(39);
  });
});

describe("MturkClient", () => {
  test("GetAccountBalance posts the JSON 1.1 target header to the regional endpoint", async () => {
    const mock = mockFetch(() => json({ AvailableBalance: "10000.00", OnHoldBalance: "0.00" }));
    const client = new MturkClient({ fetch: mock.fetch });
    const result = await client.getAccountBalance({});
    expect(result).toEqual({ AvailableBalance: "10000.00", OnHoldBalance: "0.00" });
    const call = first(mock);
    const url = new URL(call.url);
    expect(url.origin).toBe("https://mturk-requester.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.hash).toBe("");
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "MTurkRequesterServiceV20170117.GetAccountBalance"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("CreateHIT sends the full HIT definition", async () => {
    const mock = mockFetch(() => json({ HIT: { HITId: hitId, HITTypeId: "3TYPE" } }));
    const client = new MturkClient({ fetch: mock.fetch });
    const input = {
      LifetimeInSeconds: 3600,
      AssignmentDurationInSeconds: 600,
      Reward: "0.25",
      Title: "Label an image",
      Description: "Pick the correct category for each image",
      MaxAssignments: 3,
    };
    const result = await client.createHIT(input);
    expect(result).toEqual({ HIT: { HITId: hitId, HITTypeId: "3TYPE" } });
    const call = first(mock);
    expect(call.headers.get("X-Amz-Target")).toBe("MTurkRequesterServiceV20170117.CreateHIT");
    expect(JSON.parse(call.body ?? "{}")).toEqual(input);
  });

  test("supports custom region, base path, query and per-call headers", async () => {
    const mock = mockFetch(() => json({ HITs: [], NumResults: 0 }));
    const client = createClient({
      fetch: mock.fetch,
      region: "eu-west-1",
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.call(
      "ListHITs",
      { MaxResults: 5 },
      {
        headers: { "X-Amz-Security-Token": "session-token" },
        query: { NextToken: "page-2" },
      }
    );
    const call = first(mock);
    const url = new URL(call.url);
    expect(url.origin).toBe("https://mturk-requester.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("NextToken")).toBe("page-2");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ MaxResults: 5 });
  });

  test("buildUrl keeps requests same-origin and drops the target fragment", () => {
    const client = new MturkClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/#X-Amz-Target=MTurkRequesterServiceV20170117.ListHITs", {
      MaxResults: 10,
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("MaxResults")).toBe("10");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const insecure = new MturkClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/")).toThrow("Unsupported protocol");
    const mock = mockFetch(() => json({}));
    const injected = new MturkClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.getAccountBalance({})).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const mock = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ AvailableBalance: "1.00" })
    );
    const client = new MturkClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccountBalance({})).resolves.toEqual({ AvailableBalance: "1.00" });
    expect(mock.calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const mock = mockFetch(() => json({ message: "down" }, 503));
    const client = new MturkClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listHITs({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("maps documented 4xx errors without retrying", async () => {
    const mock = mockFetch(() => json({ message: "HIT does not exist" }, 481));
    const client = new MturkClient({ fetch: mock.fetch, maxRetries: 3 });
    const error = await client.deleteHIT({ HITId: hitId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MturkClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.getAccountBalance({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MturkClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("GetHIT", { HITId: hitId }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("every operation is reachable through the generic call entry point", async () => {
    const mock = mockFetch(() => json({} as JsonObject));
    const client = new MturkClient({ fetch: mock.fetch });
    const result = await client.call("NotifyWorkers", {
      Subject: "Hello",
      MessageText: "Please work on our HITs",
      WorkerIds: [workerId],
    });
    expect(result).toEqual({});
    expect(first(mock).headers.get("X-Amz-Target")).toBe(
      "MTurkRequesterServiceV20170117.NotifyWorkers"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(39);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(
        `/#X-Amz-Target=MTurkRequesterServiceV20170117.${tool.operationId}`
      );
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(39);
    expect(names.has("create_hit")).toBe(true);
    expect(names.has("get_account_balance")).toBe(true);
  });

  test("get_account_balance handler executes the SDK call", async () => {
    const mock = mockFetch(() => json({ AvailableBalance: "42.00" }));
    const tools = createMcpTools(new MturkClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "get_account_balance");
    if (!tool) {
      throw new Error("get_account_balance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ AvailableBalance: "42.00" });
    expect(mock.calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mock = mockFetch(() => json({ message: "denied" }, 480));
    const server = createMcpServer(new MturkClient({ fetch: mock.fetch }));
    const invalid = await server.callTool("create_worker_block", { WorkerId: "not-a-worker" });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    const failure = await server.callTool("create_worker_block", {
      WorkerId: workerId,
      Reason: "poor quality",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("create_hit tool rejects a missing required field", async () => {
    const mock = mockFetch(() => json({}));
    const server = createMcpServer(new MturkClient({ fetch: mock.fetch }));
    const result = await server.callTool("create_hit", {
      LifetimeInSeconds: 60,
      AssignmentDurationInSeconds: 60,
      Reward: "0.10",
      Title: "Short task",
    });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new MturkClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(39);
  });
});

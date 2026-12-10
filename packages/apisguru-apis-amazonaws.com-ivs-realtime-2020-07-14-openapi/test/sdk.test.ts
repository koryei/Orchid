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

const STAGE_ARN = "arn:aws:ivs:us-east-1:123456789012:stage/AbCdEfGhIjKl";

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
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("POST /CreateParticipantToken");
    expect(keys).toContain("POST /ListStages");
    expect(keys).toContain("GET /tags/{resourceArn}");
    expect(keys).toContain("POST /tags/{resourceArn}");
    expect(keys).toContain("DELETE /tags/{resourceArn}#tagKeys");
    expect(new Set(keys).size).toBe(15);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getStage posts the ARN body to /GetStage", async () => {
    const { fetch, calls } = mockFetch(() => json({ stage: { arn: STAGE_ARN, name: "demo" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getStage({ arn: STAGE_ARN });
    expect(result.stage?.arn).toBe(STAGE_ARN);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://ivsrealtime.us-east-1.amazonaws.com/GetStage");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ arn: STAGE_ARN });
  });

  test("listStages forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ stages: [{ arn: STAGE_ARN }], nextToken: "abc" }));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listStages({ maxResults: 20, nextToken: "tok" });
    expect(result.stages).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ivsrealtime.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/ListStages");
    expect(url.searchParams.get("maxResults")).toBe("20");
    expect(url.searchParams.get("nextToken")).toBe("tok");
  });

  test("listTagsForResource URL-encodes the ARN path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.listTagsForResource({ resourceArn: STAGE_ARN });
    expect(result.tags).toEqual({ env: "prod" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(STAGE_ARN)}`);
  });

  test("untagResource sends tagKeys as a query parameter and uses DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.untagResource({ resourceArn: STAGE_ARN, tagKeys: ["env", "team"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(STAGE_ARN)}`);
    expect(url.searchParams.get("tagKeys")).toBe("env,team");
  });

  test("tagResource posts the tags body to the ARN path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.tagResource({ resourceArn: STAGE_ARN, tags: { env: "prod" } });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("createStage serializes participant token configurations", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ stage: { arn: STAGE_ARN }, participantTokens: [{ participantId: "p-1" }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.createStage({
      name: "demo",
      participantTokenConfigurations: [{ userId: "u-1", capabilities: ["PUBLISH"] }],
    });
    expect(result.participantTokens?.[0]?.participantId).toBe("p-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "demo",
      participantTokenConfigurations: [{ userId: "u-1", capabilities: ["PUBLISH"] }],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ stages: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStages()).resolves.toEqual({ stages: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStage({ arn: STAGE_ARN }).catch((err: unknown) => err);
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
    await expect(client.getStage({ arn: STAGE_ARN })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listStages()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listStages({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/ListStages")).toThrow("Unsupported protocol");
    const local = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => local.buildUrl("/tags/{resourceArn}")).toThrow("Missing required path parameter");
    expect(() => local.buildUrl("/tags/{resourceArn}", { resourceArn: "../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("signRequest can add SigV4 style headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ stages: [] }));
    const client = new OrchidClient({
      fetch,
      signRequest: ({ method, url }) => ({ "X-Amz-Target": `${method} ${new URL(url).pathname}` }),
    });
    await client.listStages();
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("POST /ListStages");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("get_stage handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ stage: { arn: STAGE_ARN } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_stage");
    if (!tool) {
      throw new Error("get_stage tool missing");
    }
    const result = await tool.handler({ arn: STAGE_ARN });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ stage: { arn: STAGE_ARN } });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_stage", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_stage", { arn: STAGE_ARN });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});

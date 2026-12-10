import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  KendraRankingClient,
  createClient,
  type DescribeRescoreExecutionPlanResponse,
  type FetchLike,
  type RescoreResult,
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

const planId = "8f4b2c1d-1234-4abc-9def-0123456789ab";
const planArn = `arn:aws:kendra-ranking:us-east-1:123456789012:rescore-plan/${planId}`;

const rescoreResult: RescoreResult = {
  RescoreId: "resc-1",
  ResultItems: [{ DocumentId: "doc-1", Score: 0.75 }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.CreateRescoreExecutionPlan",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.DeleteRescoreExecutionPlan",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.DescribeRescoreExecutionPlan",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.ListRescoreExecutionPlans",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.ListTagsForResource",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.Rescore",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.TagResource",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.UntagResource",
      "POST /#X-Amz-Target=AWSKendraRerankingFrontendService.UpdateRescoreExecutionPlan",
    ]);
    expect(new Set(keys).size).toBe(9);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KendraRankingClient", () => {
  test("createRescoreExecutionPlan posts the body with the X-Amz-Target header", async () => {
    const payload = { Id: planId, Arn: planArn };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KendraRankingClient({ fetch });
    const result = await client.createRescoreExecutionPlan({
      Name: "my-plan",
      Description: "ranking plan",
      CapacityUnits: { RescoreCapacityUnits: 2 },
      Tags: [{ Key: "env", Value: "test" }],
      ClientToken: "token-1",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://kendra-ranking.us-east-1.api.aws");
    expect(url.pathname).toBe("/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraRerankingFrontendService.CreateRescoreExecutionPlan"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Name: "my-plan",
      Description: "ranking plan",
      CapacityUnits: { RescoreCapacityUnits: 2 },
      Tags: [{ Key: "env", Value: "test" }],
      ClientToken: "token-1",
    });
  });

  test("describeRescoreExecutionPlan targets the right operation", async () => {
    const payload: DescribeRescoreExecutionPlanResponse = {
      Id: planId,
      Arn: planArn,
      Name: "my-plan",
      Status: "ACTIVE",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.describeRescoreExecutionPlan({ Id: planId });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://kendra-ranking.eu-west-1.api.aws");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraRerankingFrontendService.DescribeRescoreExecutionPlan"
    );
  });

  test("listRescoreExecutionPlans sends query parameters and parses the response", async () => {
    const payload = { SummaryItems: [{ Id: planId, Name: "my-plan" }], NextToken: "next-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KendraRankingClient({ fetch });
    const result = await client.listRescoreExecutionPlans({ MaxResults: 10, NextToken: "token-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("token-1");
  });

  test("rescore posts documents and returns the ranked result", async () => {
    const { fetch, calls } = mockFetch(() => json(rescoreResult));
    const client = new KendraRankingClient({ fetch });
    const result = await client.rescore({
      RescoreExecutionPlanId: planId,
      SearchQuery: "semantic search",
      Documents: [
        { Id: "doc-1", Body: "Orchid SDK", OriginalScore: 1.25 },
        { Id: "doc-2", TokenizedBody: ["zero", "dependency"], OriginalScore: 0.5 },
      ],
    });
    expect(result).toEqual(rescoreResult);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSKendraRerankingFrontendService.Rescore");
    const body = JSON.parse(calls[0]?.body ?? "{}") as { Documents: unknown[] };
    expect(body.Documents).toHaveLength(2);
  });

  test("tagResource and untagResource round-trip tags", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KendraRankingClient({ fetch });
    await client.tagResource({ ResourceARN: planArn, Tags: [{ Key: "team", Value: "search" }] });
    await client.untagResource({ ResourceARN: planArn, TagKeys: ["team"] });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraRerankingFrontendService.TagResource"
    );
    expect(calls[1]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraRerankingFrontendService.UntagResource"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      ResourceARN: planArn,
      TagKeys: ["team"],
    });
  });

  test("listTagsForResource returns tags for a plan ARN", async () => {
    const payload = { Tags: [{ Key: "env", Value: "test" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KendraRankingClient({ fetch });
    const result = await client.listTagsForResource({ ResourceARN: planArn });
    expect(result).toEqual(payload);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraRerankingFrontendService.ListTagsForResource"
    );
  });

  test("delete and update return void on an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new KendraRankingClient({ fetch });
    await expect(client.deleteRescoreExecutionPlan({ Id: planId })).resolves.toBeUndefined();
    await expect(
      client.updateRescoreExecutionPlan({ Id: planId, CapacityUnits: { RescoreCapacityUnits: 1 } })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      Id: planId,
      CapacityUnits: { RescoreCapacityUnits: 1 },
    });
  });

  test("merges constructor, per-call and dynamic auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [] }));
    const client = new KendraRankingClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
      getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=test",
    });
    await client.listTagsForResource(
      { ResourceARN: planArn },
      { headers: { "X-Amz-Security-Token": "session-token" } }
    );
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=test");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new KendraRankingClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/#X-Amz-Target=AWSKendraRerankingFrontendService.Rescore", {}, {
      MaxResults: 5,
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.hash).toBe("#X-Amz-Target=AWSKendraRerankingFrontendService.Rescore");
    expect(url.searchParams.get("MaxResults")).toBe("5");
  });

  test("rejects unsupported protocols, missing and unsafe path parameters", () => {
    const client = new KendraRankingClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    const httpsClient = new KendraRankingClient({ baseUrl: "https://example.test" });
    expect(() => httpsClient.buildUrl("/plans/{id}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildUrl("/plans/{id}", { id: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.buildUrl("/plans/{id}", { id: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ Tags: [] }));
    const client = new KendraRankingClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listTagsForResource({ ResourceARN: planArn })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("validates parameters before sending anything", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KendraRankingClient({ fetch });
    await expect(client.describeRescoreExecutionPlan({ Id: "short" })).rejects.toThrow(
      "must be exactly 36 characters"
    );
    await expect(client.describeRescoreExecutionPlan({ Id: `${"-".repeat(35)}!` })).rejects.toThrow(
      "must match"
    );
    await expect(client.listTagsForResource({ ResourceARN: "" })).rejects.toThrow(
      "ResourceARN must be 1-"
    );
    await expect(client.createRescoreExecutionPlan({ Name: "-bad" })).rejects.toThrow(
      "Name must match"
    );
    await expect(client.listRescoreExecutionPlans({ MaxResults: 500 })).rejects.toThrow(
      "MaxResults"
    );
    await expect(
      client.rescore({ RescoreExecutionPlanId: planId, SearchQuery: "", Documents: [] })
    ).rejects.toThrow("SearchQuery");
    await expect(
      client.rescore({
        RescoreExecutionPlanId: planId,
        SearchQuery: "q",
        Documents: [{ Id: "d", OriginalScore: Number.NaN }],
      })
    ).rejects.toThrow("OriginalScore");
    await expect(
      client.tagResource({ ResourceARN: planArn, Tags: [{ Key: "", Value: "v" }] })
    ).rejects.toThrow("Tag Key");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(rescoreResult)
    );
    const client = new KendraRankingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.rescore({
        RescoreExecutionPlanId: planId,
        SearchQuery: "q",
        Documents: [{ Id: "d", OriginalScore: 1 }],
      })
    ).resolves.toEqual(rescoreResult);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "down" }, 503)
    );
    const client = new KendraRankingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRescoreExecutionPlans().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ThrottlingException");
      expect(error.body).toEqual({ __type: "ThrottlingException", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 481)
    );
    const client = new KendraRankingClient({ fetch, maxRetries: 3 });
    const error = await client
      .describeRescoreExecutionPlan({ Id: planId })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
      expect(error.message).toContain("ResourceNotFoundException");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KendraRankingClient({ fetch, maxRetries: 0 });
    await expect(client.listRescoreExecutionPlans()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KendraRankingClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listRescoreExecutionPlans({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("rescore handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(rescoreResult));
    const tools = createMcpTools(new KendraRankingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "rescore");
    if (!tool) {
      throw new Error("rescore tool missing");
    }
    const result = await tool.handler({
      RescoreExecutionPlanId: planId,
      SearchQuery: "semantic",
      Documents: [{ Id: "doc-1", Body: "Orchid", OriginalScore: 1 }],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(rescoreResult);
    expect(calls).toHaveLength(1);
  });

  test("list_rescore_execution_plans handler forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ SummaryItems: [] }));
    const tools = createMcpTools(new KendraRankingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_rescore_execution_plans");
    if (!tool) {
      throw new Error("list_rescore_execution_plans tool missing");
    }
    const result = await tool.handler({ MaxResults: 5, NextToken: "abc" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("abc");
  });

  test("delete and update handlers report success text", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new KendraRankingClient({ fetch }));
    const removed = await server.callTool("delete_rescore_execution_plan", { Id: planId });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("ok");
    const updated = await server.callTool("update_rescore_execution_plan", { Id: planId });
    expect(updated.isError).toBeUndefined();
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ __type: "AccessDeniedException" }, 480));
    const server = createMcpServer(new KendraRankingClient({ fetch }));
    const invalid = await server.callTool("describe_rescore_execution_plan", { Id: "abc" });
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("list_tags_for_resource", {
      ResourceARN: planArn,
      extra: true,
    });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("list_tags_for_resource", { ResourceARN: planArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(
      new KendraRankingClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-kendra-ranking-2022-10-19-openapi");
    expect(server.version).toBe("2022-10-19");
  });
});

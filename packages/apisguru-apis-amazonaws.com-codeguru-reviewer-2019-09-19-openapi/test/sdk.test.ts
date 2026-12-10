import { describe, expect, test } from "bun:test";
import {
  CodeGuruReviewerApiError,
  CodeGuruReviewerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function pathOf(url: string): string {
  return new URL(url).pathname;
}

function searchOf(url: string): string {
  return new URL(url).search;
}

const BASE = "https://codeguru-reviewer.us-east-1.amazonaws.com";
const REVIEW_ARN = "arn:aws:codeguru-reviewer:us-east-1:123456789012:code-review:abc123";
const ASSOC_ARN =
  "arn:aws:codeguru-reviewer:us-east-1:123456789012:association:11111111-2222-3333-4444-555555555555";

describe("URL helpers", () => {
  test("resolveSameOrigin locks every URL to the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/associations")).toBe(`${BASE}/associations`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("encodePathParam rejects traversal, separators and CRLF", () => {
    expect(encodePathParam("abc-123")).toBe("abc-123");
    expect(encodePathParam("a:b")).toBe("a%3Ab");
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a/b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("fillPath expands placeholders and demands every parameter", () => {
    expect(fillPath("/codereviews/{CodeReviewArn}", { CodeReviewArn: "abc" })).toBe(
      "/codereviews/abc"
    );
    expect(() => fillPath("/codereviews/{CodeReviewArn}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("appendQuery drops empty values, repeats arrays and keeps fragments", () => {
    expect(appendQuery("/associations", {})).toBe("/associations");
    expect(appendQuery("/associations", { MaxResults: undefined, NextToken: "" })).toBe(
      "/associations"
    );
    expect(appendQuery("/associations", { State: ["Associated", "Failed"] })).toBe(
      "/associations?State=Associated&State=Failed"
    );
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("CodeGuruReviewerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/associations")).toBe(`${BASE}/associations`);
    expect(new CodeGuruReviewerClient({ region: "eu-west-1" }).buildUrl("/associations")).toBe(
      "https://codeguru-reviewer.eu-west-1.amazonaws.com/associations"
    );
  });

  test("associateRepository POSTs the repository payload as JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RepositoryAssociation: { Name: "repo", ProviderType: "CodeCommit" } })
    );
    const client = new CodeGuruReviewerClient({ fetch, headers: { "X-Custom": "1" } });

    const res = await client.associateRepository({
      Repository: { CodeCommit: { Name: "repo" } },
      ClientRequestToken: "token-1",
    });

    expect(res.RepositoryAssociation?.ProviderType).toBe("CodeCommit");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(pathOf(call.url)).toBe("/associations");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Custom")).toBe("1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.Repository as JsonObject).CodeCommit).toEqual({ Name: "repo" });
  });

  test("listRepositoryAssociations serialises array filters into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ RepositoryAssociationSummaries: [] }));
    const client = new CodeGuruReviewerClient({ fetch });

    await client.listRepositoryAssociations({
      ProviderType: ["GitHub", "Bitbucket"],
      State: ["Associated"],
      MaxResults: 10,
      NextToken: "t1",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(pathOf(call.url)).toBe("/associations");
    expect(searchOf(call.url)).toBe(
      "?ProviderType=GitHub&ProviderType=Bitbucket&State=Associated&MaxResults=10&NextToken=t1"
    );
    expect(call.body).toBeUndefined();
  });

  test("createCodeReview POSTs the review type", async () => {
    const { fetch, calls } = mockFetch(() => json({ CodeReview: { Name: "review-1" } }));
    const client = new CodeGuruReviewerClient({ fetch });

    const res = await client.createCodeReview({
      Name: "review-1",
      RepositoryAssociationArn: ASSOC_ARN,
      Type: {
        RepositoryAnalysis: { RepositoryHead: { BranchName: "main" } },
        AnalysisTypes: ["Security", "CodeQuality"],
      },
    });

    expect(res.CodeReview?.Name).toBe("review-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(pathOf(call.url)).toBe("/codereviews");
  });

  test("describeCodeReview interpolates and escapes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ CodeReview: { State: "Completed" } }));
    const client = new CodeGuruReviewerClient({ fetch });

    const res = await client.describeCodeReview(REVIEW_ARN);

    expect(res.CodeReview?.State).toBe("Completed");
    expect(pathOf(callAt(calls, 0).url)).toBe(`/codereviews/${encodeURIComponent(REVIEW_ARN)}`);
    expect(() => client.describeCodeReview("../../admin")).toThrow(/Unsafe path parameter/);
  });

  test("describeRecommendationFeedback sends RecommendationId as a query and drops the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ RecommendationFeedback: { Reactions: [] } }));
    const client = new CodeGuruReviewerClient({ fetch });

    await client.describeRecommendationFeedback(REVIEW_ARN, {
      RecommendationId: "rec-1",
      UserId: "123456789012",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(pathOf(call.url)).toBe(`/feedback/${encodeURIComponent(REVIEW_ARN)}`);
    expect(call.url).not.toContain("#");
    expect(searchOf(call.url)).toBe("?RecommendationId=rec-1&UserId=123456789012");
  });

  test("describeRepositoryAssociation and disassociateRepository hit the same path with GET and DELETE", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RepositoryAssociation: { State: "Associated" } })
    );
    const client = new CodeGuruReviewerClient({ fetch });

    await client.describeRepositoryAssociation(ASSOC_ARN);
    await client.disassociateRepository(ASSOC_ARN);

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).method).toBe("DELETE");
    expect(pathOf(callAt(calls, 0).url)).toBe(`/associations/${encodeURIComponent(ASSOC_ARN)}`);
    expect(pathOf(callAt(calls, 1).url)).toBe(`/associations/${encodeURIComponent(ASSOC_ARN)}`);
  });

  test("listCodeReviews requires Type and passes every filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ CodeReviewSummaries: [] }));
    const client = new CodeGuruReviewerClient({ fetch });

    await client.listCodeReviews({
      Type: "RepositoryAnalysis",
      States: ["Completed", "Failed"],
      MaxResults: 5,
    });

    const call = callAt(calls, 0);
    expect(pathOf(call.url)).toBe("/codereviews");
    expect(searchOf(call.url)).toBe(
      "?States=Completed&States=Failed&Type=RepositoryAnalysis&MaxResults=5"
    );
  });

  test("listRecommendationFeedback and listRecommendations address their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ RecommendationSummaries: [] }));
    const client = new CodeGuruReviewerClient({ fetch });

    await client.listRecommendationFeedback(REVIEW_ARN, {
      MaxResults: 5,
      UserIds: ["123456789012"],
      RecommendationIds: ["rec-1"],
    });
    await client.listRecommendations(REVIEW_ARN, { MaxResults: 5 });

    expect(pathOf(callAt(calls, 0).url)).toBe(
      `/feedback/${encodeURIComponent(REVIEW_ARN)}/RecommendationFeedback`
    );
    expect(searchOf(callAt(calls, 0).url)).toBe(
      "?MaxResults=5&UserIds=123456789012&RecommendationIds=rec-1"
    );
    expect(pathOf(callAt(calls, 1).url)).toBe(
      `/codereviews/${encodeURIComponent(REVIEW_ARN)}/Recommendations`
    );
    expect(searchOf(callAt(calls, 1).url)).toBe("?MaxResults=5");
  });

  test("tag lifecycle: list, tag and untag a repository association", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { Stage: "prod" } }));
    const client = new CodeGuruReviewerClient({ fetch });

    await client.listTagsForResource(ASSOC_ARN);
    await client.tagResource(ASSOC_ARN, { Tags: { Stage: "prod" } });
    await client.untagResource(ASSOC_ARN, ["Stage", "Team"]);

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).method).toBe("POST");
    expect(callAt(calls, 2).method).toBe("DELETE");
    expect(pathOf(callAt(calls, 1).url)).toBe(`/tags/${encodeURIComponent(ASSOC_ARN)}`);
    expect(callAt(calls, 2).url).not.toContain("#");
    expect(searchOf(callAt(calls, 2).url)).toBe("?tagKeys=Stage&tagKeys=Team");
  });

  test("putRecommendationFeedback sends a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeGuruReviewerClient({ fetch });

    await client.putRecommendationFeedback({
      CodeReviewArn: REVIEW_ARN,
      RecommendationId: "rec-1",
      Reactions: ["ThumbsUp"],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(pathOf(call.url)).toBe("/feedback");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      CodeReviewArn: REVIEW_ARN,
      RecommendationId: "rec-1",
      Reactions: ["ThumbsUp"],
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ CodeReview: { State: "Completed" } });
    });
    const client = new CodeGuruReviewerClient({ fetch, maxRetries: 2, baseDelayMs: 1 });

    const res = await client.describeCodeReview(REVIEW_ARN);

    expect(res.CodeReview?.State).toBe("Completed");
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeGuruReviewerClient({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(client.listRecommendations(REVIEW_ARN, {})).rejects.toBeInstanceOf(
      CodeGuruReviewerApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("throws CodeGuruReviewerApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new CodeGuruReviewerClient({ fetch });

    let caught: unknown;
    try {
      await client.disassociateRepository(ASSOC_ARN);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeGuruReviewerApiError);
    const apiError = caught as CodeGuruReviewerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeGuruReviewerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listTagsForResource(ASSOC_ARN)).rejects.toThrow();
  });

  test("attaches an Authorization header from getAuthHeader", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeGuruReviewerClient({
      fetch,
      getAuthHeader: async () => "AWS4-HMAC-SHA256 Credential=abc",
    });

    await client.listCodeReviews({ Type: "PullRequest" });

    expect(callAt(calls, 0).headers.get("Authorization")).toBe(
      "AWS4-HMAC-SHA256 Credential=abc"
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all 14 operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(14);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "AssociateRepository",
      "ListRepositoryAssociations",
      "CreateCodeReview",
      "DescribeCodeReview",
      "DescribeRecommendationFeedback",
      "DescribeRepositoryAssociation",
      "DisassociateRepository",
      "ListCodeReviews",
      "ListRecommendationFeedback",
      "ListRecommendations",
      "ListTagsForResource",
      "TagResource",
      "PutRecommendationFeedback",
      "UntagResource",
    ]);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        params[match[1] ?? ""] = "abc-123";
      }
      const url = new URL(client.buildUrl(endpoint.path, params));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe("");
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas accept valid payloads and reject invalid ones", () => {
    expect(
      findTool("DescribeCodeReview")?.inputSchema.safeParse({ CodeReviewArn: REVIEW_ARN }).success
    ).toBe(true);
    expect(
      findTool("DescribeCodeReview")?.inputSchema.safeParse({ CodeReviewArn: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("ListCodeReviews")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("ListCodeReviews")?.inputSchema.safeParse({ Type: "PullRequest", MaxResults: 500 })
        .success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: ASSOC_ARN, Tags: {} }).success
    ).toBe(false);
    expect(
      findTool("PutRecommendationFeedback")?.inputSchema.safeParse({
        CodeReviewArn: REVIEW_ARN,
        RecommendationId: "rec-1",
        Reactions: ["ThumbsUp", "ThumbsDown"],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RecommendationSummaries: [{ RecommendationId: "rec-1", Severity: "High" }] })
    );
    const client = new CodeGuruReviewerClient({ fetch });

    const res = await callTool("ListRecommendations", { CodeReviewArn: REVIEW_ARN }, client);

    const summaries = (res as { RecommendationSummaries?: Array<{ Severity?: string }> })
      .RecommendationSummaries;
    expect(summaries?.[0]?.Severity).toBe("High");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(pathOf(call.url)).toBe(`/codereviews/${encodeURIComponent(REVIEW_ARN)}/Recommendations`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeGuruReviewerClient({ fetch });

    await expect(callTool("DescribeCodeReview", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

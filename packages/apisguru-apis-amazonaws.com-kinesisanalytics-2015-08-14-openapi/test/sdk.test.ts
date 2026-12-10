import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  KinesisAnalyticsClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  endpointForRegion,
  targetPath,
  type FetchLike,
} from "../src/client";
import { MCP_OPERATION_IDS, MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SUMMARY = {
  ApplicationName: "sample-app",
  ApplicationARN: "arn:aws:kinesisanalytics:us-east-1:123456789012:application/sample-app",
  ApplicationStatus: "READY",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with POST paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([...OPERATION_IDS]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("POST");
      expect(entry.path).toBe(`/#X-Amz-Target=${TARGET_PREFIX}${entry.operationId}`);
    }
  });

  test("targetPath builds the AWS JSON protocol path", () => {
    expect(targetPath("ListApplications")).toBe("/#X-Amz-Target=KinesisAnalytics_20150814.ListApplications");
  });
});

describe("KinesisAnalyticsClient", () => {
  test("ListApplications posts the X-Amz-Target header and decodes the summary list", async () => {
    const payload = { ApplicationSummaries: [SUMMARY], HasMoreApplications: false };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KinesisAnalyticsClient({ fetch, authorization: "AWS4-HMAC-SHA256 Credential=x" });
    const result = await client.ListApplications({ Limit: 10 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/`);
    expect(call?.headers.get("X-Amz-Target")).toBe("KinesisAnalytics_20150814.ListApplications");
    expect(call?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=x");
    expect(call?.body).toBe(JSON.stringify({ Limit: 10 }));
  });

  test("CreateApplication sends the body and returns the application summary", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApplicationSummary: SUMMARY }));
    const client = createClient({ fetch });
    const result = await client.CreateApplication({
      ApplicationName: "sample-app",
      ApplicationCode: "CREATE STREAM out AS SELECT * FROM in;",
    });
    expect(result.ApplicationSummary.ApplicationName).toBe("sample-app");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ApplicationName: "sample-app",
      ApplicationCode: "CREATE STREAM out AS SELECT * FROM in;",
    });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("KinesisAnalytics_20150814.CreateApplication");
  });

  test("DescribeApplication hits the regional endpoint override", async () => {
    const detail = { ...SUMMARY, ApplicationVersionId: 3 };
    const { fetch, calls } = mockFetch(() => json({ ApplicationDetail: detail }));
    const client = new KinesisAnalyticsClient({
      fetch,
      baseUrl: endpointForRegion("eu-west-1"),
    });
    const result = await client.DescribeApplication({ ApplicationName: "sample-app" });
    expect(result.ApplicationDetail.ApplicationVersionId).toBe(3);
    expect(calls[0]?.url).toBe("https://kinesisanalytics.eu-west-1.amazonaws.com/");
  });

  test("TagResource and UntagResource round-trip their payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisAnalyticsClient({ fetch });
    await client.TagResource({ ResourceARN: "arn:aws:kinesisanalytics:us-east-1:1:application/a", Tags: [{ Key: "env", Value: "dev" }] });
    await client.UntagResource({ ResourceARN: "arn:aws:kinesisanalytics:us-east-1:1:application/a", TagKeys: ["env"] });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("KinesisAnalytics_20150814.TagResource");
    expect(calls[1]?.headers.get("X-Amz-Target")).toBe("KinesisAnalytics_20150814.UntagResource");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      ResourceARN: "arn:aws:kinesisanalytics:us-east-1:1:application/a",
      TagKeys: ["env"],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ __type: "ThrottlingException", message: "slow down" }, 429, { "Retry-After": "0" })
        : json({})
    );
    const client = new KinesisAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.StopApplication({ ApplicationName: "sample-app" })).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ServiceUnavailableException", message: "down" }, 503)
    );
    const client = new KinesisAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.StartApplication({
      ApplicationName: "sample-app",
      InputConfigurations: [{ Id: "1.1", InputStartingPositionConfiguration: { InputStartingPosition: "NOW" } }],
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.message).toContain("ServiceUnavailableException");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 400)
    );
    const client = new KinesisAnalyticsClient({ fetch, maxRetries: 3 });
    await expect(client.DeleteApplication({ ApplicationName: "nope", CreateTimestamp: "2020-01-01T00:00:00Z" })).rejects.toThrow(
      "missing"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KinesisAnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.ListTagsForResource({ ResourceARN: "arn:aws:kinesisanalytics:us-east-1:1:application/a" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KinesisAnalyticsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.ListApplications({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and invalid regions", () => {
    const client = new KinesisAnalyticsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    expect(() => endpointForRegion("not a region")).toThrow("Invalid AWS region");
    expect(endpointForRegion("us-gov-west-1")).toBe("https://kinesisanalytics.us-gov-west-1.amazonaws.com");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new KinesisAnalyticsClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(client.ListApplications()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([...MCP_OPERATION_IDS]);
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(toolName(tool.operationId));
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_applications handler executes the SDK call", async () => {
    const payload = { ApplicationSummaries: [SUMMARY], HasMoreApplications: true };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new KinesisAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_applications");
    if (!tool) {
      throw new Error("list_applications tool missing");
    }
    const result = await tool.handler({ Limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("create_application validates input and reports service failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "InvalidArgumentException", message: "bad app" }, 400)
    );
    const server = createMcpServer(new KinesisAnalyticsClient({ fetch }));
    const invalid = await server.callTool("create_application", { ApplicationName: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("create_application", { ApplicationName: "sample-app" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("describe_application handler returns the application detail JSON", async () => {
    const detail = { ...SUMMARY, ApplicationVersionId: 1 };
    const { fetch } = mockFetch(() => json({ ApplicationDetail: detail }));
    const server = createMcpServer(new KinesisAnalyticsClient({ fetch }));
    const result = await server.callTool("describe_application", { ApplicationName: "sample-app" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ ApplicationDetail: detail });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new KinesisAnalyticsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-kinesisanalytics-2015-08-14-openapi");
  });
});

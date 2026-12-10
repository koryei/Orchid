import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, SupportApiError, SupportClient } from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

interface MockResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

function createMockFetch(queue: MockResponse[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method: init?.method ?? "GET", headers, body });
    const next = queue.shift();
    const response: MockResponse = next ?? { status: 200, body: {} };
    return new Response(JSON.stringify(response.body), {
      status: response.status,
      headers: { "Content-Type": "application/x-amz-json-1.1", ...response.headers },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

function makeClient(
  queue: MockResponse[],
  maxRetries = 0
): { client: SupportClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new SupportClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every Support operation with a unique POST target", () => {
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    expect(SDK_ENDPOINTS.length).toBe(16);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(
        `/#X-Amz-Target=AWSSupport_20130415.${endpoint.operationId}`
      );
    }
  });
});

describe("SupportClient", () => {
  test("sends DescribeSeverityLevels as a JSON POST with the X-Amz-Target header", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { severityLevels: [{ code: "high", name: "Production" }] } },
    ]);
    const result = await client.describeSeverityLevels({ language: "en" });
    expect(result).toEqual({ severityLevels: [{ code: "high", name: "Production" }] });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://support.us-west-2.amazonaws.com/#X-Amz-Target=AWSSupport_20130415.DescribeSeverityLevels"
    );
    expect(call?.headers.get("X-Amz-Target")).toBe("AWSSupport_20130415.DescribeSeverityLevels");
    expect(call?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ language: "en" });
  });

  test("forwards documented query parameters for DescribeCases", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { cases: [] } }]);
    const result = await client.describeCases({ maxResults: 10, nextToken: "token-1" });
    expect(result).toEqual({ cases: [] });
    const url = calls[0]?.url ?? "";
    expect(url).toContain(
      "?maxResults=10&nextToken=token-1#X-Amz-Target=AWSSupport_20130415.DescribeCases"
    );
  });

  test("forwards documented query parameters for DescribeCommunications", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { communications: [] } }]);
    await client.describeCommunications({ caseId: "case-1", maxResults: 20 });
    expect(calls[0]?.url).toContain(
      "?maxResults=20#X-Amz-Target=AWSSupport_20130415.DescribeCommunications"
    );
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 503, body: { __type: "InternalServerError" } },
        { status: 200, body: { services: [] } },
      ],
      2
    );
    const result = await client.describeServices();
    expect(result).toEqual({ services: [] });
    expect(calls.length).toBe(2);
  });

  test("honors Retry-After on a 429 response before retrying", async () => {
    const { client, calls } = makeClient(
      [
        { status: 429, body: {}, headers: { "Retry-After": "0" } },
        { status: 200, body: { statuses: [] } },
      ],
      1
    );
    const result = await client.describeTrustedAdvisorCheckRefreshStatuses({
      checkIds: ["check-1"],
    });
    expect(result).toEqual({ statuses: [] });
    expect(calls.length).toBe(2);
  });

  test("throws SupportApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 400, body: { __type: "com.amazonaws.support#CaseIdNotFound" } },
    ]);
    let caught: unknown;
    try {
      await client.resolveCase({ caseId: "case-does-not-exist" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SupportApiError);
    const apiError = caught as SupportApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("CaseIdNotFound");
  });

  test("rejects foreign-origin paths", () => {
    const client = new SupportClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per SDK endpoint with a strict schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("handlers validate input and call the SDK", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { cases: [] } }]);
    const tool = findTool("DescribeCases");
    expect(tool).toBeDefined();
    const result = await callTool("DescribeCases", { maxResults: 10 }, client);
    expect(result).toEqual({ cases: [] });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSSupport_20130415.DescribeCases");
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("CreateCase");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ subject: "Broken instance" }).success).toBe(false);
    let threw = false;
    try {
      await callTool("CreateCase", { subject: "Broken instance" }, client);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("forwards the exact CreateCase input to the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { caseId: "case-42" } }]);
    const input = {
      subject: "EC2 instance unreachable",
      serviceCode: "amazon-ec2",
      categoryCode: "instance",
      severityCode: "high",
      communicationBody: "The instance stops responding after 5 minutes.",
      ccEmailAddresses: ["ops@example.com"],
      language: "en",
      issueType: "technical",
    };
    const result = await callTool("CreateCase", input, client);
    expect(result).toEqual({ caseId: "case-42" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSSupport_20130415.CreateCase");
  });

  test("unknown tool names are rejected", async () => {
    let message = "";
    try {
      await callTool("NotARealOperation", {});
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unknown MCP tool");
    expect(findTool("NotARealOperation")).toBeUndefined();
  });
});

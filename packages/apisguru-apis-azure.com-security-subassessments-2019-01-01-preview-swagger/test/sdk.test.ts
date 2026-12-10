import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SubAssessmentsClient,
  createClient,
  type FetchLike,
  type SecuritySubAssessment,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SCOPE = "subscriptions/11111111-2222-3333-4444-555555555555";
const ASSESSMENT = "21300918-b2e3-0346-785f-c77ff57d243b";
const SUB_ASSESSMENT = "8c98f353-8b41-4e77-979b-6adeecd5d168";

const SUB_ASSESSMENT_BODY: SecuritySubAssessment = {
  id: `${SCOPE}/providers/Microsoft.Security/assessments/${ASSESSMENT}/subAssessments/${SUB_ASSESSMENT}`,
  name: SUB_ASSESSMENT,
  type: "Microsoft.Security/assessments/subAssessments",
  properties: {
    category: "Backdoors and trojan horses",
    displayName: "'Back Orifice' Backdoor",
    id: "1001",
    impact: "3",
    resourceDetails: { source: "Azure" },
    status: { code: "Unhealthy", severity: "High" },
    timeGenerated: "2019-06-23T12:20:08Z",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{scope}/providers/Microsoft.Security/assessments/{assessmentName}/subAssessments",
      "GET /{scope}/providers/Microsoft.Security/assessments/{assessmentName}/subAssessments/{subAssessmentName}",
      "GET /{scope}/providers/Microsoft.Security/subAssessments",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SubAssessmentsClient", () => {
  test("list targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [SUB_ASSESSMENT_BODY], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SubAssessmentsClient({ fetch, token: "secret-token" });
    const result = await client.list(SCOPE, ASSESSMENT);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.Security/assessments/${ASSESSMENT}/subAssessments`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get keeps the multi-segment scope and encodes the sub-assessment name", async () => {
    const { fetch, calls } = mockFetch(() => json(SUB_ASSESSMENT_BODY));
    const client = createClient({ fetch });
    const result = await client.get(SCOPE, ASSESSMENT, SUB_ASSESSMENT);
    expect(result).toEqual(SUB_ASSESSMENT_BODY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.Security/assessments/${ASSESSMENT}/subAssessments/${SUB_ASSESSMENT}`
    );
  });

  test("listAll hits the subscription-wide path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const result = await client.listAll(SCOPE);
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.Security/subAssessments`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SubAssessmentsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll(SCOPE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SubAssessmentsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAll(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF headers, malformed JSON and bad protocols", async () => {
    const traversal = new SubAssessmentsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.list("subscriptions/../secrets", ASSESSMENT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const crlf = new SubAssessmentsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nb" },
    });
    await expect(crlf.listAll(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");

    const malformed = new SubAssessmentsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAll(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new SubAssessmentsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sub_assessments_list handler executes the SDK call", async () => {
    const payload = { value: [SUB_ASSESSMENT_BODY] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new SubAssessmentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sub_assessments_list");
    if (!tool) {
      throw new Error("sub_assessments_list tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, assessmentName: ASSESSMENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("sub_assessments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SubAssessmentsClient({ fetch }));
    const invalid = await server.callTool("sub_assessments_get", {
      scope: "",
      assessmentName: ASSESSMENT,
      subAssessmentName: SUB_ASSESSMENT,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sub_assessments_get", {
      scope: SCOPE,
      assessmentName: ASSESSMENT,
      subAssessmentName: SUB_ASSESSMENT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("sub_assessments_list_all tool forwards the scope and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new SubAssessmentsClient({ fetch }));
    const result = await server.callTool("sub_assessments_list_all", { scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${SCOPE}/providers/Microsoft.Security/subAssessments`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});

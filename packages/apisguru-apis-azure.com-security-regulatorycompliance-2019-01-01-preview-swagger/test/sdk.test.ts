import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RegulatoryComplianceAssessment,
  type RegulatoryComplianceAssessmentList,
  type RegulatoryComplianceControl,
  type RegulatoryComplianceStandard,
  type RegulatoryComplianceStandardList,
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

const SUB = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const STANDARD = "PCI-DSS-3.2";
const CONTROL = "1.1";
const ASSESSMENT = "968548cb-02b3-8cd2-11f8-0cf64ab1a347";

const STANDARD_ITEM: RegulatoryComplianceStandard = {
  id: `/subscriptions/${SUB}/providers/Microsoft.Security/regulatoryComplianceStandards/${STANDARD}`,
  name: STANDARD,
  properties: { failedControls: 4, passedControls: 7, skippedControls: 0, state: "Failed", unsupportedControls: 0 },
  type: "Microsoft.Security/regulatoryComplianceStandard",
};

const STANDARD_LIST: RegulatoryComplianceStandardList = { value: [STANDARD_ITEM] };

const CONTROL_ITEM: RegulatoryComplianceControl = {
  id: `${STANDARD_ITEM.id}/regulatoryComplianceControls/${CONTROL}`,
  name: CONTROL,
  properties: {
    description: "Common Criteria Related to Organization and Management",
    failedAssessments: 4,
    passedAssessments: 7,
    skippedAssessments: 0,
    state: "Failed",
  },
  type: "Microsoft.Security/regulatoryComplianceControl",
};

const ASSESSMENT_ITEM: RegulatoryComplianceAssessment = {
  id: `${CONTROL_ITEM.id}/regulatoryComplianceAssessments/${ASSESSMENT}`,
  name: ASSESSMENT,
  properties: {
    assessmentDetailsLink: `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.Security/securityStatuses/${ASSESSMENT}`,
    assessmentType: "Assessment",
    description: "Troubleshoot missing scan data on your machines",
    failedResources: 4,
    passedResources: 7,
    skippedResources: 0,
    state: "Failed",
  },
  type: "Microsoft.Security/regulatoryComplianceAssessment",
};

const ASSESSMENT_LIST: RegulatoryComplianceAssessmentList = { value: [ASSESSMENT_ITEM] };

const STANDARDS_BASE = `/subscriptions/${SUB}/providers/Microsoft.Security/regulatoryComplianceStandards`;
const STANDARD_BASE = `${STANDARDS_BASE}/${STANDARD}`;
const CONTROL_BASE = `${STANDARD_BASE}/regulatoryComplianceControls/${CONTROL}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards",
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}/regulatoryComplianceAssessments`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}/regulatoryComplianceAssessments/{regulatoryComplianceAssessmentName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("regulatoryComplianceStandardsList hits the standards path with api-version and filter", async () => {
    const { fetch, calls } = mockFetch(() => json(STANDARD_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.regulatoryComplianceStandardsList({
      subscriptionId: SUB,
      filter: "state eq 'Failed'",
    });
    expect(result).toEqual(STANDARD_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(STANDARDS_BASE);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Failed'");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("regulatoryComplianceStandardsGet interpolates and encodes the standard name", async () => {
    const { fetch, calls } = mockFetch(() => json(STANDARD_ITEM));
    const client = createClient({ fetch });
    const result = await client.regulatoryComplianceStandardsGet({
      subscriptionId: SUB,
      regulatoryComplianceStandardName: "PCI DSS 3.2",
    });
    expect(result).toEqual(STANDARD_ITEM);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${STANDARDS_BASE}/PCI%20DSS%203.2`
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("regulatoryComplianceControlsList targets the controls collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONTROL_ITEM] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.regulatoryComplianceControlsList({
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
    });
    expect(result.value[0]?.name).toBe(CONTROL);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${STANDARD_BASE}/regulatoryComplianceControls`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("regulatoryComplianceControlsGet returns one control", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROL_ITEM));
    const client = new OrchidClient({ fetch });
    const result = await client.regulatoryComplianceControlsGet({
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
      regulatoryComplianceControlName: CONTROL,
    });
    expect(result).toEqual(CONTROL_ITEM);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONTROL_BASE);
  });

  test("regulatoryComplianceAssessmentsList targets the assessments collection", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSESSMENT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.regulatoryComplianceAssessmentsList({
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
      regulatoryComplianceControlName: CONTROL,
    });
    expect(result).toEqual(ASSESSMENT_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONTROL_BASE}/regulatoryComplianceAssessments`);
  });

  test("regulatoryComplianceAssessmentsGet returns one assessment", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSESSMENT_ITEM));
    const client = new OrchidClient({ fetch });
    const result = await client.regulatoryComplianceAssessmentsGet({
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
      regulatoryComplianceControlName: CONTROL,
      regulatoryComplianceAssessmentName: ASSESSMENT,
    });
    expect(result.properties?.state).toBe("Failed");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${CONTROL_BASE}/regulatoryComplianceAssessments/${ASSESSMENT}`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(STANDARD_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.regulatoryComplianceStandardsList({ subscriptionId: SUB })).resolves.toEqual(
      STANDARD_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.regulatoryComplianceStandardsList({ subscriptionId: SUB }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.regulatoryComplianceStandardsGet({ subscriptionId: SUB, regulatoryComplianceStandardName: STANDARD })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.regulatoryComplianceStandardsList({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Security/regulatoryComplianceStandards")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.regulatoryComplianceStandardsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(STANDARD_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.regulatoryComplianceStandardsList({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.regulatoryComplianceStandardsList({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}/regulatoryComplianceAssessments/{regulatoryComplianceAssessmentName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("standards_list handler executes the SDK call and serializes the payload", async () => {
    const { fetch } = mockFetch(() => json(STANDARD_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "regulatory_compliance_standards_list");
    if (!tool) {
      throw new Error("regulatory_compliance_standards_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(STANDARD_LIST));
  });

  test("standards_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("regulatory_compliance_standards_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("regulatory_compliance_standards_get", {
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("controls_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [CONTROL_ITEM] })).fetch }));
    const ok = await server.callTool("regulatory_compliance_controls_list", {
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ value: [CONTROL_ITEM] }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("controls_get and assessments_list handlers execute real requests", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/regulatoryComplianceAssessments") ? json(ASSESSMENT_LIST) : json(CONTROL_ITEM)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const control = await server.callTool("regulatory_compliance_controls_get", {
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
      regulatoryComplianceControlName: CONTROL,
    });
    expect(control.isError).toBeUndefined();
    expect(control.content[0]?.text).toBe(JSON.stringify(CONTROL_ITEM));
    const assessments = await server.callTool("regulatory_compliance_assessments_list", {
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
      regulatoryComplianceControlName: CONTROL,
      filter: "state eq 'Failed'",
    });
    expect(assessments.isError).toBeUndefined();
    expect(assessments.content[0]?.text).toBe(JSON.stringify(ASSESSMENT_LIST));
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$filter")).toBe("state eq 'Failed'");
  });

  test("assessments_get handler returns the selected assessment", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSESSMENT_ITEM));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "regulatory_compliance_assessments_get");
    if (!tool) {
      throw new Error("regulatory_compliance_assessments_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      regulatoryComplianceStandardName: STANDARD,
      regulatoryComplianceControlName: CONTROL,
      regulatoryComplianceAssessmentName: ASSESSMENT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASSESSMENT_ITEM));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${CONTROL_BASE}/regulatoryComplianceAssessments/${ASSESSMENT}`
    );
  });
});

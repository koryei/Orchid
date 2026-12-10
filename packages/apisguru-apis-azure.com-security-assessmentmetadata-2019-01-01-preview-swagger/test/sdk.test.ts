import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SecurityAssessmentMetadata,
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

const SUB = "0980887d-03d6-408c-9566-532f3456804e";
const ASSESSMENT_KEY = "21300918-b2e3-0346-785f-c77ff57d243b";

const sampleMetadata: SecurityAssessmentMetadata = {
  id: `/providers/Microsoft.Security/assessmentMetadata/${ASSESSMENT_KEY}`,
  name: ASSESSMENT_KEY,
  type: "Microsoft.Security/assessmentMetadata",
  properties: {
    assessmentType: "BuiltIn",
    category: ["Compute"],
    description: "Install an endpoint protection solution on your virtual machines.",
    displayName: "Install endpoint protection solution on virtual machine scale sets",
    implementationEffort: "Low",
    severity: "Medium",
    threats: ["dataExfiltration", "dataSpillage"],
    userImpact: "Low",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listAssessmentMetadata sends api-version and decodes the payload", async () => {
    const payload = { value: [sampleMetadata] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listAssessmentMetadata()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Security/assessmentMetadata");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAssessmentMetadata encodes the assessment key", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMetadata));
    const client = createClient({ fetch });
    const result = await client.getAssessmentMetadata(ASSESSMENT_KEY);
    expect(result.name).toBe(ASSESSMENT_KEY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Security/assessmentMetadata/${ASSESSMENT_KEY}`
    );
  });

  test("listAssessmentMetadataForSubscription uses the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listAssessmentMetadataForSubscription()).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/assessmentMetadata`
    );
  });

  test("createAssessmentMetadata PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMetadata));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createAssessmentMetadata(ASSESSMENT_KEY, sampleMetadata);
    expect(result.name).toBe(ASSESSMENT_KEY);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/assessmentMetadata/${ASSESSMENT_KEY}`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleMetadata);
  });

  test("deleteAssessmentMetadata issues DELETE and resolves undefined on empty 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteAssessmentMetadata(ASSESSMENT_KEY, SUB)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/assessmentMetadata/${ASSESSMENT_KEY}`
    );
  });

  test("getAssessmentMetadataForSubscription accepts an explicit subscription", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMetadata));
    const client = new OrchidClient({ fetch });
    const result = await client.getAssessmentMetadataForSubscription(ASSESSMENT_KEY, SUB);
    expect(result.properties?.severity).toBe("Medium");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAssessmentMetadata()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAssessmentMetadata().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listAssessmentMetadata()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listAssessmentMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, missing subscription ids and CRLF path segments", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Security/assessmentMetadata")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listAssessmentMetadataForSubscription()).toThrow("subscriptionId");
    expect(() => client.getAssessmentMetadata("bad\nkey")).toThrow("CRLF");
    expect(() => client.getAssessmentMetadata("../../etc/passwd")).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("assessments_metadata_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMetadata));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assessments_metadata_get");
    if (!tool) {
      throw new Error("assessments_metadata_get tool missing");
    }
    const result = await tool.handler({ assessmentMetadataName: ASSESSMENT_KEY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleMetadata));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Security/assessmentMetadata/${ASSESSMENT_KEY}`
    );
  });

  test("assessments_metadata_subscription_create validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assessments_metadata_subscription_create", {
      subscriptionId: SUB,
      assessmentMetadataName: ASSESSMENT_KEY,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("assessments_metadata_subscription_create", {
      subscriptionId: SUB,
      assessmentMetadataName: ASSESSMENT_KEY,
      body: sampleMetadata,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("assessments_metadata_subscription_delete runs the DELETE handler", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("assessments_metadata_subscription_delete", {
      subscriptionId: SUB,
      assessmentMetadataName: ASSESSMENT_KEY,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("assessmentmetadata");
  });
});

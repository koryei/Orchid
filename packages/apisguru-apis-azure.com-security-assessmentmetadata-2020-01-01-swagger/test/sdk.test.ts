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
const KEY = "21300918-b2e3-0346-785f-c77ff57d243b";
const METADATA: SecurityAssessmentMetadata = {
  id: `/providers/Microsoft.Security/assessmentMetadata/${KEY}`,
  name: KEY,
  type: "Microsoft.Security/assessmentMetadata",
  properties: {
    assessmentType: "BuiltIn",
    category: ["Compute"],
    description: "Install an endpoint protection solution.",
    displayName: "Install endpoint protection solution",
    implementationEffort: "Low",
    policyDefinitionId: "/providers/Microsoft.Authorization/policyDefinitions/abc",
    remediationDescription: "Follow the instructions.",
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
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.Security/assessmentMetadata");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listAssessmentMetadata sends api-version and decodes the payload", async () => {
    const payload = { value: [METADATA] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listAssessmentMetadata()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Security/assessmentMetadata");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAssessmentMetadata encodes the assessment key", async () => {
    const { fetch, calls } = mockFetch(() => json(METADATA));
    const client = createClient({ fetch });
    const result = await client.getAssessmentMetadata(KEY);
    expect(result.name).toBe(KEY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Security/assessmentMetadata/${KEY}`
    );
  });

  test("subscription list targets the subscription-scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listSubscriptionAssessmentMetadata();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/assessmentMetadata`
    );
  });

  test("createSubscriptionAssessmentMetadata PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(METADATA));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createSubscriptionAssessmentMetadata(KEY, METADATA);
    expect(result.name).toBe(KEY);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/assessmentMetadata/${KEY}`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(METADATA);
  });

  test("get and delete subscription metadata address the item path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(METADATA) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const fetched = await client.getSubscriptionAssessmentMetadata(KEY, SUB);
    expect(fetched.name).toBe(KEY);
    await expect(client.deleteSubscriptionAssessmentMetadata(KEY, SUB)).resolves.toBeUndefined();
    const expected = `/subscriptions/${SUB}/providers/Microsoft.Security/assessmentMetadata/${KEY}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expected);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(expected);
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
    await expect(client.getAssessmentMetadata(KEY)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listAssessmentMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/providers/Microsoft.Security/assessmentMetadata"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listSubscriptionAssessmentMetadata()).toThrow("subscriptionId");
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
    const { fetch, calls } = mockFetch(() => json(METADATA));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assessments_metadata_get");
    if (!tool) {
      throw new Error("assessments_metadata_get tool missing");
    }
    const result = await tool.handler({ assessmentMetadataName: KEY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(METADATA));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Security/assessmentMetadata/${KEY}`
    );
  });

  test("assessments_metadata_subscription_create validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assessments_metadata_subscription_create", {
      subscriptionId: SUB,
      assessmentMetadataName: KEY,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("assessments_metadata_subscription_create", {
      subscriptionId: SUB,
      assessmentMetadataName: KEY,
      body: { properties: { assessmentType: "CustomerManaged", displayName: "Mine", severity: "Medium" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("subscription_delete handler maps to DELETE and unknown tools error out", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("assessments_metadata_subscription_delete", {
      subscriptionId: SUB,
      assessmentMetadataName: KEY,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

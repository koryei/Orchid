import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SecurityAssessment,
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

const RESOURCE_ID =
  "subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/myRg/providers/Microsoft.Compute/virtualMachineScaleSets/vmss2";
const ASSESSMENT_NAME = "21300918-b2e3-0346-785f-c77ff57d243b";
const SCOPE = "subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23";

describe("SDK endpoint manifest", () => {
  test("covers all 4 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "GET /{scope}/providers/Microsoft.Security/assessments"
    );
  });
});

describe("OrchidClient", () => {
  test("getAssessment sends api-version and $expand and decodes the payload", async () => {
    const payload = { id: `/x/assessments/${ASSESSMENT_NAME}`, name: ASSESSMENT_NAME };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getAssessment({ resourceId: RESOURCE_ID, assessmentName: ASSESSMENT_NAME, expand: "links" })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/myRg/providers/Microsoft.Compute/virtualMachineScaleSets/vmss2/providers/Microsoft.Security/assessments/${ASSESSMENT_NAME}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("$expand")).toBe("links");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateAssessment PUTs the JSON body", async () => {
    const body: SecurityAssessment = {
      properties: {
        resourceDetails: { source: "Azure" },
        status: { code: "Healthy" },
      },
    };
    const { fetch, calls } = mockFetch(() => json({ name: ASSESSMENT_NAME }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateAssessment({
      resourceId: RESOURCE_ID,
      assessmentName: ASSESSMENT_NAME,
      body,
    });
    expect(result.name).toBe(ASSESSMENT_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteAssessment accepts 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteAssessment({ resourceId: RESOURCE_ID, assessmentName: ASSESSMENT_NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/assessments/${ASSESSMENT_NAME}`)).toBe(true);
  });

  test("listAssessments addresses the scope collection", async () => {
    const payload = { value: [{ name: ASSESSMENT_NAME }], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.listAssessments({ scope: SCOPE })).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${SCOPE}/providers/Microsoft.Security/assessments`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAssessments({ scope: SCOPE })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getAssessment({ resourceId: RESOURCE_ID, assessmentName: ASSESSMENT_NAME })
      .catch((err: unknown) => err);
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
    await expect(client.listAssessments({ scope: SCOPE })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(
      broken.getAssessment({ resourceId: RESOURCE_ID, assessmentName: ASSESSMENT_NAME })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and CRLF headers", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/assessments")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listAssessments({ scope: "subscriptions/../../secrets" })).toThrow("Unsafe path parameter");
    const hostile = new OrchidClient({
      headers: { "x-tenant": "a\r\nb" },
      fetch: mockFetch(() => json({})).fetch,
    });
    expect(() => hostile.listAssessments({ scope: SCOPE })).toThrow("Invalid CRLF sequence");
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

  test("assessments_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ASSESSMENT_NAME }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assessments_get");
    if (!tool) {
      throw new Error("assessments_get tool missing");
    }
    const result = await tool.handler({
      resourceId: RESOURCE_ID,
      assessmentName: ASSESSMENT_NAME,
      expand: "metadata",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: ASSESSMENT_NAME }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("metadata");
  });

  test("assessments_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assessments_create_or_update", { resourceId: RESOURCE_ID });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("assessments_create_or_update", {
      resourceId: RESOURCE_ID,
      assessmentName: ASSESSMENT_NAME,
      body: { properties: { resourceDetails: { source: "Azure" }, status: { code: "Healthy" } } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("assessments_list and assessments_delete handlers round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("assessments_list", { scope: SCOPE });
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    const deleted = await server.callTool("assessments_delete", {
      resourceId: RESOURCE_ID,
      assessmentName: ASSESSMENT_NAME,
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityAssessmentsClient,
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

const RESOURCE_ID =
  "/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/myRg/providers/Microsoft.Compute/virtualMachineScaleSets/vmss2";
const ASSESSMENT_NAME = "8bb8be0a-6010-4789-812f-e4d661c4ed0e";
const SUBSCRIPTION_SCOPE = "subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const assessment: SecurityAssessment = {
  id: `${RESOURCE_ID}/providers/Microsoft.Security/assessments/${ASSESSMENT_NAME}`,
  name: ASSESSMENT_NAME,
  type: "Microsoft.Security/assessments",
  properties: {
    displayName: "Install internal agent on VM",
    resourceDetails: { source: "Azure" },
    status: { code: "Healthy" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      "GET /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      "PUT /{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      "GET /{scope}/providers/Microsoft.Security/assessments",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityAssessmentsClient", () => {
  test("getAssessment targets the management host with api-version and $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(assessment));
    const client = new SecurityAssessmentsClient({ fetch, token: "secret-token" });
    const result = await client.getAssessment(RESOURCE_ID, ASSESSMENT_NAME, { expand: "links" });
    expect(result).toEqual(assessment);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOURCE_ID}/providers/Microsoft.Security/assessments/${ASSESSMENT_NAME}`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
    expect(url.searchParams.get("$expand")).toBe("links");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateAssessment sends a JSON body via PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(assessment, 201));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateAssessment(RESOURCE_ID, ASSESSMENT_NAME, assessment);
    expect(created).toEqual(assessment);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(assessment);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("deleteAssessment resolves on 204 and listAssessments keeps scope multi-segment", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ value: [assessment], nextLink: "next" })
    );
    const client = createClient({ fetch });
    await expect(client.deleteAssessment(RESOURCE_ID, ASSESSMENT_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    const page = await client.listAssessments(SUBSCRIPTION_SCOPE);
    expect(page.value).toEqual([assessment]);
    expect(page.nextLink).toBe("next");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${SUBSCRIPTION_SCOPE}/providers/Microsoft.Security/assessments`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SecurityAssessmentsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAssessments(SUBSCRIPTION_SCOPE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new SecurityAssessmentsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAssessments(SUBSCRIPTION_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, bad protocols and header injection", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAssessment("/subscriptions/../secrets", ASSESSMENT_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAssessments(SUBSCRIPTION_SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const guarded = createClient({ baseUrl: "https://management.azure.com" });
    const hostile = new URL(guarded.buildUrl("//user:pass@evil.test/steal"));
    expect(hostile.origin).toBe("https://management.azure.com");
    expect(hostile.hostname).toBe("management.azure.com");

    const injecting = createClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(injecting.listAssessments(SUBSCRIPTION_SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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

  test("assessments_get handler executes the SDK call and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(assessment));
    const tools = createMcpTools(new SecurityAssessmentsClient({ fetch }));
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
    expect(result.content[0]?.text).toBe(JSON.stringify(assessment));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("metadata");
  });

  test("assessments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new SecurityAssessmentsClient({ fetch }));
    const invalid = await server.callTool("assessments_get", { resourceId: "", assessmentName: "a" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("assessments_get", {
      resourceId: RESOURCE_ID,
      assessmentName: ASSESSMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("assessments_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(assessment));
    const server = createMcpServer(new SecurityAssessmentsClient({ fetch }));
    const result = await server.callTool("assessments_create_or_update", {
      resourceId: RESOURCE_ID,
      assessmentName: ASSESSMENT_NAME,
      body: { properties: { resourceDetails: { source: "Azure" }, status: { code: "Healthy" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { resourceDetails: { source: "Azure" }, status: { code: "Healthy" } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("assessments_list and assessments_delete handlers reach the transport", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [assessment] }) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new SecurityAssessmentsClient({ fetch }));
    const listed = await server.callTool("assessments_list", { scope: SUBSCRIPTION_SCOPE });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({ value: [assessment] });

    const deleted = await server.callTool("assessments_delete", {
      resourceId: RESOURCE_ID,
      assessmentName: ASSESSMENT_NAME,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[1]?.method).toBe("DELETE");
  });
});

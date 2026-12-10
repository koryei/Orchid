import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CompliancesClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  CompliancesGetInput,
  CompliancesListInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const COMPLIANCE = {
  id: "/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/providers/Microsoft.Security/compliances/2018-01-01Z",
  name: "2018-01-01Z",
  type: "Microsoft.Security/compliances",
  properties: {
    assessmentResult: [{ percentage: 77.77777777777779, segmentType: "Compliant" }],
    assessmentTimestampUtcDate: "2018-01-01T00:00:00Z",
    resourceCount: 18,
  },
};

const COMPLIANCE_LIST = {
  value: [COMPLIANCE],
  nextLink:
    "https://management.azure.com/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/providers/Microsoft.Security/compliances?api-version=2017-08-01-preview&$skiptoken=next",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both Compliances operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /{scope}/providers/Microsoft.Security/compliances")).toBe(true);
    expect(keys.has("GET /{scope}/providers/Microsoft.Security/compliances/{complianceName}")).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["Compliances_List", "Compliances_Get"]);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("security_compliances_get")?.operationId).toBe("Compliances_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes the scope and compliance name", () => {
    expect(
      buildPath("/{scope}/providers/Microsoft.Security/compliances/{complianceName}", {
        scope: "subscriptions/sub-1",
        complianceName: "2018-01-01Z",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Security/compliances/2018-01-01Z");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/{scope}/providers/Microsoft.Security/compliances", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal, encoding tricks and control characters", () => {
    expect(sanitizePathParam("subscriptions/abc")).toBe("subscriptions/abc");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("CompliancesClient", () => {
  test("listCompliances calls the collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(COMPLIANCE_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listCompliances({ scope: "subscriptions/sub-1" });

    expect(result?.value?.[0]?.name).toBe("2018-01-01Z");
    expect(result?.nextLink).toContain("$skiptoken=next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Security/compliances");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
  });

  test("listCompliances honours a per-call api-version override", async () => {
    const mock = makeFetch([jsonResponse(COMPLIANCE_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listCompliances({ scope: "subscriptions/sub-1", apiVersion: "2019-01-01" });

    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("getCompliance resolves the compliance name into the path", async () => {
    const mock = makeFetch([jsonResponse(COMPLIANCE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCompliance({
      scope: "subscriptions/sub-1",
      complianceName: "2018-01-01Z",
    });

    expect(result?.properties?.resourceCount).toBe(18);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Security/compliances/2018-01-01Z"
    );
  });

  test("getCompliance supports a management group scope", async () => {
    const mock = makeFetch([jsonResponse(COMPLIANCE)]);
    const client = new CompliancesClient({ fetch: mock.fetch, baseUrl: "https://example.test/arm" });
    await client.getCompliance({
      scope: "/providers/Microsoft.Management/managementGroups/mgName",
      complianceName: "2018-01-01Z",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/arm/providers/Microsoft.Management/managementGroups/mgName/providers/Microsoft.Security/compliances/2018-01-01Z"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(COMPLIANCE_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listCompliances({ scope: "subscriptions/sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listCompliances({ scope: "subscriptions/sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCompliance({ scope: "subscriptions/sub-1", complianceName: "missing" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listCompliances({ scope: "subscriptions/sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty scope before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listCompliances({ scope: "" })).rejects.toThrow("scope is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listCompliances({ scope: "subscriptions/sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listCompliances({ scope: "subscriptions/sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("security_compliances_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(COMPLIANCE_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_compliances_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ scope: "subscriptions/sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(COMPLIANCE_LIST);
    expect(mock.calls.length).toBe(1);
  });

  test("security_compliances_get handler returns the compliance", async () => {
    const mock = makeFetch([jsonResponse(COMPLIANCE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_compliances_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "subscriptions/sub-1", complianceName: "2018-01-01Z" });
    expect(result).toEqual(COMPLIANCE);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("security_compliances_get handler rejects a missing complianceName", async () => {
    const mock = makeFetch([jsonResponse(COMPLIANCE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_compliances_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ scope: "subscriptions/sub-1" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("CompliancesListInput rejects unknown properties", () => {
    expect(CompliancesListInput.safeParse({ scope: "s", unexpected: true }).success).toBe(false);
  });

  test("CompliancesListInput rejects an empty scope", () => {
    expect(CompliancesListInput.safeParse({ scope: "" }).success).toBe(false);
  });

  test("CompliancesGetInput requires the complianceName", () => {
    expect(CompliancesGetInput.safeParse({ scope: "/subscriptions/s" }).success).toBe(false);
    expect(CompliancesGetInput.safeParse({ scope: "/subscriptions/s", complianceName: "2018-01-01Z" }).success).toBe(
      true
    );
  });
});

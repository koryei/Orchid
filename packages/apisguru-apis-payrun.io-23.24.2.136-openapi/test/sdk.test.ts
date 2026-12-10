import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import {
  OPERATION_DESCRIPTORS,
  PayRunClient,
  PayRunError,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toToolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type FetchImpl = typeof globalThis.fetch;

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths?: Record<string, Record<string, SpecOperation>>;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchImpl; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  }) as FetchImpl;
  return { fetch: impl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SPEC_URL = new URL("../../../specs/valid/apisguru-apis-payrun.io-23.24.2.136-openapi.json", import.meta.url);

function specEndpoints(): string[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_URL, "utf8")) as SpecDocument;
  const keys: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
      if (ops[method]) keys.push(`${method.toUpperCase()} ${path}`);
    }
  }
  return keys;
}

describe("endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations with unique operation ids", () => {
    const specKeys = specEndpoints();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(specKeys.length).toBeGreaterThan(300);
    expect([...sdkKeys].sort()).toEqual([...specKeys].sort());
    const ids = OPERATION_DESCRIPTORS.map((op) => op.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("exposes path and query parameters parsed from the specification", () => {
    const byId = new Map(OPERATION_DESCRIPTORS.map((op) => [op.operationId, op]));
    const employer = byId.get("GetEmployer");
    expect(employer?.pathParams).toEqual(["EmployerId"]);
    const report = byId.get("GetGrossToNetReportOutput");
    expect(report?.queryParams).toEqual([
      "EmployerKey",
      "PayScheduleKey",
      "TaxYear",
      "TaxPeriod",
      "StartIndex",
      "MaxIndex",
    ]);
    expect(byId.get("PostEmployer")?.hasBody).toBe(true);
  });
});

describe("PayRunClient", () => {
  test("GetHealthCheck issues GET /Healthcheck with auth and version headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new PayRunClient({ fetch, authorization: "OAuth test-oauth", apiVersion: "v1" });
    const data = await client.request("GetHealthCheck");
    expect(data).toEqual({ status: "ok" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.test.payrun.io/Healthcheck");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Api-Version")).toBe("v1");
    expect(calls[0]?.headers.get("Authorization")).toBe("OAuth test-oauth");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("GetEmployer interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Employer: { Href: "/Employer/ER001" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const data = await client.request("GetEmployer", { pathParams: { EmployerId: "ER 001" } });
    expect(data).toEqual({ Employer: { Href: "/Employer/ER001" } });
    expect(calls[0]?.url).toBe("https://example.test/api/Employer/ER%20001");
  });

  test("PostEmployer sends the JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Href: "/Employer/ER002" }, 201));
    const client = new PayRunClient({ fetch });
    const response = await client.execute({
      operationId: "PostEmployer",
      body: { Employer: { Code: "ER002" } },
      query: { effectiveDate: "2024-01-01", transformDefinitionKey: null },
    });
    expect(response.status).toBe(201);
    expect(response.data).toEqual({ Href: "/Employer/ER002" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Employers");
    expect(url.searchParams.get("effectiveDate")).toBe("2024-01-01");
    expect(url.searchParams.has("transformDefinitionKey")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ Employer: { Code: "ER002" } });
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new PayRunClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GetEmployers")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces PayRunError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "down" }, 503));
    const client = new PayRunClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GetUsers").catch((err: unknown) => err);
    expect(error instanceof PayRunError).toBe(true);
    if (error instanceof PayRunError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ Message: "bad key" }, 401));
    const client = new PayRunClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.request("GetPermissions")).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{oops", { status: 200 }));
    const broken = new PayRunClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.request("GetTemplates")).rejects.toThrow("Malformed JSON response");
  });

  test("guards against unsafe input: SSRF origins, traversal and unknown ids", async () => {
    const client = new PayRunClient();
    expect(() => client.buildUrl("/Employer/{EmployerId}", { EmployerId: "../Secrets" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/Employer/{EmployerId}")).toThrow("Missing path parameter");
    expect(() => new PayRunClient({ baseUrl: "ftp://example.test" }).buildUrl("/Users")).toThrow("Unsupported protocol");
    await expect(client.request("NopeNotAnOperation")).rejects.toThrow("Unknown operation");
    expect(fillPath("/Jobs/{JobType}/{JobId}", { JobType: "Batch", JobId: "J1" })).toBe("/Jobs/Batch/J1");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const impl = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      })) as FetchImpl;
    const client = new PayRunClient({ fetch: impl, maxRetries: 0 });
    await expect(client.request("GetUsers", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const specKeys = specEndpoints();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...toolKeys].sort()).toEqual([...specKeys].sort());
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_health_check handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "healthy" }));
    const tools = createMcpTools(new PayRunClient({ fetch }));
    const tool = tools.find((entry) => entry.name === toToolName("GetHealthCheck"));
    if (!tool) throw new Error("GetHealthCheck tool missing");
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"healthy"}');
    expect(calls[0]?.url).toBe("https://api.test.payrun.io/Healthcheck");
  });

  test("get_employer validates path parameters and forwards them", async () => {
    const { fetch, calls } = mockFetch(() => json({ Employer: { Code: "ER001" } }));
    const server = createMcpServer(new PayRunClient({ fetch }));
    const invalid = await server.callTool(toToolName("GetEmployer"), {});
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool(toToolName("GetEmployer"), { EmployerId: "ER001" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.test.payrun.io/Employer/ER001");
  });

  test("tool handlers report HTTP failures and unknown tools as errors", async () => {
    const { fetch } = mockFetch(() => json({ Message: "bad key" }, 401));
    const server = createMcpServer(new PayRunClient({ fetch }));
    const failure = await server.callTool(toToolName("GetUsers"), {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATION_DESCRIPTORS.length);
  });
});

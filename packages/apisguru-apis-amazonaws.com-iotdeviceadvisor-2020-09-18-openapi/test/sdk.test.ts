import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SUITE_ID = "abcdefghijkl";
const RUN_ID = "mnopqrstuvwx";
const RESOURCE_ARN = "arn:aws:iotdeviceadvisor:us-east-1:123456789012:suiteDefinition/abcdefghijkl";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "DELETE /suiteDefinitions/{suiteDefinitionId}",
        "DELETE /tags/{resourceArn}#tagKeys",
        "GET /endpoint",
        "GET /suiteDefinitions",
        "GET /suiteDefinitions/{suiteDefinitionId}",
        "GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}",
        "GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/report",
        "GET /suiteRuns",
        "GET /tags/{resourceArn}",
        "PATCH /suiteDefinitions/{suiteDefinitionId}",
        "POST /suiteDefinitions",
        "POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns",
        "POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/stop",
        "POST /tags/{resourceArn}",
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEndpoint forwards optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ endpoint: "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2.da.us-east-1.iotdeviceadvisor.amazonaws.com" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEndpoint({
      thingArn: RESOURCE_ARN,
      authenticationMethod: "X509ClientCertificate",
    });
    expect(result.endpoint?.endsWith(".amazonaws.com")).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/endpoint");
    expect(url.searchParams.get("thingArn")).toBe(RESOURCE_ARN);
    expect(url.searchParams.get("authenticationMethod")).toBe("X509ClientCertificate");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createSuiteDefinition posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ suiteDefinitionId: SUITE_ID, suiteDefinitionName: "suite" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.createSuiteDefinition({
      suiteDefinitionConfiguration: {
        suiteDefinitionName: "suite",
        rootGroup: "root",
        devicePermissionRoleArn: RESOURCE_ARN,
      },
    });
    expect(result.suiteDefinitionId).toBe(SUITE_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/suiteDefinitions");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as { suiteDefinitionConfiguration: { rootGroup: string } };
    expect(sent.suiteDefinitionConfiguration.rootGroup).toBe("root");
  });

  test("path parameters are encoded and interpolated", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getSuiteRunReport({ suiteDefinitionId: SUITE_ID, suiteRunId: RUN_ID });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/suiteDefinitions/${SUITE_ID}/suiteRuns/${RUN_ID}/report`);
  });

  test("untagResource sends repeated tagKeys query params and drops the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.untagResource({ resourceArn: RESOURCE_ARN, tagKeys: ["env", "team"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ suiteRunsList: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSuiteRuns()).resolves.toEqual({ suiteRunsList: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSuiteDefinitions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteSuiteDefinition({ suiteDefinitionId: SUITE_ID })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSuiteDefinition({ suiteDefinitionId: SUITE_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Amz-Security-Token": "a\r\nb" } });
    await expect(client.listTagsForResource({ resourceArn: RESOURCE_ARN })).rejects.toThrow("Invalid CRLF");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/endpoint")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/suiteDefinitions/{suiteDefinitionId}")).toThrow("Missing path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSuiteRuns({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_suite_definitions handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ suiteDefinitionInformationList: [{ suiteDefinitionId: SUITE_ID }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_suite_definitions");
    if (!tool) {
      throw new Error("list_suite_definitions tool missing");
    }
    const result = await tool.handler({ maxResults: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"suiteDefinitionInformationList":[{"suiteDefinitionId":"${SUITE_ID}"}]}`);
  });

  test("tool handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_suite_run", { suiteDefinitionId: "short" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_suite_run", {
      suiteDefinitionId: SUITE_ID,
      suiteRunId: RUN_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("tag_resource tool posts tags and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_resource", {
      resourceArn: RESOURCE_ARN,
      tags: { env: "test" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

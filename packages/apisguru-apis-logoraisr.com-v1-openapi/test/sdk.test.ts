import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { LogoRaisrClient, LogoRaisrApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { maxRetries?: number; baseDelayMs?: number } = {}): LogoRaisrClient {
  return new LogoRaisrClient({
    baseUrl: "https://api.logoraisr.com/rest-v1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("LogoRaisrClient", () => {
  test("getPreview issues a token-authenticated GET on the previews path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { preview_img_url: "https://cdn.example/preview.png" }));
    const client = makeClient(fetch);
    const preview = await client.getPreview("file-1");
    expect(preview.preview_img_url).toBe("https://cdn.example/preview.png");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/previews/file-1/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token test-token");
  });

  test("listProcesses returns the process catalogue", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, [{ processing_algorithm: "logo-super-resolution", rotate: 90 }])
    );
    const client = makeClient(fetch);
    const processes = await client.listProcesses();
    expect(processes).toEqual([{ processing_algorithm: "logo-super-resolution", rotate: 90 }]);
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/processes/");
  });

  test("listProjects forwards query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ project_number: 7, process_id: "color-classification" }]));
    const client = makeClient(fetch);
    const projects = await client.listProjects({ paid: true, page: 2 });
    expect(projects).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/projects/?paid=true&page=2");
  });

  test("createProject sends a JSON body and returns the created project", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { project_id: 1, project_number: 42, result_file_id: "res-1" }));
    const client = makeClient(fetch);
    const created = await client.createProject({
      file_id: "file-1",
      project_title: "logo cleanup",
      process: { processing_algorithm: "logo-to-vector", resize: "200x300" },
    });
    expect(created.project_number).toBe(42);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      file_id: "file-1",
      project_title: "logo cleanup",
      process: { processing_algorithm: "logo-to-vector", resize: "200x300" },
    });
  });

  test("getProject interpolates the project number path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: 3, project_number: 42, process_id: "color-classification" }));
    const client = makeClient(fetch);
    const project = await client.getProject(42);
    expect(project.project_number).toBe(42);
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/projects/42/");
  });

  test("createReport posts to the reports collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { report_number: 5, processing_algorithm: "color-classification" }));
    const client = makeClient(fetch);
    const report = await client.createReport({ file_id: "file-1", process: "color-classification" });
    expect(report.report_number).toBe(5);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ file_id: "file-1", process: "color-classification" });
  });

  test("getReport resolves the report details for a numeric number", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { report_number: 5, file_id: "file-1", process_id: 1, result_id: 9 })
    );
    const client = makeClient(fetch);
    const report = await client.getReport(5);
    expect(report.result_id).toBe(9);
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/reports/5/");
  });

  test("getResult returns the download URL", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { result_file_url: "https://cdn.example/result.png" }));
    const client = makeClient(fetch);
    const result = await client.getResult("res-1");
    expect(result.result_file_url).toBe("https://cdn.example/result.png");
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/results/res-1/");
  });

  test("uploadFile submits a multipart form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { file_id: "file-9" }));
    const client = makeClient(fetch);
    const uploaded = await client.uploadFile({ file: "binary-image", filename: "logo.png" });
    expect(uploaded.file_id).toBe("file-9");
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/uploads/");
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { detail: "unavailable" }) : jsonResponse(200, [{ processing_algorithm: "image-processing" }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const processes = await client.listProcesses();
    expect(processes).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { detail: "slow down" }, { "Retry-After": "1" }) : jsonResponse(200, { result_file_url: "u" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.getResult("res-1");
    expect(result.result_file_url).toBe("u");
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a LogoRaisrApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(403, { detail: "Forbidden" }));
    const client = makeClient(fetch);
    const err = await client.getPreview("file-1").catch((failure: unknown) => failure);
    expect(err instanceof LogoRaisrApiError).toBe(true);
    const apiError = err as LogoRaisrApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { detail: string }).detail).toBe("Forbidden");
  });

  test("refreshes the token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new LogoRaisrClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listProcesses();
    await client.listProcesses();
    expect(calls[0]?.headers.get("Authorization")).toBe("Token token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Token token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.logoraisr.com/rest-v1", "/previews/{file_id}/", { file_id: "a b" }, { size: 10, cursor: undefined });
    expect(url).toBe("https://api.logoraisr.com/rest-v1/previews/a%20b/?size=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.logoraisr.com/rest-v1", "/previews/{file_id}/", { file_id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/processes/")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.logoraisr.com/rest-v1", "/previews/{file_id}/")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_preview handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { preview_img_url: "https://cdn.example/p.png" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_preview", { file_id: "file-1" }, client);
    expect(result).toEqual({ preview_img_url: "https://cdn.example/p.png" });
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/previews/file-1/");
  });

  test("create_project handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { project_number: 11 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_project",
      { body: { file_id: "file-1", project_title: "t", process: { processing_algorithm: "logo-segmentation", flip: true } } },
      client
    );
    expect(result).toEqual({ project_number: 11 });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      file_id: "file-1",
      project_title: "t",
      process: { processing_algorithm: "logo-segmentation", flip: true },
    });
  });

  test("get_result handler interpolates the result file id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { result_file_url: "https://cdn.example/r.png" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_result", { result_file_id: "res-7" }, client);
    expect(result).toEqual({ result_file_url: "https://cdn.example/r.png" });
    expect(calls[0]?.url).toBe("https://api.logoraisr.com/rest-v1/results/res-7/");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_preview");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ file_id: "file-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ file_id: "file-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(10);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-logoraisr.com-v1-openapi", "test"))).toBe(true);
  });
});

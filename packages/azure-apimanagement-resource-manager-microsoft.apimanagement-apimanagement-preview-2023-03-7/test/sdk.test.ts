import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DiagnosticParameters,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "rg1";
const SERVICE_NAME = "apimService1";
const DIAGNOSTIC_ID = "applicationinsights";

const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const DIAGNOSTIC_PARAMS = { ...SCOPE, diagnosticId: DIAGNOSTIC_ID } as const;

const DIAGNOSTICS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_TEMPLATE = `${DIAGNOSTICS_TEMPLATE}/{diagnosticId}`;

const DIAGNOSTICS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/diagnostics`;
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/${DIAGNOSTIC_ID}`;
const FLAKY_PATH = `${DIAGNOSTICS_PATH}/flaky`;

const DIAGNOSTIC = {
  id: DIAGNOSTIC_PATH,
  name: DIAGNOSTIC_ID,
  type: "Microsoft.ApiManagement/service/diagnostics",
  properties: {
    loggerId: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/loggers/azuremonitor`,
    sampling: { percentage: 100, samplingType: "fixed" },
    verbosity: "information",
  },
};

const CREATE_BODY: DiagnosticParameters = {
  properties: {
    loggerId: "/loggers/azuremonitor",
    sampling: { percentage: 50, samplingType: "fixed" },
  },
};

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly ifMatch: string | null;
  readonly authorization: string | null;
  readonly body: string;
}

let calls: Recorded[] = [];
let flakyHits = 0;
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

function reset(): void {
  calls = [];
  flakyHits = 0;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const method = request.method;
      calls.push({
        method,
        path: url.pathname,
        query: url.search,
        ifMatch: request.headers.get("If-Match"),
        authorization: request.headers.get("Authorization"),
        body: await request.text(),
      });

      if (url.pathname === FLAKY_PATH) {
        flakyHits += 1;
        if (flakyHits === 1) {
          return json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
        }
        return json(DIAGNOSTIC);
      }
      if (url.pathname === DIAGNOSTICS_PATH && method === "GET") {
        return json({ value: [DIAGNOSTIC] });
      }
      if (url.pathname === DIAGNOSTIC_PATH) {
        if (method === "GET") {
          return json(DIAGNOSTIC, 200, { ETag: "\"abc\"" });
        }
        if (method === "HEAD") {
          return new Response(null, { status: 200, headers: { ETag: "\"etag-value\"" } });
        }
        if (method === "PUT") {
          return json(DIAGNOSTIC, 201, { ETag: "\"created\"" });
        }
        if (method === "PATCH" || method === "DELETE") {
          return new Response(null, { status: 204 });
        }
      }
      return json({ error: { code: "NotFound", message: "missing" } }, 404);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
  server = null;
});

function client(extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 0, ...extra });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operationIds", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        `GET ${DIAGNOSTICS_TEMPLATE}`,
        `GET ${DIAGNOSTIC_TEMPLATE}`,
        `HEAD ${DIAGNOSTIC_TEMPLATE}`,
        `PUT ${DIAGNOSTIC_TEMPLATE}`,
        `PATCH ${DIAGNOSTIC_TEMPLATE}`,
        `DELETE ${DIAGNOSTIC_TEMPLATE}`,
      ].sort()
    );
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("diagnosticListByService sends OData paging, api-version and bearer auth", async () => {
    reset();
    const result = await client({ accessToken: "token-123" }).diagnosticListByService({
      ...SCOPE,
      filter: "name eq 'a'",
      top: 10,
      skip: 2,
    });
    expect(result.value?.[0]?.name).toBe(DIAGNOSTIC_ID);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(DIAGNOSTICS_PATH);
    const query = new URLSearchParams(call?.query ?? "");
    expect(query.get("api-version")).toBe("2023-03-01-preview");
    expect(query.get("$filter")).toBe("name eq 'a'");
    expect(query.get("$top")).toBe("10");
    expect(query.get("$skip")).toBe("2");
    expect(call?.authorization).toBe("Bearer token-123");
  });

  test("diagnosticGet and diagnosticGetEntityTag address the entity path", async () => {
    reset();
    const sdk = client();
    const entity = await sdk.diagnosticGet(DIAGNOSTIC_PARAMS);
    expect(entity.id).toBe(DIAGNOSTIC_PATH);
    const tag = await sdk.diagnosticGetEntityTag(DIAGNOSTIC_PARAMS);
    expect(tag).toEqual({ etag: "\"etag-value\"", status: 200 });
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
    expect(calls.every((call) => call.path === DIAGNOSTIC_PATH)).toBe(true);
  });

  test("diagnosticCreateOrUpdate PUTs the payload with If-Match and content type", async () => {
    reset();
    const created = await client().diagnosticCreateOrUpdate({
      ...DIAGNOSTIC_PARAMS,
      ifMatch: "*",
      parameters: CREATE_BODY,
    });
    expect(created.name).toBe(DIAGNOSTIC_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.ifMatch).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("diagnosticUpdate and diagnosticDelete accept empty 204 responses", async () => {
    reset();
    const sdk = client();
    await sdk.diagnosticUpdate({ ...DIAGNOSTIC_PARAMS, ifMatch: "\"etag\"", parameters: CREATE_BODY });
    await sdk.diagnosticDelete({ ...DIAGNOSTIC_PARAMS, ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.ifMatch).toBe("\"etag\"");
    expect(calls[1]?.ifMatch).toBe("*");
    expect(calls[1]?.body).toBe("");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    reset();
    const sdk = client({ baseDelayMs: 1, maxRetries: 2 });
    const retried = await sdk.diagnosticGet({ ...DIAGNOSTIC_PARAMS, diagnosticId: "flaky" });
    expect(retried.name).toBe(DIAGNOSTIC_ID);
    expect(flakyHits).toBe(2);
  });

  test("surfaces ApiError with the response body for non-retryable failures", async () => {
    reset();
    const error = await client()
      .diagnosticGet({ ...DIAGNOSTIC_PARAMS, diagnosticId: "missing" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound", message: "missing" } });
    }
  });

  test("blocks path traversal, missing parameters and CRLF header injection", async () => {
    const sdk = new OrchidClient({ baseUrl });
    expect(() =>
      sdk.buildUrl(DIAGNOSTIC_TEMPLATE, { ...DIAGNOSTIC_PARAMS, diagnosticId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => sdk.buildUrl(DIAGNOSTIC_TEMPLATE, SCOPE)).toThrow("Missing required path parameter");
    const injected = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.diagnosticListByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("honours an apiVersion override and omits undefined query parameters", async () => {
    reset();
    await createClient({ baseUrl, apiVersion: "custom-version", maxRetries: 0 }).diagnosticListByService(
      SCOPE
    );
    expect(calls).toHaveLength(1);
    const query = new URLSearchParams(calls[0]?.query ?? "");
    expect(query.get("api-version")).toBe("custom-version");
    expect(query.has("$filter")).toBe(false);
    expect(query.has("$top")).toBe(false);
    expect(query.has("$skip")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute real SDK calls against the mock server", async () => {
    reset();
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const get = tools.find((entry) => entry.name === "diagnostic_get");
    const create = tools.find((entry) => entry.name === "diagnostic_create_or_update");
    if (!get || !create) {
      throw new Error("expected MCP tools are missing");
    }
    const fetched = await get.handler(DIAGNOSTIC_PARAMS);
    expect(fetched.isError).toBeUndefined();
    expect(fetched.content[0]?.text).toBe(JSON.stringify(DIAGNOSTIC));

    const created = await create.handler({ ...DIAGNOSTIC_PARAMS, ifMatch: "*", parameters: CREATE_BODY });
    expect(created.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
  });

  test("server validates input, reports HTTP failures and lists every tool", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await server.callTool("diagnostic_get", { ...DIAGNOSTIC_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("diagnostic_get", { ...DIAGNOSTIC_PARAMS, diagnosticId: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

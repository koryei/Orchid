import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  CREATE_BODY,
  DIAGNOSTIC,
  DIAGNOSTIC_ID,
  DIAGNOSTIC_PAGE,
  DIAGNOSTICS_PATH,
  DIAGNOSTIC_PATH,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";

const DIAGNOSTICS_TEMPLATE = DIAGNOSTICS_PATH.replace(
  `${SUB_ID}`,
  "{subscriptionId}"
)
  .replace(RESOURCE_GROUP, "{resourceGroupName}")
  .replace(SERVICE_NAME, "{serviceName}");
const DIAGNOSTIC_TEMPLATE = `${DIAGNOSTICS_TEMPLATE}/{diagnosticId}`;

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Record<string, string>;
  readonly body: string | null;
}

const recorded: Recorded[] = [];
let throttledResponses = 0;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const server = Bun.serve({
  port: 0,
  fetch: async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    const body = hasBody ? await request.text() : null;
    recorded.push({
      method: request.method,
      path: url.pathname,
      search: url.search,
      headers: Object.fromEntries(request.headers.entries()),
      body,
    });

    if (throttledResponses > 0) {
      throttledResponses -= 1;
      return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
        status: 429,
        headers: { "content-type": "application/json", "Retry-After": "0" },
      });
    }

    if (url.pathname === DIAGNOSTICS_PATH && request.method === "GET") {
      return json(DIAGNOSTIC_PAGE);
    }
    if (url.pathname === DIAGNOSTIC_PATH) {
      switch (request.method) {
        case "GET":
          return json(DIAGNOSTIC);
        case "HEAD":
          return new Response(null, { status: 200, headers: { ETag: '"etag-123"' } });
        case "PUT":
          return json(DIAGNOSTIC, 201);
        case "PATCH":
          return json(DIAGNOSTIC);
        case "DELETE":
          return new Response(null, { status: 204 });
        default:
          return json({ error: { code: "MethodNotAllowed" } }, 405);
      }
    }
    return json({ error: { code: "NotFound", message: "resource missing" } }, 404);
  },
});

afterAll(() => {
  server.stop(true);
});

function baseUrl(): string {
  return server.url.toString();
}

function makeClient(extra: { maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: baseUrl(),
    accessToken: "test-token",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

function lastRequest(): Recorded {
  const entry = recorded[recorded.length - 1];
  if (!entry) {
    throw new Error("no request recorded by the mock server");
  }
  return entry;
}

function reset(): void {
  recorded.length = 0;
  throttledResponses = 0;
}

const scope = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
  diagnosticId: DIAGNOSTIC_ID,
};

describe("OrchidClient against a stateful mock server", () => {
  test("SDK_ENDPOINTS covers every OpenAPI method/path pair once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(6);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(`GET ${DIAGNOSTICS_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${DIAGNOSTIC_TEMPLATE}`);
    expect(keys).toContain(`PUT ${DIAGNOSTIC_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${DIAGNOSTIC_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${DIAGNOSTIC_TEMPLATE}`);
  });

  test("diagnosticListByService sends OData query parameters and api-version", async () => {
    reset();
    const result = await makeClient().diagnosticListByService({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE_NAME,
      filter: "name eq 'applicationinsights'",
      top: 10,
      skip: 0,
    });
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.name).toBe(DIAGNOSTIC_ID);
    const request = lastRequest();
    expect(request.method).toBe("GET");
    expect(request.path).toBe(DIAGNOSTICS_PATH);
    const params = new URLSearchParams(request.search);
    expect(params.get("$filter")).toBe("name eq 'applicationinsights'");
    expect(params.get("$top")).toBe("10");
    expect(params.get("$skip")).toBe("0");
    expect(params.get("api-version")).toBe(API_VERSION);
    expect(request.headers["authorization"]).toBe("Bearer test-token");
  });

  test("diagnosticGet returns the diagnostic contract", async () => {
    reset();
    const result = await makeClient().diagnosticGet(scope);
    expect(result.name).toBe(DIAGNOSTIC_ID);
    expect(result.properties?.loggerId).toContain("/loggers/");
    expect(lastRequest().path).toBe(DIAGNOSTIC_PATH);
  });

  test("diagnosticGetEntityTag exposes the ETag response header", async () => {
    reset();
    const result = await makeClient().diagnosticGetEntityTag(scope);
    expect(result.status).toBe(200);
    expect(result.etag).toBe('"etag-123"');
    expect(lastRequest().method).toBe("HEAD");
  });

  test("diagnosticCreateOrUpdate sends If-Match and a JSON body", async () => {
    reset();
    const result = await makeClient().diagnosticCreateOrUpdate({
      ...scope,
      ifMatch: "*",
      parameters: CREATE_BODY,
    });
    expect(result.name).toBe(DIAGNOSTIC_ID);
    const request = lastRequest();
    expect(request.method).toBe("PUT");
    expect(request.headers["if-match"]).toBe("*");
    expect(request.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(String(request.body))).toEqual(CREATE_BODY);
  });

  test("diagnosticUpdate and diagnosticDelete issue PATCH and DELETE", async () => {
    reset();
    const client = makeClient();
    await client.diagnosticUpdate({ ...scope, ifMatch: '"etag-123"', parameters: CREATE_BODY });
    expect(lastRequest().method).toBe("PATCH");
    await client.diagnosticDelete({ ...scope, ifMatch: '"etag-123"' });
    const request = lastRequest();
    expect(request.method).toBe("DELETE");
    expect(request.headers["if-match"]).toBe('"etag-123"');
  });

  test("retries throttled responses and then succeeds", async () => {
    reset();
    throttledResponses = 1;
    const result = await makeClient({ maxRetries: 2 }).diagnosticGet(scope);
    expect(result.name).toBe(DIAGNOSTIC_ID);
    expect(recorded).toHaveLength(2);
  });

  test("throws ApiError with the status of a failing response", async () => {
    reset();
    const failing = new OrchidClient({
      baseUrl: baseUrl(),
      maxRetries: 0,
    });
    const error = await failing
      .diagnosticGet({ ...scope, diagnosticId: "unknown-id" })
      .then(() => null)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("rejects unsafe path parameters and missing path values", () => {
    reset();
    const client = makeClient();
    expect(() => client.buildUrl(DIAGNOSTIC_TEMPLATE, { subscriptionId: SUB_ID })).toThrow();
    expect(() => client.buildUrl(DIAGNOSTIC_TEMPLATE, { ...scope, diagnosticId: "../secrets" })).toThrow();
    expect(() =>
      client.buildUrl(DIAGNOSTIC_TEMPLATE, { ...scope, diagnosticId: "application/insights" })
    ).toThrow();
    expect(client.buildUrl(DIAGNOSTIC_TEMPLATE, scope).pathname).toBe(DIAGNOSTIC_PATH);
    expect(recorded).toHaveLength(0);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("handlers execute against the mock server", async () => {
    reset();
    const tools = createMcpTools(makeClient());
    const lookup = tools.find((tool) => tool.operationId === "Diagnostic_Get");
    expect(lookup).toBeDefined();
    const result = await lookup?.handler(scope);
    expect(result?.isError).toBeUndefined();
    const parsed: unknown = JSON.parse(result?.content[0]?.text ?? "null");
    expect((parsed as { name?: string }).name).toBe(DIAGNOSTIC_ID);
    expect(lastRequest().path).toBe(DIAGNOSTIC_PATH);
  });

  test("rejects invalid input without calling the server", async () => {
    reset();
    const tools = createMcpTools(makeClient());
    const remove = tools.find((tool) => tool.operationId === "Diagnostic_Delete");
    const result = await remove?.handler({ subscriptionId: SUB_ID });
    expect(result?.isError).toBe(true);
    expect(recorded).toHaveLength(0);
  });
});

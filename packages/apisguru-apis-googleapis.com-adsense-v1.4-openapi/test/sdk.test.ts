import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  AdsenseClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  createMcpServer,
  fillPath,
} from "../src/index";
import type { ApiResponse, EndpointArgs } from "../src/index";

type Operation = <T = unknown>(args?: EndpointArgs) => Promise<ApiResponse<T>>;

interface Seen {
  method: string;
  path: string;
  query: Record<string, string>;
  authorization: string | null;
}

const seen: Seen[] = [];
const server = Bun.serve({
  port: 0,
  fetch(req: Request): Response {
    const url = new URL(req.url);
    if (url.pathname === "/boom") {
      return Response.json({ error: { code: 429, message: "rate limited" } }, { status: 429 });
    }
    seen.push({
      method: req.method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      authorization: req.headers.get("authorization"),
    });
    return Response.json({ path: url.pathname, method: req.method, kind: "adsense#mock" });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

beforeAll(() => {
  seen.length = 0;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK", () => {
  test("covers every path/method of the specification", () => {
    expect(SDK_ENDPOINTS.length).toBe(39);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(39);
    expect(keys.has("GET /accounts/{accountId}/reports")).toBe(true);
    expect(keys.has("DELETE /alerts/{alertId}")).toBe(true);
  });

  test("fills path parameters and encodes them", () => {
    expect(fillPath("/accounts/{accountId}/adclients", { accountId: "pub 1" })).toBe(
      "/accounts/pub%201/adclients"
    );
    expect(() => fillPath("/accounts/{accountId}", {})).toThrow("Missing path parameter: accountId");
  });

  test("performs a real GET against the mock server", async () => {
    const client = new AdsenseClient({ baseUrl, accessToken: "token-123", apiKey: "key-123" });
    const response = await client.request<{ path: string; method: string }>(
      "GET",
      "/accounts/{accountId}/adclients",
      { params: { accountId: "pub-1" }, query: { maxResults: 10, pageToken: "next" } }
    );
    expect(response.status).toBe(200);
    expect(response.data.path).toBe("/accounts/pub-1/adclients");
    expect(response.data.method).toBe("GET");
    const last = seen[seen.length - 1];
    expect(last?.query.maxResults).toBe("10");
    expect(last?.query.pageToken).toBe("next");
    expect(last?.query.key).toBe("key-123");
    expect(last?.authorization).toBe("Bearer token-123");
  });

  test("generated operation methods call the matching path", async () => {
    const api = createClient({ baseUrl });
    const getAdCode = api.accountsAdunitsGetAdCode as Operation;
    const response = await getAdCode<{ path: string }>({
      params: { accountId: "a", adClientId: "c", adUnitId: "u" },
    });
    expect(response.data.path).toBe("/accounts/a/adclients/c/adunits/u/adcode");
    const viaCall = await api.call<{ path: string }>("adsense.accounts.reports.saved.list", {
      params: { accountId: "a" },
    });
    expect(viaCall.data.path).toBe("/accounts/a/reports/saved");
  });

  test("throws ApiError for non 2xx responses", async () => {
    const client = new AdsenseClient({ baseUrl });
    const failure = client.request("GET", "/boom");
    expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(429);
    }
  });
});

describe("MCP", () => {
  test("exposes one tool per endpoint with a strict schema and handler", () => {
    const mcpServer = createMcpServer({ baseUrl });
    expect(mcpServer.tools.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of mcpServer.tools) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const adcode = mcpServer.tools.find((tool) => tool.operationId === "adsense.adunits.getAdCode");
    expect(adcode?.inputSchema.safeParse({ params: { adClientId: "c" } }).success).toBe(false);
    expect(
      adcode?.inputSchema.safeParse({ params: { adClientId: "c", adUnitId: "u" }, extra: true }).success
    ).toBe(false);
    expect(adcode?.inputSchema.safeParse({ params: { adClientId: "c", adUnitId: "u" } }).success).toBe(true);
  });

  test("handler performs the HTTP request described by the tool", async () => {
    const mcpServer = createMcpServer({ baseUrl });
    const tool = mcpServer.tools.find((entry) => entry.operationId === "adsense.alerts.delete");
    expect(tool).toBeDefined();
    const result = (await tool?.handler({ params: { alertId: "alert-9" } })) as ApiResponse<{
      path: string;
      method: string;
    }>;
    expect(result.status).toBe(200);
    expect(result.data.path).toBe("/alerts/alert-9");
    expect(result.data.method).toBe("DELETE");
    expect(seen[seen.length - 1]?.method).toBe("DELETE");
  });
});

describe("Specification parity", () => {
  test("SDK_ENDPOINTS matches every operation in the OpenAPI document", () => {
    const specPath = new URL(
      "../../../specs/valid/apisguru-apis-googleapis.com-adsense-v1.4-openapi.json",
      import.meta.url
    );
    const spec = JSON.parse(readFileSync(specPath, "utf8")) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const expected: string[] = [];
    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
        if (operations[method]) expected.push(`${method.toUpperCase()} ${path}`);
      }
    }
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(actual.sort()).toEqual(expected.sort());
  });
});

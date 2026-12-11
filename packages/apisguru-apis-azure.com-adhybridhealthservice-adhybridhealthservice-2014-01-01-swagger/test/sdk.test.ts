import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  AdHybridHealthServiceClient,
  DEFAULT_API_VERSION,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  buildUrl,
  callTool,
  createClient,
  findEndpoint,
  findTool,
} from "../src/index.js";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({ method: request.method, path: url.pathname, query: url.search, body });
      if (url.pathname.endsWith("/boom")) {
        return new Response("upstream exploded", { status: 502, headers: { "content-type": "text/plain" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({
        method: request.method,
        path: url.pathname,
        apiVersion: url.searchParams.get("api-version"),
        filtered: url.searchParams.get("$filter"),
        echo: body.length > 0 ? (JSON.parse(body) as unknown) : null,
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("endpoint table parity", () => {
  test("SDK_ENDPOINTS covers every table row with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("services_list")?.path).toBe("/providers/Microsoft.ADHybridHealthService/services");
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one tool per endpoint with Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const tool = findTool("addsServiceMembers_get");
    expect(tool?.method).toBe("GET");
    expect(tool?.inputSchema.safeParse({ pathParams: { serviceName: "svc", serviceMemberId: "abc" } }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ pathParams: { serviceName: "svc" } }).success).toBe(false);
  });
});

describe("URL building", () => {
  test("substitutes path parameters and appends the api-version", () => {
    const url = buildUrl(baseUrl, "/providers/Microsoft.ADHybridHealthService/services/{serviceName}/alerts", {
      pathParams: { serviceName: "sample service" },
      query: { state: "Active", from: undefined },
    });
    expect(url).toContain("/services/sample%20service/alerts");
    expect(url).toContain(`api-version=${DEFAULT_API_VERSION}`);
    expect(url).toContain("state=Active");
    expect(url).not.toContain("from=");
  });

  test("throws when a required path parameter is missing", () => {
    expect(() => buildUrl(baseUrl, "/providers/x/{serviceName}", {})).toThrow("missing path parameter: serviceName");
  });
});

describe("client requests against a local mock server", () => {
  test("GET forwards query parameters and parses JSON", async () => {
    const client = createClient({ baseUrl });
    const response = await client.request<{ apiVersion: string; filtered: string }>(
      "GET",
      "/providers/Microsoft.ADHybridHealthService/services",
      { query: { $filter: "health eq 'Warning'" } }
    );
    expect(response.status).toBe(200);
    expect(response.data.apiVersion).toBe(DEFAULT_API_VERSION);
    expect(response.data.filtered).toBe("health eq 'Warning'");
  });

  test("POST serializes the body as JSON and sets the content type", async () => {
    const client = new AdHybridHealthServiceClient({ baseUrl, token: "test-token" });
    const response = await client.call<{ echo: { serviceName: string } }>("services_add", {
      body: { serviceName: "sampleServiceName" },
    });
    expect(response.ok).toBe(true);
    expect(response.data.echo.serviceName).toBe("sampleServiceName");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe('{"serviceName":"sampleServiceName"}');
  });

  test("DELETE with 204 returns an empty body", async () => {
    const client = createClient({ baseUrl });
    const response = await client.call<undefined>("services_delete", {
      pathParams: { serviceName: "sampleServiceName" },
      query: { confirm: true },
    });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
    const last = recorded[recorded.length - 1];
    expect(last?.query).toContain("confirm=true");
  });

  test("non-JSON error responses are surfaced as text with the real status", async () => {
    const client = createClient({ baseUrl });
    const response = await client.request<string>("GET", "/providers/boom");
    expect(response.ok).toBe(false);
    expect(response.status).toBe(502);
    expect(response.data).toBe("upstream exploded");
  });

  test("unknown operation ids are rejected", async () => {
    const client = createClient({ baseUrl });
    await expect(client.call("does_not_exist")).rejects.toThrow("unknown operationId: does_not_exist");
  });
});

describe("MCP tool handlers", () => {
  test("handler renders path parameters and hits the matching route", async () => {
    const client = createClient({ baseUrl });
    const response = await callTool(
      "addsServiceMembers_get",
      { pathParams: { serviceName: "sampleServiceName", serviceMemberId: "1111" } },
      client
    );
    expect(response.status).toBe(200);
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe(
      "/providers/Microsoft.ADHybridHealthService/addsservices/sampleServiceName/servicemembers/1111"
    );
  });

  test("handler rejects invalid input through its Zod schema", async () => {
    const client = createClient({ baseUrl });
    await expect(callTool("services_get", { pathParams: {} }, client)).rejects.toThrow("invalid input for services_get");
  });

  test("handler for an operation without path parameters accepts an empty input", async () => {
    const client = createClient({ baseUrl });
    const response = await callTool("operations_list", {}, client);
    expect(response.status).toBe(200);
  });
});

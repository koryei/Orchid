import { afterAll, beforeAll, expect, test } from "bun:test";
import {
  ENDPOINT_ROWS,
  MCP_TOOLS,
  OrchidApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  buildPath,
  buildQuery,
  createMcpTools,
} from "../src/index";

interface Captured {
  method: string;
  pathname: string;
  query: Record<string, string>;
  body: unknown;
  contentType: string | null;
  authorization: string | null;
}

let captured: Captured | null = null;
let flakyHits = 0;

const server = Bun.serve({
  port: 0,
  async fetch(req) {
    const url = new URL(req.url);
    const query: Record<string, string> = {};
    url.searchParams.forEach((value, key) => {
      query[key] = value;
    });
    let body: unknown = null;
    if (req.method !== "GET" && req.method !== "DELETE") {
      body = await req.json().catch(() => null);
    }
    captured = {
      method: req.method,
      pathname: url.pathname,
      query,
      body,
      contentType: req.headers.get("content-type"),
      authorization: req.headers.get("authorization"),
    };
    if (url.pathname === "/v3/flaky:start") {
      flakyHits += 1;
      if (flakyHits <= 2) {
        return new Response("busy", { status: 429, headers: { "retry-after": "0" } });
      }
      return Response.json({ ok: true, hits: flakyHits });
    }
    if (url.pathname === "/v3/boom") {
      return new Response('{"error":"boom"}', { status: 500 });
    }
    if (url.pathname === "/v3/badjson") {
      return new Response("oops{", { status: 200, headers: { "content-type": "application/json" } });
    }
    return Response.json({ ok: true, method: req.method, path: url.pathname });
  },
});

let baseUrl = "";

beforeAll(() => {
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

test("SDK_ENDPOINTS and MCP_TOOLS cover every spec operation", () => {
  expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
  expect(MCP_TOOLS.length).toBe(ENDPOINT_ROWS.length);
  const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
  const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
  for (const [method, path] of ENDPOINT_ROWS) {
    expect(sdkKeys.has(`${method} ${path}`)).toBe(true);
    expect(toolKeys.has(`${method} ${path}`)).toBe(true);
  }
  for (const tool of MCP_TOOLS) {
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(typeof tool.handler).toBe("function");
  }
});

test("GET request fills path parameters and query string", async () => {
  const client = new OrchidClient({ baseUrl, apiKey: "test-key" });
  const result = await client.request<{ ok: boolean }>("GET", "/v3/{parent}/agents", {
    params: { parent: "projects demo" },
    query: { pageSize: 5, pageToken: undefined, view: "BASIC" },
  });
  expect(result.ok).toBe(true);
  expect(captured?.method).toBe("GET");
  expect(captured?.pathname).toBe("/v3/projects%20demo/agents");
  expect(captured?.query).toEqual({ pageSize: "5", view: "BASIC", key: "test-key" });
});

test("POST sends a JSON body and content type", async () => {
  const client = new OrchidClient({ baseUrl, accessToken: "token-123" });
  await client.call("dialogflow.projects.locations.agents.sessions.detectIntent", {
    params: { session: "s1" },
    body: { queryInput: { languageCode: "en" } },
  });
  expect(captured?.method).toBe("POST");
  expect(captured?.pathname).toBe("/v3/s1:detectIntent");
  expect(captured?.contentType).toBe("application/json");
  expect(captured?.authorization).toBe("Bearer token-123");
  expect(captured?.body).toEqual({ queryInput: { languageCode: "en" } });
});

test("retries 429 responses honouring Retry-After", async () => {
  flakyHits = 0;
  const client = new OrchidClient({ baseUrl, retryDelayMs: 1, maxRetries: 3 });
  const result = await client.request<{ ok: boolean; hits: number }>("POST", "/v3/flaky:start");
  expect(result.ok).toBe(true);
  expect(result.hits).toBe(3);
});

test("gives up after maxRetries on persistent 429", async () => {
  flakyHits = 0;
  const client = new OrchidClient({ baseUrl, retryDelayMs: 1, maxRetries: 0 });
  let status = 0;
  try {
    await client.request("POST", "/v3/flaky:start");
  } catch (error) {
    status = error instanceof OrchidApiError ? error.status : -1;
  }
  expect(status).toBe(429);
});

test("non-2xx responses throw OrchidApiError with status and body", async () => {
  const client = new OrchidClient({ baseUrl });
  const error = await client.request("GET", "/v3/boom").then(
    () => null,
    (err: unknown) => err
  );
  expect(error).toBeInstanceOf(OrchidApiError);
  const apiError = error as OrchidApiError;
  expect(apiError.status).toBe(500);
  expect(apiError.body).toBe('{"error":"boom"}');
});

test("malformed JSON payload rejects instead of returning garbage", async () => {
  const client = new OrchidClient({ baseUrl });
  const error = await client.request("GET", "/v3/badjson").then(
    () => null,
    (err: unknown) => err
  );
  expect(error).toBeInstanceOf(SyntaxError);
});

test("MCP tool handler executes the matching SDK request", async () => {
  const client = new OrchidClient({ baseUrl });
  const tools = createMcpTools(client);
  const tool = tools.find((t) => t.operationId === "dialogflow.projects.locations.agents.flows.list");
  expect(tool).toBeDefined();
  const result = await tool!.handler({ parent: "p1", query: { languageCode: "en", pageSize: 10 } });
  expect(result).toEqual({ ok: true, method: "GET", path: "/v3/p1/flows" });
  expect(captured?.query).toEqual({ languageCode: "en", pageSize: "10" });
});

test("MCP tool input schema rejects missing path parameters", () => {
  const tool = MCP_TOOLS.find((t) => t.path === "/v3/{name}:train");
  expect(tool).toBeDefined();
  expect(tool!.inputSchema.safeParse({}).success).toBe(false);
  expect(tool!.inputSchema.safeParse({ name: "projects/p/locations/l/agents/a/flows/f" }).success).toBe(true);
});

test("buildPath encodes values and rejects missing parameters", () => {
  expect(buildPath("/v3/{parent}/intents", { parent: "a/b" })).toBe("/v3/a%2Fb/intents");
  expect(buildPath("/v3/{name}", { name: "../../etc/passwd" })).toBe("/v3/..%2F..%2Fetc%2Fpasswd");
  expect(() => buildPath("/v3/{name}", {})).toThrow(OrchidApiError);
});

test("buildQuery skips nullish values and repeats arrays", () => {
  expect(buildQuery({ a: 1, b: undefined, c: null })).toBe("?a=1");
  expect(buildQuery({ ids: ["x", "y"] })).toBe("?ids=x&ids=y");
  expect(buildQuery({})).toBe("");
});

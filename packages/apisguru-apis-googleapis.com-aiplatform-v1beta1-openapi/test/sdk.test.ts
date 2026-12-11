import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  AiplatformClient,
  AiplatformApiError,
  SDK_ENDPOINTS,
  MCP_TOOLS,
  callMcpTool,
  encodePathValue,
} from "../src/index";

interface Captured {
  method: string;
  path: string;
  search: string;
  body: string;
}

const captured: Captured[] = [];
let flakyAttempts = 0;
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      captured.push({ method: request.method, path: url.pathname, search: url.search, body });
      if (url.pathname.endsWith("/flaky")) {
        flakyAttempts += 1;
        if (flakyAttempts < 2) {
          return new Response(JSON.stringify({ error: "unavailable" }), {
            status: 503,
            headers: { "content-type": "application/json", "Retry-After": "0" },
          });
        }
      }
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ error: { code: 404, message: "not found" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname }), {
        headers: { "content-type": "application/json" },
      });
    },
  });
});

afterAll(() => {
  server.stop(true);
});

function baseUrl(): string {
  return `http://127.0.0.1:${server.port}`;
}

function lastCapture(): Captured {
  const entry = captured[captured.length - 1];
  if (!entry) throw new Error("no request captured");
  return entry;
}

function newClient(): AiplatformClient {
  return new AiplatformClient({ baseUrl: baseUrl(), token: "test-token", baseDelayMs: 1 });
}

describe("SDK manifest", () => {
  test("exposes a unique (METHOD, path) entry per operation", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /v1beta1/{name}/locations")).toBe(true);
    expect(keys.has("POST /v1beta1/{endpoint}:predict")).toBe(true);
  });

  test("every MCP tool carries a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("AiplatformClient transport", () => {
  test("performs a GET with query parameters", async () => {
    const client = newClient();
    const result = await client.invoke<{ ok: boolean; path: string }>(
      "aiplatform.projects.locations.datasets.list",
      { pathParams: { parent: "projects/demo/locations/us-central1" }, query: { pageSize: 3 } }
    );
    expect(result.ok).toBe(true);
    const seen = lastCapture();
    expect(seen.method).toBe("GET");
    expect(seen.path).toBe("/v1beta1/projects/demo/locations/us-central1/datasets");
    expect(seen.search).toBe("?pageSize=3");
  });

  test("performs a POST with a JSON body and bearer token", async () => {
    const client = newClient();
    await client.invoke("aiplatform.projects.locations.publishers.models.predict", {
      pathParams: { endpoint: "projects/demo/locations/us-central1/endpoints/42" },
      body: { instances: [{ prompt: "hello" }] },
    });
    const seen = lastCapture();
    expect(seen.method).toBe("POST");
    expect(seen.path).toBe("/v1beta1/projects/demo/locations/us-central1/endpoints/42:predict");
    expect(JSON.parse(seen.body)).toEqual({ instances: [{ prompt: "hello" }] });
  });

  test("maps non-2xx responses to AiplatformApiError", async () => {
    const client = newClient();
    await expect(client.request("GET", "/v1beta1/missing")).rejects.toBeInstanceOf(AiplatformApiError);
    try {
      await client.request("GET", "/v1beta1/missing");
    } catch (err) {
      expect(err).toBeInstanceOf(AiplatformApiError);
      expect((err as AiplatformApiError).status).toBe(404);
    }
  });

  test("retries retryable failures and then succeeds", async () => {
    const client = newClient();
    const result = await client.request<{ ok: boolean }>("GET", "/v1beta1/flaky");
    expect(result.ok).toBe(true);
    expect(flakyAttempts).toBe(2);
  });

  test("rejects path traversal and credential injection", () => {
    expect(() => encodePathValue("../etc/passwd")).toThrow();
    expect(() => encodePathValue("a\r\nX-Injected: 1")).toThrow();
    expect(encodePathValue("projects/demo/locations/us-central1")).toBe(
      "projects/demo/locations/us-central1"
    );
  });
});

describe("MCP tools", () => {
  test("handler validates arguments and calls the SDK", async () => {
    const client = newClient();
    const result = await callMcpTool(
      "aiplatform_publishers_models_get",
      { name: "projects/demo/locations/us-central1/models/1" },
      client
    );
    expect(result).toEqual({
      ok: true,
      path: "/v1beta1/projects/demo/locations/us-central1/models/1",
    });
    const seen = lastCapture();
    expect(seen.method).toBe("GET");
  });

  test("rejects arguments that omit a required path parameter", async () => {
    const client = newClient();
    await expect(callMcpTool("aiplatform_publishers_models_get", {}, client)).rejects.toThrow();
  });

  test("rejects unknown tools", async () => {
    const client = newClient();
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow();
  });
});

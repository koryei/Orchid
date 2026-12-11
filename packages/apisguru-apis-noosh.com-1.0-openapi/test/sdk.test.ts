import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  OrchidApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  applyQuery,
  createMcpTools,
  fillPath,
} from "../src/index";
import { ENDPOINTS } from "../src/endpoints/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let attempt = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization") ?? "",
        body,
      });

      if (url.pathname === "/v1/retry-once") {
        attempt += 1;
        if (attempt === 1) {
          return new Response(JSON.stringify({ status: 429 }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "0" },
          });
        }
        return Response.json({ status: "recovered", attempt });
      }

      if (url.pathname === "/v1/broken") {
        return new Response(JSON.stringify({ status_code: 500, status_reason: "boom" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }

      if (url.pathname === "/v1/empty") {
        return new Response(null, { status: 204 });
      }

      if (url.pathname === "/v1/text") {
        return new Response("plain payload", { status: 200, headers: { "content-type": "text/plain" } });
      }

      return Response.json({ ok: true, path: url.pathname, method: request.method, body });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK", () => {
  test("SDK_ENDPOINTS covers every table row", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    for (const [method, path, operationId] of ENDPOINTS) {
      const found = SDK_ENDPOINTS.find((entry) => entry.method === method && entry.path === path);
      expect(found).toBeDefined();
      expect(found?.operationId).toBe(operationId);
    }
  });

  test("GET sends path params and query strings", async () => {
    const client = new OrchidClient({ baseUrl });
    const response = await client.get<{ ok: boolean; path: string }>("/v1/workgroups/{workgroup_id}/contacts", {
      pathParams: { workgroup_id: "42" },
      query: { page: 2, tags: ["a", "b"], skip: undefined },
    });
    expect(response.status).toBe(200);
    expect(response.data.path).toBe("/v1/workgroups/42/contacts");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.query).toContain("page=2");
    expect(last?.query).toContain("tags=a");
    expect(last?.query).toContain("tags=b");
    expect(last?.query).not.toContain("skip");
  });

  test("POST serializes JSON bodies and sends bearer auth", async () => {
    const client = new OrchidClient({ baseUrl, token: "secret-token" });
    const response = await client.post<{ body: string }>("/v1/workgroups/{workgroup_id}/projects", {
      pathParams: { workgroup_id: "7" },
      body: { project_name: "Orchid" },
    });
    expect(response.status).toBe(200);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.authorization).toBe("Bearer secret-token");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ project_name: "Orchid" });
  });

  test("PUT, PATCH and DELETE use the right verbs", async () => {
    const client = new OrchidClient({ baseUrl });
    const path = "/v1/workgroups/{workgroup_id}/projects/{project_id}";
    const params = { pathParams: { workgroup_id: "1", project_id: "2" } };
    await client.put(path, { ...params, body: { a: 1 } });
    await client.patch(path, { ...params, body: { a: 2 } });
    await client.delete(path, params);
    const verbs = recorded.slice(-3).map((entry) => entry.method);
    expect(verbs).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("429 responses are retried with Retry-After", async () => {
    const client = new OrchidClient({ baseUrl, retries: 2 });
    const response = await client.get<{ status: string }>("/v1/retry-once");
    expect(response.status).toBe(200);
    expect(response.data.status).toBe("recovered");
  });

  test("non-ok responses throw OrchidApiError after retries", async () => {
    const client = new OrchidClient({ baseUrl, retries: 0 });
    const error = await client.get("/v1/broken").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(OrchidApiError);
    expect((error as OrchidApiError).status).toBe(500);
  });

  test("empty and text bodies are parsed safely", async () => {
    const client = new OrchidClient({ baseUrl });
    const empty = await client.get("/v1/empty");
    expect(empty.status).toBe(204);
    expect(empty.data).toBeUndefined();
    const text = await client.get<string>("/v1/text");
    expect(text.data).toBe("plain payload");
  });

  test("fillPath rejects missing params and applyQuery encodes values", () => {
    expect(() => fillPath("/v1/{workgroup_id}", {})).toThrow("missing path parameter");
    expect(fillPath("/v1/{workgroup_id}", { workgroup_id: "a b" })).toBe("/v1/a%20b");
    const url = new URL("http://x.test/p");
    applyQuery(url, { q: "a&b" });
    expect(url.searchParams.get("q")).toBe("a&b");
  });

  test("request honours an AbortSignal", async () => {
    const client = new OrchidClient({ baseUrl });
    const controller = new AbortController();
    controller.abort();
    const failed = await client
      .get("/v1/countries", { signal: controller.signal })
      .then(() => false)
      .catch(() => true);
    expect(failed).toBe(true);
  });
});

describe("MCP", () => {
  test("MCP_TOOLS mirrors the endpoint table with real schemas", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("generated schema requires declared path params", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "getFiles");
    expect(tool).toBeDefined();
    const bad = tool?.inputSchema.safeParse({ pathParams: { workgroup_id: "1" }, query: {} });
    expect(bad?.success).toBe(false);
    const good = tool?.inputSchema.safeParse({
      pathParams: { workgroup_id: "1", project_id: "2" },
      query: {},
    });
    expect(good?.success).toBe(true);
  });

  test("tool handler executes the request through the SDK", async () => {
    const tools = createMcpTools({ baseUrl });
    const tool = tools.find((entry) => entry.name === "getCountryList");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.parse({ pathParams: {}, query: {} });
    const result = await tool?.handler(parsed as never);
    expect(result?.status).toBe(200);
    expect(result?.operationId).toBe("getCountryList");
    expect(result?.path).toBe("/v1/countries");
  });
});

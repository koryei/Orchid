import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListActionsResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const servicesEnvelope = {
  api: "/osdb/api/v1/services",
  method: "list_services",
  response: [
    {
      description: "Host-independent Linked Data Platform service",
      import_source_uri: "http://example.test/ldp_svc.ttl",
      service_id: "ldp_generic",
      service_name: "LDP generic",
    },
  ],
  status: "success",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/v1/actions/{serviceId}",
      "GET /api/v1/actions/{serviceId}/{actionId}",
      "POST /api/v1/actions/{serviceId}/{actionId}/exec",
      "GET /api/v1/actions/{serviceId}/{actionId}/help",
      "GET /api/v1/login",
      "GET /api/v1/logout",
      "GET /api/v1/services",
      "POST /api/v1/services",
      "GET /api/v1/services/{serviceId}",
      "DELETE /api/v1/services/{serviceId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listActions targets the service path and decodes the envelope", async () => {
    const payload: ListActionsResponse = {
      api: "/osdb/api/v1/actions/:service_id",
      method: "list_actions",
      response: [
        {
          action_id: "read",
          description: "List a container's details and contents",
          entry_point: {
            content_types: ["application/ld+json", "text/turtle"],
            description: "Retrieve a description of an LDP resource or container",
            encoding_types: [],
            http_method: "GET",
            name: "LDP Read - Retrieve a resource description",
            parameters: [
              {
                description: "The URL of an LDPR or LDPC.",
                display_name: "Resource URL",
                parameter_name: "ldpResourceUri",
                permitted_values: [],
                required: 1,
                type: "uri",
              },
            ],
            url: "",
            url_template: "(ldpResourceUri)",
          },
        },
      ],
      status: "success",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listActions("ldp_generic");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://osdb.openlinksw.com/osdb/api/v1/actions/ldp_generic");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("describeAction and actionHelp encode both path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ api: "/x", method: "m", response: {}, status: "success" }));
    const client = createClient({ fetch });
    await client.describeAction("facet", "search");
    await client.actionHelp("facet", "search");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/osdb/api/v1/actions/facet/search",
      "/osdb/api/v1/actions/facet/search/help",
    ]);
  });

  test("executeAction posts a JSON body with OSDB-specific parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{\"rows\":[]}", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.executeAction("uber", "products", {
      latitude: "37.7759792",
      longitude: "-122.41823",
      "osdb:output_type": "generate_rdf",
      "osdb:response_format": "application/rdf+xml",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/osdb/api/v1/actions/uber/products/exec");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      latitude: "37.7759792",
      longitude: "-122.41823",
      "osdb:output_type": "generate_rdf",
      "osdb:response_format": "application/rdf+xml",
    });
  });

  test("login and logout hit their paths and return the user", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json({
        api: url.pathname,
        method: url.pathname.endsWith("login") ? "login" : "logout",
        response: { user: "http://example.test/webid#identity" },
        status: "success",
      })
    );
    const client = new OrchidClient({ fetch });
    expect((await client.login()).response.user).toBe("http://example.test/webid#identity");
    expect((await client.logout()).method).toBe("logout");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/osdb/api/v1/login",
      "/osdb/api/v1/logout",
    ]);
  });

  test("listServices decodes the service array", async () => {
    const { fetch } = mockFetch(() => json(servicesEnvelope));
    const client = new OrchidClient({ fetch });
    const result = await client.listServices();
    expect(result.response.map((s) => s.service_id)).toEqual(["ldp_generic"]);
  });

  test("loadService posts the description URL and moniker", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        api: "/osdb/api/v1/services",
        method: "load_service",
        response: "Loaded service description",
        status: "success",
      })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.loadService({
      service_description_url: "http://example.test/csv_extractor_svc.ttl",
      service_moniker: "csv_extractor",
    });
    expect(result.response).toBe("Loaded service description");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      service_description_url: "http://example.test/csv_extractor_svc.ttl",
      service_moniker: "csv_extractor",
    });
  });

  test("describeService and unloadService use GET and DELETE on the same path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? json({
            api: "/osdb/api/v1/services",
            method: "unload_service",
            response: "Unloaded service",
            status: "success",
          })
        : json({
            api: "/osdb/api/v1/services/:service_id",
            method: "describe_service",
            response: {
              service_id: "ldp_generic",
              service_name: "LDP generic",
              import_source_uri: "http://example.test/a.ttl",
            },
            status: "success",
          })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/osdb/" });
    const described = await client.describeService("ldp_generic");
    expect(described.response.service_name).toBe("LDP generic");
    const unloaded = await client.unloadService("csv_transformer");
    expect(unloaded.method).toBe("unload_service");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /osdb/api/v1/services/ldp_generic",
      "DELETE /osdb/api/v1/services/csv_transformer",
    ]);
  });

  test("rejects empty path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listActions("")).rejects.toThrow("Missing required path parameter: serviceId");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ response: "slow down" }, 429, { "Retry-After": "0" }) : json(servicesEnvelope)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listServices();
    expect(result.status).toBe("success");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "error", response: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: "error", response: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "error", response: "no such service" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.describeService("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServices()).rejects.toThrow("Malformed JSON response");
  });

  test("returns raw text for non-JSON action output", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("<http://example.test/s> a <http://example.test/p> <http://example.test/o> .", {
          status: 200,
          headers: { "Content-Type": "text/turtle" },
        })
    );
    const client = new OrchidClient({ fetch });
    const output = await client.executeAction("ldp_generic", "read");
    expect(output).toBe("<http://example.test/s> a <http://example.test/p> <http://example.test/o> .");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.login({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/services")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(servicesEnvelope));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listServices()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_actions handler executes the SDK call", async () => {
    const payload = {
      api: "/osdb/api/v1/actions/:service_id",
      method: "list_actions",
      response: [],
      status: "success",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_actions");
    if (!tool) {
      throw new Error("list_actions tool missing");
    }
    const result = await tool.handler({ serviceId: "facet" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/osdb/api/v1/actions/facet");
  });

  test("execute_action validates input and forwards the action body", async () => {
    const { fetch, calls } = mockFetch(() => json({ rows: [1, 2] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("execute_action", {
      serviceId: "facet",
      actionId: "search",
      body: 5,
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("execute_action", {
      serviceId: "facet",
      actionId: "search",
      body: { q: "skiing", "osdb:output_type": "url_only" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ q: "skiing", "osdb:output_type": "url_only" });
  });

  test("load_service rejects a non-URL description and forwards valid input", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        api: "/osdb/api/v1/services",
        method: "load_service",
        response: "Loaded service description",
        status: "success",
      })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_service", { service_description_url: "not-a-url" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("load_service", {
      service_description_url: "http://example.test/svc.ttl",
      service_moniker: "csv_extractor",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      service_description_url: "http://example.test/svc.ttl",
      service_moniker: "csv_extractor",
    });
  });

  test("unload_service handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "error", response: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("unload_service", { serviceId: "csv_transformer" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

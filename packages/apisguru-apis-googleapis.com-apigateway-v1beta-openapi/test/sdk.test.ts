import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ROOT = "https://apigateway.googleapis.com";
const PARENT = "projects/demo/locations/global";

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1beta/{name}",
      "GET /v1beta/{name}",
      "PATCH /v1beta/{name}",
      "GET /v1beta/{name}/locations",
      "GET /v1beta/{name}/operations",
      "POST /v1beta/{name}:cancel",
      "GET /v1beta/{parent}/apis",
      "POST /v1beta/{parent}/apis",
      "GET /v1beta/{parent}/configs",
      "POST /v1beta/{parent}/configs",
      "GET /v1beta/{parent}/gateways",
      "POST /v1beta/{parent}/gateways",
      "GET /v1beta/{resource}:getIamPolicy",
      "POST /v1beta/{resource}:setIamPolicy",
      "POST /v1beta/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("deleteOperation issues DELETE /v1beta/{name}", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.deleteOperation(`${PARENT}/operations/op-1`);
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${ROOT}/v1beta/${PARENT}/operations/op-1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOperation forwards the view query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "op", done: true }));
    const client = createClient({ fetch });
    const operation = await client.getOperation(`${PARENT}/operations/op-1`, { view: "FULL" });
    expect(operation.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta/${PARENT}/operations/op-1`);
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("patchGateway sends PATCH with a JSON body and update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "op-patch" }));
    const client = new OrchidClient({ fetch });
    const operation = await client.patchGateway(
      `${PARENT}/gateways/gw1`,
      { displayName: "Gateway One" },
      { updateMask: "displayName" }
    );
    expect(operation.name).toBe("op-patch");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Gateway One" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
  });

  test("listLocations serialises filter and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "global" }] }));
    const client = new OrchidClient({ fetch });
    const response = await client.listLocations("projects/demo", {
      filter: "displayName=tokyo",
      pageSize: 5,
      pageToken: "next",
    });
    expect(response.locations).toEqual([{ locationId: "global" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/demo/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
  });

  test("listOperations merges caller supplied query overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new OrchidClient({ fetch });
    await client.listOperations(PARENT, { filter: "done=true" }, { query: { alt: "json", prettyPrint: true } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("cancelOperation posts an empty body to :cancel", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation(`${PARENT}/operations/op-2`);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${PARENT}/operations/op-2:cancel`);
  });

  test("listApis and createApi hit /v1beta/{parent}/apis", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ apis: [{ name: "api-1" }] }) : json({ name: "op-create" })
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.listApis(PARENT, { orderBy: "name", pageSize: 10 });
    expect(listed.apis).toEqual([{ name: "api-1" }]);
    const created = await client.createApi(PARENT, { displayName: "My API" }, { apiId: "my-api" });
    expect(created.name).toBe("op-create");
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("POST");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta/${PARENT}/apis`);
    expect(url.searchParams.get("apiId")).toBe("my-api");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ displayName: "My API" });
  });

  test("api configs and gateways collection endpoints are wired", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ apiConfigs: [] });
      if (call === 2) return json({ name: "op-config" });
      if (call === 3) return json({ gateways: [] });
      return json({ name: "op-gateway" });
    });
    const client = new OrchidClient({ fetch });
    await client.listApiConfigs(`${PARENT}/apis/a1`, { filter: "state=ACTIVE" });
    await client.createApiConfig(`${PARENT}/apis/a1`, { displayName: "cfg" }, { apiConfigId: "cfg1" });
    await client.listGateways(PARENT, { pageToken: "t2" });
    await client.createGateway(PARENT, { apiConfig: "cfg" }, { gatewayId: "gw2" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      `GET /v1beta/${PARENT}/apis/a1/configs`,
      `POST /v1beta/${PARENT}/apis/a1/configs`,
      `GET /v1beta/${PARENT}/gateways`,
      `POST /v1beta/${PARENT}/gateways`,
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("pageToken")).toBe("t2");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("gatewayId")).toBe("gw2");
  });

  test("IAM policy endpoints use the :verb path suffixes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ version: 3 }) : json({ permissions: ["apigateway.gateways.get"] })
    );
    const client = new OrchidClient({ fetch });
    const resource = `${PARENT}/gateways/gw1`;
    const policy = await client.getIamPolicy(resource, { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    const perms = await client.testIamPermissions(resource, { permissions: ["apigateway.gateways.get"] });
    expect(perms.permissions).toEqual(["apigateway.gateways.get"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${resource}:getIamPolicy`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1beta/${resource}:testIamPermissions`);
  });

  test("setIamPolicy posts the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1, etag: "abc" }));
    const client = new OrchidClient({ fetch });
    const policy = await client.setIamPolicy(`${PARENT}/gateways/gw1`, { policy: { version: 1 } });
    expect(policy.etag).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policy: { version: 1 } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGateways(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listApis(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations("projects/demo", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/{name}", { name: "projects/demo" })).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/v1beta/{name}", { name: "../../etc/passwd" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => safe.buildUrl("/v1beta/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(15);
  });

  test("list_gateways handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ gateways: [{ name: "gw1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_gateways");
    if (!tool) {
      throw new Error("list_gateways tool missing");
    }
    const result = await tool.handler({ parent: PARENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"gateways\":[{\"name\":\"gw1\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${PARENT}/gateways`);
  });

  test("get_operation handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_operation", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_operation", { name: `${PARENT}/operations/op-1` });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("set_iam_policy handler posts through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("set_iam_policy", {
      resource: `${PARENT}/gateways/gw1`,
      body: { policy: { version: 3 } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"version\":3}");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${PARENT}/gateways/gw1:setIamPolicy`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});

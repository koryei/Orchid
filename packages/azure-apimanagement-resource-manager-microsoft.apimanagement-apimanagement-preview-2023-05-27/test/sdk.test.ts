import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementCertificateClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, callTool, getTool, resetDefaultClient } from "../src/mcp.js";

interface RecordedRequest {
  method: string;
  pathname: string;
  search: Record<string, string>;
  headers: Record<string, string>;
  body: string;
}

interface MockReply {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

type ReplyHandler = (req: RecordedRequest) => MockReply;

const requests: RecordedRequest[] = [];
let handlerQueue: ReplyHandler[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeEach(() => {
  requests.length = 0;
  handlerQueue = [];
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const headers: Record<string, string> = {};
      req.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      const recorded: RecordedRequest = {
        method: req.method,
        pathname: url.pathname,
        search: Object.fromEntries(url.searchParams.entries()),
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? "" : await req.text(),
      };
      requests.push(recorded);
      const next = handlerQueue.shift();
      const result: MockReply = next ? next(recorded) : { status: 204 };
      const responseHeaders: Record<string, string> = { ...(result.headers ?? {}) };
      let payload: string | undefined;
      if (result.body !== undefined) {
        payload = JSON.stringify(result.body);
        responseHeaders["content-type"] = "application/json";
      }
      return new Response(payload, { status: result.status, headers: responseHeaders });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterEach(() => {
  server?.stop(true);
  server = null;
  resetDefaultClient();
});

function client(): ApiManagementCertificateClient {
  return createClient({ baseUrl, accessToken: "test-token", apiVersion: "2023-05-01-preview" });
}

const ids = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

const itemPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/certificates/cert-1";

describe("SDK", () => {
  test("declares all six OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}/refreshSecret"
    );
  });

  test("listByService sends GET with api-version, auth and OData query", async () => {
    handlerQueue.push(() => ({ status: 200, body: { value: [{ name: "cert-1" }], nextLink: "next" } }));
    const res = await client().listByService(ids, { filter: "name eq 'cert-1'", top: 10, skip: 2 });
    expect(res.status).toBe(200);
    expect(res.data.value?.[0]?.name).toBe("cert-1");
    expect(res.data.nextLink).toBe("next");
    const req = requests[0];
    expect(req?.method).toBe("GET");
    expect(req?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/certificates"
    );
    expect(req?.search["api-version"]).toBe("2023-05-01-preview");
    expect(req?.search["$filter"]).toBe("name eq 'cert-1'");
    expect(req?.search["$top"]).toBe("10");
    expect(req?.search["$skip"]).toBe("2");
    expect(req?.search["isKeyVaultRefreshFailed"]).toBeUndefined();
    expect(req?.headers["authorization"]).toBe("Bearer test-token");
  });

  test("get and getEntityTag hit the item path with GET and HEAD", async () => {
    handlerQueue.push(() => ({ status: 200, body: { name: "cert-1" }, headers: { etag: 'W/"abc"' } }));
    handlerQueue.push(() => ({ status: 200, headers: { etag: 'W/"abc"' } }));
    const params = { ...ids, certificateId: "cert-1" };
    const got = await client().get(params);
    expect(got.data.name).toBe("cert-1");
    expect(got.etag).toBe('W/"abc"');
    const head = await client().getEntityTag(params);
    expect(head.status).toBe(200);
    expect(requests[0]?.method).toBe("GET");
    expect(requests[1]?.method).toBe("HEAD");
    expect(requests[1]?.pathname).toBe(itemPath);
  });

  test("createOrUpdate sends PUT with JSON body and if-match header", async () => {
    handlerQueue.push(() => ({ status: 201, body: { name: "cert-1" }, headers: { etag: 'W/"new"' } }));
    const res = await client().createOrUpdate(
      { ...ids, certificateId: "cert-1" },
      { properties: { data: "base64-payload", password: "pw" } },
      'W/"old"'
    );
    expect(res.status).toBe(201);
    const req = requests[0];
    expect(req?.method).toBe("PUT");
    expect(req?.pathname).toBe(itemPath);
    expect(req?.headers["if-match"]).toBe('W/"old"');
    expect(req?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(req?.body ?? "{}")).toEqual({ properties: { data: "base64-payload", password: "pw" } });
  });

  test("delete requires if-match and surfaces 204 without body", async () => {
    handlerQueue.push(() => ({ status: 204 }));
    const res = await client().delete({ ...ids, certificateId: "cert-1" }, 'W/"etag"');
    expect(res.status).toBe(204);
    expect(res.data).toBeUndefined();
    expect(requests[0]?.method).toBe("DELETE");
    expect(requests[0]?.headers["if-match"]).toBe('W/"etag"');
  });

  test("refreshSecret posts to the refreshSecret sub-resource", async () => {
    handlerQueue.push(() => ({ status: 200, body: { name: "cert-1", properties: { thumbprint: "tp" } } }));
    const res = await client().refreshSecret({ ...ids, certificateId: "cert-1" });
    expect(res.data.properties?.thumbprint).toBe("tp");
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.pathname).toBe(`${itemPath}/refreshSecret`);
  });

  test("non-2xx responses throw ApiError with Azure error payload", async () => {
    handlerQueue.push(() => ({
      status: 404,
      body: { error: { code: "ResourceNotFound", message: "certificate not found" } },
      headers: { "x-ms-request-id": "req-42" },
    }));
    const error = await client()
      .get({ ...ids, certificateId: "cert-1" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.message).toBe("certificate not found");
    expect(apiError.requestId).toBe("req-42");
  });

  test("path parameters are URL-encoded and timeouts abort the request", async () => {
    handlerQueue.push(() => ({ status: 200, body: {} }));
    await client().get({ ...ids, certificateId: "cert 1/2" });
    expect(requests[0]?.pathname.endsWith("/certificates/cert%201%2F2")).toBe(true);

    const slow = createClient({
      baseUrl,
      timeoutMs: 5,
      fetch: (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    });
    const aborted = await slow.listByService(ids).catch((e: unknown) => e);
    expect(aborted).toBeInstanceOf(DOMException);
  });
});

describe("MCP server", () => {
  test("exposes one valid tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/")).toBe(true);
    }
    expect(getTool("certificate_refresh_secret")?.method).toBe("POST");
    expect(getTool("missing_tool")).toBeUndefined();
  });

  test("handlers execute against the SDK client with validated input", async () => {
    handlerQueue.push(() => ({ status: 200, body: { value: [{ name: "cert-1" }] } }));
    handlerQueue.push(() => ({ status: 200, body: { name: "cert-1" }, headers: { etag: 'W/"1"' } }));
    handlerQueue.push(() => ({ status: 200, body: { name: "cert-1" } }));
    handlerQueue.push(() => ({ status: 201, body: { name: "cert-1" } }));
    handlerQueue.push(() => ({ status: 204 }));
    handlerQueue.push(() => ({ status: 200, body: { name: "cert-1" } }));

    const ctx = { client: client() };
    const listed = await callTool("certificate_list_by_service", ids, ctx);
    expect((listed as { data: { value: unknown[] } }).data.value.length).toBe(1);

    await callTool("certificate_get_entity_tag", { ...ids, certificateId: "cert-1" }, ctx);
    await callTool("certificate_get", { ...ids, certificateId: "cert-1" }, ctx);
    await callTool(
      "certificate_create_or_update",
      { ...ids, certificateId: "cert-1", data: "payload", ifMatch: 'W/"1"' },
      ctx
    );
    await callTool("certificate_delete", { ...ids, certificateId: "cert-1", ifMatch: 'W/"1"' }, ctx);
    await callTool("certificate_refresh_secret", { ...ids, certificateId: "cert-1" }, ctx);

    expect(requests.map((r) => r.method)).toEqual(["GET", "HEAD", "GET", "PUT", "DELETE", "POST"]);
    expect(requests[3]?.headers["if-match"]).toBe('W/"1"');
    expect(JSON.parse(requests[3]?.body ?? "{}")).toEqual({ properties: { data: "payload" } });
    expect(requests[5]?.pathname).toBe(`${itemPath}/refreshSecret`);
  });

  test("handlers reject invalid input and unknown tools", async () => {
    const invalid = await callTool("certificate_get", { subscriptionId: "s" }, { client: client() }).catch(
      (e: unknown) => e
    );
    expect(invalid).toBeInstanceOf(Error);
    const unknown = await callTool("nope", {}, { client: client() }).catch((e: unknown) => e);
    expect((unknown as Error).message).toContain("unknown MCP tool");
    expect(requests.length).toBe(0);
  });
});

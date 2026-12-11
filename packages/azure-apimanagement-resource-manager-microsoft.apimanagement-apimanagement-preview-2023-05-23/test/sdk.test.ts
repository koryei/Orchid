import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION_TEMPLATE = `${SERVICE_TEMPLATE}/{sid}`;
const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/subscriptions";
const SUBSCRIPTION_PATH = `${SERVICE_PATH}/sid-1`;

const CONTRACT = {
  id: SUBSCRIPTION_PATH,
  name: "sid-1",
  type: "Microsoft.ApiManagement/service/subscriptions",
  properties: { displayName: "Unlimited", scope: "/products/unlimited", state: "active" },
};

const SECRETS = { primaryKey: "pk-1", secondaryKey: "sk-1" };

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: Recorded[] = [];
let rateLimited = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request: Request): Response {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
      });
      if (url.searchParams.get("$filter") === "rate-limit") {
        rateLimited += 1;
        if (rateLimited === 1) {
          return Response.json(
            { error: { code: "TooManyRequests" } },
            { status: 429, headers: { "Retry-After": "0" } }
          );
        }
      }
      if (url.pathname.endsWith("/listSecrets")) {
        return Response.json(SECRETS);
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        return Response.json(CONTRACT);
      }
      if (request.method === "DELETE" || request.method === "POST") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { code: "NotFound" } }, { status: 404 });
      }
      if (url.pathname === SUBSCRIPTION_PATH) {
        return Response.json(CONTRACT);
      }
      return Response.json({ value: [CONTRACT] });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, accessToken: "token-1", baseDelayMs: 1, maxRetries: 1 });
}

const params = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };
const entityParams = { ...params, sid: "sid-1" };

describe("SDK endpoint manifest", () => {
  test("covers all nine OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `HEAD ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `PUT ${SUBSCRIPTION_TEMPLATE}`,
      `PATCH ${SUBSCRIPTION_TEMPLATE}`,
      `DELETE ${SUBSCRIPTION_TEMPLATE}`,
      `POST ${SUBSCRIPTION_TEMPLATE}/regeneratePrimaryKey`,
      `POST ${SUBSCRIPTION_TEMPLATE}/regenerateSecondaryKey`,
      `POST ${SUBSCRIPTION_TEMPLATE}/listSecrets`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(9);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("subscriptionList sends OData query options and api-version", async () => {
    recorded.length = 0;
    const result = await client().subscriptionList(params, {
      top: 5,
      skip: 2,
      filter: "state eq 'active'",
    });
    expect(result.value?.[0]?.name).toBe("sid-1");
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(SERVICE_PATH);
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.search.get("$filter")).toBe("state eq 'active'");
    expect(call?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("subscriptionGet interpolates path params and resolves async tokens", async () => {
    recorded.length = 0;
    let refreshes = 0;
    const c = createClient({
      baseUrl,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const contract = await c.subscriptionGet(entityParams);
    expect(contract.properties?.displayName).toBe("Unlimited");
    expect(recorded[0]?.pathname).toBe(SUBSCRIPTION_PATH);
    expect(recorded[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("subscriptionGetEntityTag issues HEAD and returns the ETag", async () => {
    recorded.length = 0;
    const result = await client().subscriptionGetEntityTag(entityParams);
    expect(result.etag).toBe('"etag-1"');
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.pathname).toBe(SUBSCRIPTION_PATH);
  });

  test("create and update send JSON bodies with If-Match and notify", async () => {
    recorded.length = 0;
    const c = client();
    const created = await c.subscriptionCreateOrUpdate(
      { ...entityParams, body: { properties: { displayName: "Unlimited", scope: "/apis" } } },
      { notify: true }
    );
    expect(created.name).toBe("sid-1");
    const updated = await c.subscriptionUpdate(
      { ...entityParams, ifMatch: '"etag-1"', body: { properties: { displayName: "Renamed" } } },
      { notify: false }
    );
    expect(updated.name).toBe("sid-1");
    expect(recorded.map((r) => r.method)).toEqual(["PUT", "PATCH"]);
    expect(recorded[0]?.search.get("notify")).toBe("true");
    expect(recorded[1]?.search.get("notify")).toBe("false");
    expect(recorded[1]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(recorded[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("delete, regenerate keys and listSecrets hit their routes", async () => {
    recorded.length = 0;
    const c = client();
    await expect(c.subscriptionDelete({ ...entityParams, ifMatch: "*" })).resolves.toBeUndefined();
    await expect(c.subscriptionRegeneratePrimaryKey(entityParams)).resolves.toBeUndefined();
    await expect(c.subscriptionRegenerateSecondaryKey(entityParams)).resolves.toBeUndefined();
    const secrets = await c.subscriptionListSecrets(entityParams);
    expect(secrets.primaryKey).toBe("pk-1");
    expect(recorded.map((r) => `${r.method} ${r.pathname}`)).toEqual([
      `DELETE ${SUBSCRIPTION_PATH}`,
      `POST ${SUBSCRIPTION_PATH}/regeneratePrimaryKey`,
      `POST ${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
      `POST ${SUBSCRIPTION_PATH}/listSecrets`,
    ]);
    expect(recorded[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries a 429 response before succeeding", async () => {
    recorded.length = 0;
    const result = await client().subscriptionList(params, { filter: "rate-limit" });
    expect(result.value?.length).toBe(1);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError for 404 and blocks unsafe path segments", async () => {
    const c = client();
    const error = await c
      .subscriptionGet({ ...entityParams, sid: "missing" })
      .catch((e: unknown) => e);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(() => c.buildUrl(SUBSCRIPTION_TEMPLATE, { ...params, sid: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => c.buildUrl(SUBSCRIPTION_TEMPLATE, params)).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts a hanging request through AbortController", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const c = new OrchidClient({ baseUrl, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(c.subscriptionGet(entityParams)).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ bogus: true }).success).toBe(false);
    }
  });

  test("handlers execute SDK calls and validate inputs", async () => {
    recorded.length = 0;
    const mcp = createMcpServer(client());
    const listed = await mcp.callTool("subscription_list", { ...params, top: 1 });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value).toHaveLength(1);

    const secrets = await mcp.callTool("subscription_list_secrets", entityParams);
    expect(JSON.parse(secrets.content[0]?.text ?? "{}").primaryKey).toBe("pk-1");

    const head = await mcp.callTool("subscription_get_entity_tag", entityParams);
    expect(JSON.parse(head.content[0]?.text ?? "{}").etag).toBe('"etag-1"');

    const invalid = await mcp.callTool("subscription_get", {
      ...entityParams,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);

    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("create, update, regenerate and delete handlers round-trip", async () => {
    recorded.length = 0;
    const mcp = createMcpServer(client());
    const created = await mcp.callTool("subscription_create_or_update", {
      ...entityParams,
      body: { properties: { displayName: "Unlimited", scope: "/apis", state: "active" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await mcp.callTool("subscription_update", {
      ...entityParams,
      ifMatch: "*",
      body: { properties: { displayName: "Renamed" } },
    });
    expect(updated.isError).toBeUndefined();
    const primary = await mcp.callTool("subscription_regenerate_primary_key", entityParams);
    expect(primary.isError).toBeUndefined();
    const secondary = await mcp.callTool("subscription_regenerate_secondary_key", entityParams);
    expect(secondary.isError).toBeUndefined();
    const deleted = await mcp.callTool("subscription_delete", { ...entityParams, ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(recorded.map((r) => r.method)).toEqual(["PUT", "PATCH", "POST", "POST", "DELETE"]);
  });
});

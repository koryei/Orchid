import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
  readonly body: string | null;
}

type Responder = (request: RecordedRequest, call: number) => Response;

interface MockServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
}

function startServer(responder: Responder): { server: MockServer; stop: () => void } {
  const requests: RecordedRequest[] = [];
  const bunServer = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      const recorded: RecordedRequest = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      };
      requests.push(recorded);
      return responder(recorded, requests.length);
    },
  });
  return {
    server: { baseUrl: `http://127.0.0.1:${bunServer.port}`, requests },
    stop: () => {
      bunServer.stop(true);
    },
  };
}

async function withServer<T>(responder: Responder, run: (server: MockServer) => Promise<T>): Promise<T> {
  const { server, stop } = startServer(responder);
  try {
    return await run(server);
  } finally {
    stop();
  }
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SERVICE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" } as const;
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";
const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalsettings";

const SIGNIN = { enabled: true, termsOfService: { consentRequired: true, enabled: true, text: "terms" } };
const SIGNUP = { enabled: false, termsOfService: { consentRequired: false, enabled: false, text: "signup-terms" } };
const DELEGATION = {
  url: "https://portal.example.test/delegation",
  validationKey: "key-1",
  subscriptions: { enabled: true },
  userRegistration: { enabled: true },
  openId: { metadataEndpoint: "https://login.example.test/meta", clientId: "client-1" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${SERVICE_TEMPLATE}/signin`);
    expect(keys).toContain(`PUT ${SERVICE_TEMPLATE}/signup`);
    expect(keys).toContain(`PATCH ${SERVICE_TEMPLATE}/delegation`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/delegation/listSecrets`);
    expect(new Set(keys).size).toBe(14);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(14);
  });
});

describe("OrchidClient over a local mock server", () => {
  test("portalSettingsListByService sends api-version and bearer token", async () => {
    await withServer(
      () => json({ value: [{ id: "portal", name: "portal" }], count: 1 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: "token-123" });
        const result = await client.portalSettingsListByService(SERVICE);
        expect(result.count).toBe(1);
        const first = server.requests[0];
        expect(server.requests).toHaveLength(1);
        expect(first?.method).toBe("GET");
        expect(first?.pathname).toBe(SERVICE_PATH);
        expect(first?.search.get("api-version")).toBe("2023-05-01-preview");
        expect(first?.headers.get("Authorization")).toBe("Bearer token-123");
        expect(first?.headers.get("Accept")).toBe("application/json");
      }
    );
  });

  test("sign-in GET returns settings and HEAD surfaces the ETag", async () => {
    await withServer(
      (request) =>
        request.method === "HEAD"
          ? new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
          : json({ id: "signin", name: "signin", properties: SIGNIN }),
      async (server) => {
        const client = createClient({ baseUrl: server.baseUrl });
        const settings = await client.signInSettingsGet(SERVICE);
        expect(settings.properties?.enabled).toBe(true);
        const tag = await client.signInSettingsGetEntityTag(SERVICE);
        expect(tag.etag).toBe('"etag-1"');
        expect(server.requests.map((entry) => entry.method)).toEqual(["GET", "HEAD"]);
        expect(server.requests[1]?.pathname).toBe(`${SERVICE_PATH}/signin`);
      }
    );
  });

  test("sign-in PATCH sends If-Match and JSON body, PUT returns the contract", async () => {
    await withServer(
      (request) =>
        request.method === "PATCH" ? new Response(null, { status: 204 }) : json({ id: "signin", properties: SIGNIN }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        await expect(
          client.signInSettingsUpdate({ ...SERVICE, ifMatch: '"v1"', body: { properties: SIGNIN } })
        ).resolves.toBeUndefined();
        const updated = await client.signInSettingsCreateOrUpdate({ ...SERVICE, body: { properties: SIGNIN } });
        expect(updated.id).toBe("signin");
        const patch = server.requests[0];
        expect(patch?.method).toBe("PATCH");
        expect(patch?.headers.get("If-Match")).toBe('"v1"');
        expect(patch?.headers.get("Content-Type")).toBe("application/json");
        expect(JSON.parse(patch?.body ?? "{}")).toEqual({ properties: SIGNIN });
        expect(server.requests[1]?.method).toBe("PUT");
      }
    );
  });

  test("sign-up settings read, update and upsert round-trip", async () => {
    await withServer(
      (request) =>
        request.method === "PATCH" ? new Response(null, { status: 204 }) : json({ id: "signup", properties: SIGNUP }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        const settings = await client.signUpSettingsGet(SERVICE);
        expect(settings.properties?.enabled).toBe(false);
        await client.signUpSettingsUpdate({ ...SERVICE, body: { properties: SIGNUP } });
        const upserted = await client.signUpSettingsCreateOrUpdate({ ...SERVICE, body: { properties: SIGNUP } });
        expect(upserted.properties?.termsOfService?.text).toBe("signup-terms");
        expect(server.requests.map((entry) => entry.pathname)).toEqual([
          `${SERVICE_PATH}/signup`,
          `${SERVICE_PATH}/signup`,
          `${SERVICE_PATH}/signup`,
        ]);
        expect(server.requests.map((entry) => entry.method)).toEqual(["GET", "PATCH", "PUT"]);
      }
    );
  });

  test("delegation settings read, update, upsert and listSecrets", async () => {
    await withServer(
      (request) => {
        if (request.pathname.endsWith("/listSecrets")) {
          return json({ validationKey: "secret-key" });
        }
        if (request.method === "PATCH") {
          return new Response(null, { status: 204 });
        }
        if (request.method === "HEAD") {
          return new Response(null, { status: 200, headers: { ETag: '"d1"' } });
        }
        return json({ id: "delegation", properties: DELEGATION });
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        const settings = await client.delegationSettingsGet(SERVICE);
        expect(settings.properties?.validationKey).toBe("key-1");
        await client.delegationSettingsUpdate({ ...SERVICE, body: { properties: DELEGATION } });
        const upserted = await client.delegationSettingsCreateOrUpdate({ ...SERVICE, body: { properties: DELEGATION } });
        expect(upserted.id).toBe("delegation");
        const secrets = await client.delegationSettingsListSecrets(SERVICE);
        expect(secrets.validationKey).toBe("secret-key");
        const tag = await client.delegationSettingsGetEntityTag(SERVICE);
        expect(tag.etag).toBe('"d1"');
        const last = server.requests[3];
        expect(last?.method).toBe("POST");
        expect(last?.pathname).toBe(`${SERVICE_PATH}/delegation/listSecrets`);
      }
    );
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    await withServer(
      (_request, call) =>
        call === 1
          ? json({ error: { code: "429" } }, 429, { "Retry-After": "0" })
          : json({ id: "signin", properties: SIGNIN }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const result = await client.signInSettingsGet(SERVICE);
        expect(result.id).toBe("signin");
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("surfaces ApiError for 404 without retrying", async () => {
    await withServer(
      () => json({ error: { code: "NotFound", message: "missing" } }, 404),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3 });
        const error = await client.signUpSettingsGet(SERVICE).catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(404);
          expect(error.body).toEqual({ error: { code: "NotFound", message: "missing" } });
        }
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("rejects CRLF header injection", async () => {
    await withServer(
      () => json({ id: "signin" }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, headers: { "X-Trace": "a\r\nInjected: 1" } });
        await expect(client.signInSettingsGet(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
        expect(server.requests).toHaveLength(0);
      }
    );
  });

  test("guards against path traversal, missing parameters and unsafe protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SERVICE_TEMPLATE, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(SERVICE_TEMPLATE, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SERVICE_TEMPLATE)).toThrow(
      "Unsupported protocol"
    );
    const url = client.buildUrl(SERVICE_TEMPLATE, { subscriptionId: "s", resourceGroupName: "r", serviceName: "n" });
    expect(url.searchParams.get("api-version")).toBeNull();
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls against the mock server", async () => {
    await withServer(
      (request) => {
        if (request.pathname.endsWith("/listSecrets")) {
          return json({ validationKey: "secret-key" });
        }
        if (request.method === "HEAD") {
          return new Response(null, { status: 200, headers: { ETag: '"m1"' } });
        }
        if (request.method === "PATCH") {
          return new Response(null, { status: 204 });
        }
        return json({ id: "signin", properties: SIGNIN });
      },
      async (server) => {
        const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
        const listed = await mcp.callTool("portal_settings_list_by_service", SERVICE);
        expect(listed.isError).toBeUndefined();
        const patched = await mcp.callTool("sign_in_settings_update", {
          ...SERVICE,
          ifMatch: '"m1"',
          body: { properties: SIGNIN },
        });
        expect(patched.isError).toBeUndefined();
        expect(JSON.parse(patched.content[0]?.text ?? "{}").updated).toBe(true);
        const tag = await mcp.callTool("delegation_settings_get_entity_tag", SERVICE);
        expect(JSON.parse(tag.content[0]?.text ?? "{}").etag).toBe('"m1"');
        const secrets = await mcp.callTool("delegation_settings_list_secrets", SERVICE);
        expect(JSON.parse(secrets.content[0]?.text ?? "{}").validationKey).toBe("secret-key");
      }
    );
  });

  test("rejects invalid input and reports HTTP failures as tool errors", async () => {
    await withServer(
      () => json({ error: { code: "NotFound" } }, 404),
      async (server) => {
        const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
        const invalid = await mcp.callTool("sign_in_settings_get", { ...SERVICE, serviceName: "" });
        expect(invalid.isError).toBe(true);
        const failure = await mcp.callTool("sign_in_settings_get", SERVICE);
        expect(failure.isError).toBe(true);
        expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
        const unknownTool = await mcp.callTool("does_not_exist", {});
        expect(unknownTool.isError).toBe(true);
        expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
      }
    );
  });
});

import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type IdentityProviderContract,
  type IdentityProviderRef,
  type IdentityProviderScope,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE: IdentityProviderScope = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};
const REF: IdentityProviderRef = { ...SCOPE, identityProviderName: "aad" };
const PROVIDER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/identityProviders`;

const PROVIDER: IdentityProviderContract = {
  id: `${PROVIDER_PATH}/aad`,
  name: "aad",
  type: "Microsoft.ApiManagement/service/identityProviders",
  clientId: "client-id",
  identityProviderType: "aad",
};

const recorded: Recorded[] = [];
const overrides: Response[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function defaultResponse(req: Request, url: URL): Response {
  const path = url.pathname;
  if (req.method === "HEAD") {
    return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
  }
  if (path.endsWith("/listSecrets")) {
    return Response.json({ clientSecret: "super-secret" });
  }
  if (req.method === "DELETE") {
    return new Response(null, { status: 204 });
  }
  if (req.method === "PUT" || req.method === "PATCH") {
    return Response.json({ ...PROVIDER, name: "aad" });
  }
  if (path.endsWith("/identityProviders")) {
    return Response.json({ value: [PROVIDER], nextLink: "next-page", count: 1 });
  }
  if (path.endsWith("/identityProviders/aad")) {
    return Response.json(PROVIDER);
  }
  return Response.json({ error: "not found" }, { status: 404 });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        search: url.searchParams,
        headers: req.headers,
        body,
      });
      const override = overrides.shift();
      if (override) {
        return override;
      }
      return defaultResponse(req, url);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  recorded.length = 0;
  overrides.length = 0;
});

function client(extra: { maxRetries?: number; baseDelayMs?: number } = {}): ApiManagementClient {
  return createClient({ baseUrl, token: "bearer-token", ...extra });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path.split("/").slice(-1)[0]}`)).toEqual([
      "GET identityProviders",
      "HEAD {identityProviderName}",
      "GET {identityProviderName}",
      "PUT {identityProviderName}",
      "PATCH {identityProviderName}",
      "DELETE {identityProviderName}",
      "POST listSecrets",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(7);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("IdentityProvider_"))).toBe(true);
  });
});

describe("ApiManagementClient against a local mock server", () => {
  test("listIdentityProviders forwards $filter/$top/$skip and api-version", async () => {
    const result = await client().listIdentityProviders(SCOPE, { filter: "type eq 'aad'", top: 5, skip: 2 });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("aad");
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(PROVIDER_PATH);
    expect(call?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.search.get("$filter")).toBe("type eq 'aad'");
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.headers.get("Authorization")).toBe("Bearer bearer-token");
  });

  test("getEntityTag reads the ETag header and getIdentityProvider decodes the body", async () => {
    const sdk = client();
    await expect(sdk.getEntityTag(REF)).resolves.toBe('"etag-1"');
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.path).toBe(`${PROVIDER_PATH}/aad`);

    const provider = await sdk.getIdentityProvider(REF);
    expect(provider).toEqual(PROVIDER);
    expect(recorded[1]?.method).toBe("GET");
  });

  test("createOrUpdate sends PUT with If-Match, update sends PATCH, delete handles 204", async () => {
    const sdk = client();
    const created = await sdk.createOrUpdateIdentityProvider(
      REF,
      { clientId: "client-id", identityProviderType: "aad", clientSecret: "shh" },
      { ifMatch: "*" }
    );
    expect(created.name).toBe("aad");
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("If-Match")).toBe("*");
    expect(recorded[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      clientId: "client-id",
      identityProviderType: "aad",
      clientSecret: "shh",
    });

    await sdk.updateIdentityProvider(REF, { allowedTenants: ["contoso.com"] }, { ifMatch: '"etag-1"' });
    expect(recorded[1]?.method).toBe("PATCH");
    expect(recorded[1]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(recorded[1]?.body ?? "{}")).toEqual({ allowedTenants: ["contoso.com"] });

    await expect(sdk.deleteIdentityProvider(REF, { ifMatch: '"etag-1"' })).resolves.toBeUndefined();
    expect(recorded[2]?.method).toBe("DELETE");
    expect(recorded[2]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("listIdentityProviderSecrets posts to listSecrets", async () => {
    const secrets = await client().listIdentityProviderSecrets(REF);
    expect(secrets.clientSecret).toBe("super-secret");
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.path).toBe(`${PROVIDER_PATH}/aad/listSecrets`);
  });

  test("retries 429 using Retry-After and surfaces ApiError on a persistent 503", async () => {
    overrides.push(Response.json({ message: "slow down" }, { status: 429, headers: { "Retry-After": "0" } }));
    const recovered = await client({ maxRetries: 2, baseDelayMs: 1 }).getIdentityProvider(REF);
    expect(recovered).toEqual(PROVIDER);
    expect(recorded).toHaveLength(2);

    recorded.length = 0;
    overrides.push(Response.json({ message: "down" }, { status: 503 }));
    overrides.push(Response.json({ message: "down" }, { status: 503 }));
    const error = await client({ maxRetries: 1, baseDelayMs: 1 })
      .getIdentityProvider(REF)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(recorded).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters and cross-origin base URLs", async () => {
    const sdk = client();
    await expect(
      sdk.getIdentityProvider({ ...REF, identityProviderName: ".." })
    ).rejects.toThrow("Path traversal segment rejected");
    await expect(
      sdk.getIdentityProvider({ ...REF, serviceName: "" })
    ).rejects.toThrow("Missing path parameter: serviceName");
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/identityProviders")).toThrow(
      "Unsupported protocol"
    );
    expect(recorded).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation with a real handler", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK against the mock server", async () => {
    const server_ = createMcpServer(client());
    const listed = await server_.callTool("identity_provider_list_by_service", SCOPE);
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").count).toBe(1);

    const secrets = await server_.callTool("identity_provider_list_secrets", REF);
    expect(secrets.content[0]?.text).toBe("{\"clientSecret\":\"super-secret\"}");

    const updated = await server_.callTool("identity_provider_update", {
      ...REF,
      ifMatch: '"etag-1"',
      body: { clientId: "new-client" },
    });
    expect(updated.isError).toBeUndefined();
    expect(recorded[2]?.method).toBe("PATCH");

    const removed = await server_.callTool("identity_provider_delete", { ...REF, ifMatch: '"etag-1"' });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const server_ = createMcpServer(client());
    const invalid = await server_.callTool("identity_provider_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);

    overrides.push(Response.json({ message: "forbidden" }, { status: 403 }));
    const failure = await server_.callTool("identity_provider_get", REF);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server_.callTool("identity_provider_missing", {});
    expect(unknown.isError).toBe(true);
    expect(server_.listTools()).toHaveLength(7);
  });
});

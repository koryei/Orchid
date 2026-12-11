import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ConjurClient, MCP_TOOLS, SDK_ENDPOINTS, createMcpServer } from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string;
  readonly body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization") ?? "",
        body,
      });
      if (url.pathname === "/v1/whoami") {
        return Response.json({ username: "admin", account: "dev" });
      }
      if (url.pathname === "/v1/secret-error") {
        return new Response("nope", { status: 404, headers: { "Content-Type": "text/plain" } });
      }
      if (url.pathname === "/v1/text") {
        return new Response("plain-secret", { headers: { "Content-Type": "text/plain" } });
      }
      return Response.json({ ok: true, path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/v1`;
});

afterAll(() => {
  server.stop(true);
});

function client(): ConjurClient {
  return new ConjurClient({ baseUrl, accessToken: "test-token", maxRetries: 0 });
}

describe("SDK endpoint parity", () => {
  it("exposes every operation of the Conjur spec exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(41);
    const keys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect(keys.size).toBe(41);
    expect(keys.has("GET /whoami")).toBe(true);
    expect(keys.has("PUT /policies/{account}/policy/{identifier}")).toBe(true);
    expect(keys.has("PATCH /{authenticator}/{service_id}/{account}")).toBe(true);
  });

  it("builds MCP tools for every endpoint with real schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const whoami = MCP_TOOLS.find((tool) => tool.operationId === "whoAmI");
    expect(whoami?.name).toBe("who_am_i");
    expect(whoami?.inputSchema.safeParse({}).success).toBe(true);
  });
});

describe("SDK HTTP behaviour", () => {
  it("performs GET /whoami and returns parsed JSON with the token header", async () => {
    const result = await client().operation("whoAmI");
    expect(result).toEqual({ username: "admin", account: "dev" });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/v1/whoami");
    expect(last?.authorization).toBe("Token token=test-token");
  });

  it("URL-encodes path parameters for GET /secrets", async () => {
    await client().operation("getSecret", {
      account: "dev",
      kind: "variable",
      identifier: "prod/aws/db-password",
    });
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/v1/secrets/dev/variable/prod%2Faws%2Fdb-password");
  });

  it("serializes query parameters and request bodies", async () => {
    await client().operation("getSecrets", {}, { query: { variable_ids: "dev:variable:a,dev:variable:b" } });
    const queryCall = recorded[recorded.length - 1];
    expect(queryCall?.query).toContain("variable_ids=");

    await client().operation(
      "createSecret",
      { account: "dev", kind: "variable", identifier: "db-password" },
      { body: "supersecret", contentType: "application/octet-stream" }
    );
    const bodyCall = recorded[recorded.length - 1];
    expect(bodyCall?.method).toBe("POST");
    expect(bodyCall?.body).toBe("supersecret");
  });

  it("returns plain-text bodies untouched", async () => {
    const text = await client().call<string>({ method: "GET", path: "/text" });
    expect(text).toBe("plain-secret");
  });

  it("throws ApiError with the status for a failing response", async () => {
    const failing = new ConjurClient({ baseUrl, maxRetries: 0 });
    await expect(failing.call({ method: "GET", path: "/secret-error" })).rejects.toMatchObject({ status: 404 });
  });

  it("rejects unknown operations", () => {
    expect(() => client().operation("nope")).toThrow(/Unknown operation/);
  });
});

describe("MCP tool handlers", () => {
  it("executes a tool through the server and rejects invalid input", async () => {
    const mcp = createMcpServer(client());
    const ok = await mcp.callTool("who_am_i", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("admin");

    const bad = await mcp.callTool("show_resource", { account: "dev" });
    expect(bad.isError).toBe(true);

    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  it("passes path parameters from the tool input to the SDK", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("show_resource", {
      account: "dev",
      kind: "variable",
      identifier: "my-secret",
    });
    expect(result.isError).toBeUndefined();
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/v1/resources/dev/variable/my-secret");
  });
});

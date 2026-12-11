import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCESS_POLICY,
  AUTHORIZATION,
  AUTHORIZATION_BODY,
  CONSENT_CODE,
  LOGIN_LINKS,
  PROV,
  PROVIDER,
  PROVIDER_BODY,
  accessPolicyParams,
  authorizationParams,
  json,
  providerParams,
  serviceParams,
  withMock,
} from "./harness";

describe("MCP tool catalogue", () => {
  test("exposes one Zod-validated tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: true }).success).toBe(false);
    }
  });

  test("authorization_provider_list_by_service handler executes the SDK call", async () => {
    const collection = { value: [{ name: PROV }] };
    await withMock(() => json(collection), async (mock) => {
      const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl }));
      const tool = tools.find((entry) => entry.name === "authorization_provider_list_by_service");
      if (!tool) {
        throw new Error("authorization_provider_list_by_service tool missing");
      }
      const result = await tool.handler(serviceParams);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify(collection));
    });
  });

  test("authorization_get validates input and reports HTTP failures as tool errors", async () => {
    await withMock(() => json({ error: { code: "NotFound" } }, 404), async (mock) => {
      const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
      const invalid = await server.callTool("authorization_get", { ...authorizationParams, authorizationId: "" });
      expect(invalid.isError).toBe(true);
      const failure = await server.callTool("authorization_get", authorizationParams);
      expect(failure.isError).toBe(true);
      expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    });
  });

  test("provider create, provider delete and authorization create round-trip through the SDK", async () => {
    await withMock(
      (call) => (call.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: PROV }, 201)),
      async (mock) => {
        const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
        const created = await server.callTool("authorization_provider_create_or_update", {
          ...providerParams,
          body: PROVIDER_BODY,
        });
        expect(created.isError).toBeUndefined();
        const deleted = await server.callTool("authorization_provider_delete", { ...providerParams, ifMatch: '"e4"' });
        expect(deleted.isError).toBeUndefined();
        const auth = await server.callTool("authorization_create_or_update", {
          ...authorizationParams,
          body: AUTHORIZATION_BODY,
        });
        expect(auth.isError).toBeUndefined();
        expect(mock.calls.map((call) => call.method)).toEqual(["PUT", "DELETE", "PUT"]);
        expect(mock.calls[0]?.path).toBe(PROVIDER);
        expect(mock.calls[1]?.path).toBe(PROVIDER);
        expect(mock.calls[2]?.path).toBe(AUTHORIZATION);
      }
    );
  });

  test("login links, consent code and access policy tools hit their dedicated paths", async () => {
    await withMock(
      (call) => (call.path === LOGIN_LINKS ? json({ loginLink: "https://login" }) : json({ name: "entity" })),
      async (mock) => {
        const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
        const links = await server.callTool("authorization_login_links_post", {
          ...authorizationParams,
          body: { postLoginRedirectUrl: "https://app" },
        });
        expect(links.isError).toBeUndefined();
        const consent = await server.callTool("authorization_confirm_consent_code", {
          ...authorizationParams,
          body: { consentCode: "42" },
        });
        expect(consent.isError).toBeUndefined();
        const policy = await server.callTool("authorization_access_policy_get", accessPolicyParams);
        expect(policy.isError).toBeUndefined();
        expect(mock.calls.map((call) => call.path)).toEqual([LOGIN_LINKS, CONSENT_CODE, ACCESS_POLICY]);
      }
    );
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient());
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

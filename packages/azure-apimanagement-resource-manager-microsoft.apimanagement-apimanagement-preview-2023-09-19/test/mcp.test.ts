import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SID, USER_ID, calls, client, lastCall, service, startMock, user } from "./mock";

let mock: ReturnType<typeof startMock>;

beforeAll(() => {
  mock = startMock();
});

afterAll(() => {
  mock.stop();
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call with paging", async () => {
    calls.length = 0;
    const tools = createMcpTools(client(mock.baseUrl));
    const tool = tools.find((entry) => entry.name === "user_list_by_service");
    if (!tool) {
      throw new Error("user_list_by_service tool missing");
    }
    const result = await tool.handler({ ...service, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(lastCall().url.searchParams.get("$top")).toBe("1");
  });

  test("create, update, delete and entity-tag handlers run against the server", async () => {
    calls.length = 0;
    const server = createMcpServer(client(mock.baseUrl));
    const created = await server.callTool("user_create_or_update", {
      ...user,
      ifMatch: "*",
      body: { properties: { email: "a@b.com", firstName: "a", lastName: "b", state: "active" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    const updated = await server.callTool("user_update", {
      ...user,
      ifMatch: "*",
      body: { properties: { firstName: "renamed" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}").updated).toBe(true);
    const deleted = await server.callTool("user_delete", { ...user, ifMatch: "*" });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true, userId: USER_ID });
    const tag = await server.callTool("user_get_entity_tag", user);
    expect(JSON.parse(tag.content[0]?.text ?? "{}").etag).toBe('W/"tag-9"');
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE", "HEAD"]);
  });

  test("remaining handlers execute and report their payloads", async () => {
    calls.length = 0;
    const server = createMcpServer(client(mock.baseUrl));
    const fetched = await server.callTool("user_get", user);
    expect(JSON.parse(fetched.content[0]?.text ?? "{}").name).toBe(USER_ID);
    const sso = await server.callTool("user_generate_sso_url", user);
    expect(JSON.parse(sso.content[0]?.text ?? "{}").value).toContain("signin-sso");
    const confirmation = await server.callTool("user_confirmation_password_send", user);
    expect(JSON.parse(confirmation.content[0]?.text ?? "{}").sent).toBe(true);
    const groups = await server.callTool("user_group_list", user);
    expect(JSON.parse(groups.content[0]?.text ?? "{}").value).toHaveLength(1);
    const identities = await server.callTool("user_identities_list", user);
    expect(JSON.parse(identities.content[0]?.text ?? "{}").count).toBe(1);
    const subscriptions = await server.callTool("user_subscription_list", user);
    expect(JSON.parse(subscriptions.content[0]?.text ?? "{}").value).toHaveLength(1);
    const subscription = await server.callTool("user_subscription_get", { ...user, sid: SID });
    expect(JSON.parse(subscription.content[0]?.text ?? "{}").name).toBe(SID);
    const token = await server.callTool("user_get_shared_access_token", {
      ...user,
      body: { properties: { keyType: "secondary", expiry: "2019-04-21T00:44:00Z" } },
    });
    expect(JSON.parse(token.content[0]?.text ?? "{}").value).toBe("userId1718&201904210044&token");
    expect(calls).toHaveLength(8);
  });

  test("handlers validate input and surface HTTP failures", async () => {
    const server = createMcpServer(client(mock.baseUrl));
    const invalid = await server.callTool("user_list_by_service", {
      subscriptionId: service.subscriptionId,
      resourceGroupName: service.resourceGroupName,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_get", { ...user, userId: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client(mock.baseUrl));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});

import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, callTool } from "../src/mcp";
import { AppRegistryClient } from "../src/client";
import { APP_ARN, callAt, json, mockFetch, raw } from "./chaos-helpers";

/** A valid payload for every MCP tool, keyed by tool name. */
const VALID_INPUTS: Record<string, Record<string, unknown>> = {
  AssociateAttributeGroup: { application: "a", attributeGroup: "g" },
  DisassociateAttributeGroup: { application: "a", attributeGroup: "g" },
  AssociateResource: { application: "a", resourceType: "CFN_STACK", resource: "r" },
  DisassociateResource: { application: "a", resourceType: "CFN_STACK", resource: "r" },
  GetAssociatedResource: { application: "a", resourceType: "CFN_STACK", resource: "r" },
  CreateApplication: { name: "n", clientToken: "t" },
  ListApplications: {},
  CreateAttributeGroup: { name: "n", attributes: "{}", clientToken: "t" },
  ListAttributeGroups: {},
  DeleteApplication: { application: "a" },
  GetApplication: { application: "a" },
  UpdateApplication: { application: "a" },
  DeleteAttributeGroup: { attributeGroup: "g" },
  GetAttributeGroup: { attributeGroup: "g" },
  UpdateAttributeGroup: { attributeGroup: "g" },
  GetConfiguration: {},
  PutConfiguration: { configuration: {} },
  ListAssociatedAttributeGroups: { application: "a" },
  ListAssociatedResources: { application: "a" },
  ListAttributeGroupsForApplication: { application: "a" },
  ListTagsForResource: { resourceArn: APP_ARN },
  TagResource: { resourceArn: APP_ARN, tags: { env: "p" } },
  SyncResource: { resourceType: "CFN_STACK", resource: "r" },
  UntagResource: { resourceArn: APP_ARN, tagKeys: ["env"] },
};

describe("chaos: MCP boundary under a flaky transport", () => {
  test("a tool call retries through a 503 and returns the parsed payload", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch(() => {
      attempts += 1;
      return attempts === 1 ? raw("unavailable", 503) : json({ id: "abc123", name: "app" });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    const res = (await callTool("GetApplication", { application: "app" }, client)) as {
      name?: string;
    };

    expect(res.name).toBe("app");
    expect(calls).toHaveLength(2);
  });

  test("a tool call surfaces the API error status", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new AppRegistryClient({ fetch, maxRetries: 0 });

    let status: number | undefined;
    try {
      await callTool("ListApplications", {}, client);
    } catch (error) {
      status = (error as { status?: number }).status;
    }
    expect(status).toBe(403);
  });

  test("a tool call rejects on a malformed 5xx body after retries", async () => {
    const { fetch, calls } = mockFetch(() => raw("<<not json>>", 502));
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    await expect(callTool("GetConfiguration", {}, client)).rejects.toThrow(/HTTP 502/);
    expect(calls).toHaveLength(2);
  });

  test("every tool has a valid input fixture", () => {
    for (const tool of MCP_TOOLS) {
      const input = VALID_INPUTS[tool.name];
      expect(input).toBeDefined();
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
    }
  });

  for (const tool of MCP_TOOLS) {
    test(`tool ${tool.name} dispatches exactly one request`, async () => {
      const { fetch, calls } = mockFetch(() => json({ ok: true }));
      const client = new AppRegistryClient({ fetch });
      const input = VALID_INPUTS[tool.name] ?? {};

      await callTool(tool.name, input, client);

      expect(calls).toHaveLength(1);
      expect(callAt(calls, 0).method).toBe(tool.method);
    });
  }

  test("the tool surface covers every HTTP verb the API uses", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new AppRegistryClient({ fetch });
    for (const tool of MCP_TOOLS) {
      await callTool(tool.name, VALID_INPUTS[tool.name] ?? {}, client);
    }
    const methods = new Set(MCP_TOOLS.map((tool) => tool.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
  });

  test("concurrent tool calls all settle through one transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "app" }));
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    const results = await Promise.all(
      Array.from({ length: 8 }, (_unused, index) =>
        callTool("GetApplication", { application: `app-${index}` }, client)
      )
    );

    expect(results).toHaveLength(8);
    expect(calls).toHaveLength(8);
    expect(new Set(calls.map((call) => call.url)).size).toBe(8);
  });

  test("a 429 retry inside a tool call keeps the same URL", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch(() => {
      attempts += 1;
      return attempts === 1 ? raw("busy", 429, { "Retry-After": "0" }) : json({ id: "app" });
    });
    const client = new AppRegistryClient({ fetch, maxRetries: 1 });

    await callTool("GetAttributeGroup", { attributeGroup: "group" }, client);

    expect(calls).toHaveLength(2);
    expect(callAt(calls, 1).url).toBe(callAt(calls, 0).url);
  });
});

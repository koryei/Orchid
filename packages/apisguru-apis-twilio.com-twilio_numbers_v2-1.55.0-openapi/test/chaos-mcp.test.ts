/**
 * Chaos coverage of the MCP surface: validation failures never reach the wire,
 * handlers survive hostile server behaviour, and every tool stays dispatchable.
 */
import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import { BUNDLE_SID, json, makeClient, settle, withServer } from "./chaos-kit";

describe("chaos: MCP validation", () => {
  test("rejects a missing required path argument before any request", async () => {
    await withServer(
      () => json(200, {}),
      async (server) => {
        const client = makeClient(server.baseUrl);
        const outcome = await settle(callMcpTool("fetch_bundle", {}, client));
        expect(outcome.ok).toBe(false);
        expect(server.hits).toHaveLength(0);
      }
    );
  });

  test("rejects unknown keys because every schema is strict", async () => {
    await withServer(
      () => json(200, {}),
      async (server) => {
        const client = makeClient(server.baseUrl);
        const outcome = await settle(callMcpTool("fetch_bundle", { Sid: BUNDLE_SID, unexpected: 1 }, client));
        expect(outcome.ok).toBe(false);
        expect(server.hits).toHaveLength(0);
      }
    );
  });

  test("rejects a wrong argument type", async () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_bundles");
    expect(tool?.inputSchema.safeParse({ PageSize: "many" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ PageSize: 10 }).success).toBe(true);
  });

  test("propagates the API error from a tool handler", async () => {
    await withServer(
      () => json(503, { message: "down" }),
      async (server) => {
        const client = makeClient(server.baseUrl, { maxRetries: 0 });
        const outcome = await settle(callMcpTool("fetch_bundle", { Sid: BUNDLE_SID }, client));
        expect(outcome.ok).toBe(false);
        if (outcome.ok) return;
        expect((outcome.error as { status: number }).status).toBe(503);
      }
    );
  });
});

describe("chaos: MCP dispatch", () => {
  test("every tool has a name, description, schema and handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("a minimal valid argument set dispatches every tool to the wire", async () => {
    await withServer(
      () => json(200, { ok: true }),
      async (server) => {
        const client = makeClient(server.baseUrl);
        let index = 0;
        for (const tool of MCP_TOOLS) {
          const args = minimalArgs(tool.name);
          expect(tool.inputSchema.safeParse(args).success).toBe(true);
          const result = await callMcpTool(tool.name, args, client);
          const hit = server.hits[index];
          index += 1;
          expect(hit).toBeDefined();
          expect(hit?.path).toBe(resolvePath(tool.path));
          if (tool.method === "DELETE") {
            expect(result).toBeUndefined();
          } else {
            expect(result).toEqual({ ok: true });
          }
        }
        expect(server.hits).toHaveLength(MCP_TOOLS.length);
      }
    );
  });

  test("recovers when the first dispatch is rate limited and the retry succeeds", async () => {
    await withServer(
      (_hit, index) => (index === 0 ? json(429, {}, { "Retry-After": "0" }) : json(200, { sid: BUNDLE_SID })),
      async (server) => {
        const client = makeClient(server.baseUrl, { maxRetries: 1 });
        const result = await callMcpTool("fetch_bundle", { Sid: BUNDLE_SID }, client);
        expect(result).toEqual({ sid: BUNDLE_SID });
        expect(server.hits).toHaveLength(2);
      }
    );
  });

  test("an empty 204 from a delete tool resolves to undefined", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const client = makeClient(server.baseUrl);
        const result = await callMcpTool("delete_bundle", { Sid: BUNDLE_SID }, client);
        expect(result).toBeUndefined();
        expect(server.hits[0]?.method).toBe("DELETE");
      }
    );
  });
});

/** Replaces every `{Param}` of a path template with the shared test SID. */
function resolvePath(template: string): string {
  return template.replace(/\{[^}]+\}/g, BUNDLE_SID);
}

/** Smallest valid argument object for each tool, keyed by tool name. */
function minimalArgs(name: string): unknown {
  const sid = BUNDLE_SID;
  const base: Record<string, unknown> = {};
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) return base;
  for (const key of pathKeys(tool.path)) {
    base[key] = sid;
  }
  switch (name) {
    case "create_authorization_document":
      return { AddressSid: sid, Email: "a@example.com", ContactPhoneNumber: "+15551234567", HostedNumberOrderSids: ["HR1"] };
    case "create_hosted_number_order":
      return { PhoneNumber: "+15551234567", ContactPhoneNumber: "+15551234567", AddressSid: sid, Email: "a@example.com" };
    case "create_bundle":
      return { FriendlyName: "EU", Email: "a@example.com" };
    case "create_end_user":
      return { FriendlyName: "Jane", Type: "individual" };
    case "create_supporting_document":
      return { FriendlyName: "ID", Type: "utility_bill" };
    case "create_bundle_copy":
      return { ...base, body: { FriendlyName: "copy" } };
    case "create_item_assignment":
      return { ...base, body: { ObjectSid: sid } };
    case "create_replace_items":
      return { ...base, body: { FromBundleSid: sid } };
    case "update_bundle":
    case "update_end_user":
    case "update_supporting_document":
      return { ...base, body: { FriendlyName: "renamed" } };
    default:
      return base;
  }
}

/** Extracts `{Param}` names from a path template. */
function pathKeys(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

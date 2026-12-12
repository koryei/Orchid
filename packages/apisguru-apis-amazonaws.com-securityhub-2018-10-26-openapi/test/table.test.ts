import { describe, expect, test } from "bun:test";
import {
  SDK_ENDPOINTS,
  SecurityHubClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(responder: () => Response): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://securityhub.us-east-1.amazonaws.com";
const HUB_ARN = "arn:aws:securityhub:us-east-1:123456789012:hub/default";

describe("table-driven SDK surface", () => {
  test("every endpoint has a callable SDK method", () => {
    const client = createClient() as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      const name = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      expect(typeof client[name]).toBe("function");
    }
  });

  test("an operation without arguments sends no body and no query", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0 }));
    const client = new SecurityHubClient({ fetch });

    expect(await client.getInvitationsCount()).toEqual({ Count: 0 });

    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(`${BASE}/invitations/count`);
    expect(call?.body).toBeUndefined();
  });

  test("an operation with both body and query forwards both", async () => {
    const { fetch, calls } = mockFetch(() => json({ ActionTargets: [] }));
    const client = new SecurityHubClient({ fetch });

    await client.describeActionTargets({ MaxResults: 5 }, { NextToken: "n1" });

    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${BASE}/actionTargets/get?NextToken=n1`);
    expect(JSON.parse(call?.body ?? "{}") as JsonObject).toEqual({ MaxResults: 5 });
  });

  test("a tag-key list argument becomes a repeated query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new SecurityHubClient({ fetch });

    await client.untagResource(HUB_ARN, ["env", "team"]);

    expect(calls[0]?.url).toBe(`${BASE}/tags/${HUB_ARN}?tagKeys=env&tagKeys=team#tagKeys`);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown operations are rejected before any request", () => {
    expect(() => createClient().call("NoSuchOperation")).toThrow(/unknown operation/);
  });
});

describe("generated MCP surface", () => {
  test("each tool carries the endpoint method and path of its operation", () => {
    for (const tool of MCP_TOOLS) {
      const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === tool.name);
      expect(endpoint?.method).toBe(tool.method);
      expect(endpoint?.path).toBe(tool.path);
      expect(tool.description).toContain(tool.name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase());
    }
  });

  test("path parameters are required by the generated schema", () => {
    const tool = findTool("ListTagsForResource");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ResourceArn: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ResourceArn: HUB_ARN }).success).toBe(true);
  });

  test("operations without input accept an empty object only", () => {
    const tool = findTool("GetInvitationsCount");
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ extra: 1 }).success).toBe(false);
  });

  test("a tool without a body rejects a body key", () => {
    expect(findTool("DescribeHub")?.inputSchema.safeParse({ body: {} }).success).toBe(false);
    expect(findTool("DescribeHub")?.inputSchema.safeParse({ HubArn: HUB_ARN }).success).toBe(true);
  });

  test("callTool dispatches path, query and body together", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });

    await callTool(
      "DescribeStandardsControls",
      { StandardsSubscriptionArn: HUB_ARN, MaxResults: 2 },
      client
    );

    expect(calls[0]?.url).toBe(`${BASE}/standards/controls/${HUB_ARN}?MaxResults=2`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("one tool exists per endpoint and no tool is duplicated", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(SDK_ENDPOINTS.length);
  });
});

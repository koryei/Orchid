import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, ShieldApiError, ShieldClient } from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

interface MockResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

function createMockFetch(queue: MockResponse[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method: init?.method ?? "GET", headers, body });
    const next = queue.shift();
    const response: MockResponse = next ?? { status: 200, body: {} };
    return new Response(JSON.stringify(response.body), {
      status: response.status,
      headers: { "Content-Type": "application/x-amz-json-1.1", ...response.headers },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

function makeClient(
  queue: MockResponse[],
  maxRetries = 0
): { client: ShieldClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new ShieldClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every Shield operation with a unique POST target", () => {
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    expect(SDK_ENDPOINTS.length).toBe(36);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=AWSShield_20160616.${endpoint.operationId}`);
    }
  });
});

describe("ShieldClient", () => {
  test("sends DescribeAttack as a JSON POST with the X-Amz-Target header", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { Attack: { AttackId: "abc-123" } } },
    ]);
    const result = await client.describeAttack({ AttackId: "abc-123" });
    expect(result).toEqual({ Attack: { AttackId: "abc-123" } });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://shield.us-west-2.amazonaws.com/#X-Amz-Target=AWSShield_20160616.DescribeAttack"
    );
    expect(call?.headers.get("X-Amz-Target")).toBe("AWSShield_20160616.DescribeAttack");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ AttackId: "abc-123" });
  });

  test("forwards documented query parameters for ListAttacks", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { AttackSummaries: [] } }]);
    const result = await client.listAttacks({ MaxResults: 10, NextToken: "token-1" });
    expect(result).toEqual({ AttackSummaries: [] });
    const url = calls[0]?.url ?? "";
    expect(url).toContain("?MaxResults=10&NextToken=token-1#X-Amz-Target=AWSShield_20160616.ListAttacks");
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 503, body: { __type: "InternalErrorException" } },
        { status: 200, body: { SubscriptionState: "ACTIVE" } },
      ],
      2
    );
    const result = await client.getSubscriptionState();
    expect(result).toEqual({ SubscriptionState: "ACTIVE" });
    expect(calls.length).toBe(2);
  });

  test("honors Retry-After on a 429 response before retrying", async () => {
    const { client, calls } = makeClient(
      [
        { status: 429, body: {}, headers: { "Retry-After": "0" } },
        { status: 200, body: { Tags: [] } },
      ],
      1
    );
    const result = await client.listTagsForResource({
      ResourceARN: "arn:aws:shield::123456789012:protection/abc",
    });
    expect(result).toEqual({ Tags: [] });
    expect(calls.length).toBe(2);
  });

  test("throws ShieldApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 400, body: { __type: "com.amazonaws.shield#ResourceNotFoundException" } },
    ]);
    let caught: unknown;
    try {
      await client.describeProtection({ ProtectionId: "a".repeat(36) });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ShieldApiError);
    const apiError = caught as ShieldApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
  });

  test("rejects foreign-origin paths", () => {
    const client = new ShieldClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per SDK endpoint with a strict schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("handlers validate input and call the SDK", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { ProtectionGroups: [] } }]);
    const tool = findTool("ListProtectionGroups");
    expect(tool).toBeDefined();
    const result = await callTool("ListProtectionGroups", { MaxResults: 5 }, client);
    expect(result).toEqual({ ProtectionGroups: [] });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSShield_20160616.ListProtectionGroups"
    );
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("AssociateDRTRole");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ RoleArn: "not-an-arn" }).success).toBe(false);
    let threw = false;
    try {
      await callTool("AssociateDRTRole", { RoleArn: "not-an-arn" }, client);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("forwards the exact emergency contact input to the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: {} }]);
    const input = {
      EmergencyContactList: [
        {
          EmailAddress: "soc@example.com",
          PhoneNumber: "+12065551234",
          ContactNotes: "Primary on-call",
        },
      ],
    };
    await callTool("AssociateProactiveEngagementDetails", input, client);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSShield_20160616.AssociateProactiveEngagementDetails"
    );
  });

  test("unknown tool names are rejected", async () => {
    let message = "";
    try {
      await callTool("NotARealOperation", {});
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unknown MCP tool");
    expect(findTool("NotARealOperation")).toBeUndefined();
  });
});

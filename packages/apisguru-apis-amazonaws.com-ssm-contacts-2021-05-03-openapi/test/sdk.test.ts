import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, SsmContactsApiError, SsmContactsClient } from "../src/client";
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
): { client: SsmContactsClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new SsmContactsClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every SSM Contacts operation with a unique POST target", () => {
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    expect(SDK_ENDPOINTS.length).toBe(39);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=SSMContacts.${endpoint.operationId}`);
    }
  });
});

describe("SsmContactsClient", () => {
  test("sends GetContact as a JSON POST with the X-Amz-Target header", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { ContactArn: "arn:aws:ssm-contacts:us-west-2:1:contact/a" } },
    ]);
    const result = await client.getContact({ ContactId: "arn:aws:ssm-contacts:us-west-2:1:contact/a" });
    expect(result).toEqual({ ContactArn: "arn:aws:ssm-contacts:us-west-2:1:contact/a" });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://ssm-contacts.us-west-2.amazonaws.com/#X-Amz-Target=SSMContacts.GetContact"
    );
    expect(call?.headers.get("X-Amz-Target")).toBe("SSMContacts.GetContact");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      ContactId: "arn:aws:ssm-contacts:us-west-2:1:contact/a",
    });
  });

  test("forwards documented query parameters for ListContacts", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { Contacts: [] } }]);
    const result = await client.listContacts({ MaxResults: 10, NextToken: "token-1" });
    expect(result).toEqual({ Contacts: [] });
    const url = calls[0]?.url ?? "";
    expect(url).toContain("?MaxResults=10&NextToken=token-1#X-Amz-Target=SSMContacts.ListContacts");
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 503, body: { __type: "InternalServerException" } },
        { status: 200, body: { Rotations: [] } },
      ],
      2
    );
    const result = await client.listRotations();
    expect(result).toEqual({ Rotations: [] });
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
      ResourceARN: "arn:aws:ssm-contacts:us-east-1:1:contact/a",
    });
    expect(result).toEqual({ Tags: [] });
    expect(calls.length).toBe(2);
  });

  test("throws SsmContactsApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 400, body: { __type: "com.amazonaws.ssmcontacts#ResourceNotFoundException" } },
    ]);
    let caught: unknown;
    try {
      await client.describePage({ PageId: "arn:aws:ssm-contacts:us-east-1:1:page/a" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SsmContactsApiError);
    const apiError = caught as SsmContactsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
  });

  test("rejects foreign-origin paths", () => {
    const client = new SsmContactsClient({ region: "us-east-1" });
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
    const { client, calls } = makeClient([{ status: 200, body: { ContactChannels: [] } }]);
    const tool = findTool("ListContactChannels");
    expect(tool).toBeDefined();
    const result = await callTool(
      "ListContactChannels",
      { ContactId: "arn:aws:ssm-contacts:us-east-1:1:contact/a", MaxResults: 5 },
      client
    );
    expect(result).toEqual({ ContactChannels: [] });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("SSMContacts.ListContactChannels");
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("ActivateContactChannel");
    expect(tool).toBeDefined();
    expect(
      tool?.inputSchema.safeParse({
        ContactChannelId: "not-an-arn",
        ActivationCode: "123456",
      }).success
    ).toBe(false);
    let threw = false;
    try {
      await callTool(
        "ActivateContactChannel",
        { ContactChannelId: "not-an-arn", ActivationCode: "123456" },
        client
      );
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("forwards the exact start engagement input to the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { EngagementArn: "arn:x" } }]);
    const input = {
      ContactId: "arn:aws:ssm-contacts:us-east-1:1:contact/a",
      Sender: "soc@example.com",
      Subject: "Incident 1",
      Content: "Please respond",
    };
    await callTool("StartEngagement", input, client);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("SSMContacts.StartEngagement");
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

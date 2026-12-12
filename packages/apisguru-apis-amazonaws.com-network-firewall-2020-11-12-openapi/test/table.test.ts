import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  NetworkFirewallApiError,
  NetworkFirewallClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  getOperation,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { ROWS } from "../src/table";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  respond: () => Response = () => new Response("{}", { status: 200 })
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return respond();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const methodName = (operationId: string): string =>
  `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;

describe("operation table", () => {
  test("constants describe the us-east-1 service endpoint", () => {
    expect(DEFAULT_REGION).toBe("us-east-1");
    expect(TARGET_PREFIX).toBe("NetworkFirewall_20201112");
    expect(DEFAULT_BASE_URL).toBe("https://network-firewall.us-east-1.amazonaws.com");
  });

  test("OPERATIONS and SDK_ENDPOINTS are derived from the same rows", () => {
    expect(OPERATIONS).toHaveLength(ROWS.length);
    expect(SDK_ENDPOINTS).toHaveLength(ROWS.length);
    const rowIds = ROWS.map((row) => row[0]);
    expect(OPERATIONS.map((operation) => operation.operationId)).toEqual(rowIds);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual(rowIds);
    for (const operation of OPERATIONS) {
      expect(operation.method).toBe("POST");
      expect(operation.path).toBe(`/#X-Amz-Target=${TARGET_PREFIX}.${operation.operationId}`);
      expect(operation.description.length).toBeGreaterThan(10);
    }
  });

  test("getOperation resolves a known id and misses an unknown one", () => {
    expect(getOperation("CreateFirewall")?.path).toContain("CreateFirewall");
    expect(getOperation("Nope")).toBeUndefined();
  });

  test("every operation id has a generated camelCase method", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const method = (client as unknown as Record<string, unknown>)[methodName(endpoint.operationId)];
      expect(typeof method).toBe("function");
    }
  });
});

describe("dispatch", () => {
  test("an update method targets its own operation", async () => {
    const { fetch, calls } = mockFetch();
    const client = new NetworkFirewallClient({ fetch });

    await client.updateFirewallDeleteProtection({ FirewallName: "edge", DeleteProtection: true });

    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(
      "NetworkFirewall_20201112.UpdateFirewallDeleteProtection"
    );
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      FirewallName: "edge",
      DeleteProtection: true,
    });
  });

  test("a call without a body sends an empty JSON object", async () => {
    const { fetch, calls } = mockFetch();
    await new NetworkFirewallClient({ fetch }).listFirewallPolicies();

    const call = callAt(calls, 0);
    expect(call.body).toBe("{}");
    expect(new URL(call.url).search).toBe("");
  });

  test("pagination fields are lifted into the query only for paginated reads", async () => {
    const { fetch, calls } = mockFetch();
    const client = new NetworkFirewallClient({ fetch });

    await client.listRuleGroups({ NextToken: "t1", MaxResults: "10" });
    await client.describeRuleGroup({ NextToken: "t1", RuleGroupName: "g" });

    const paginated = new URL(callAt(calls, 0).url);
    expect(paginated.searchParams.get("NextToken")).toBe("t1");
    expect(paginated.searchParams.get("MaxResults")).toBe("10");
    expect(paginated.hash).toBe("#X-Amz-Target=NetworkFirewall_20201112.ListRuleGroups");

    const plain = new URL(callAt(calls, 1).url);
    expect(plain.search).toBe("");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject).toEqual({
      NextToken: "t1",
      RuleGroupName: "g",
    });
  });

  test("a non-scalar pagination field is dropped from the query", async () => {
    const { fetch, calls } = mockFetch();
    await new NetworkFirewallClient({ fetch }).listFirewalls({ MaxResults: { nested: 1 } });

    expect(new URL(callAt(calls, 0).url).search).toBe("");

    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(DEFAULT_BASE_URL);
  });

  test("per-request headers reach the wire and are validated", async () => {
    const { fetch, calls } = mockFetch();
    const client = new NetworkFirewallClient({ fetch });

    await client.describeFirewall({ FirewallName: "edge" }, { headers: { "X-Extra": "1" } });
    expect(callAt(calls, 0).headers.get("X-Extra")).toBe("1");

    await expect(
      client.describeFirewall({ FirewallName: "edge" }, { headers: { "X-Bad": "a\r\nb" } })
    ).rejects.toThrow(/unsafe value for header/);
  });

  test("an empty string in a header value is still a valid header", async () => {
    const { fetch, calls } = mockFetch();
    await new NetworkFirewallClient({ fetch }).describeFirewall(
      { FirewallName: "edge" },
      { headers: { "X-Empty": "" } }
    );

    expect(callAt(calls, 0).headers.get("X-Empty")).toBe("");
  });
});

describe("error surface", () => {
  test("a non-retryable failure keeps the status and the redacted body", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ __type: "ResourceNotFoundException", message: "gone" }), {
          status: 400,
        })
    );

    const caught = await new NetworkFirewallClient({ fetch })
      .describeFirewall({ FirewallName: "edge" })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(NetworkFirewallApiError);
    const apiError = caught as NetworkFirewallApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.name).toBe("NetworkFirewallApiError");
    expect(apiError.message).toBe("HTTP 400 for DescribeFirewall");
    expect((apiError.body as JsonObject).__type).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("gone");
  });

  test("a plain-text error body is summarised as redacted text", async () => {
    const { fetch } = mockFetch(() => new Response("denied", { status: 403 }));

    const caught = await new NetworkFirewallClient({ fetch })
      .deleteFirewall({ FirewallName: "edge" })
      .catch((error: unknown) => error);

    expect((caught as NetworkFirewallApiError).body).toBe("denied");
  });

  test("an unknown error type in the body is kept as-is", async () => {
    const { fetch } = mockFetch(
      () => new Response(JSON.stringify({ extra: "field" }), { status: 400 })
    );

    const caught = await new NetworkFirewallClient({ fetch })
      .deleteFirewall({ FirewallName: "edge" })
      .catch((error: unknown) => error);

    expect((caught as NetworkFirewallApiError).body).toEqual({});
  });
});

describe("input bounds", () => {
  test("a body of unsupported type is refused before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new NetworkFirewallClient({ fetch });

    await expect(
      client.tagResource({ ResourceArn: "arn:aws:x", Tags: [() => undefined] })
    ).rejects.toThrow(/payload value of type function/);
    expect(calls).toHaveLength(0);
  });

  test("a control character in a payload key is refused", async () => {
    const { fetch, calls } = mockFetch();

    await expect(
      new NetworkFirewallClient({ fetch }).tagResource({ "bad\u0000key": "v" })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });

  test("an empty payload is accepted", async () => {
    const { fetch, calls } = mockFetch();
    await new NetworkFirewallClient({ fetch }).untagResource({});

    expect(callAt(calls, 0).body).toBe("{}");
  });
});

describe("MCP surface", () => {
  test("every tool maps to exactly one operation id", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
  });

  test("tool descriptions are the humanised operation ids", () => {
    expect(findTool("CreateTLSInspectionConfiguration")?.description).toBe(
      "Create TLSInspection Configuration"
    );
  });

  test("listTools returns the same order as MCP_TOOLS", () => {
    expect(listTools().map((entry) => entry.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("a schema accepts a minimal valid input and rejects an unknown extra type", () => {
    const schema = findTool("ListRuleGroups")?.inputSchema;
    expect(schema?.safeParse({}).success).toBe(true);
    expect(schema?.safeParse({ Scope: "EVERYTHING" }).success).toBe(false);
    expect(schema?.safeParse({ MaxResults: 0 }).success).toBe(false);
  });

  test("callTool surfaces a validation error without echoing the value", async () => {
    const message = await callTool("CreateFirewall", { FirewallName: "bad name!" })
      .catch((error: unknown) => (error instanceof Error ? error.message : ""));

    expect(message).toContain("Invalid input");
    expect(message).not.toContain("bad name!");
  });
});

import { describe, expect, test } from "bun:test";
import {
  CONTENT_TYPE,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  WafApiError,
  WafClient,
  endpointFor,
  targetFor,
  wirePath,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

function mockFetch(
  responder: (call: RecordedCall) => Response | Promise<Response>
): { fetchImpl: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (init?.signal?.aborted === true) {
      throw abortError();
    }
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetchImpl: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SDK endpoint manifest", () => {
  test("lists each operation exactly once as a POST to its X-Amz-Target path", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(
      SDK_ENDPOINTS.length
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=AWSWAF_20150824.${endpoint.operationId}`);
    }
  });

  test("derives wire path and X-Amz-Target header from an endpoint", () => {
    const endpoint = endpointFor("GetChangeToken");
    expect(wirePath(endpoint)).toBe("/");
    expect(targetFor(endpoint)).toBe("AWSWAF_20150824.GetChangeToken");
  });
});

describe("WafClient transport", () => {
  test("posts the JSON body with the AWS JSON content type and target header", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ ChangeToken: "abcd-1234" }));
    const client = new WafClient({ fetch: fetchImpl });
    const result = await client.call("GetChangeToken", {});

    expect(result).toEqual({ ChangeToken: "abcd-1234" });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/`);
    expect(call?.headers.get("X-Amz-Target")).toBe("AWSWAF_20150824.GetChangeToken");
    expect(call?.headers.get("Content-Type")).toBe(CONTENT_TYPE);
    expect(call?.body).toBe("{}");
  });

  test("serializes operation input into the request body", async () => {
    const { fetchImpl, calls } = mockFetch(() =>
      jsonResponse({ IPSet: { IPSetId: "ip-1", IPSetDescriptors: [] } })
    );
    const client = new WafClient({ fetch: fetchImpl });
    const result = await client.call("GetIPSet", { IPSetId: "ip-1" });

    expect(result.IPSet?.IPSetId).toBe("ip-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ IPSetId: "ip-1" });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSWAF_20150824.GetIPSet");
  });

  test("retries a 429 response honoring Retry-After then succeeds", async () => {
    let attempt = 0;
    const { fetchImpl, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return jsonResponse({ ChangeToken: "second-try" });
    });
    const client = new WafClient({ fetch: fetchImpl, maxRetries: 2 });
    const result = await client.call("GetChangeToken", {});

    expect(result).toEqual({ ChangeToken: "second-try" });
    expect(calls).toHaveLength(2);
  });

  test("throws WafApiError with status and body on a non-retryable failure", async () => {
    const { fetchImpl } = mockFetch(() =>
      jsonResponse({ __type: "WAFInternalErrorException", message: "boom" }, 500)
    );
    const client = new WafClient({ fetch: fetchImpl, maxRetries: 0 });

    const error = await client.call("GetChangeToken", {}).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(WafApiError);
    expect((error as WafApiError).status).toBe(500);
    expect((error as WafApiError).body).toEqual({
      __type: "WAFInternalErrorException",
      message: "boom",
    });
  });

  test("aborts immediately when the provided signal is already aborted", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ ChangeToken: "never" }));
    const controller = new AbortController();
    controller.abort();
    const client = new WafClient({ fetch: fetchImpl, maxRetries: 0, signal: controller.signal });

    const error = await client.call("GetChangeToken", {}).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(0);
  });

  test("refuses to send requests to a foreign origin", () => {
    const client = new WafClient();
    expect(() =>
      client.buildUrl({ method: "POST", path: "//evil.example.com/x", operationId: "evil" })
    ).toThrow("foreign origin");
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetchImpl } = mockFetch(() => jsonResponse({}));
    const client = new WafClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client
      .invoke("GetChangeToken", {}, { headers: { "X-Test": "a\r\nInjected: b" } })
      .catch((err: unknown) => err);
    expect((error as Error).message).toBe("Invalid CRLF sequence in header value");
  });
});

describe("MCP tool surface", () => {
  test("registers one tool per endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(listTools().map((tool) => tool.name)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)
    );
  });

  test("rejects input that violates the strict Zod schema", () => {
    const tool = findTool("GetIPSet");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ IPSetId: "ip-1" }).success).toBe(true);
  });

  test("handler executes the SDK call through the injected client", async () => {
    const { fetchImpl, calls } = mockFetch(() =>
      jsonResponse({ WebACL: { WebACLId: "acl-1", DefaultAction: { Type: "ALLOW" }, Rules: [] } })
    );
    const client = new WafClient({ fetch: fetchImpl });
    const output = await callTool("GetWebACL", { WebACLId: "acl-1" }, client);

    expect((output as { WebACL?: { WebACLId: string } }).WebACL?.WebACLId).toBe("acl-1");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSWAF_20150824.GetWebACL");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ WebACLId: "acl-1" });
  });

  test("update tool forwards the update array untouched", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ ChangeToken: "next" }));
    const client = new WafClient({ fetch: fetchImpl });
    const input = {
      IPSetId: "ip-1",
      ChangeToken: "tok",
      Updates: [{ Action: "INSERT", IPSetDescriptor: { Type: "IPV4", Value: "10.0.0.0/8" } }],
    };
    await callTool("UpdateIPSet", input, client);

    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSWAF_20150824.UpdateIPSet");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
  });

  test("unknown tool names are rejected", async () => {
    const error = await callTool("NoSuchOperation", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: NoSuchOperation");
  });
});

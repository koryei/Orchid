import { describe, expect, test } from "bun:test";
import recordedError from "../debug-out.json";
import { OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";
const params = { subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("table-driven SDK surface", () => {
  test("every table row is reachable as a client method", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const methodName = endpoint.operationId
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
        .toLowerCase()
        .split("_")
        .map((part, index) => (index === 0 ? part : `${part.charAt(0).toUpperCase()}${part.slice(1)}`))
        .join("");
      expect(typeof (client as unknown as Record<string, unknown>)[methodName]).toBe("function");
    }
  });

  test("calling an unknown operation name is rejected", () => {
    const client = new OrchidClient();
    expect(() => client.call("nope" as never)).toThrow("Unknown operation");
  });

  test("a recorded error payload is surfaced verbatim on ApiError", async () => {
    const fetchImpl: FetchLike = async () => json(recordedError, 400);
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.topicsGet(params).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    if (error instanceof Error) {
      expect(error.message).toContain("HTTP 400");
      expect((error as { body?: unknown }).body).toEqual(recordedError);
    }
  });

  test("the MCP server reports the recorded error with its status", async () => {
    const fetchImpl: FetchLike = async () => json(recordedError, 400);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("topics_get", params);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("query parameters are dropped when empty", async () => {
    let seen = "";
    const fetchImpl: FetchLike = async (input) => {
      seen = String(input);
      return json({});
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.topicsListByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG, filter: "", top: 0 });
    const url = new URL(seen);
    expect(url.searchParams.get("$filter")).toBeNull();
    expect(url.searchParams.get("$top")).toBe("0");
  });
});

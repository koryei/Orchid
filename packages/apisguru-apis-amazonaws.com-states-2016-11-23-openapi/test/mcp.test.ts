import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { SDK_ENDPOINTS, StepFunctionsClient, createClient } from "../src/index";
import type { FetchLike } from "../src/client";

const STATE_MACHINE_ARN = "arn:aws:states:us-east-1:123456789012:stateMachine:order-flow";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall) => Response): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl: FetchLike = async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.0" },
  });
}

describe("mcp server", () => {
  test("package entry re-exports the SDK surface", () => {
    expect(createClient()).toBeInstanceOf(StepFunctionsClient);
    expect(SDK_ENDPOINTS.length).toBe(34);
    expect(typeof z.object).toBe("function");
  });

  test("every tool carries a strict Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
    }
  });

  test("findTool returns the tool for a known operation only", () => {
    expect(findTool("StartExecution")?.name).toBe("StartExecution");
    expect(findTool("DoesNotExist")).toBeUndefined();
  });

  test("listTools mirrors MCP_TOOLS one to one", () => {
    const listed = listTools();
    expect(listed.map((entry) => entry.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("callTool dispatches to the SDK client with the validated input", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ stateMachineArn: STATE_MACHINE_ARN, name: "order-flow" })
    );
    const client = new StepFunctionsClient({ fetch });

    const result = await callTool(
      "DescribeStateMachine",
      { stateMachineArn: STATE_MACHINE_ARN },
      client
    );

    expect((result as { name?: string }).name).toBe("order-flow");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://states.us-east-1.amazonaws.com/#X-Amz-Target=AWSStepFunctions.DescribeStateMachine"
    );
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSStepFunctions.DescribeStateMachine");
  });
});

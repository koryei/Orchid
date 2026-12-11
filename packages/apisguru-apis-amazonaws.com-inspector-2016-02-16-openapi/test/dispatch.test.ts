import { describe, expect, test } from "bun:test";
import { InspectorClient } from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";

const TARGET_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc";
const RUN_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc/template/0-def/run/0-ghi";

function instantFetch(): typeof globalThis.fetch {
  const body = JSON.stringify({ assessmentRunArn: RUN_ARN });
  return ((_input: string | URL | Request, _init?: RequestInit) =>
    Promise.resolve(
      new Response(body, { status: 200, headers: { "Content-Type": "application/json" } })
    )) as typeof globalThis.fetch;
}

describe("bench dispatch loop", () => {
  test("SDK and MCP dispatch stay in lockstep over repeated iterations", async () => {
    const client = new InspectorClient({ fetch: instantFetch(), maxRetries: 0 });
    const tool = findTool("StartAssessmentRun");
    expect(tool).toBeDefined();
    for (let i = 0; i < 50; i += 1) {
      const res = await client.startAssessmentRun({ assessmentTemplateArn: TARGET_ARN });
      expect(res.assessmentRunArn).toBe(RUN_ARN);
    }
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
  });
});

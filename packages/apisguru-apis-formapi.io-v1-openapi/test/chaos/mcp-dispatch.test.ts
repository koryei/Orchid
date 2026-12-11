import { describe, expect, test } from "bun:test";
import { DocspringClient, SDK_ENDPOINTS, type FetchLike } from "../../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../../src/mcp";

function countingFetch(): { fetch: FetchLike; calls: () => number } {
  let count = 0;
  const fetchImpl: FetchLike = async () => {
    count += 1;
    return new Response(JSON.stringify({ status: "success" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls: () => count };
}

/** A representative valid input per MCP tool, keyed by tool name. */
const SAMPLE_INPUTS: Record<string, Record<string, unknown>> = {
  test_authentication: {},
  list_combined_submissions: { page: 1, per_page: 10 },
  combine_submissions: { submission_ids: ["sub_1"] },
  expire_combined_submission: { combined_submission_id: "com_1" },
  get_combined_submission: { combined_submission_id: "com_1" },
  combine_pdfs: { source_pdfs: [{ type: "url", url: "https://example.test/a.pdf" }] },
  create_custom_file_from_upload: { cache_id: "cache_1" },
  get_data_request: { data_request_id: "drq_1" },
  update_data_request: { data_request_id: "drq_1", data_request: { email: "a@b.test" } },
  create_data_request_token: { data_request_id: "drq_1" },
  list_folders: { parent_folder_id: "fld_1" },
  create_folder: { folder: { name: "F" } },
  delete_folder: { folder_id: "fld_1" },
  move_folder: { folder_id: "fld_1", parent_folder_id: "fld_2" },
  rename_folder: { folder_id: "fld_1", name: "Renamed" },
  list_submissions: { limit: 5 },
  batch_generate_pdfs: { batch: { template_id: "tpl_1" } },
  get_submission_batch: { submission_batch_id: "sbb_1", include_submissions: true },
  expire_submission: { submission_id: "sub_1" },
  get_submission: { submission_id: "sub_1", include_data: true },
  list_templates: { query: "T", per_page: 5 },
  create_pdf_template: { "template[name]": "T", "template[document]": "cache_1" },
  get_template: { template_id: "tpl_1" },
  update_template: { template_id: "tpl_1", template: { name: "T" } },
  add_fields_to_template: { template_id: "tpl_1", fields: [{ name: "a" }] },
  copy_template: { template_id: "tpl_1", parent_folder_id: "fld_1" },
  move_template: { template_id: "tpl_1", parent_folder_id: "fld_1" },
  get_template_schema: { template_id: "tpl_1" },
  list_template_submissions: { template_id: "tpl_1", limit: 2 },
  generate_pdf: { template_id: "tpl_1", data: { first_name: "John" } },
  batch_generate_pdf_v1: { template_id: "tpl_1", submissions: [{ data: { a: 1 } }] },
  get_full_template: { template_id: "tpl_1" },
  create_pdf_template_from_upload: { template: { name: "T" } },
  create_html_template: { template: { name: "T", template_type: "html" } },
  get_presign_url: {},
};

describe("MCP dispatch coverage", () => {
  test("every tool has a sample input and dispatches a real SDK call", async () => {
    const counter = countingFetch();
    const tools = createMcpTools(new DocspringClient({ fetch: counter.fetch }));
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of tools) {
      const sample = SAMPLE_INPUTS[tool.name];
      expect(sample).toBeDefined();
      const parsed = tool.inputSchema.safeParse(sample);
      expect(parsed.success).toBe(true);
      const before = counter.calls();
      const result = await tool.handler(sample);
      expect(result.isError).toBeUndefined();
      expect(counter.calls()).toBe(before + 1);
    }
  });

  test("every tool rejects an unknown extra key", () => {
    for (const tool of MCP_TOOLS) {
      const sample = SAMPLE_INPUTS[tool.name] ?? {};
      expect(tool.inputSchema.safeParse({ ...sample, nope: 1 }).success).toBe(false);
    }
  });

  test("every tool rejects a prototype-polluting input without a network call", async () => {
    const counter = countingFetch();
    const server = createMcpServer(new DocspringClient({ fetch: counter.fetch }));
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    for (const tool of MCP_TOOLS) {
      const sample = SAMPLE_INPUTS[tool.name] ?? {};
      const result = await server.callTool(tool.name, { ...sample, ...polluted });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Unsafe object key");
    }
    expect(counter.calls()).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

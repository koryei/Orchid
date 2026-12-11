export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | string[] | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface APIErrorInfo {
  status: number;
  message: string;
  body: unknown;
}

export interface ClientConfig {
  baseUrl?: string;
  accessToken?: string | (() => string | Promise<string>);
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  retries?: number;
  retryDelayMs?: number;
}

export type RequestArgs = [
  params?: Record<string, string | number>,
  query?: RequestOptions["query"],
  body?: unknown
];

export type MCPContent = { type: "text"; text: string };

export interface MCPResult {
  content: MCPContent[];
  isError?: boolean;
  structuredContent?: unknown;
}

export interface MCPTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: import("zod").ZodType<Record<string, unknown>>;
  handler: (args: unknown) => Promise<MCPResult>;
}

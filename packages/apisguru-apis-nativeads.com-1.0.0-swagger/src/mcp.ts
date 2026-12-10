import { z } from "zod";
import { NativeAdsClient } from "./client.js";
import type {
  AuthResponse,
  ClientOptions,
  ReportsDailyResponse,
  ReportsWebsiteResponse,
  ReportsWidgetResponse,
} from "./client.js";

export const LoginInput = z
  .object({
    username: z.string().min(1).describe("Native Ads Publisher username"),
    password: z.string().min(1).describe("Native Ads Publisher password"),
  })
  .strict();

export const ReportInput = z
  .object({
    token: z.string().min(1).describe("Native Ads Publisher API authentication token"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("start date in format YYYY-MM-DD"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("end date in format YYYY-MM-DD"),
    limit: z.number().int().min(1).describe("maximum number of results per page"),
    page: z.number().int().min(1).describe("page number"),
  })
  .strict();

export type LoginInput = z.infer<typeof LoginInput>;
export type ReportInput = z.infer<typeof ReportInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createLoginTool(options: ClientOptions = {}): McpTool<LoginInput, AuthResponse> {
  return {
    name: "login",
    description: "Authenticate a Native Ads Publisher account and return an API token.",
    method: "POST",
    path: "/auth/default/login",
    operationId: "postAuthDefaultLogin",
    inputSchema: LoginInput,
    handler: async (input: LoginInput): Promise<AuthResponse> => {
      const parsed = LoginInput.parse(input);
      return new NativeAdsClient(options).login(parsed);
    },
  };
}

export function createDailyReportTool(options: ClientOptions = {}): McpTool<ReportInput, ReportsDailyResponse> {
  return {
    name: "get_daily_report",
    description: "Return publisher statistics split by date for a given period.",
    method: "GET",
    path: "/publisher/reports/daily",
    operationId: "getPublisherReportsDaily",
    inputSchema: ReportInput,
    handler: async (input: ReportInput): Promise<ReportsDailyResponse> => {
      const parsed = ReportInput.parse(input);
      return new NativeAdsClient(options).getDailyReport(parsed);
    },
  };
}

export function createWebsiteReportTool(options: ClientOptions = {}): McpTool<ReportInput, ReportsWebsiteResponse> {
  return {
    name: "get_website_report",
    description: "Return publisher statistics split by website for a given period.",
    method: "GET",
    path: "/publisher/reports/website",
    operationId: "getPublisherReportsWebsite",
    inputSchema: ReportInput,
    handler: async (input: ReportInput): Promise<ReportsWebsiteResponse> => {
      const parsed = ReportInput.parse(input);
      return new NativeAdsClient(options).getWebsiteReport(parsed);
    },
  };
}

export function createWidgetReportTool(options: ClientOptions = {}): McpTool<ReportInput, ReportsWidgetResponse> {
  return {
    name: "get_widget_report",
    description: "Return publisher statistics split by widget for a given period.",
    method: "GET",
    path: "/publisher/reports/widget",
    operationId: "getPublisherReportsWidget",
    inputSchema: ReportInput,
    handler: async (input: ReportInput): Promise<ReportsWidgetResponse> => {
      const parsed = ReportInput.parse(input);
      return new NativeAdsClient(options).getWidgetReport(parsed);
    },
  };
}

export type NativeAdsTool =
  | McpTool<LoginInput, AuthResponse>
  | McpTool<ReportInput, ReportsDailyResponse>
  | McpTool<ReportInput, ReportsWebsiteResponse>
  | McpTool<ReportInput, ReportsWidgetResponse>;

export function createMcpTools(options: ClientOptions = {}): NativeAdsTool[] {
  return [
    createLoginTool(options),
    createDailyReportTool(options),
    createWebsiteReportTool(options),
    createWidgetReportTool(options),
  ];
}

export const MCP_TOOLS: NativeAdsTool[] = createMcpTools();

export function findTool(name: string): NativeAdsTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

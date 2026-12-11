import { z } from "zod";
import { ApiError, NaviPlanClient, type ClientOptions } from "./client";
import { assertSafePayload, redactSecrets } from "./guards";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the NaviPlan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Declarative description of one OpenAPI operation. */
interface OpDef {
  readonly op: string;
  readonly m: "GET" | "POST";
  readonly p: string;
  readonly q?: readonly string[];
  readonly qo?: readonly string[];
  readonly b?: boolean;
  readonly s: string;
}

const SERVER_NAME = "apisguru-apis-naviplancentral.com-plan-v1-swagger";
const SERVER_VERSION = "0.0.1";

const QUERY_DOC: Record<string, string> = {
  planId: "Id of the Plan to retrieve or update data for (e.g. 1001-11-3).",
  clientId:
    "Id of the client user for the plan. Required if current session user is an advisor. Ignored for client user sessions.",
  householdId: "The Id of the specific household to retrieve.",
};

const OPS: readonly OpDef[] = [
  { op: "Advisors_Get", m: "GET", p: "/api/Advisors", s: "Retrieve all advisors in the plan." },
  {
    op: "Advisors_GetByHouseholdidClientid",
    m: "GET",
    p: "/api/Advisors/{householdId}/{clientId}",
    s: "Retrieve all advisors for a client of a household.",
  },
  { op: "Advisors_GetById", m: "GET", p: "/api/Advisors/{id}", s: "Retrieve a single advisor by guid." },
  { op: "Assumptions_GetByPlanid", m: "GET", p: "/api/Assumptions", q: ["planId"], s: "Retrieve plan assumptions." },
  {
    op: "BusinessEntities_GetByPlanid",
    m: "GET",
    p: "/api/BusinessEntities",
    q: ["planId"],
    s: "Retrieve business entities.",
  },
  {
    op: "BusinessEntities_GetByIdPlanid",
    m: "GET",
    p: "/api/BusinessEntities/{id}",
    q: ["planId"],
    s: "Retrieve a business entity.",
  },
  {
    op: "Calculations_GetByPlanid",
    m: "GET",
    p: "/api/Calculations/MonteCarlo",
    q: ["planId"],
    s: "Retrieve Monte Carlo results from the standalone calculation service.",
  },
  {
    op: "DefinedBenefitPensions_GetByPlanid",
    m: "GET",
    p: "/api/DefinedBenefitPensions",
    q: ["planId"],
    s: "Retrieve defined benefit pensions.",
  },
  {
    op: "DefinedBenefitPensions_GetByIdPlanid",
    m: "GET",
    p: "/api/DefinedBenefitPensions/{id}",
    q: ["planId"],
    s: "Retrieve a defined benefit pension.",
  },
  { op: "Eula_Accept", m: "POST", p: "/api/Eula/Accept", s: "Accept the end user licence agreement." },
  { op: "Family_GetByPlanid", m: "GET", p: "/api/Family", q: ["planId"], s: "Retrieve family members." },
  {
    op: "GoalAdjustments_GetEducationByIdClientidPlanid",
    m: "GET",
    p: "/api/GoalAdjustments/Education/{id}/Adjustments",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve an education goal with the adjustments made to it.",
  },
  {
    op: "GoalAdjustments_PostEducationByIdGoaladjustmentsPlanid",
    m: "POST",
    p: "/api/GoalAdjustments/Education/{id}/Calculations",
    q: ["planId"],
    b: true,
    s: "Calculate adjusted education goal values and return coverage projections.",
  },
  {
    op: "GoalAdjustments_GetGoalSuccessRatesByClientidPlanid",
    m: "GET",
    p: "/api/GoalAdjustments/GoalSuccessRates",
    q: ["planId"],
    qo: ["clientId"],
    s: "List goals with their relevant success rates.",
  },
  {
    op: "GoalAdjustments_GetMajorPurchaseByIdClientidPlanid",
    m: "GET",
    p: "/api/GoalAdjustments/MajorPurchase/{id}/Adjustments",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve a major purchase goal with the adjustments made to it.",
  },
  {
    op: "GoalAdjustments_PostMajorPurchaseByIdGoaladjustmentsPlanid",
    m: "POST",
    p: "/api/GoalAdjustments/MajorPurchase/{id}/Calculations",
    q: ["planId"],
    b: true,
    s: "Calculate adjusted major purchase goal values and return coverage projections.",
  },
  {
    op: "GoalAdjustments_GetGoalAdjustmentRestrictionsByClientidPlanid",
    m: "GET",
    p: "/api/GoalAdjustments/Restrictions",
    q: ["planId"],
    qo: ["clientId"],
    s: "List goal adjustment restrictions for all goals.",
  },
  {
    op: "GoalAdjustments_GetRetirementByClientidPlanid",
    m: "GET",
    p: "/api/GoalAdjustments/Retirement/Adjustments",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve retirement goal adjustments for a client.",
  },
  {
    op: "GoalAdjustments_PostRetirementByGoaladjustmentsPlanid",
    m: "POST",
    p: "/api/GoalAdjustments/Retirement/Calculations",
    q: ["planId"],
    b: true,
    s: "Calculate adjusted retirement goal values and return coverage projections.",
  },
  {
    op: "GoalAdjustments_GetWhatAreMyOptionsByIdClientidPlanid",
    m: "GET",
    p: "/api/GoalAdjustments/{id}/WhatAreMyOptions",
    q: ["planId"],
    qo: ["clientId"],
    s: "Return what-are-my-options values for a goal.",
  },
  { op: "Goals_GetByPlanid", m: "GET", p: "/api/Goals", q: ["planId"], s: "Retrieve every goal in the plan." },
  { op: "Goals_GetByIdPlanid", m: "GET", p: "/api/Goals/{id}", q: ["planId"], s: "Retrieve a single goal." },
  {
    op: "HoldingCompanies_GetByPlanid",
    m: "GET",
    p: "/api/HoldingCompanies",
    q: ["planId"],
    s: "Retrieve holding companies.",
  },
  {
    op: "HoldingCompanies_GetByIdPlanid",
    m: "GET",
    p: "/api/HoldingCompanies/{id}",
    q: ["planId"],
    s: "Retrieve a holding company.",
  },
  {
    op: "Households_GetByHouseholdid",
    m: "GET",
    p: "/api/Households",
    qo: ["householdId"],
    s: "Retrieve all households the user may access, or one household by id.",
  },
  { op: "Liabilities_GetByPlanid", m: "GET", p: "/api/Liabilities", q: ["planId"], s: "Retrieve liabilities." },
  {
    op: "Liabilities_GetByIdPlanid",
    m: "GET",
    p: "/api/Liabilities/{id}",
    q: ["planId"],
    s: "Retrieve a liability.",
  },
  {
    op: "LifestyleAssets_GetByPlanid",
    m: "GET",
    p: "/api/LifestyleAssets",
    q: ["planId"],
    s: "Retrieve lifestyle assets.",
  },
  {
    op: "LifestyleAssets_GetByIdPlanid",
    m: "GET",
    p: "/api/LifestyleAssets/{id}",
    q: ["planId"],
    s: "Retrieve a lifestyle asset.",
  },
  {
    op: "LivePlan_GetGoalsByClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/Goals",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve all goals from the live plan.",
  },
  {
    op: "LivePlan_GetGoalFundingListByClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/Goals/Funding",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve funding accounts for the goals in the live plan.",
  },
  {
    op: "LivePlan_GetWhatAreMyOptionsByIdClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/Goals/{id}/WhatAreMyOptions",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve what-are-my-options values for a live plan goal.",
  },
  {
    op: "LivePlan_GetAccountsByClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/NetWorth/Accounts",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve net worth accounts from the live plan.",
  },
  {
    op: "LivePlan_GetLiabilitiesByClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/NetWorth/Liabilities",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve net worth liabilities from the live plan.",
  },
  {
    op: "LivePlan_GetLifestyleAssetsByClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/NetWorth/LifestyleAssets",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve lifestyle assets from the live plan.",
  },
  {
    op: "LivePlan_GetRealEstateAssetsByClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/NetWorth/RealEstate",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve real estate assets from the live plan.",
  },
  {
    op: "LivePlan_GetProjectedNetWorthByClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/Projections/NetWorth",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve net worth projections from the live plan.",
  },
  {
    op: "LivePlan_GetProjectedNeedsVsAbilitiesByIdClientidPlanid",
    m: "GET",
    p: "/api/LivePlan/Projections/{id}/NeedsVsAbilities",
    q: ["planId"],
    qo: ["clientId"],
    s: "Retrieve needs versus abilities projections for a live plan goal.",
  },
  { op: "NetWorth_GetByPlanid", m: "GET", p: "/api/NetWorth", q: ["planId"], s: "Retrieve net worth." },
  {
    op: "Password_HasUserSetPassword",
    m: "POST",
    p: "/api/Password/HasUserSetPassword",
    s: "Determine whether the current user has set their own password.",
  },
  {
    op: "Password_PasswordRequirements",
    m: "GET",
    p: "/api/Password/PasswordRequirements",
    s: "Get the password complexity requirements.",
  },
  {
    op: "Password_ResetByModel",
    m: "POST",
    p: "/api/Password/Reset",
    b: true,
    s: "Reset the password of the supplied user name.",
  },
  {
    op: "Password_SetByModel",
    m: "POST",
    p: "/api/Password/Set",
    b: true,
    s: "Set the password of the currently logged in user.",
  },
  { op: "PlanInformation_GetByPlanid", m: "GET", p: "/api/PlanInformation", q: ["planId"], s: "Retrieve plan information." },
  { op: "PlanStatuses_GetByPlanid", m: "GET", p: "/api/PlanStatuses", q: ["planId"], s: "Retrieve plan data statuses." },
  {
    op: "PortfolioAccounts_GetByPlanid",
    m: "GET",
    p: "/api/PortfolioAccounts",
    q: ["planId"],
    s: "Retrieve portfolio accounts.",
  },
  {
    op: "PortfolioAccounts_GetByIdPlanid",
    m: "GET",
    p: "/api/PortfolioAccounts/{id}",
    q: ["planId"],
    s: "Retrieve a portfolio account.",
  },
  {
    op: "ProjectedAnnualSummary_GetByPlanid",
    m: "GET",
    p: "/api/ProjectedAnnualSummary",
    q: ["planId"],
    s: "Retrieve projected annual summaries.",
  },
  {
    op: "ProjectedAnnualSummary_GetByIdPlanid",
    m: "GET",
    p: "/api/ProjectedAnnualSummary/{id}",
    q: ["planId"],
    s: "Retrieve one projected annual summary by index.",
  },
  {
    op: "ProjectedCashFlow_GetByPlanid",
    m: "GET",
    p: "/api/ProjectedCashFlow",
    q: ["planId"],
    s: "Retrieve projected cash flow.",
  },
  {
    op: "ProjectedCashFlow_GetByIdPlanid",
    m: "GET",
    p: "/api/ProjectedCashFlow/{id}",
    q: ["planId"],
    s: "Retrieve one projected cash flow year by index.",
  },
  {
    op: "ProjectedGoals_GetAssetsFundingGoalsByPlanid",
    m: "GET",
    p: "/api/ProjectedGoals/AssetsFundingGoals",
    q: ["planId"],
    s: "Retrieve the assets funding each goal over the plan years.",
  },
  {
    op: "ProjectedGoals_GetNeedsVsAbilitiesByPlanid",
    m: "GET",
    p: "/api/ProjectedGoals/NeedsVsAbilities",
    q: ["planId"],
    s: "Retrieve needs versus abilities data for all goals.",
  },
  {
    op: "ProjectedNetWorth_GetByPlanid",
    m: "GET",
    p: "/api/ProjectedNetWorth",
    q: ["planId"],
    s: "Retrieve projected net worth.",
  },
  {
    op: "ProjectedNetWorth_GetByIdPlanid",
    m: "GET",
    p: "/api/ProjectedNetWorth/{id}",
    q: ["planId"],
    s: "Retrieve one projected net worth year by index.",
  },
  {
    op: "RestrictedStocks_GetByPlanid",
    m: "GET",
    p: "/api/RestrictedStocks",
    q: ["planId"],
    s: "Retrieve restricted stocks.",
  },
  {
    op: "RestrictedStocks_GetByIdPlanid",
    m: "GET",
    p: "/api/RestrictedStocks/{id}",
    q: ["planId"],
    s: "Retrieve a restricted stock.",
  },
  {
    op: "ServiceInformation_Statistics",
    m: "GET",
    p: "/api/ServiceInformation/Statistics",
    s: "Check the status of the service and read its version statistics.",
  },
  { op: "StockOptions_GetByPlanid", m: "GET", p: "/api/StockOptions", q: ["planId"], s: "Retrieve stock options." },
  {
    op: "StockOptions_GetByIdPlanid",
    m: "GET",
    p: "/api/StockOptions/{id}",
    q: ["planId"],
    s: "Retrieve a stock option.",
  },
  { op: "Auth_LoginByModel", m: "POST", p: "/api/auth/Login", b: true, s: "Start a session with the user store." },
  { op: "Auth_PasswordRequirements", m: "GET", p: "/api/auth/LoginConfiguration", s: "Get the login rules." },
  { op: "Auth_Logout", m: "POST", p: "/api/auth/Logout", s: "End the current session." },
  { op: "Auth_ResumeSession", m: "POST", p: "/api/auth/ResumeSession", s: "Validate and extend the duration of a session." },
];

const PATH_PARAM_RE = /\{([^}]+)\}/g;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;
const MAX_PARAM_LENGTH = 2048;

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function isBoundedText(value: string): boolean {
  return value.length > 0 && value.length <= MAX_PARAM_LENGTH && !CONTROL_RE.test(value);
}

const pathValue = z
  .union([z.string().max(MAX_PARAM_LENGTH), z.number().int()])
  .refine((value) => (typeof value === "number" ? Number.isFinite(value) : isBoundedText(value)), {
    message: "path values must be finite numbers or bounded text without control characters",
  });
const queryValue = z
  .union([z.string().max(MAX_PARAM_LENGTH), z.number(), z.boolean()])
  .refine((value) => (typeof value === "string" ? !CONTROL_RE.test(value) : true), {
    message: "query values must not contain control characters",
  });

const bodySchema = z.record(z.unknown()).superRefine((value, ctx) => {
  try {
    assertSafePayload(value);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "unsafe payload",
    });
  }
});

function buildSchema(def: OpDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  const params = pathParamNames(def.p);
  if (params.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of params) {
      pathShape[name] = pathValue.describe(`Path parameter "${name}" of ${def.m} ${def.p}.`);
    }
    shape.path = z.object(pathShape).strict();
  }
  const required = def.q ?? [];
  const optional = def.qo ?? [];
  if (required.length > 0 || optional.length > 0) {
    const queryShape: Record<string, z.ZodTypeAny> = {};
    for (const name of required) {
      queryShape[name] = queryValue.describe(QUERY_DOC[name] ?? `Query parameter "${name}".`);
    }
    for (const name of optional) {
      queryShape[name] = queryValue.optional().describe(QUERY_DOC[name] ?? `Query parameter "${name}".`);
    }
    shape.query = z.object(queryShape).strict();
  }
  if (def.b) {
    shape.body = bodySchema.describe("JSON request body for this operation.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data === undefined) {
    text = "OK";
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool from its declarative OpenAPI description. */
function buildTool(client: NaviPlanClient, def: OpDef): McpTool {
  const schema = buildSchema(def);
  return {
    name: snakeCase(def.op),
    description: `${def.s} (${def.m} ${def.p})`,
    method: def.m,
    path: def.p,
    operationId: def.op,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
        return errorResult(new Error(issues));
      }
      const value = parsed.data as {
        path?: Record<string, string | number>;
        query?: Record<string, string | number | boolean>;
        body?: Record<string, unknown>;
      };
      try {
        const data = await client.call(def.m, def.p, {
          path: value.path,
          query: value.query,
          body: value.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NaviPlanClient): readonly McpTool[] {
  return OPS.map((def) => buildTool(client, def));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NaviPlanClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NaviPlanClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NaviPlanClient());

export type { ClientOptions };

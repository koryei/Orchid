import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Growth Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-i-cue.solutions-v1-openapi";
const SERVER_VERSION = "0.0.1";

// ---------------------------------------------------------------------------
// Reusable Zod fragments mirroring the OpenAPI component schemas
// ---------------------------------------------------------------------------

const errorType = z.enum([
  "MeanAbsolutePercentageError",
  "MeanSquaredError",
  "MeanAbsoluteError",
  "MedianAbsoluteDeviation",
  "None",
]);

const methodName = z.enum([
  "AutoBestPick",
  "BoxJenkins",
  "Croston",
  "DoubleExponentialSmoothing",
  "HoltWinters",
  "SingleExponentialSmoothing",
  "iCUE1",
  "SimpleMovingAverage",
]);

const planningLevelData = z
  .object({
    historyValues: z.array(z.number()).optional(),
    timeSeriesId: z.string().optional(),
  })
  .strict();

const planningLevelInfo = z
  .object({
    discardData: z.boolean(),
    errorType,
    holdOutPeriod: z.number().int(),
    noFcst: z.number().int(),
    outlierDetection: z.boolean(),
    periodicity: z.number().int(),
  })
  .strict();

const planningLevelRequest = z
  .object({
    data: z.array(planningLevelData).optional(),
    method: z.string().min(1),
    override: z.boolean().optional(),
    params: planningLevelInfo.optional(),
    planningLevelId: z.string().min(1),
    startDate: z.string().min(1),
  })
  .strict();

const aiPlanningLevelRequest = z
  .object({
    data: z.array(planningLevelData).optional(),
    method: z.enum(["icueMLP", "icueMLO", "icueMLN"]),
    params: planningLevelInfo.optional(),
    planningLevelId: z.string().min(1),
    startDate: z.string().min(1),
  })
  .strict();

const portfolioRequest = z
  .object({
    data: z.array(planningLevelData).optional(),
    planningLevelId: z.string().min(1),
    startDate: z.string().min(1),
  })
  .strict();

const outliersRequest = portfolioRequest;

const hyperparameterModel = z
  .object({
    abcClassificationThresholdA: z.number().optional(),
    abcClassificationThresholdB: z.number().optional(),
    abcClassificationThresholdC: z.number().optional(),
    discardData: z.boolean().optional(),
    errorType: errorType.optional(),
    holdOutPeriod: z.number().int().optional(),
    noFcst: z.number().int().optional(),
    outlierDetection: z.boolean().optional(),
    periodicity: z.number().int().optional(),
    xyzClassificationThresholdX: z.number().optional(),
    xyzClassificationThresholdY: z.number().optional(),
    xyzClassificationThresholdZ: z.number().optional(),
  })
  .strict();

const newEntityRequest = z
  .object({
    address: z.string().optional(),
    email: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const toggleRequest = z
  .object({
    id: z.number().int().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const newModelRequest = z
  .object({
    key: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const newTokenRequest = z
  .object({
    entityToken: z.string().uuid().optional(),
    expirationDate: z.string().datetime().optional(),
    userToken: z.string().uuid().optional(),
  })
  .strict();

const newUserRequest = z
  .object({
    email: z.string().optional(),
    entityToken: z.string().uuid().optional(),
    firstname: z.string().optional(),
    lastname: z.string().optional(),
    phone: z.string().optional(),
  })
  .strict();

const toggleUserRequest = z
  .object({
    entityId: z.number().int().optional(),
    id: z.number().int().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const planningLevelReRunRequest = z
  .object({
    method: z.string().min(1),
    params: planningLevelInfo.optional(),
    planningLevelId: z.number().int(),
  })
  .strict();

const lifecycleManyToOneRequest = z
  .object({
    data: z.array(planningLevelData).optional(),
    planningLevelId: z.string().min(1),
    ratios: z.array(z.number()).optional(),
  })
  .strict();

const lifecycleOneToOneRequest = z
  .object({
    data: planningLevelData.optional(),
    planningLevelId: z.string().min(1),
    ratio: z.number().optional(),
  })
  .strict();

const forecastPerformanceData = z
  .object({
    forecastValues: z.array(z.number()).optional(),
    historyValues: z.array(z.number()).optional(),
    timeSeriesId: z.string().optional(),
  })
  .strict();

const forecastPerformanceRequest = z
  .object({
    costOfError: z.number().optional(),
    data: z.array(forecastPerformanceData).optional(),
    method: z.string().min(1),
    params: planningLevelInfo.optional(),
    planningLevelId: z.string().min(1),
    rewindTimeFrame: z.number().int(),
    startDate: z.string().min(1),
  })
  .strict();

const tokenOverride = { token: z.string().min(1).optional() };

const emptyInput = z.object({ token: tokenOverride.token }).strict();

function withBody<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape & typeof tokenOverride> {
  return z.object({ ...shape, ...tokenOverride }).strict();
}

// ---------------------------------------------------------------------------
// Result helpers
// ---------------------------------------------------------------------------

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "OK" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

// ---------------------------------------------------------------------------
// Tool catalogue
// ---------------------------------------------------------------------------

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    // Administration
    {
      name: "get_organizations",
      description: "Get all organizations from GET /administration/entity.",
      method: "GET",
      path: "/administration/entity",
      operationId: "get_administration_entity",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.getOrganizations({ token: p.token })),
    },
    {
      name: "create_organization",
      description: "Create an organization and return its UUID from POST /administration/entity.",
      method: "POST",
      path: "/administration/entity",
      operationId: "post_administration_entity",
      inputSchema: withBody({ body: newEntityRequest }),
      handler: (input) =>
        run(withBody({ body: newEntityRequest }), input, (p) => client.createOrganization(p.body, { token: p.token })),
    },
    {
      name: "pause_organization",
      description: "Pause an organization via PUT /administration/entity.",
      method: "PUT",
      path: "/administration/entity",
      operationId: "put_administration_entity",
      inputSchema: withBody({ body: toggleRequest }),
      handler: (input) =>
        run(withBody({ body: toggleRequest }), input, (p) => client.pauseOrganization(p.body, { token: p.token })),
    },
    {
      name: "delete_organization",
      description: "Delete an organization by id via DELETE /administration/entity/{id}.",
      method: "DELETE",
      path: "/administration/entity/{id}",
      operationId: "delete_administration_entity_id",
      inputSchema: withBody({ id: z.number().int() }),
      handler: (input) =>
        run(withBody({ id: z.number().int() }), input, (p) => client.deleteOrganization(p.id, { token: p.token })),
    },
    {
      name: "transform_file_to_json",
      description: "Transform an uploaded data file into JSON forecast format.",
      method: "POST",
      path: "/administration/file-to-json",
      operationId: "post_administration_file_to_json",
      inputSchema: withBody({
        file: z.instanceof(Blob),
        periodicity: z.number().int(),
      }),
      handler: (input) =>
        run(
          withBody({ file: z.instanceof(Blob), periodicity: z.number().int() }),
          input,
          (p) => client.transformFileToJson({ file: p.file, periodicity: p.periodicity }, { token: p.token })
        ),
    },
    {
      name: "get_common_models",
      description: "Get all models common to every organization.",
      method: "GET",
      path: "/administration/model",
      operationId: "get_administration_model",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.getCommonModels({ token: p.token })),
    },
    {
      name: "register_model",
      description: "Register a new forecasting model for all organizations.",
      method: "POST",
      path: "/administration/model",
      operationId: "post_administration_model",
      inputSchema: withBody({ body: newModelRequest }),
      handler: (input) =>
        run(withBody({ body: newModelRequest }), input, (p) => client.registerModel(p.body, { token: p.token })),
    },
    {
      name: "get_organization_models",
      description: "Get the forecasting models registered for one organization.",
      method: "GET",
      path: "/administration/model/{entityId}",
      operationId: "get_administration_model_entityId",
      inputSchema: withBody({ entityId: z.number().int() }),
      handler: (input) =>
        run(withBody({ entityId: z.number().int() }), input, (p) =>
          client.getOrganizationModels(p.entityId, { token: p.token })
        ),
    },
    {
      name: "register_organization_model",
      description: "Register a forecasting model for a single organization.",
      method: "POST",
      path: "/administration/model/{entityId}",
      operationId: "post_administration_model_entityId",
      inputSchema: withBody({ entityId: z.number().int(), body: newModelRequest }),
      handler: (input) =>
        run(withBody({ entityId: z.number().int(), body: newModelRequest }), input, (p) =>
          client.registerOrganizationModel(p.entityId, p.body, { token: p.token })
        ),
    },
    {
      name: "lock_planning_level",
      description: "Lock a planning level against modification.",
      method: "POST",
      path: "/administration/planning-level/lock",
      operationId: "post_administration_planning_level_lock",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.lockPlanningLevel({ token: p.token })),
    },
    {
      name: "delete_planning_level",
      description: "Delete a planning level of an organization.",
      method: "DELETE",
      path: "/administration/planning-level/{entityId}/{id}",
      operationId: "delete_administration_planning_level_entityId_id",
      inputSchema: withBody({ entityId: z.number().int(), id: z.number().int() }),
      handler: (input) =>
        run(withBody({ entityId: z.number().int(), id: z.number().int() }), input, (p) =>
          client.deletePlanningLevel(p.entityId, p.id, { token: p.token })
        ),
    },
    {
      name: "issue_token",
      description: "Issue a token for an entity/user pair.",
      method: "POST",
      path: "/administration/token",
      operationId: "post_administration_token",
      inputSchema: withBody({ body: newTokenRequest }),
      handler: (input) =>
        run(withBody({ body: newTokenRequest }), input, (p) => client.issueToken(p.body, { token: p.token })),
    },
    {
      name: "create_user",
      description: "Create a new user for an entity/organization.",
      method: "POST",
      path: "/administration/user",
      operationId: "post_administration_user",
      inputSchema: withBody({ body: newUserRequest }),
      handler: (input) =>
        run(withBody({ body: newUserRequest }), input, (p) => client.createUser(p.body, { token: p.token })),
    },
    {
      name: "update_user",
      description: "Update the authenticated user.",
      method: "PUT",
      path: "/administration/user",
      operationId: "put_administration_user",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.updateUser({ token: p.token })),
    },
    {
      name: "lock_user",
      description: "Lock a user so iCUE API endpoints can no longer be used.",
      method: "PUT",
      path: "/administration/user/lock",
      operationId: "put_administration_user_lock",
      inputSchema: withBody({ body: toggleUserRequest }),
      handler: (input) =>
        run(withBody({ body: toggleUserRequest }), input, (p) => client.lockUser(p.body, { token: p.token })),
    },
    {
      name: "get_users",
      description: "Get all users of an organization.",
      method: "GET",
      path: "/administration/user/{entityId}",
      operationId: "get_administration_user_entityId",
      inputSchema: withBody({ entityId: z.number().int() }),
      handler: (input) =>
        run(withBody({ entityId: z.number().int() }), input, (p) => client.getUsers(p.entityId, { token: p.token })),
    },
    {
      name: "delete_user",
      description: "Delete a user of an organization.",
      method: "DELETE",
      path: "/administration/user/{entityId}/{id}",
      operationId: "delete_administration_user_entityId_id",
      inputSchema: withBody({ entityId: z.number().int(), id: z.number().int() }),
      handler: (input) =>
        run(withBody({ entityId: z.number().int(), id: z.number().int() }), input, (p) =>
          client.deleteUser(p.entityId, p.id, { token: p.token })
        ),
    },

    // Forecast & optimization
    {
      name: "forecast",
      description: "Calculate a forecast and return only the forecast values for maximum speed.",
      method: "POST",
      path: "/forecast",
      operationId: "post_forecast",
      inputSchema: withBody({ body: planningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: planningLevelRequest }), input, (p) => client.forecast(p.body, { token: p.token })),
    },
    {
      name: "forecast_ai",
      description: "Forecast utilizing advanced machine learning models; returns a job id.",
      method: "POST",
      path: "/forecast/AI",
      operationId: "post_forecast_AI",
      inputSchema: withBody({ body: aiPlanningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: aiPlanningLevelRequest }), input, (p) => client.forecastAi(p.body, { token: p.token })),
    },
    {
      name: "forecast_ai_history_and_forecast",
      description: "History and forecast utilizing advanced machine learning models; returns a job id.",
      method: "POST",
      path: "/forecast/AI/history-and-forecast",
      operationId: "post_forecast_AI_history_and_forecast",
      inputSchema: withBody({ body: aiPlanningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: aiPlanningLevelRequest }), input, (p) =>
          client.forecastAiHistoryAndForecast(p.body, { token: p.token })
        ),
    },
    {
      name: "forecast_from_file",
      description: "Forecast from an uploaded Excel or CSV file.",
      method: "POST",
      path: "/forecast/file-to-forecast",
      operationId: "post_forecast_file_to_forecast",
      inputSchema: withBody({
        file: z.instanceof(Blob),
        method: methodName,
        discardData: z.boolean().optional(),
        errorType: errorType.optional(),
        holdOutPeriod: z.number().int().optional(),
        noFcst: z.number().int().optional(),
        outlierDetection: z.boolean().optional(),
        periodicity: z.number().int().optional(),
      }),
      handler: (input) => {
        const schema = withBody({
          file: z.instanceof(Blob),
          method: methodName,
          discardData: z.boolean().optional(),
          errorType: errorType.optional(),
          holdOutPeriod: z.number().int().optional(),
          noFcst: z.number().int().optional(),
          outlierDetection: z.boolean().optional(),
          periodicity: z.number().int().optional(),
        });
        return run(schema, input, (p) =>
          client.forecastFromFile(
            {
              file: p.file,
              method: p.method,
              discardData: p.discardData,
              errorType: p.errorType,
              holdOutPeriod: p.holdOutPeriod,
              noFcst: p.noFcst,
              outlierDetection: p.outlierDetection,
              periodicity: p.periodicity,
            },
            { token: p.token }
          )
        );
      },
    },
    {
      name: "forecast_bottom_up",
      description: "Calculate forecasts per time series and sum them up to the top level.",
      method: "POST",
      path: "/forecast/forecast-bottom-up",
      operationId: "post_forecast_forecast_bottom_up",
      inputSchema: withBody({ body: planningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: planningLevelRequest }), input, (p) => client.forecastBottomUp(p.body, { token: p.token })),
    },
    {
      name: "forecast_top_down",
      description: "Distribute a top-level forecast to lower levels using their ratios.",
      method: "POST",
      path: "/forecast/forecast-top-down",
      operationId: "post_forecast_forecast_top_down",
      inputSchema: withBody({ body: planningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: planningLevelRequest }), input, (p) => client.forecastTopDown(p.body, { token: p.token })),
    },
    {
      name: "forecast_full_detail",
      description: "Full forecast result details including error, trend, seasonality and outliers.",
      method: "POST",
      path: "/forecast/full-detail",
      operationId: "post_forecast_full_detail",
      inputSchema: withBody({ body: planningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: planningLevelRequest }), input, (p) =>
          client.forecastFullDetail(p.body, { token: p.token })
        ),
    },
    {
      name: "forecast_history_and_forecast",
      description: "History and forecast per time series for fast visualization.",
      method: "POST",
      path: "/forecast/history-and-forecast",
      operationId: "post_forecast_history_and_forecast",
      inputSchema: withBody({ body: planningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: planningLevelRequest }), input, (p) =>
          client.forecastHistoryAndForecast(p.body, { token: p.token })
        ),
    },
    {
      name: "forecast_optimal_parameter",
      description: "Get the optimal parameter set per method for a planning level.",
      method: "POST",
      path: "/forecast/optimal-parameter",
      operationId: "post_forecast_optimal_parameter",
      inputSchema: withBody({ body: planningLevelRequest }),
      handler: (input) =>
        run(withBody({ body: planningLevelRequest }), input, (p) =>
          client.forecastOptimalParameter(p.body, { token: p.token })
        ),
    },
    {
      name: "forecast_rerun",
      description: "Rerun a previously uploaded planning level.",
      method: "POST",
      path: "/forecast/rerun",
      operationId: "post_forecast_rerun",
      inputSchema: withBody({ body: planningLevelReRunRequest }),
      handler: (input) =>
        run(withBody({ body: planningLevelReRunRequest }), input, (p) => client.forecastRerun(p.body, { token: p.token })),
    },
    {
      name: "get_forecast_result",
      description: "Get the result of a forecast job.",
      method: "GET",
      path: "/forecast/result/{jobId}",
      operationId: "get_forecast_result_jobId",
      inputSchema: withBody({ jobId: z.number().int() }),
      handler: (input) =>
        run(withBody({ jobId: z.number().int() }), input, (p) => client.getForecastResult(p.jobId, { token: p.token })),
    },
    {
      name: "get_forecast_status",
      description: "Get the status of a forecast job.",
      method: "GET",
      path: "/forecast/status/{jobId}",
      operationId: "get_forecast_status_jobId",
      inputSchema: withBody({ jobId: z.number().int() }),
      handler: (input) =>
        run(withBody({ jobId: z.number().int() }), input, (p) => client.getForecastStatus(p.jobId, { token: p.token })),
    },
    {
      name: "get_outliers",
      description: "Identify outliers per time series for cleansing prior to forecasting.",
      method: "POST",
      path: "/outlier",
      operationId: "post_outlier",
      inputSchema: withBody({ body: outliersRequest }),
      handler: (input) =>
        run(withBody({ body: outliersRequest }), input, (p) => client.getOutliers(p.body, { token: p.token })),
    },

    // Hyperparameters
    {
      name: "get_hyperparameters",
      description: "Get the entity-wide global hyperparameters.",
      method: "GET",
      path: "/hyperparameter",
      operationId: "get_hyperparameter",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.getHyperparameters({ token: p.token })),
    },
    {
      name: "set_hyperparameters",
      description: "Set the entity-wide global hyperparameters.",
      method: "POST",
      path: "/hyperparameter",
      operationId: "post_hyperparameter",
      inputSchema: withBody({ body: hyperparameterModel }),
      handler: (input) =>
        run(withBody({ body: hyperparameterModel }), input, (p) => client.setHyperparameters(p.body, { token: p.token })),
    },

    // Inventory
    {
      name: "calculate_amazon_ipi",
      description: "Calculate the Amazon Inventory Performance Index (IPI).",
      method: "POST",
      path: "/inventory/amazon-ipi",
      operationId: "post_inventory_amazon_ipi",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateAmazonIpi({ token: p.token })),
    },
    {
      name: "calculate_carrying_cost",
      description: "Calculate inventory carrying cost.",
      method: "POST",
      path: "/inventory/caryying-cost",
      operationId: "post_inventory_caryying_cost",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateCarryingCost({ token: p.token })),
    },
    {
      name: "calculate_eoq",
      description: "Calculate the economic order quantity.",
      method: "POST",
      path: "/inventory/eoq",
      operationId: "post_inventory_eoq",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateEoq({ token: p.token })),
    },
    {
      name: "calculate_fill_rate",
      description: "Calculate the fill rate.",
      method: "POST",
      path: "/inventory/fill-rate",
      operationId: "post_inventory_fill_rate",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateFillRate({ token: p.token })),
    },
    {
      name: "calculate_financial_impact_forecast_accuracy",
      description: "Calculate the financial impact of forecast accuracy.",
      method: "POST",
      path: "/inventory/financial-imapct-forecast-accuracy",
      operationId: "post_inventory_financial_imapct_forecast_accuracy",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, (p) => client.calculateFinancialImpactForecastAccuracy({ token: p.token })),
    },
    {
      name: "calculate_inventory_turnover",
      description: "Calculate inventory turnover.",
      method: "POST",
      path: "/inventory/inventory-turnover",
      operationId: "post_inventory_inventory_turnover",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateInventoryTurnover({ token: p.token })),
    },
    {
      name: "calculate_lead_time_demand",
      description: "Calculate the lead time demand.",
      method: "POST",
      path: "/inventory/ltd",
      operationId: "post_inventory_ltd",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateLeadTimeDemand({ token: p.token })),
    },
    {
      name: "calculate_minimum_order_quantity",
      description: "Calculate the minimum order quantity.",
      method: "POST",
      path: "/inventory/moq",
      operationId: "post_inventory_moq",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateMinimumOrderQuantity({ token: p.token })),
    },
    {
      name: "calculate_optimal_service_level",
      description: "Calculate the optimal service level.",
      method: "POST",
      path: "/inventory/optimal-service-level",
      operationId: "post_inventory_optimal_service_level",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateOptimalServiceLevel({ token: p.token })),
    },
    {
      name: "calculate_reorder_point",
      description: "Calculate the re-order point.",
      method: "POST",
      path: "/inventory/reorder-point",
      operationId: "post_inventory_reorder_point",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateReorderPoint({ token: p.token })),
    },
    {
      name: "calculate_safety_stock",
      description: "Calculate safety stock.",
      method: "POST",
      path: "/inventory/safety-stock",
      operationId: "post_inventory_safety_stock",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateSafetyStock({ token: p.token })),
    },
    {
      name: "calculate_service_level",
      description: "Calculate the service level.",
      method: "POST",
      path: "/inventory/service-level",
      operationId: "post_inventory_service_level",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateServiceLevel({ token: p.token })),
    },
    {
      name: "calculate_inventory_turns",
      description: "Calculate inventory turns.",
      method: "POST",
      path: "/inventory/turns",
      operationId: "post_inventory_turns",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateInventoryTurns({ token: p.token })),
    },

    // Lifecycle
    {
      name: "lifecycle_many_to_one",
      description: "Map many old products onto one new product to create artificial history.",
      method: "POST",
      path: "/lifecycle/many-to-one",
      operationId: "post_lifecycle_many_to_one",
      inputSchema: withBody({ body: lifecycleManyToOneRequest }),
      handler: (input) =>
        run(withBody({ body: lifecycleManyToOneRequest }), input, (p) =>
          client.lifecycleManyToOne(p.body, { token: p.token })
        ),
    },
    {
      name: "lifecycle_one_to_one",
      description: "Map one old product onto one new product to create artificial history.",
      method: "POST",
      path: "/lifecycle/one-to-one",
      operationId: "post_lifecycle_one_to_one",
      inputSchema: withBody({ body: lifecycleOneToOneRequest }),
      handler: (input) =>
        run(withBody({ body: lifecycleOneToOneRequest }), input, (p) =>
          client.lifecycleOneToOne(p.body, { token: p.token })
        ),
    },

    // Portfolio
    {
      name: "analyze_portfolio",
      description: "Run the ABCxyz portfolio analysis per time series and planning level.",
      method: "POST",
      path: "/portfolio",
      operationId: "post_portfolio",
      inputSchema: withBody({ body: portfolioRequest }),
      handler: (input) =>
        run(withBody({ body: portfolioRequest }), input, (p) => client.analyzePortfolio(p.body, { token: p.token })),
    },
    {
      name: "analyze_portfolio_abc",
      description: "Run the ABC (pareto) portfolio analysis.",
      method: "POST",
      path: "/portfolio/abc",
      operationId: "post_portfolio_abc",
      inputSchema: withBody({ body: portfolioRequest }),
      handler: (input) =>
        run(withBody({ body: portfolioRequest }), input, (p) => client.analyzePortfolioAbc(p.body, { token: p.token })),
    },
    {
      name: "portfolio_from_file",
      description: "Run the ABCxyz portfolio analysis from an uploaded file.",
      method: "POST",
      path: "/portfolio/file-to-portfolio",
      operationId: "post_portfolio_file_to_portfolio",
      inputSchema: withBody({ file: z.instanceof(Blob) }),
      handler: (input) =>
        run(withBody({ file: z.instanceof(Blob) }), input, (p) =>
          client.portfolioFromFile({ file: p.file }, { token: p.token })
        ),
    },
    {
      name: "analyze_forecast_performance_rewind",
      description: "Rewind a planning level to compare internal versus iCUE forecast performance.",
      method: "POST",
      path: "/portfolio/forecast-performance-rewind",
      operationId: "post_portfolio_forecast_performance_rewind",
      inputSchema: withBody({ body: forecastPerformanceRequest }),
      handler: (input) =>
        run(withBody({ body: forecastPerformanceRequest }), input, (p) =>
          client.analyzeForecastPerformanceRewind(p.body, { token: p.token })
        ),
    },
    {
      name: "analyze_portfolio_xyz",
      description: "Run the XYZ (coefficient of variation) portfolio analysis.",
      method: "POST",
      path: "/portfolio/xyz",
      operationId: "post_portfolio_xyz",
      inputSchema: withBody({ body: portfolioRequest }),
      handler: (input) =>
        run(withBody({ body: portfolioRequest }), input, (p) => client.analyzePortfolioXyz(p.body, { token: p.token })),
    },

    // Pricing
    {
      name: "calculate_bundle_pricing",
      description: "Calculate bundle pricing.",
      method: "POST",
      path: "/pricing/bundle-pricing",
      operationId: "post_pricing_bundle_pricing",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateBundlePricing({ token: p.token })),
    },
    {
      name: "calculate_competitive_pricing",
      description: "Calculate competitive pricing.",
      method: "POST",
      path: "/pricing/competitive-pricing",
      operationId: "post_pricing_competitive_pricing",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateCompetitivePricing({ token: p.token })),
    },
    {
      name: "calculate_cost_plus_pricing",
      description: "Calculate cost-plus pricing.",
      method: "POST",
      path: "/pricing/cost-plus-pricing",
      operationId: "post_pricing_cost_plus_pricing",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateCostPlusPricing({ token: p.token })),
    },
    {
      name: "calculate_decoy_pricing",
      description: "Calculate decoy pricing.",
      method: "POST",
      path: "/pricing/decoy-pricing",
      operationId: "post_pricing_decoy_pricing",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateDecoyPricing({ token: p.token })),
    },
    {
      name: "calculate_odd_pricing",
      description: "Calculate odd pricing.",
      method: "POST",
      path: "/pricing/odd-pricing",
      operationId: "post_pricing_odd_pricing",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculateOddPricing({ token: p.token })),
    },
    {
      name: "calculate_penetration_pricing",
      description: "Calculate penetration pricing.",
      method: "POST",
      path: "/pricing/penetration-pricing",
      operationId: "post_pricing_penetration_pricing",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculatePenetrationPricing({ token: p.token })),
    },
    {
      name: "calculate_price_elasticity_of_demand",
      description: "Calculate the price elasticity of demand.",
      method: "POST",
      path: "/pricing/price-elasticity-of-demand",
      operationId: "post_pricing_price_elasticity_of_demand",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.calculatePriceElasticityOfDemand({ token: p.token })),
    },

    // Reporting
    {
      name: "get_sku_rationalization_report",
      description: "SKU rationalization report for a planning level.",
      method: "GET",
      path: "/report/performance/sku-rationalization/{planningLevelId}",
      operationId: "get_report_performance_sku_rationalization_planningLevelId",
      inputSchema: withBody({ planningLevelId: z.number().int() }),
      handler: (input) =>
        run(withBody({ planningLevelId: z.number().int() }), input, (p) =>
          client.getSkuRationalizationReport(p.planningLevelId, { token: p.token })
        ),
    },
    {
      name: "get_performance_report",
      description: "Month over month performance for a planning level.",
      method: "GET",
      path: "/report/performance/{planningLevelId}",
      operationId: "get_report_performance_planningLevelId",
      inputSchema: withBody({ planningLevelId: z.string().min(1) }),
      handler: (input) =>
        run(withBody({ planningLevelId: z.string().min(1) }), input, (p) =>
          client.getPerformanceReport(p.planningLevelId, { token: p.token })
        ),
    },
    {
      name: "get_organization_planning_levels",
      description: "List the planning levels of the organization.",
      method: "GET",
      path: "/report/planning-level/organization",
      operationId: "get_report_planning_level_organization",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.getOrganizationPlanningLevels({ token: p.token })),
    },
    {
      name: "get_user_planning_levels",
      description: "List the planning levels of the user.",
      method: "GET",
      path: "/report/planning-level/user",
      operationId: "get_report_planning_level_user",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.getUserPlanningLevels({ token: p.token })),
    },
    {
      name: "get_user_usage_statistics",
      description: "Usage statistics per user.",
      method: "GET",
      path: "/report/user",
      operationId: "get_report_user",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (p) => client.getUserUsageStatistics({ token: p.token })),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };

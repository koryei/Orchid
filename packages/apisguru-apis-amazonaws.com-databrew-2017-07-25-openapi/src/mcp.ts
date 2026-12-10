/**
 * Semantic MCP server for the AWS Glue DataBrew API (2017-07-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Request bodies validate the documented required fields and forward any
 * additional AWS parameters unchanged.
 */
import { z } from "zod";
import { DataBrewClient, type JsonObject } from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DataBrewClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DataBrewClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: DataBrewClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: DataBrewClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DataBrewClient {
  if (sharedClient === null) {
    sharedClient = new DataBrewClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: DataBrewClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.run(parsed, active, { client: active });
    },
  };
}

const resourceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of the DataBrew resource, at most 255 characters.");
const jobNameSchema = z
  .string()
  .min(1)
  .max(240)
  .describe("Name of the DataBrew job, at most 240 characters.");
const runIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Unique identifier of a job run.");
const recipeVersionSchema = z
  .string()
  .min(1)
  .max(16)
  .describe("Recipe version: a numeric X.Y value or LATEST_WORKING.");
const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name (ARN) of a DataBrew resource.");
const roleArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("ARN of the IAM role assumed when DataBrew runs the job.");
const tagMapSchema = z
  .record(z.string().max(256))
  .refine((tags) => {
    const count = Object.keys(tags).length;
    return count >= 1 && count <= 200;
  }, "Tags must contain between 1 and 200 entries.")
  .describe("Map of tag key to tag value.");

const s3LocationSchema = z
  .object({
    Bucket: z.string().min(3).max(63).describe("Amazon S3 bucket name."),
    Key: z.string().min(1).max(1280).optional().describe("Object key inside the bucket."),
    BucketOwner: z
      .string()
      .regex(/^[0-9]{12}$/)
      .optional()
      .describe("12-digit account ID of the bucket owner."),
  })
  .passthrough()
  .describe("Amazon S3 location (bucket, key and optional bucket owner).");

const filterExpressionSchema = z
  .object({
    Expression: z
      .string()
      .min(4)
      .max(1024)
      .describe('Condition expression, e.g. "(starts_with :prefix1 or ends_with :suffix1)".'),
    ValuesMap: z
      .record(z.string().max(1024))
      .describe("Map of substitution variable names to their values."),
  })
  .describe("Parameter conditions used to select files in a dataset path.");

const filesLimitSchema = z
  .object({
    MaxFiles: z.number().int().min(1).describe("Number of Amazon S3 files to select."),
    OrderedBy: z.enum(["LAST_MODIFIED_DATE"]).optional().describe("Sorting criteria for files."),
    Order: z.enum(["DESCENDING", "ASCENDING"]).optional().describe("Sort direction for files."),
  })
  .describe("Limit on the number of Amazon S3 files selected for a dataset.");

const datasetParameterSchema = z
  .object({
    Name: z.string().min(1).max(255).describe("Parameter name used in the S3 path."),
    Type: z.enum(["Datetime", "Number", "String"]).describe("Parameter type."),
    DatetimeOptions: z
      .object({
        Format: z.string().min(2).max(100).describe("Datetime format of the parameter."),
        TimezoneOffset: z.string().min(1).max(6).optional().describe("Timezone offset."),
        LocaleCode: z.string().min(2).max(100).optional().describe("Locale code."),
      })
      .optional()
      .describe("Extra options for datetime parameters."),
    CreateColumn: z.boolean().optional().describe("Whether to add the value as a new column."),
    Filter: filterExpressionSchema.optional(),
  })
  .describe("Definition of a parameter used in the Amazon S3 path of a dataset.");

const pathOptionsSchema = z
  .object({
    LastModifiedDateCondition: filterExpressionSchema.optional(),
    FilesLimit: filesLimitSchema.optional(),
    Parameters: z.record(datasetParameterSchema).optional(),
  })
  .passthrough()
  .describe("Options that define how DataBrew selects files for a dataset path.");

const formatOptionsSchema = z
  .object({
    Json: z
      .object({ MultiLine: z.boolean().optional().describe("Whether JSON is multi-line.") })
      .passthrough()
      .optional(),
    Excel: z
      .object({
        SheetNames: z.array(z.string().min(1).max(31)).min(1).max(1).optional(),
        SheetIndexes: z.array(z.number().int().min(0).max(200)).min(1).max(1).optional(),
        HeaderRow: z.boolean().optional(),
      })
      .passthrough()
      .optional(),
    Csv: z
      .object({
        Delimiter: z.string().min(1).max(1).optional(),
        HeaderRow: z.boolean().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Structure options for CSV, Excel or JSON input.");

const datasetInputSchema = z
  .object({
    S3InputDefinition: s3LocationSchema.optional(),
    DataCatalogInputDefinition: z
      .object({
        CatalogId: z.string().min(1).max(255).optional(),
        DatabaseName: z.string().min(1).max(255),
        TableName: z.string().min(1).max(255),
        TempDirectory: s3LocationSchema.optional(),
      })
      .passthrough()
      .optional(),
    DatabaseInputDefinition: z
      .object({
        GlueConnectionName: z.string().min(1).max(255),
        DatabaseTableName: z.string().min(1).max(255).optional(),
        TempDirectory: s3LocationSchema.optional(),
        QueryString: z.string().min(1).max(10000).optional(),
      })
      .passthrough()
      .optional(),
    Metadata: z
      .object({ SourceArn: arnSchema.optional() })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("How DataBrew finds the data: Amazon S3, Glue Data Catalog or a database.");

const sampleSchema = z
  .object({
    Size: z.number().int().min(1).max(5000).optional().describe("Number of rows in the sample."),
    Type: z
      .enum(["FIRST_N", "LAST_N", "RANDOM"])
      .optional()
      .describe("How DataBrew obtains rows from the dataset."),
  })
  .passthrough()
  .describe("Sample size and sampling type for interactive analysis.");

const jobSampleSchema = z
  .object({
    Mode: z.enum(["FULL_DATASET", "CUSTOM_ROWS"]).optional(),
    Size: z.number().int().optional().describe("Rows sampled when Mode is CUSTOM_ROWS."),
  })
  .passthrough()
  .describe("Sample configuration for profile jobs.");

const recipeStepSchema = z
  .object({
    Action: z
      .object({
        Operation: z.string().min(1).max(128).describe("DataBrew transformation name."),
        Parameters: z.record(z.string().min(1).max(32768)).optional(),
      })
      .passthrough()
      .describe("Transformation to apply."),
    ConditionExpressions: z
      .array(
        z.object({
          Condition: z.string().min(1).max(128),
          Value: z.string().max(1024).optional(),
          TargetColumn: z.string().min(1).max(1024),
        })
      )
      .optional()
      .describe("Conditions that must all hold for the step to run."),
  })
  .passthrough()
  .describe("One step of a recipe: an action plus optional conditions.");

const columnSelectorListSchema = z
  .array(
    z.object({
      Regex: z.string().min(1).max(255).optional(),
      Name: z.string().min(1).max(255).optional(),
    })
  )
  .min(1);

const statisticConfigurationSchema = z
  .object({
    IncludedStatistics: z.array(z.string().min(1).max(128)).min(1).optional(),
    Overrides: z
      .array(
        z.object({
          Statistic: z.string().min(1).max(128),
          Parameters: z.record(z.string().min(1).max(32768)),
        })
      )
      .min(1)
      .optional(),
  })
  .passthrough()
  .describe("Evaluations to run and parameter overrides for a profile job.");

const profileConfigurationSchema = z
  .object({
    DatasetStatisticsConfiguration: statisticConfigurationSchema.optional(),
    ProfileColumns: columnSelectorListSchema.optional(),
    ColumnStatisticsConfigurations: z
      .array(
        z.object({
          Selectors: columnSelectorListSchema.optional(),
          Statistics: statisticConfigurationSchema,
        })
      )
      .min(1)
      .optional(),
    EntityDetectorConfiguration: z
      .object({
        EntityTypes: z.array(z.string().min(1).max(128)).min(1),
        AllowedStatistics: z
          .array(z.object({ Statistics: z.array(z.string().min(1).max(128)).min(1) }))
          .min(1)
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Column selection and evaluation overrides for a profile job.");

const validationConfigurationSchema = z.object({
  RulesetArn: arnSchema,
  ValidationMode: z.enum(["CHECK_ALL"]).optional(),
});

const validationConfigurationListSchema = z
  .array(validationConfigurationSchema)
  .min(1)
  .describe("Rulesets and validation mode applied to a profile job.");

const outputListSchema = z
  .array(
    z
      .object({
        CompressionFormat: z
          .enum(["GZIP", "LZ4", "SNAPPY", "BZIP2", "DEFLATE", "LZO", "BROTLI", "ZSTD", "ZLIB"])
          .optional(),
        Format: z
          .enum(["CSV", "JSON", "PARQUET", "GLUEPARQUET", "AVRO", "ORC", "XML", "TABLEAUHYPER"])
          .optional(),
        PartitionColumns: z.array(z.string().min(1).max(255)).max(200).optional(),
        Location: s3LocationSchema,
        Overwrite: z.boolean().optional(),
        FormatOptions: z
          .object({ Csv: z.object({ Delimiter: z.string().min(1).max(1).optional() }).passthrough().optional() })
          .passthrough()
          .optional(),
        MaxOutputFiles: z.number().int().min(1).max(999).optional(),
      })
      .passthrough()
  )
  .min(1)
  .describe("Output artifacts written by a recipe job.");

const dataCatalogOutputListSchema = z
  .array(
    z
      .object({
        CatalogId: z.string().min(1).max(255).optional(),
        DatabaseName: z.string().min(1).max(255),
        TableName: z.string().min(1).max(255),
        S3Options: z.object({ Location: s3LocationSchema }).passthrough().optional(),
        DatabaseOptions: z
          .object({ TempDirectory: s3LocationSchema.optional(), TableName: z.string().min(1).max(255) })
          .passthrough()
          .optional(),
        Overwrite: z.boolean().optional(),
      })
      .passthrough()
  )
  .min(1)
  .describe("Glue Data Catalog outputs written by a recipe job.");

const databaseOutputListSchema = z
  .array(
    z
      .object({
        GlueConnectionName: z.string().min(1).max(255),
        DatabaseOptions: z
          .object({ TempDirectory: s3LocationSchema.optional(), TableName: z.string().min(1).max(255) })
          .passthrough(),
        DatabaseOutputMode: z.enum(["NEW_TABLE"]).optional(),
      })
      .passthrough()
  )
  .min(1)
  .describe("JDBC database outputs written by a recipe job.");

const recipeReferenceSchema = z.object({
  Name: z.string().min(1).max(255),
  RecipeVersion: recipeVersionSchema.optional(),
});

const jobNameListSchema = z
  .array(jobNameSchema)
  .max(50)
  .describe("Names of the jobs run by the schedule.");

const ruleSchema = z
  .object({
    Name: z.string().min(1).max(128).describe("Name of the rule."),
    Disabled: z.boolean().optional().describe("Whether the rule is skipped during validation."),
    CheckExpression: z.string().min(4).max(1024).describe("Expression validated against the data."),
    SubstitutionMap: z.record(z.string().max(1024)).optional(),
    Threshold: z
      .object({
        Value: z.number().min(0),
        Type: z.enum(["GREATER_THAN_OR_EQUAL", "LESS_THAN_OR_EQUAL", "GREATER_THAN", "LESS_THAN"]).optional(),
        Unit: z.enum(["COUNT", "PERCENTAGE"]).optional(),
      })
      .optional(),
    ColumnSelectors: columnSelectorListSchema.optional(),
  })
  .passthrough()
  .describe("One data quality requirement validated by a ruleset.");

const ruleListSchema = z.array(ruleSchema).min(1).describe("Rules defined by the ruleset.");

const listQueryFields = {
  maxResults: z.number().int().min(1).max(100).optional().describe("Maximum results to return."),
  nextToken: z
    .string()
    .min(1)
    .max(2000)
    .optional()
    .describe("Token returned by a previous call to continue pagination."),
  MaxResults: z.string().optional().describe("Pagination limit (AWS query alias)."),
  NextToken: z.string().optional().describe("Pagination token (AWS query alias)."),
};

const viewFrameSchema = z
  .object({
    StartColumnIndex: z.number().int().min(0),
    ColumnRange: z.number().int().min(0).max(20).optional(),
    HiddenColumns: z.array(z.string().min(1).max(255)).optional(),
    StartRowIndex: z.number().int().min(0).optional(),
    RowRange: z.number().int().optional(),
    Analytics: z.enum(["ENABLE", "DISABLE"]).optional(),
  })
  .passthrough()
  .describe("Data being transformed during a project session action.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchDeleteRecipeVersion",
    description: "Deletes one or more versions of a recipe at a time.",
    method: "POST",
    path: "/recipes/{name}/batchDeleteRecipeVersion",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the recipe whose versions are to be deleted."),
      RecipeVersions: z
        .array(recipeVersionSchema)
        .min(1)
        .max(50)
        .describe("Version identifiers to delete; numeric X.Y or LATEST_WORKING."),
    }),
    run: (input, client) =>
      client.batchDeleteRecipeVersion(input.name, { RecipeVersions: input.RecipeVersions }),
  }),
  defineTool({
    name: "CreateDataset",
    description: "Creates a new DataBrew dataset.",
    method: "POST",
    path: "/datasets",
    inputSchema: z
      .object({
        Name: resourceNameSchema.describe("The name of the dataset to be created."),
        Format: z.enum(["CSV", "JSON", "PARQUET", "EXCEL", "ORC"]).optional(),
        FormatOptions: formatOptionsSchema.optional(),
        Input: datasetInputSchema,
        PathOptions: pathOptionsSchema.optional(),
        Tags: tagMapSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.createDataset(input),
  }),
  defineTool({
    name: "ListDatasets",
    description: "Lists all of the DataBrew datasets.",
    method: "GET",
    path: "/datasets",
    inputSchema: z.object(listQueryFields),
    run: (input, client) => client.listDatasets(input),
  }),
  defineTool({
    name: "CreateProfileJob",
    description: "Creates a new job to analyze a dataset and create its data profile.",
    method: "POST",
    path: "/profileJobs",
    inputSchema: z
      .object({
        DatasetName: resourceNameSchema,
        EncryptionKeyArn: z.string().min(20).max(2048).optional(),
        EncryptionMode: z.enum(["SSE-KMS", "SSE-S3"]).optional(),
        Name: jobNameSchema,
        LogSubscription: z.enum(["ENABLE", "DISABLE"]).optional(),
        MaxCapacity: z.number().int().optional(),
        MaxRetries: z.number().int().min(0).optional(),
        OutputLocation: s3LocationSchema,
        Configuration: profileConfigurationSchema.optional(),
        ValidationConfigurations: validationConfigurationListSchema.optional(),
        RoleArn: roleArnSchema,
        Tags: tagMapSchema.optional(),
        Timeout: z.number().int().min(0).optional(),
        JobSample: jobSampleSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.createProfileJob(input),
  }),
  defineTool({
    name: "CreateProject",
    description: "Creates a new DataBrew project.",
    method: "POST",
    path: "/projects",
    inputSchema: z
      .object({
        DatasetName: resourceNameSchema,
        Name: resourceNameSchema.describe("A unique name for the new project."),
        RecipeName: resourceNameSchema,
        Sample: sampleSchema.optional(),
        RoleArn: roleArnSchema,
        Tags: tagMapSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.createProject(input),
  }),
  defineTool({
    name: "ListProjects",
    description: "Lists all of the DataBrew projects that are defined.",
    method: "GET",
    path: "/projects",
    inputSchema: z.object(listQueryFields),
    run: (input, client) => client.listProjects(input),
  }),
  defineTool({
    name: "CreateRecipe",
    description: "Creates a new DataBrew recipe.",
    method: "POST",
    path: "/recipes",
    inputSchema: z
      .object({
        Description: z.string().max(1024).optional(),
        Name: resourceNameSchema.describe("A unique name for the recipe."),
        Steps: z.array(recipeStepSchema).describe("Steps performed by the recipe."),
        Tags: tagMapSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.createRecipe(input),
  }),
  defineTool({
    name: "ListRecipes",
    description: "Lists all of the DataBrew recipes that are defined.",
    method: "GET",
    path: "/recipes",
    inputSchema: z.object({
      ...listQueryFields,
      recipeVersion: z
        .string()
        .min(1)
        .max(16)
        .optional()
        .describe("Return only recipes with this version identifier."),
    }),
    run: (input, client) => client.listRecipes(input),
  }),
  defineTool({
    name: "CreateRecipeJob",
    description: "Creates a new job to transform input data using an existing recipe.",
    method: "POST",
    path: "/recipeJobs",
    inputSchema: z
      .object({
        DatasetName: resourceNameSchema.optional(),
        EncryptionKeyArn: z.string().min(20).max(2048).optional(),
        EncryptionMode: z.enum(["SSE-KMS", "SSE-S3"]).optional(),
        Name: jobNameSchema,
        LogSubscription: z.enum(["ENABLE", "DISABLE"]).optional(),
        MaxCapacity: z.number().int().optional(),
        MaxRetries: z.number().int().min(0).optional(),
        Outputs: outputListSchema.optional(),
        DataCatalogOutputs: dataCatalogOutputListSchema.optional(),
        DatabaseOutputs: databaseOutputListSchema.optional(),
        ProjectName: resourceNameSchema.optional(),
        RecipeReference: recipeReferenceSchema.optional(),
        RoleArn: roleArnSchema,
        Tags: tagMapSchema.optional(),
        Timeout: z.number().int().min(0).optional(),
      })
      .passthrough(),
    run: (input, client) => client.createRecipeJob(input),
  }),
  defineTool({
    name: "CreateRuleset",
    description:
      "Creates a new ruleset that can be used in a profile job to validate data quality.",
    method: "POST",
    path: "/rulesets",
    inputSchema: z
      .object({
        Name: resourceNameSchema.describe("The name of the ruleset to be created."),
        Description: z.string().max(1024).optional(),
        TargetArn: arnSchema,
        Rules: ruleListSchema,
        Tags: tagMapSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.createRuleset(input),
  }),
  defineTool({
    name: "ListRulesets",
    description: "Lists all rulesets in the account or rulesets associated with a resource.",
    method: "GET",
    path: "/rulesets",
    inputSchema: z.object({
      ...listQueryFields,
      targetArn: arnSchema.optional().describe("Return only rulesets associated with this resource."),
    }),
    run: (input, client) => client.listRulesets(input),
  }),
  defineTool({
    name: "CreateSchedule",
    description: "Creates a new schedule for one or more DataBrew jobs.",
    method: "POST",
    path: "/schedules",
    inputSchema: z
      .object({
        JobNames: jobNameListSchema.optional(),
        CronExpression: z.string().min(1).max(512),
        Tags: tagMapSchema.optional(),
        Name: resourceNameSchema.describe("A unique name for the schedule."),
      })
      .passthrough(),
    run: (input, client) => client.createSchedule(input),
  }),
  defineTool({
    name: "ListSchedules",
    description: "Lists the DataBrew schedules that are defined.",
    method: "GET",
    path: "/schedules",
    inputSchema: z.object({
      ...listQueryFields,
      jobName: jobNameSchema.optional().describe("Return only schedules that apply to this job."),
    }),
    run: (input, client) => client.listSchedules(input),
  }),
  defineTool({
    name: "DeleteDataset",
    description: "Deletes a dataset from DataBrew.",
    method: "DELETE",
    path: "/datasets/{name}",
    inputSchema: z.object({ name: resourceNameSchema.describe("The name of the dataset to delete.") }),
    run: (input, client) => client.deleteDataset(input.name),
  }),
  defineTool({
    name: "DescribeDataset",
    description: "Returns the definition of a specific DataBrew dataset.",
    method: "GET",
    path: "/datasets/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the dataset to describe."),
    }),
    run: (input, client) => client.describeDataset(input.name),
  }),
  defineTool({
    name: "UpdateDataset",
    description: "Modifies the definition of an existing DataBrew dataset.",
    method: "PUT",
    path: "/datasets/{name}",
    inputSchema: z
      .object({
        name: resourceNameSchema.describe("The name of the dataset to update."),
        Format: z.enum(["CSV", "JSON", "PARQUET", "EXCEL", "ORC"]).optional(),
        FormatOptions: formatOptionsSchema.optional(),
        Input: datasetInputSchema,
        PathOptions: pathOptionsSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.updateDataset(name, body);
    },
  }),
  defineTool({
    name: "DeleteJob",
    description: "Deletes the specified DataBrew job.",
    method: "DELETE",
    path: "/jobs/{name}",
    inputSchema: z.object({ name: jobNameSchema.describe("The name of the job to delete.") }),
    run: (input, client) => client.deleteJob(input.name),
  }),
  defineTool({
    name: "DescribeJob",
    description: "Returns the definition of a specific DataBrew job.",
    method: "GET",
    path: "/jobs/{name}",
    inputSchema: z.object({ name: jobNameSchema.describe("The name of the job to describe.") }),
    run: (input, client) => client.describeJob(input.name),
  }),
  defineTool({
    name: "DeleteProject",
    description: "Deletes an existing DataBrew project.",
    method: "DELETE",
    path: "/projects/{name}",
    inputSchema: z.object({ name: resourceNameSchema.describe("The name of the project to delete.") }),
    run: (input, client) => client.deleteProject(input.name),
  }),
  defineTool({
    name: "DescribeProject",
    description: "Returns the definition of a specific DataBrew project.",
    method: "GET",
    path: "/projects/{name}",
    inputSchema: z.object({ name: resourceNameSchema.describe("The name of the project to describe.") }),
    run: (input, client) => client.describeProject(input.name),
  }),
  defineTool({
    name: "UpdateProject",
    description: "Modifies the definition of an existing DataBrew project.",
    method: "PUT",
    path: "/projects/{name}",
    inputSchema: z
      .object({
        name: resourceNameSchema.describe("The name of the project to update."),
        Sample: sampleSchema.optional(),
        RoleArn: roleArnSchema,
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.updateProject(name, body);
    },
  }),
  defineTool({
    name: "DeleteRecipeVersion",
    description: "Deletes a single version of a DataBrew recipe.",
    method: "DELETE",
    path: "/recipes/{name}/recipeVersion/{recipeVersion}",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the recipe."),
      recipeVersion: recipeVersionSchema.describe("The version of the recipe to delete."),
    }),
    run: (input, client) => client.deleteRecipeVersion(input.name, input.recipeVersion),
  }),
  defineTool({
    name: "DeleteRuleset",
    description: "Deletes a ruleset.",
    method: "DELETE",
    path: "/rulesets/{name}",
    inputSchema: z.object({ name: resourceNameSchema.describe("The name of the ruleset to delete.") }),
    run: (input, client) => client.deleteRuleset(input.name),
  }),
  defineTool({
    name: "DescribeRuleset",
    description: "Retrieves detailed information about the ruleset.",
    method: "GET",
    path: "/rulesets/{name}",
    inputSchema: z.object({ name: resourceNameSchema.describe("The name of the ruleset to describe.") }),
    run: (input, client) => client.describeRuleset(input.name),
  }),
  defineTool({
    name: "UpdateRuleset",
    description: "Updates the specified ruleset.",
    method: "PUT",
    path: "/rulesets/{name}",
    inputSchema: z
      .object({
        name: resourceNameSchema.describe("The name of the ruleset to update."),
        Description: z.string().max(1024).optional(),
        Rules: ruleListSchema,
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.updateRuleset(name, body);
    },
  }),
  defineTool({
    name: "DeleteSchedule",
    description: "Deletes the specified DataBrew schedule.",
    method: "DELETE",
    path: "/schedules/{name}",
    inputSchema: z.object({ name: resourceNameSchema.describe("The name of the schedule to delete.") }),
    run: (input, client) => client.deleteSchedule(input.name),
  }),
  defineTool({
    name: "DescribeSchedule",
    description: "Returns the definition of a specific DataBrew schedule.",
    method: "GET",
    path: "/schedules/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the schedule to describe."),
    }),
    run: (input, client) => client.describeSchedule(input.name),
  }),
  defineTool({
    name: "UpdateSchedule",
    description: "Modifies the definition of an existing DataBrew schedule.",
    method: "PUT",
    path: "/schedules/{name}",
    inputSchema: z
      .object({
        name: resourceNameSchema.describe("The name of the schedule to update."),
        JobNames: jobNameListSchema.optional(),
        CronExpression: z.string().min(1).max(512),
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.updateSchedule(name, body);
    },
  }),
  defineTool({
    name: "DescribeJobRun",
    description: "Represents one run of a DataBrew job.",
    method: "GET",
    path: "/jobs/{name}/jobRun/{runId}",
    inputSchema: z.object({
      name: jobNameSchema.describe("The name of the job being processed during this run."),
      runId: runIdSchema.describe("The unique identifier of the job run."),
    }),
    run: (input, client) => client.describeJobRun(input.name, input.runId),
  }),
  defineTool({
    name: "DescribeRecipe",
    description: "Returns the definition of a specific DataBrew recipe version.",
    method: "GET",
    path: "/recipes/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the recipe to describe."),
      recipeVersion: recipeVersionSchema
        .optional()
        .describe("Recipe version identifier; defaults to the latest published version."),
    }),
    run: (input, client) => client.describeRecipe(input.name, { recipeVersion: input.recipeVersion }),
  }),
  defineTool({
    name: "UpdateRecipe",
    description: "Modifies the LATEST_WORKING version of a DataBrew recipe.",
    method: "PUT",
    path: "/recipes/{name}",
    inputSchema: z
      .object({
        name: resourceNameSchema.describe("The name of the recipe to update."),
        Description: z.string().max(1024).optional(),
        Steps: z.array(recipeStepSchema).optional(),
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.updateRecipe(name, body);
    },
  }),
  defineTool({
    name: "ListJobRuns",
    description: "Lists all of the previous runs of a particular DataBrew job.",
    method: "GET",
    path: "/jobs/{name}/jobRuns",
    inputSchema: z.object({
      name: jobNameSchema.describe("The name of the job."),
      ...listQueryFields,
    }),
    run: (input, client) => {
      const { name, ...query } = input;
      return client.listJobRuns(name, query);
    },
  }),
  defineTool({
    name: "ListJobs",
    description: "Lists all of the DataBrew jobs that are defined.",
    method: "GET",
    path: "/jobs",
    inputSchema: z.object({
      ...listQueryFields,
      datasetName: resourceNameSchema.optional().describe("Return only jobs acting on this dataset."),
      projectName: resourceNameSchema.optional().describe("Return only jobs of this project."),
    }),
    run: (input, client) => client.listJobs(input),
  }),
  defineTool({
    name: "ListRecipeVersions",
    description: "Lists the versions of a particular DataBrew recipe, except LATEST_WORKING.",
    method: "GET",
    path: "/recipeVersions#name",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the recipe to list versions for."),
      ...listQueryFields,
    }),
    run: (input, client) => {
      const { name, ...query } = input;
      return client.listRecipeVersions(name, query);
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all the tags for a DataBrew resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: arnSchema.describe("ARN of the DataBrew resource.") }),
    run: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds metadata tags to a DataBrew resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("ARN of the DataBrew resource to tag."),
      Tags: tagMapSchema,
    }),
    run: (input, client) => client.tagResource(input.ResourceArn, { Tags: input.Tags }),
  }),
  defineTool({
    name: "PublishRecipe",
    description: "Publishes a new version of a DataBrew recipe.",
    method: "POST",
    path: "/recipes/{name}/publishRecipe",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the recipe to publish."),
      Description: z.string().max(1024).optional(),
    }),
    run: (input, client) => client.publishRecipe(input.name, { Description: input.Description }),
  }),
  defineTool({
    name: "SendProjectSessionAction",
    description: "Performs a recipe step within an interactive DataBrew session.",
    method: "PUT",
    path: "/projects/{name}/sendProjectSessionAction",
    inputSchema: z
      .object({
        name: resourceNameSchema.describe("The name of the project to apply the action to."),
        Preview: z.boolean().optional(),
        RecipeStep: recipeStepSchema.optional(),
        StepIndex: z.number().int().min(0).optional(),
        ClientSessionId: z.string().min(1).max(255).optional(),
        ViewFrame: viewFrameSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.sendProjectSessionAction(name, body);
    },
  }),
  defineTool({
    name: "StartJobRun",
    description: "Runs a DataBrew job.",
    method: "POST",
    path: "/jobs/{name}/startJobRun",
    inputSchema: z.object({ name: jobNameSchema.describe("The name of the job to run.") }),
    run: (input, client) => client.startJobRun(input.name),
  }),
  defineTool({
    name: "StartProjectSession",
    description: "Creates an interactive session to manipulate data in a DataBrew project.",
    method: "PUT",
    path: "/projects/{name}/startProjectSession",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the project to act upon."),
      AssumeControl: z
        .boolean()
        .optional()
        .describe("Take control of the session even if another client is using it."),
    }),
    run: (input, client) =>
      client.startProjectSession(input.name, { AssumeControl: input.AssumeControl }),
  }),
  defineTool({
    name: "StopJobRun",
    description: "Stops a particular run of a job.",
    method: "POST",
    path: "/jobs/{name}/jobRun/{runId}/stopJobRun",
    inputSchema: z.object({
      name: jobNameSchema.describe("The name of the job to stop."),
      runId: runIdSchema.describe("The ID of the job run to stop."),
    }),
    run: (input, client) => client.stopJobRun(input.name, input.runId),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes metadata tags from a DataBrew resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("ARN of the DataBrew resource to untag."),
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(200)
        .describe("Tag keys to remove; values are ignored."),
    }),
    run: (input, client) => client.untagResource(input.ResourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateProfileJob",
    description: "Modifies the definition of an existing profile job.",
    method: "PUT",
    path: "/profileJobs/{name}",
    inputSchema: z
      .object({
        name: jobNameSchema.describe("The name of the job to update."),
        Configuration: profileConfigurationSchema.optional(),
        EncryptionKeyArn: z.string().min(20).max(2048).optional(),
        EncryptionMode: z.enum(["SSE-KMS", "SSE-S3"]).optional(),
        LogSubscription: z.enum(["ENABLE", "DISABLE"]).optional(),
        MaxCapacity: z.number().int().optional(),
        MaxRetries: z.number().int().min(0).optional(),
        OutputLocation: s3LocationSchema,
        ValidationConfigurations: validationConfigurationListSchema.optional(),
        RoleArn: roleArnSchema,
        Timeout: z.number().int().min(0).optional(),
        JobSample: jobSampleSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.updateProfileJob(name, body);
    },
  }),
  defineTool({
    name: "UpdateRecipeJob",
    description: "Modifies the definition of an existing DataBrew recipe job.",
    method: "PUT",
    path: "/recipeJobs/{name}",
    inputSchema: z
      .object({
        name: jobNameSchema.describe("The name of the job to update."),
        EncryptionKeyArn: z.string().min(20).max(2048).optional(),
        EncryptionMode: z.enum(["SSE-KMS", "SSE-S3"]).optional(),
        LogSubscription: z.enum(["ENABLE", "DISABLE"]).optional(),
        MaxCapacity: z.number().int().optional(),
        MaxRetries: z.number().int().min(0).optional(),
        Outputs: outputListSchema.optional(),
        DataCatalogOutputs: dataCatalogOutputListSchema.optional(),
        DatabaseOutputs: databaseOutputListSchema.optional(),
        RoleArn: roleArnSchema,
        Timeout: z.number().int().min(0).optional(),
      })
      .passthrough(),
    run: (input, client) => {
      const { name, ...body } = input;
      return client.updateRecipeJob(name, body);
    },
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DataBrewClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

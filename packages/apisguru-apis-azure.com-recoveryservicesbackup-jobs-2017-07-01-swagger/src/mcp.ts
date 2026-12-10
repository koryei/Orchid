import { z } from "zod";
import { BackupJobsClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription Id.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group where the recovery services vault is present.");
const vaultName = z.string().min(1).describe("The name of the recovery services vault.");
const jobName = z.string().min(1).describe("Name of the job whose details are to be fetched.");
const odataFilter = z
  .string()
  .min(1)
  .describe(
    "OData filter options over the JobQueryObject fields, e.g. \"status eq 'Completed' and backupManagementType eq 'AzureIaasVM'\"."
  );
const skipToken = z.string().min(1).describe("skipToken Filter for paging through results.");

const jobQueryObjectSchema = z
  .object({
    backupManagementType: z
      .enum(["Invalid", "AzureIaasVM", "MAB", "DPM", "AzureBackupServer", "AzureSql"])
      .optional()
      .describe("Type of backup management for the job."),
    endTime: z.string().min(1).optional().describe("Job has ended at this time. Value is in UTC."),
    jobId: z.string().min(1).optional().describe("JobID represents the job uniquely."),
    operation: z
      .enum([
        "Invalid",
        "Register",
        "UnRegister",
        "ConfigureBackup",
        "Backup",
        "Restore",
        "DisableBackup",
        "DeleteBackupData",
      ])
      .optional()
      .describe("Type of operation."),
    startTime: z.string().min(1).optional().describe("Job has started at this time. Value is in UTC."),
    status: z
      .enum([
        "Invalid",
        "InProgress",
        "Completed",
        "Failed",
        "CompletedWithWarnings",
        "Cancelled",
        "Cancelling",
      ])
      .optional()
      .describe("Status of the job."),
  })
  .strict();

export const BackupJobsListInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    vaultName,
    filter: odataFilter.optional(),
    skipToken: skipToken.optional(),
    query: jobQueryObjectSchema.optional().describe(
      "Structured OData filter fields; when present they are serialized into $filter."
    ),
  })
  .strict();

export const JobDetailsGetInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    vaultName,
    jobName,
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface ListBackupJobsInput {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
  filter?: string;
  skipToken?: string;
  query?: z.infer<typeof jobQueryObjectSchema>;
}

export interface JobDetailsGetInput {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
  jobName: string;
}

function serializeQuery(query: ListBackupJobsInput["query"]): string | undefined {
  if (!query) return undefined;
  const clauses: string[] = [];
  const push = (field: string, value: string | undefined): void => {
    if (value !== undefined && value.length > 0) {
      clauses.push(`${field} eq '${value.replace(/'/g, "''")}'`);
    }
  };
  push("backupManagementType", query.backupManagementType);
  push("status", query.status);
  push("operation", query.operation);
  push("jobId", query.jobId);
  push("startTime", query.startTime);
  push("endTime", query.endTime);
  return clauses.length > 0 ? clauses.join(" and ") : undefined;
}

const JOBS_PATH =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new BackupJobsClient(options);
  return [
    {
      name: "backup_jobs_list",
      description: "Provides a pageable list of backup jobs for a recovery services vault.",
      method: "GET",
      path: JOBS_PATH,
      operationId: "BackupJobs_List",
      inputSchema: BackupJobsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = BackupJobsListInput.parse(input);
        const filter = parsed.filter ?? serializeQuery(parsed.query);
        const request = {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          vaultName: parsed.vaultName,
          ...(filter === undefined ? {} : { filter }),
          ...(parsed.skipToken === undefined ? {} : { skipToken: parsed.skipToken }),
        };
        return client.listBackupJobs(request);
      },
    },
    {
      name: "job_details_get",
      description: "Gets extended information associated with a single backup job.",
      method: "GET",
      path: `${JOBS_PATH}/{jobName}`,
      operationId: "JobDetails_Get",
      inputSchema: JobDetailsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = JobDetailsGetInput.parse(input);
        return client.getJobDetails({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          vaultName: parsed.vaultName,
          jobName: parsed.jobName,
        });
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

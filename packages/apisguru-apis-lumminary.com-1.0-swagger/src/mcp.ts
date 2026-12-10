import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Authorization,
  type ClientGene,
  type ClientSNP,
  type ClientSnpGroupParams,
  type JavascriptWebToken,
  type Product,
  type PublicGene,
  type PublicSNP,
  type ReferenceChromosomeOverview,
  type ReferenceGenomeOverview,
  type ReferenceSequence,
  type ReportCredentials,
  type ReportFile,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Lumminary API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-lumminary.com-1.0-swagger";
const SERVER_VERSION = "1.0";

const fieldsMask = z
  .string()
  .min(1)
  .optional()
  .describe("Optional X-Fields response mask, e.g. authorization_uuid,scopes");

const jwtAuthSchema = z
  .object({
    username: z.string().min(1).describe("Email of a client, or the UUID of a partner product"),
    password: z.string().min(1).describe("Password of a client, or the API key of a product"),
    role: z.string().min(1).describe("Role for which authentication is made, e.g. role_product"),
    fieldsMask,
  })
  .strict();

const clientGeneSchema = z
  .object({
    clientId: z.string().min(1).describe("UUID of the client"),
    datasetId: z.string().min(1).describe("UUID of one of the client datasets"),
    geneSymbol: z.string().min(1).describe("Symbol of the gene to fetch"),
    fieldsMask,
  })
  .strict();

const clientSnpGroupGetSchema = z
  .object({
    clientId: z.string().min(1).describe("UUID of the client"),
    datasetId: z.string().min(1).describe("UUID of one of the client datasets"),
    fieldsMask,
  })
  .strict();

const clientSnpGroupPostSchema = z
  .object({
    clientId: z.string().min(1).describe("UUID of the client"),
    datasetId: z.string().min(1).describe("UUID of one of the client datasets"),
    snps: z.array(z.string().min(1)).min(1).describe("List of SNP ids to fetch"),
    fieldsMask,
  })
  .strict();

const clientSnpSchema = z
  .object({
    clientId: z.string().min(1).describe("UUID of the client"),
    datasetId: z.string().min(1).describe("UUID of one of the client datasets"),
    snpId: z.string().min(1).describe("rsId of the SNP to fetch"),
    fieldsMask,
  })
  .strict();

const productIdSchema = z
  .object({
    productId: z.string().min(1).describe("UUID of the product"),
    fieldsMask,
  })
  .strict();

const authorizationsQueueSchema = z
  .object({
    productId: z.string().min(1).describe("UUID of the product"),
    seqNumStart: z
      .string()
      .min(1)
      .optional()
      .describe("Sequence number of the last processed authorization"),
    fieldsMask,
  })
  .strict();

const authorizationSchema = z
  .object({
    productId: z.string().min(1).describe("UUID of the product"),
    authorizationId: z.string().min(1).describe("UUID of the authorization"),
    fieldsMask,
  })
  .strict();

const authorizationBareSchema = z
  .object({
    productId: z.string().min(1).describe("UUID of the product"),
    authorizationId: z.string().min(1).describe("UUID of the authorization"),
  })
  .strict();

const credentialsSchema = z
  .object({
    productId: z.string().min(1).describe("UUID of the product"),
    authorizationId: z.string().min(1).describe("UUID of the authorization"),
    credentialsUsername: z.string().optional().describe("Generated username on the partner website"),
    credentialsPassword: z.string().optional().describe("Generated password on the partner website"),
    reportUrl: z.string().url().optional().describe("URL where the report is available"),
    fieldsMask,
  })
  .strict();

const reportFileSchema = z
  .object({
    productId: z.string().min(1).describe("UUID of the product"),
    authorizationId: z.string().min(1).describe("UUID of the authorization"),
    fileReport: z.string().min(1).optional().describe("Report file content (e.g. a pdf)"),
    originalFilename: z.string().min(1).optional().describe("Original filename of the report"),
    fieldsMask,
  })
  .strict();

const geneReferenceSchema = z
  .object({
    databaseName: z.string().min(1).describe("Name of the database to search, e.g. Genbank"),
    accession: z.string().min(1).describe("Accession within the selected database"),
    dbsnpBuild: z.number().int().min(0).optional().describe("dbSNP build, defaults to 149"),
    referenceGenome: z.string().min(1).optional().describe("Reference genome, defaults to GRCh37p13"),
    fieldsMask,
  })
  .strict();

const emptySchema = z.object({ fieldsMask }).strict();

const genomeSchema = z
  .object({
    genomeBuildAccession: z.string().min(1).describe("Accession of the reference genome build"),
    fieldsMask,
  })
  .strict();

const chromosomeSchema = z
  .object({
    genomeBuildAccession: z.string().min(1).describe("Accession of the reference genome build"),
    chromosomeAccession: z.string().min(1).describe("Accession of the chromosome"),
    rangeStart: z.number().int().min(0).describe("Inclusive start position of the interval"),
    rangeStop: z.number().int().min(0).describe("Inclusive stop position of the interval"),
    fieldsMask,
  })
  .strict();

const snpReferenceSchema = z
  .object({
    snpAccession: z.string().min(1).describe("rsId of the SNP"),
    dbsnpVersion: z.number().int().min(0).optional().describe("dbSNP build, defaults to 149"),
    grchVersion: z.string().min(1).optional().describe("GRCh build, defaults to GRCh37p13"),
    fieldsMask,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "post_jwt_auth",
      description: "General-purpose authentication returning a 30 second JWT from POST /auth/jwt.",
      method: "POST",
      path: "/auth/jwt",
      operationId: "post_jwt_auth",
      inputSchema: jwtAuthSchema,
      handler: (input) =>
        run(jwtAuthSchema, input, async (parsed): Promise<JavascriptWebToken> =>
          client.postJwtAuth({
            username: parsed.username,
            password: parsed.password,
            role: parsed.role,
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "get_client_gene",
      description:
        "Get a gene by symbol for a client dataset, including the authorized SNPs it contains.",
      method: "GET",
      path: "/clients/{clientId}/datasets/{datasetId}/genes/{geneSymbol}",
      operationId: "get_client_gene",
      inputSchema: clientGeneSchema,
      handler: (input) =>
        run(clientGeneSchema, input, async (parsed): Promise<ClientGene> =>
          client.getClientGene(parsed.clientId, parsed.datasetId, parsed.geneSymbol, {
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "get_client_snp_group",
      description: "Get every SNP of a client dataset that the product is authorized to read.",
      method: "GET",
      path: "/clients/{clientId}/datasets/{datasetId}/snps/",
      operationId: "get_client_snp_group",
      inputSchema: clientSnpGroupGetSchema,
      handler: (input) =>
        run(clientSnpGroupGetSchema, input, async (parsed): Promise<ClientSNP[]> =>
          client.getClientSnpGroup(parsed.clientId, parsed.datasetId, {
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "post_client_snp_group",
      description: "Fetch a large group of SNPs in one call; unknown SNPs are ignored.",
      method: "POST",
      path: "/clients/{clientId}/datasets/{datasetId}/snps/",
      operationId: "post_client_snp_group",
      inputSchema: clientSnpGroupPostSchema,
      handler: (input) =>
        run(clientSnpGroupPostSchema, input, async (parsed): Promise<ClientSNP[]> => {
          const params: ClientSnpGroupParams = {
            snps: parsed.snps,
            fieldsMask: parsed.fieldsMask,
          };
          return client.postClientSnpGroup(parsed.clientId, parsed.datasetId, params);
        }),
    },
    {
      name: "get_client_snp",
      description: "Get the details of a single SNP of a client dataset.",
      method: "GET",
      path: "/clients/{clientId}/datasets/{datasetId}/snps/{snpId}",
      operationId: "get_client_snp",
      inputSchema: clientSnpSchema,
      handler: (input) =>
        run(clientSnpSchema, input, async (parsed): Promise<ClientSNP> =>
          client.getClientSnp(parsed.clientId, parsed.datasetId, parsed.snpId, {
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "get_product",
      description: "Get the details of the calling product.",
      method: "GET",
      path: "/products/{productId}",
      operationId: "get_product",
      inputSchema: productIdSchema,
      handler: (input) =>
        run(productIdSchema, input, async (parsed): Promise<Product> =>
          client.getProduct(parsed.productId, { fieldsMask: parsed.fieldsMask })
        ),
    },
    {
      name: "get_authorizations_queue",
      description: "Poll the queue of new authorizations for a product.",
      method: "GET",
      path: "/products/{productId}/authorizations",
      operationId: "get_authorizations_queue",
      inputSchema: authorizationsQueueSchema,
      handler: (input) =>
        run(authorizationsQueueSchema, input, async (parsed): Promise<Authorization[]> =>
          client.getAuthorizationsQueue(parsed.productId, {
            seqNumStart: parsed.seqNumStart,
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "get_product_authorization",
      description: "Get a single authorization of a product by UUID.",
      method: "GET",
      path: "/products/{productId}/authorizations/{authorizationId}",
      operationId: "get_product_authorization",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, async (parsed): Promise<Authorization> =>
          client.getProductAuthorization(parsed.productId, parsed.authorizationId, {
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "post_product_authorization",
      description: "Signal that processing is complete without uploading any result.",
      method: "POST",
      path: "/products/{productId}/authorizations/{authorizationId}",
      operationId: "post_product_authorization",
      inputSchema: authorizationBareSchema,
      handler: (input) =>
        run(authorizationBareSchema, input, async (parsed): Promise<null> => {
          await client.postProductAuthorization(parsed.productId, parsed.authorizationId);
          return null;
        }),
    },
    {
      name: "post_authorization_result_credentials",
      description: "Provide website credentials for an authorization result.",
      method: "POST",
      path: "/products/{productId}/authorizations/{authorizationId}/credentials",
      operationId: "post_authorization_result_credentials",
      inputSchema: credentialsSchema,
      handler: (input) =>
        run(credentialsSchema, input, async (parsed): Promise<ReportCredentials> =>
          client.postAuthorizationResultCredentials(parsed.productId, parsed.authorizationId, {
            credentialsUsername: parsed.credentialsUsername,
            credentialsPassword: parsed.credentialsPassword,
            reportUrl: parsed.reportUrl,
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "post_authorization_result_file",
      description: "Upload a report file (e.g. a pdf) for an authorization.",
      method: "POST",
      path: "/products/{productId}/authorizations/{authorizationId}/file",
      operationId: "post_authorization_result_file",
      inputSchema: reportFileSchema,
      handler: (input) =>
        run(reportFileSchema, input, async (parsed): Promise<ReportFile> =>
          client.postAuthorizationResultFile(parsed.productId, parsed.authorizationId, {
            fileReport: parsed.fileReport,
            originalFilename: parsed.originalFilename,
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "post_product_authorization_unfulfillable",
      description: "Mark an authorization as unfulfillable, deleting it permanently.",
      method: "POST",
      path: "/products/{productId}/authorizations/{authorizationId}/unfulfillable",
      operationId: "post_product_authorization_unfulfillable",
      inputSchema: authorizationBareSchema,
      handler: (input) =>
        run(authorizationBareSchema, input, async (parsed): Promise<null> => {
          await client.postProductAuthorizationUnfulfillable(parsed.productId, parsed.authorizationId);
          return null;
        }),
    },
    {
      name: "get_gene",
      description: "Generic reference gene information from a public database accession.",
      method: "GET",
      path: "/reference/genes/databases/{databaseName}/accessions/{accession}",
      operationId: "get_gene",
      inputSchema: geneReferenceSchema,
      handler: (input) =>
        run(geneReferenceSchema, input, async (parsed): Promise<PublicGene> =>
          client.getGene(parsed.databaseName, parsed.accession, {
            dbsnpBuild: parsed.dbsnpBuild,
            referenceGenome: parsed.referenceGenome,
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "get_reference_genomes_group",
      description: "List the reference genome builds available from the API.",
      method: "GET",
      path: "/reference/genomes/",
      operationId: "get_reference_genomes_group",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<ReferenceGenomeOverview[]> =>
          client.getReferenceGenomesGroup({ fieldsMask: parsed.fieldsMask })
        ),
    },
    {
      name: "get_reference_genome",
      description: "List the chromosomes of a reference genome build.",
      method: "GET",
      path: "/reference/genomes/{genomeBuildAccession}/chromosomes",
      operationId: "get_reference_genome",
      inputSchema: genomeSchema,
      handler: (input) =>
        run(genomeSchema, input, async (parsed): Promise<ReferenceChromosomeOverview[]> =>
          client.getReferenceGenome(parsed.genomeBuildAccession, {
            fieldsMask: parsed.fieldsMask,
          })
        ),
    },
    {
      name: "get_reference_chromosome",
      description: "Fetch a closed interval of nucleotides on a reference chromosome.",
      method: "GET",
      path: "/reference/genomes/{genomeBuildAccession}/chromosomes/{chromosomeAccession}",
      operationId: "get_reference_chromosome",
      inputSchema: chromosomeSchema,
      handler: (input) =>
        run(chromosomeSchema, input, async (parsed): Promise<ReferenceSequence> =>
          client.getReferenceChromosome(
            parsed.genomeBuildAccession,
            parsed.chromosomeAccession,
            {
              rangeStart: parsed.rangeStart,
              rangeStop: parsed.rangeStop,
              fieldsMask: parsed.fieldsMask,
            }
          )
        ),
    },
    {
      name: "get_reference_snp",
      description: "Get reference SNP information from dbSNP.",
      method: "GET",
      path: "/reference/snps/{snpAccession}",
      operationId: "get_reference_snp",
      inputSchema: snpReferenceSchema,
      handler: (input) =>
        run(snpReferenceSchema, input, async (parsed): Promise<PublicSNP> =>
          client.getReferenceSnp(parsed.snpAccession, {
            dbsnpVersion: parsed.dbsnpVersion,
            grchVersion: parsed.grchVersion,
            fieldsMask: parsed.fieldsMask,
          })
        ),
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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

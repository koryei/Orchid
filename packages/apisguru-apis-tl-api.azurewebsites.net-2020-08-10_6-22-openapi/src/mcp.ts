import { z } from "zod";
import { TlApiClient, type ClientOptions } from "./client.js";

/** Reusable Gym reference used by article and package payloads. */
export const GymSchema = z
  .object({
    externalGymNumber: z.number().int().optional().describe("Gym number in the external system."),
    gymId: z.number().int().optional().describe("Primary key of the gym."),
    gymName: z.string().nullable().optional().describe("Display name of the gym."),
    location: z.string().nullable().optional().describe("Free-form location of the gym."),
  })
  .strict();

/** Gym specific overrides attached to an article. */
export const GymArticleDetailsSchema = z
  .object({
    articleId: z.number().int().optional(),
    availableQty: z.number().optional(),
    createdUser: z.string().nullable().optional(),
    employeeDiscount: z.number().optional(),
    employeePrice: z.number().optional(),
    gymId: z.number().int().optional(),
    gymIdList: z.string().nullable().optional(),
    gymName: z.string().nullable().optional(),
    id: z.number().int().optional(),
    isDefault: z.boolean().optional(),
    isInventoryItem: z.boolean().optional(),
    isObsolete: z.boolean().optional(),
    modifiedUser: z.string().nullable().optional(),
    reorderLevel: z.number().optional(),
    revenueAccountId: z.number().int().optional(),
    sellingPrice: z.number().optional(),
  })
  .strict();

/** Measure unit definition for articles. */
export const MeasureUnitSchema = z
  .object({
    id: z.number().int().optional(),
    name: z.string().nullable().optional(),
    type: z.string().nullable().optional(),
  })
  .strict();

/** Article entity exchange object. */
export const ArticleSchema = z
  .object({
    activeStatus: z.boolean().optional(),
    applyForAllGyms: z.boolean().optional(),
    articleId: z.number().int().optional(),
    availableGyms: z.array(GymSchema).optional(),
    availableQty: z.number().optional(),
    barcode: z.string().max(100).nullable().optional(),
    createdDate: z.string().optional(),
    createdUser: z.string().nullable().optional(),
    cronExpression: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    discount: z.number().optional(),
    employeeDiscount: z.number().optional(),
    employeePrice: z.number().optional(),
    gymArticles: z.array(GymArticleDetailsSchema).nullable().optional(),
    isAddOn: z.boolean().optional(),
    isInventoryItem: z.boolean().optional(),
    isObsolete: z.boolean().optional(),
    measureUnit: z.string().min(1),
    modifiedDate: z.string().optional(),
    modifiedUser: z.string().nullable().optional(),
    name: z.string().max(100),
    number: z.number().int().optional(),
    price: z.number(),
    reorderLevel: z.number().optional(),
    revenueAccountId: z.number().int().optional(),
    sellingPrice: z.number().optional(),
    tags: z.string().max(200).nullable().optional(),
    type: z.string().regex(/^(item|service|access)$/),
    vat: z.number().optional(),
    vatApplicable: z.boolean().optional(),
  })
  .strict();

/** Add-on line inside a package. */
export const PackageItemSchema = z
  .object({
    articleId: z.number().int(),
    articleName: z.string().nullable().optional(),
    articleNumber: z.number().int().optional(),
    articlePrice: z.number().optional(),
    endOrder: z.number().int().optional(),
    isIncludeServiceInCharge: z.boolean().optional(),
    measureUnit: z.string().nullable().optional(),
    numberOfItems: z.number().optional(),
    startOrder: z.number().int().optional(),
  })
  .strict();

/** Package entity exchange object. */
export const PackageSchema = z
  .object({
    addOns: z.array(PackageItemSchema).nullable().optional(),
    addonFee: z.number().optional(),
    applyForAllGyms: z.boolean().optional(),
    availableGyms: z.array(GymSchema).nullable().optional(),
    bindingPeriod: z.number().int().optional(),
    createdDate: z.string().optional(),
    createdUser: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    endDate: z.string().optional(),
    expireInMonths: z.number().int().optional(),
    features: z.string().nullable().optional(),
    freeMonths: z.number().int().optional(),
    instructionsToGymUsers: z.string().nullable().optional(),
    instructionsToWebUsers: z.string().nullable().optional(),
    isActive: z.boolean().optional(),
    isAtg: z.boolean().optional(),
    isAutoRenew: z.boolean().optional(),
    isFirstMonthFree: z.boolean().optional(),
    isRegistrationFee: z.boolean().optional(),
    isRestAmount: z.boolean().optional(),
    isShownInMobile: z.boolean().optional(),
    isSponsorPackage: z.boolean().optional(),
    maximumGiveAwayRestAmount: z.number().optional(),
    memberCanAddAddOns: z.boolean().optional(),
    memberCanLeaveWithinFreePeriod: z.boolean().optional(),
    memberCanRemoveAddOns: z.boolean().optional(),
    modifiedDate: z.string().optional(),
    modifiedUser: z.string().nullable().optional(),
    monthlyFee: z.number().optional(),
    nextPackageNumber: z.number().int().optional(),
    numberOfInstallments: z.number().int().optional(),
    numberOfVisits: z.number().int().optional(),
    packageId: z.number().int().optional(),
    packageName: z.string().min(1),
    packageNumber: z.string().nullable().optional(),
    packageType: z.string().regex(/^(fixedvisit|unlimited)$/),
    perVisitPrice: z.number().optional(),
    registrationFee: z.number(),
    serviceFee: z.number(),
    shownInWeb: z.boolean().optional(),
    startDate: z.string().optional(),
    tags: z.string().nullable().optional(),
    totalPrice: z.number().optional(),
  })
  .strict();

/** Member entity exchange object. */
export const MemberSchema = z
  .object({
    name: z.string().nullable().optional(),
  })
  .strict();

/** Credentials used to obtain a bearer token. */
export const LoginSchema = z
  .object({
    password: z.string().nullable().optional(),
    remember: z.boolean().optional(),
    username: z.string().nullable().optional(),
  })
  .strict();

/** Query parameters shared by the user register/update operations. */
export const UserUpsertSchema = z
  .object({
    UserId: z.number().int().optional().describe("Primary key of the user."),
    AccountNumber: z.string().optional().describe("Account number of the user."),
    GymNumber: z.string().optional().describe("Gym number when the user is a gym."),
    ExternalEntityNumber: z.string().optional().describe("Entity number linked to the BOX API database."),
    Name: z.string().optional().describe("Name of the user."),
    Number: z.string().optional().describe("Application unique user number."),
    IntroduceBy: z.number().int().optional().describe("User id that introduced this user."),
    Guardian: z.number().int().optional().describe("Guardian user id for minors."),
    TypeId: z.number().int().optional().describe("User type id."),
  })
  .strict();

/** A single MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny, R> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly invoke: (client: TlApiClient, input: z.infer<S>) => Promise<R>;
}

function defineTool<S extends z.ZodTypeAny, R>(spec: ToolSpec<S, R>, options: ClientOptions = {}): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const client = new TlApiClient(options);
      return spec.invoke(client, parsed);
    },
  };
}

const EmptyInput = z.object({}).strict();

export function createTools(options: ClientOptions = {}): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "delete_article",
        description: "Delete an article from the system by its primary key.",
        method: "DELETE",
        path: "/api/Article",
        operationId: "Article_Delete",
        inputSchema: z.object({ ArticleId: z.number().int().optional() }).strict(),
        invoke: (client, input) => client.deleteArticle(input),
      },
      options
    ),
    defineTool(
      {
        name: "create_article",
        description: "Add a new article and return the message id used to poll its import status.",
        method: "POST",
        path: "/api/Article",
        operationId: "Article_Post",
        inputSchema: z.object({ article: ArticleSchema }).strict(),
        invoke: (client, input) => client.createArticle(input.article),
      },
      options
    ),
    defineTool(
      {
        name: "update_article",
        description: "Update an existing article and return the message id used to poll its import status.",
        method: "PUT",
        path: "/api/Article",
        operationId: "Article_Put",
        inputSchema: z.object({ article: ArticleSchema }).strict(),
        invoke: (client, input) => client.updateArticle(input.article),
      },
      options
    ),
    defineTool(
      {
        name: "update_article_gym_details",
        description: "Add or update the article details that are associated with a gym.",
        method: "PUT",
        path: "/api/Article/ArticleGymDetails",
        operationId: "Article_UpdateArticleGymDetails",
        inputSchema: z.object({ articleDetails: z.array(GymArticleDetailsSchema).min(1) }).strict(),
        invoke: (client, input) => client.updateArticleGymDetails(input.articleDetails),
      },
      options
    ),
    defineTool(
      {
        name: "get_article_addons",
        description: "List add-on articles filtered by search text, gym ids and type with paging.",
        method: "GET",
        path: "/api/Article/GetAddons",
        operationId: "Article_GetAddons",
        inputSchema: z
          .object({
            searchText: z.string().optional(),
            gymIds: z.string().optional(),
            type: z.string().optional(),
            limit: z.number().int().optional(),
            offset: z.number().int().optional(),
          })
          .strict(),
        invoke: (client, input) => client.getAddons(input),
      },
      options
    ),
    defineTool(
      {
        name: "get_gym_article_details",
        description: "Get the gym specific properties of an article.",
        method: "GET",
        path: "/api/Article/GymArticle/{articleId}/{gymId}",
        operationId: "Article_GymArticleDetails",
        inputSchema: z.object({ articleId: z.number().int(), gymId: z.number().int() }).strict(),
        invoke: (client, input) => client.getGymArticleDetails(input.articleId, input.gymId),
      },
      options
    ),
    defineTool(
      {
        name: "add_measure_units",
        description: "Add one or more measure units used by articles.",
        method: "POST",
        path: "/api/Article/MeasureUnit",
        operationId: "Article_AddMeasureUnit",
        inputSchema: z.object({ measureUnits: z.array(MeasureUnitSchema).min(1) }).strict(),
        invoke: (client, input) => client.addMeasureUnits(input.measureUnits),
      },
      options
    ),
    defineTool(
      {
        name: "get_measure_units",
        description: "Get measure units, optionally filtered by article type (all, item, service).",
        method: "GET",
        path: "/api/Article/MeasureUnits",
        operationId: "Article_GetMeasureUnits",
        inputSchema: z.object({ type: z.string().optional() }).strict(),
        invoke: (client, input) => client.getMeasureUnits(input.type),
      },
      options
    ),
    defineTool(
      {
        name: "get_revenue_accounts",
        description: "Get the revenue accounts available for articles.",
        method: "GET",
        path: "/api/Article/RevenueAccounts",
        operationId: "Article_GetRevenueAccounts",
        inputSchema: EmptyInput,
        invoke: (client) => client.getRevenueAccounts(),
      },
      options
    ),
    defineTool(
      {
        name: "search_articles",
        description: "Search articles returning only their basic information.",
        method: "GET",
        path: "/api/Article/Search",
        operationId: "Article_Search",
        inputSchema: z
          .object({
            searchText: z.string().optional(),
            gymId: z.number().int().optional(),
            type: z.string().optional(),
            orderBy: z.string().optional(),
            limit: z.number().int().optional(),
            offset: z.number().int().optional(),
            activeStatus: z.number().int().optional(),
          })
          .strict(),
        invoke: (client, input) => client.searchArticles(input),
      },
      options
    ),
    defineTool(
      {
        name: "update_article_status",
        description: "Activate or deactivate an existing article.",
        method: "PUT",
        path: "/api/Article/UpdateStatus",
        operationId: "Article_UpdateStatus",
        inputSchema: z
          .object({
            ArticleId: z.number().int().optional(),
            status: z.number().int().optional(),
            userName: z.string().optional(),
          })
          .strict(),
        invoke: (client, input) => client.updateArticleStatus(input),
      },
      options
    ),
    defineTool(
      {
        name: "get_article",
        description: "Get all properties of a single article by id.",
        method: "GET",
        path: "/api/Article/{articleID}",
        operationId: "Article_get",
        inputSchema: z.object({ articleID: z.number().int() }).strict(),
        invoke: (client, input) => client.getArticle(input.articleID),
      },
      options
    ),
    defineTool(
      {
        name: "login",
        description: "Authenticate with user credentials and receive an authorization token.",
        method: "POST",
        path: "/api/Auth/login",
        operationId: "Auth_Login",
        inputSchema: z.object({ user: LoginSchema }).strict(),
        invoke: (client, input) => client.login(input.user),
      },
      options
    ),
    defineTool(
      {
        name: "get_gym",
        description: "Get all properties of a gym by id.",
        method: "GET",
        path: "/api/Gym/{gymID}",
        operationId: "Gym_get",
        inputSchema: z.object({ gymID: z.number().int() }).strict(),
        invoke: (client, input) => client.getGym(input.gymID),
      },
      options
    ),
    defineTool(
      {
        name: "get_membership",
        description: "Get the details of every member.",
        method: "GET",
        path: "/api/Membership",
        operationId: "Membership_Get",
        inputSchema: EmptyInput,
        invoke: (client) => client.getMembers(),
      },
      options
    ),
    defineTool(
      {
        name: "create_membership",
        description: "Add a new member and return whether the insert succeeded.",
        method: "POST",
        path: "/api/Membership",
        operationId: "Membership_Post",
        inputSchema: z.object({ member: MemberSchema }).strict(),
        invoke: (client, input) => client.createMember(input.member),
      },
      options
    ),
    defineTool(
      {
        name: "delete_package",
        description: "Delete an existing package by id.",
        method: "DELETE",
        path: "/api/Package",
        operationId: "Package_Delete",
        inputSchema: z.object({ PackageId: z.number().int().optional() }).strict(),
        invoke: (client, input) => client.deletePackage(input),
      },
      options
    ),
    defineTool(
      {
        name: "get_package",
        description: "Get the details of a package by id.",
        method: "GET",
        path: "/api/Package",
        operationId: "Package_Get",
        inputSchema: z.object({ packageId: z.number().int().optional() }).strict(),
        invoke: (client, input) => client.getPackage(input),
      },
      options
    ),
    defineTool(
      {
        name: "create_package",
        description: "Insert a new package into the system.",
        method: "POST",
        path: "/api/Package",
        operationId: "Package_Post",
        inputSchema: z.object({ package: PackageSchema }).strict(),
        invoke: (client, input) => client.createPackage(input.package),
      },
      options
    ),
    defineTool(
      {
        name: "update_package",
        description: "Update an existing package by its id.",
        method: "PUT",
        path: "/api/Package",
        operationId: "Package_Put",
        inputSchema: z.object({ package: PackageSchema }).strict(),
        invoke: (client, input) => client.updatePackage(input.package),
      },
      options
    ),
    defineTool(
      {
        name: "search_packages",
        description: "Search packages with rich filtering and price ranges.",
        method: "GET",
        path: "/api/Package/Search",
        operationId: "Package_Search",
        inputSchema: z
          .object({
            searchText: z.string().optional(),
            gymId: z.number().int().optional(),
            type: z.string().optional(),
            orderBy: z.string().optional(),
            limit: z.number().int().optional(),
            offset: z.number().int().optional(),
            activeStatus: z.number().int().optional(),
            categoryId: z.number().int().optional(),
            startpPrice: z.number().optional(),
            endPrice: z.number().optional(),
            requestSource: z.number().int().optional(),
          })
          .strict(),
        invoke: (client, input) => client.searchPackages(input),
      },
      options
    ),
    defineTool(
      {
        name: "update_package_status",
        description: "Activate or deactivate an existing package.",
        method: "PUT",
        path: "/api/Package/UpdateStatus",
        operationId: "Package_UpdateStatus",
        inputSchema: z
          .object({
            packageId: z.number().int().optional(),
            status: z.number().int().optional(),
            userName: z.string().optional(),
          })
          .strict(),
        invoke: (client, input) => client.updatePackageStatus(input),
      },
      options
    ),
    defineTool(
      {
        name: "get_status",
        description: "Get the current status of a long running message by its message id.",
        method: "GET",
        path: "/api/Status",
        operationId: "Status_Get",
        inputSchema: z.object({ messageId: z.string().optional() }).strict(),
        invoke: (client, input) => client.getStatus(input),
      },
      options
    ),
    defineTool(
      {
        name: "get_test_objects",
        description: "Get all test objects exposed by the API.",
        method: "GET",
        path: "/api/Test",
        operationId: "Test_get",
        inputSchema: EmptyInput,
        invoke: (client) => client.getTests(),
      },
      options
    ),
    defineTool(
      {
        name: "get_users",
        description: "Get every user with all of its properties.",
        method: "GET",
        path: "/api/User",
        operationId: "User_Get",
        inputSchema: EmptyInput,
        invoke: (client) => client.getUsers(),
      },
      options
    ),
    defineTool(
      {
        name: "register_user",
        description: "Register a new user through query parameters.",
        method: "POST",
        path: "/api/User/registerUser",
        operationId: "User_registerUser",
        inputSchema: UserUpsertSchema,
        invoke: (client, input) => client.registerUser(input),
      },
      options
    ),
    defineTool(
      {
        name: "update_user",
        description: "Update an existing user through query parameters.",
        method: "PUT",
        path: "/api/User/updateuser",
        operationId: "User_updateUser",
        inputSchema: UserUpsertSchema,
        invoke: (client, input) => client.updateUser(input),
      },
      options
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

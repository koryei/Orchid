/**
 * Semantic MCP server for the VTEX Checkout API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link VtexCheckoutClient}.
 */
import { z } from "zod";
import {
  VtexCheckoutClient,
  type Address,
  type ClientConfig,
  type Json,
  type LogisticsInfo,
  type OrderFormConfiguration,
  type Payment,
} from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonSchema), z.record(jsonSchema)])
);

const orderFormId = z
  .string()
  .min(1)
  .describe("ID of the orderForm (shopping cart) given by the orderFormId field.");
const appId = z.string().min(1).describe("ID of the app created through the orderForm configuration.");
const appFieldName = z.string().min(1).describe("Name of the app's custom field.");

const geoCoordinates = z
  .array(z.string())
  .min(2)
  .describe("Array with two strings with geocoordinates, first longitude, then latitude.");

const addressSchema = z
  .object({
    addressType: z.string().optional().describe("Type of address, e.g. residential or pickup."),
    city: z.string().optional(),
    complement: z.string().optional(),
    country: z.string().optional().describe("Three letter ISO code of the country."),
    geoCoordinates: z.array(z.number()).optional(),
    neighborhood: z.string().optional(),
    number: z.string().optional(),
    postalCode: z.string().optional(),
    receiverName: z.string().optional(),
    reference: z.string().optional(),
    state: z.string().optional(),
    street: z.string().optional(),
  })
  .strict();

const paymentSchema = z
  .object({
    paymentSystem: z.number().int().optional().describe("Payment system ID."),
    paymentSystemName: z.string().optional(),
    group: z.string().optional().describe("Payment system group."),
    installments: z.number().int().optional(),
    installmentsInterestRate: z.number().optional(),
    installmentsValue: z.number().int().optional(),
    referenceValue: z.number().int().optional(),
    value: z.number().int().optional(),
    hasDefaultBillingAddress: z.boolean().optional(),
  })
  .strict();

const logisticsInfoSchema = z
  .object({
    itemIndex: z.number().int().optional().describe("Index of the item in the items array."),
    selectedDeliveryChannel: z.string().optional().describe("Delivery channel selected by the customer."),
    selectedSla: z.string().optional().describe("SLA selected by the customer."),
  })
  .strict();

const orderFormConfigurationSchema = z
  .object({
    allowManualPrice: z.boolean().describe("Permission to modify item price manually."),
    allowMultipleDeliveries: z.boolean().describe("Allow multiple deliveries."),
    apps: z.array(jsonSchema).describe("Array of objects containing each app's configuration."),
    decimalDigitsPrecision: z.number().int().describe("Number of decimal digits of the prices."),
    minimumQuantityAccumulatedForItems: z.number().int(),
    minimumValueAccumulated: z.number().int(),
    paymentConfiguration: jsonSchema.describe("Payment configuration."),
    taxConfiguration: jsonSchema.describe("Tax configuration."),
    maskFirstPurchaseData: z.boolean().optional(),
    maxNumberOfWhiteLabelSellers: z.number().int().optional(),
    paymentSystemToCheckFirstInstallment: z.number().int().optional(),
    recaptchaValidation: z.string().optional(),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: VtexCheckoutClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface EmptyInput {
  readonly [key: string]: never;
}

const emptySchema = z.object({}).strict() as z.ZodType<EmptyInput, z.ZodTypeDef, unknown>;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "vtex_processOrder",
    description: "Order processing callback request, made after an order's payment is approved.",
    method: "POST",
    path: "/api/checkout/pub/gatewayCallback/{orderGroup}",
    operationId: "ProcessOrder",
    inputSchema: z
      .object({
        orderGroup: z.string().min(1).describe("Order group, the part of the orderId before the '-'."),
        cookie: z.string().optional().describe("Vtex_CHKO_Auth and CheckoutDataAccess cookies."),
      })
      .strict(),
    handler: (input: { orderGroup: string; cookie?: string }, { client }) =>
      client.processOrder(input.orderGroup, input.cookie),
  }),
  defineTool({
    name: "vtex_createANewCart",
    description: "Get the current shopping cart information or create a new empty cart.",
    method: "GET",
    path: "/api/checkout/pub/orderForm",
    operationId: "CreateANewCart",
    inputSchema: z
      .object({
        forceNewCart: z.boolean().optional().describe("Create a new empty shopping cart."),
      })
      .strict(),
    handler: (input: { forceNewCart?: boolean }, { client }) => client.createANewCart(input),
  }),
  defineTool({
    name: "vtex_getCartInformationById",
    description: "Get all information associated with a given shopping cart.",
    method: "GET",
    path: "/api/checkout/pub/orderForm/{orderFormId}",
    operationId: "GetCartInformationById",
    inputSchema: z
      .object({
        orderFormId,
        refreshOutdatedData: z.boolean().optional().describe("Guarantee that all cart information is updated."),
      })
      .strict(),
    handler: (input: { orderFormId: string; refreshOutdatedData?: boolean }, { client }) =>
      client.getCartInformationById(input.orderFormId, { refreshOutdatedData: input.refreshOutdatedData }),
  }),
  defineTool({
    name: "vtex_addClientPreferences",
    description: "Include client preferences information in a given shopping cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/clientPreferencesData",
    operationId: "AddClientPreferences",
    inputSchema: z
      .object({
        orderFormId,
        locale: z.string().optional().describe("Locale chosen by the shopper."),
        optinNewsLetter: z.boolean().optional().describe("Whether the shopper opted in to the newsletter."),
      })
      .strict(),
    handler: (input: { orderFormId: string; locale?: string; optinNewsLetter?: boolean }, { client }) =>
      client.addClientPreferences(input.orderFormId, {
        locale: input.locale,
        optinNewsLetter: input.optinNewsLetter,
      }),
  }),
  defineTool({
    name: "vtex_addClientProfile",
    description: "Include client profile information in a given shopping cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/clientProfileData",
    operationId: "AddClientProfile",
    inputSchema: z
      .object({
        orderFormId,
        email: z.string().min(1).describe("Customer's email address."),
        firstName: z.string().min(1).describe("Customer's first name."),
        lastName: z.string().min(1).describe("Customer's last name."),
        documentType: z.string().min(1).describe("Type of the document informed by the customer."),
        document: z.string().min(1).describe("Document number informed by the customer."),
        phone: z.string().optional(),
        corporateDocument: z.string().optional(),
        corporateName: z.string().optional(),
        corporatePhone: z.string().optional(),
        isCorporate: z.boolean().optional(),
        stateInscription: z.string().optional(),
        tradeName: z.string().optional(),
      })
      .strict(),
    handler: (
      input: {
        orderFormId: string;
        email: string;
        firstName: string;
        lastName: string;
        documentType: string;
        document: string;
        phone?: string;
        corporateDocument?: string;
        corporateName?: string;
        corporatePhone?: string;
        isCorporate?: boolean;
        stateInscription?: string;
        tradeName?: string;
      },
      { client }
    ) => {
      const { orderFormId: id, ...profile } = input;
      return client.addClientProfile(id, profile);
    },
  }),
  defineTool({
    name: "vtex_addMarketingData",
    description: "Include marketing information in a given shopping cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/marketingData",
    operationId: "AddMarketingData",
    inputSchema: z
      .object({
        orderFormId,
        coupon: z.string().optional(),
        marketingTags: z.array(z.string()).optional(),
        utmCampaign: z.string().optional(),
        utmMedium: z.string().optional(),
        utmSource: z.string().optional(),
        utmiCampaign: z.string().optional(),
        utmiPage: z.string().optional(),
        utmiPart: z.string().optional(),
      })
      .strict(),
    handler: (
      input: {
        orderFormId: string;
        coupon?: string;
        marketingTags?: string[];
        utmCampaign?: string;
        utmMedium?: string;
        utmSource?: string;
        utmiCampaign?: string;
        utmiPage?: string;
        utmiPart?: string;
      },
      { client }
    ) => {
      const { orderFormId: id, ...marketing } = input;
      return client.addMarketingData(id, marketing);
    },
  }),
  defineTool({
    name: "vtex_addMerchantContextData",
    description: "Add merchant context information to the cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/merchantContextData",
    operationId: "AddMerchantContextData",
    inputSchema: z
      .object({
        orderFormId,
        salesAssociateId: z
          .string()
          .optional()
          .describe("Sales associate (seller) identification code, maximum of 100 characters."),
      })
      .strict(),
    handler: (input: { orderFormId: string; salesAssociateId?: string }, { client }) =>
      client.addMerchantContextData(input.orderFormId, {
        salesAssociateData: { salesAssociateId: input.salesAssociateId },
      }),
  }),
  defineTool({
    name: "vtex_addPaymentData",
    description: "Include payment information in a given shopping cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/paymentData",
    operationId: "AddPaymentData",
    inputSchema: z
      .object({
        orderFormId,
        payments: z.array(paymentSchema).optional().describe("Information on each payment chosen by the shopper."),
      })
      .strict(),
    handler: (input: { orderFormId: string; payments?: readonly Payment[] }, { client }) =>
      client.addPaymentData(input.orderFormId, { payments: input.payments }),
  }),
  defineTool({
    name: "vtex_addShippingAddress",
    description: "Include shipping information and/or a selected delivery option in a given shopping cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/shippingData",
    operationId: "AddShippingAddress",
    inputSchema: z
      .object({
        orderFormId,
        clearAddressIfPostalCodeNotFound: z.boolean().optional(),
        logisticsInfo: z.array(logisticsInfoSchema).optional(),
        selectedAddresses: z.array(addressSchema).optional(),
      })
      .strict(),
    handler: (
      input: {
        orderFormId: string;
        clearAddressIfPostalCodeNotFound?: boolean;
        logisticsInfo?: readonly LogisticsInfo[];
        selectedAddresses?: readonly Address[];
      },
      { client }
    ) => {
      const { orderFormId: id, ...shipping } = input;
      return client.addShippingAddress(id, shipping);
    },
  }),
  defineTool({
    name: "vtex_addCoupons",
    description: "Add coupons to a given shopping cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/coupons",
    operationId: "AddCoupons",
    inputSchema: z
      .object({
        orderFormId,
        text: z.string().optional().describe("Existing coupon code."),
      })
      .strict(),
    handler: (input: { orderFormId: string; text?: string }, { client }) =>
      client.addCoupons(input.orderFormId, { text: input.text }),
  }),
  defineTool({
    name: "vtex_setMultipleCustomFieldValues",
    description: "Set multiple custom field values for an app in the orderForm.",
    method: "PUT",
    path: "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}",
    operationId: "SetMultipleCustomFieldValues",
    inputSchema: z
      .object({
        orderFormId,
        appId,
        fields: z.record(jsonSchema).describe("Pairs of field name and field value."),
      })
      .strict(),
    handler: (input: { orderFormId: string; appId: string; fields: Record<string, Json> }, { client }) =>
      client.setMultipleCustomFieldValues(input.orderFormId, input.appId, input.fields),
  }),
  defineTool({
    name: "vtex_setSingleCustomFieldValue",
    description: "Set the value of a single custom field for an app in the orderForm.",
    method: "PUT",
    path: "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}",
    operationId: "SetSingleCustomFieldValue",
    inputSchema: z
      .object({
        orderFormId,
        appId,
        appFieldName,
        value: z.string().describe("New value for the custom field."),
      })
      .strict(),
    handler: (input: { orderFormId: string; appId: string; appFieldName: string; value: string }, { client }) =>
      client.setSingleCustomFieldValue(input.orderFormId, input.appId, input.appFieldName, {
        value: input.value,
      }),
  }),
  defineTool({
    name: "vtex_removeSingleCustomFieldValue",
    description: "Remove the value of a single custom field for an app in the orderForm.",
    method: "DELETE",
    path: "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}",
    operationId: "Removesinglecustomfieldvalue",
    inputSchema: z.object({ orderFormId, appId, appFieldName }).strict(),
    handler: (input: { orderFormId: string; appId: string; appFieldName: string }, { client }) =>
      client.removeSingleCustomFieldValue(input.orderFormId, input.appId, input.appFieldName),
  }),
  defineTool({
    name: "vtex_getCartInstallments",
    description: "Retrieve the possible amounts of installments and values for a cart payment method.",
    method: "GET",
    path: "/api/checkout/pub/orderForm/{orderFormId}/installments",
    operationId: "GetCartInstallments",
    inputSchema: z
      .object({
        orderFormId,
        paymentSystem: z.number().int().describe("ID of the payment method to be consulted."),
      })
      .strict(),
    handler: (input: { orderFormId: string; paymentSystem: number }, { client }) =>
      client.getCartInstallments(input.orderFormId, input.paymentSystem),
  }),
  defineTool({
    name: "vtex_items",
    description: "Add a new item to the shopping cart.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/items",
    operationId: "Items",
    inputSchema: z
      .object({
        orderFormId,
        orderItems: z
          .array(
            z
              .object({
                id: z.string().min(1).describe("The ID of the SKU."),
                quantity: z.number().int().describe("The quantity of the SKU in the cart."),
                seller: z.string().min(1).describe("The seller responsible for the SKU."),
                index: z.number().int().describe("The position of the item in the array."),
                price: z.number().int().optional().describe("Price in cents for a bulk price change."),
              })
              .strict()
          )
          .describe("Array containing the cart items."),
        allowedOutdatedData: z
          .array(z.string())
          .optional()
          .describe("Information that may stay outdated to improve performance."),
      })
      .strict(),
    handler: (
      input: {
        orderFormId: string;
        orderItems: readonly { id: string; quantity: number; seller: string; index: number; price?: number }[];
        allowedOutdatedData?: readonly string[];
      },
      { client }
    ) =>
      client.items(
        input.orderFormId,
        { orderItems: input.orderItems },
        { allowedOutdatedData: input.allowedOutdatedData }
      ),
  }),
  defineTool({
    name: "vtex_removeAllItems",
    description: "Remove all items from a given cart, leaving it empty.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/items/removeAll",
    operationId: "RemoveAllItems",
    inputSchema: z.object({ orderFormId }).strict(),
    handler: (input: { orderFormId: string }, { client }) => client.removeAllItems(input.orderFormId),
  }),
  defineTool({
    name: "vtex_itemsUpdate",
    description: "Change the quantity of items in the cart or remove them (quantity = 0).",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/items/update",
    operationId: "ItemsUpdate",
    inputSchema: z
      .object({
        orderFormId,
        orderItems: z
          .array(
            z
              .object({
                index: z.number().int().describe("The position of the item in the array."),
                quantity: z.number().int().describe("The quantity of the item in the cart."),
              })
              .strict()
          )
          .describe("Array containing the cart items."),
        allowedOutdatedData: z.array(z.string()).optional(),
      })
      .strict(),
    handler: (
      input: {
        orderFormId: string;
        orderItems: readonly { index: number; quantity: number }[];
        allowedOutdatedData?: readonly string[];
      },
      { client }
    ) =>
      client.itemsUpdate(
        input.orderFormId,
        { orderItems: input.orderItems },
        { allowedOutdatedData: input.allowedOutdatedData }
      ),
  }),
  defineTool({
    name: "vtex_priceChange",
    description: "Change the price of an SKU in a cart (requires manual price to be enabled).",
    method: "PUT",
    path: "/api/checkout/pub/orderForm/{orderFormId}/items/{itemIndex}/price",
    operationId: "PriceChange",
    inputSchema: z
      .object({
        orderFormId,
        itemIndex: z.string().min(1).describe("The index of the item in the cart, starting at 0."),
        price: z.number().int().describe("The new price of the item, in cents."),
      })
      .strict(),
    handler: (input: { orderFormId: string; itemIndex: string; price: number }, { client }) =>
      client.priceChange(input.orderFormId, input.itemIndex, { price: input.price }),
  }),
  defineTool({
    name: "vtex_clearorderFormMessages",
    description: "Remove all messages from the messages field of the orderForm.",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/messages/clear",
    operationId: "ClearorderFormMessages",
    inputSchema: z.object({ orderFormId }).strict(),
    handler: (input: { orderFormId: string }, { client }) => client.clearOrderFormMessages(input.orderFormId),
  }),
  defineTool({
    name: "vtex_ignoreProfileData",
    description: "Ignore the shopper's profile data for a given cart.",
    method: "PATCH",
    path: "/api/checkout/pub/orderForm/{orderFormId}/profile",
    operationId: "IgnoreProfileData",
    inputSchema: z
      .object({
        orderFormId,
        ignoreProfileData: z.boolean().optional().describe("Whether profile data should be ignored."),
      })
      .strict(),
    handler: (input: { orderFormId: string; ignoreProfileData?: boolean }, { client }) =>
      client.ignoreProfileData(input.orderFormId, { ignoreProfileData: input.ignoreProfileData }),
  }),
  defineTool({
    name: "vtex_placeOrderFromExistingOrderForm",
    description: "Place an order from an existing cart (orderForm).",
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/transaction",
    operationId: "PlaceOrderFromExistingOrderForm",
    inputSchema: z
      .object({
        orderFormId,
        referenceId: z.string().min(1).describe("ID of the orderForm corresponding to the cart."),
        value: z.number().int().describe("Total value of the order, without separating cents."),
        referenceValue: z.number().int().describe("Reference value of the order for interest calculation."),
        interestValue: z.number().int().describe("Interest rate to be used, if it applies."),
        savePersonalData: z.boolean().optional(),
        optinNewsLetter: z.boolean().optional(),
      })
      .strict(),
    handler: (
      input: {
        orderFormId: string;
        referenceId: string;
        value: number;
        referenceValue: number;
        interestValue: number;
        savePersonalData?: boolean;
        optinNewsLetter?: boolean;
      },
      { client }
    ) => {
      const { orderFormId: id, ...order } = input;
      return client.placeOrderFromExistingOrderForm(id, order);
    },
  }),
  defineTool({
    name: "vtex_cartSimulation",
    description: "Simulate a cart returning prices, availability, rates and logistics information.",
    method: "POST",
    path: "/api/checkout/pub/orderForms/simulation",
    operationId: "CartSimulation",
    inputSchema: z
      .object({
        items: z
          .array(
            z
              .object({
                id: z.string().min(1).describe("The SKU ID."),
                quantity: z.number().int().describe("Quantity of the SKU."),
                seller: z.string().min(1).describe("ID of the seller responsible for the SKU."),
              })
              .strict()
          )
          .optional(),
        country: z.string().optional().describe("Three letter ISO code of the shipping country."),
        postalCode: z.string().optional(),
        geoCoordinates: z.array(z.number()).optional(),
        RnbBehavior: z.number().int().optional().describe("Which promotions apply to the simulation."),
        sc: z.number().int().optional().describe("Trade policy (sales channel) identification."),
      })
      .strict(),
    handler: (
      input: {
        items?: readonly { id: string; quantity: number; seller: string }[];
        country?: string;
        postalCode?: string;
        geoCoordinates?: readonly number[];
        RnbBehavior?: number;
        sc?: number;
      },
      { client }
    ) => {
      const { RnbBehavior, sc, items, country, postalCode, geoCoordinates } = input;
      return client.cartSimulation(
        { items, country, postalCode, geoCoordinates },
        { RnbBehavior, sc }
      );
    },
  }),
  defineTool({
    name: "vtex_placeOrder",
    description: "Place an order from the cart data sent in the request body.",
    method: "PUT",
    path: "/api/checkout/pub/orders",
    operationId: "PlaceOrder",
    inputSchema: z
      .object({
        clientProfileData: jsonSchema,
        items: z.array(jsonSchema),
        paymentData: jsonSchema,
        shippingData: jsonSchema,
        marketingData: jsonSchema.optional(),
        openTextField: z.string().optional(),
        salesAssociateData: jsonSchema.optional(),
        sc: z.number().int().optional().describe("Trade policy (sales channel) identification."),
      })
      .strict(),
    handler: (
      input: {
        clientProfileData: Json;
        items: readonly Json[];
        paymentData: Json;
        shippingData: Json;
        marketingData?: Json;
        openTextField?: string;
        salesAssociateData?: Json;
        sc?: number;
      },
      { client }
    ) => {
      const { sc, ...order } = input;
      return client.placeOrder(order, { sc });
    },
  }),
  defineTool({
    name: "vtex_listPickupPointsByLocation",
    description: "List pickup points available for a given delivery location.",
    method: "GET",
    path: "/api/checkout/pub/pickup-points",
    operationId: "ListPickupPpointsByLocation",
    inputSchema: z
      .object({
        geoCoordinates,
        postalCode: z.string().optional(),
        countryCode: z.string().optional(),
      })
      .partial()
      .strict(),
    handler: (
      input: { geoCoordinates?: readonly string[]; postalCode?: string; countryCode?: string },
      { client }
    ) => client.listPickupPointsByLocation(input),
  }),
  defineTool({
    name: "vtex_getAddressByPostalCode",
    description: "Get the address information for a given postal code and country.",
    method: "GET",
    path: "/api/checkout/pub/postal-code/{countryCode}/{postalCode}",
    operationId: "GetAddressByPostalCode",
    inputSchema: z
      .object({
        countryCode: z.string().min(1).describe("Three letter ISO code of the country."),
        postalCode: z.string().min(1).describe("Postal code of the address."),
      })
      .strict(),
    handler: (input: { countryCode: string; postalCode: string }, { client }) =>
      client.getAddressByPostalCode(input.countryCode, input.postalCode),
  }),
  defineTool({
    name: "vtex_getClientProfileByEmail",
    description: "Retrieve the client profile information for a given email address.",
    method: "GET",
    path: "/api/checkout/pub/profiles",
    operationId: "GetClientProfileByEmail",
    inputSchema: z.object({ email: z.string().min(1).describe("Email address of the client.") }).strict(),
    handler: (input: { email: string }, { client }) => client.getClientProfileByEmail(input.email),
  }),
  defineTool({
    name: "vtex_getSellersByRegion",
    description: "Get the list of sellers serving a specific delivery region or address.",
    method: "GET",
    path: "/api/checkout/pub/regions/{regionId}",
    operationId: "GetSellersByRegion",
    inputSchema: z
      .object({
        regionId: z.string().min(1).describe("ID of the region given by the Seller By Region endpoint."),
        country: z.string().optional().describe("Three letter ISO code of the country."),
        postalCode: z.string().optional(),
        geoCoordinates: geoCoordinates.optional(),
      })
      .strict(),
    handler: (
      input: { regionId: string; country?: string; postalCode?: string; geoCoordinates?: readonly string[] },
      { client }
    ) => {
      const { regionId, ...query } = input;
      return client.getSellersByRegion(regionId, query);
    },
  }),
  defineTool({
    name: "vtex_getorderFormconfiguration",
    description: "Get the orderForm configuration for the account.",
    method: "GET",
    path: "/api/checkout/pvt/configuration/orderForm",
    operationId: "GetorderFormconfiguration",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.getOrderFormConfiguration(),
  }),
  defineTool({
    name: "vtex_updateorderFormconfiguration",
    description: "Update the orderForm configuration for the account.",
    method: "POST",
    path: "/api/checkout/pvt/configuration/orderForm",
    operationId: "UpdateorderFormconfiguration",
    inputSchema: orderFormConfigurationSchema,
    handler: (input: OrderFormConfiguration, { client }) => client.updateOrderFormConfiguration(input),
  }),
  defineTool({
    name: "vtex_getWindowToChangeSeller",
    description: "Get the window to change seller configuration.",
    method: "GET",
    path: "/api/checkout/pvt/configuration/window-to-change-seller",
    operationId: "GetWindowToChangeSeller",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.getWindowToChangeSeller(),
  }),
  defineTool({
    name: "vtex_updateWindowToChangeSeller",
    description: "Update the window to change seller configuration.",
    method: "POST",
    path: "/api/checkout/pvt/configuration/window-to-change-seller",
    operationId: "UpdateWindowToChangeSeller",
    inputSchema: z
      .object({
        waitingTime: z.number().int().describe("Number of days to wait before changing the seller."),
      })
      .strict(),
    handler: (input: { waitingTime: number }, { client }) => client.updateWindowToChangeSeller(input.waitingTime),
  }),
  defineTool({
    name: "vtex_removeAllPersonalData",
    description: "Remove all personal data from the orderForm, turning it into an anonymous user cart.",
    method: "GET",
    path: "/checkout/changeToAnonymousUser/{orderFormId}",
    operationId: "Removeallpersonaldata",
    inputSchema: z.object({ orderFormId }).strict(),
    handler: (input: { orderFormId: string }, { client }) => client.removeAllPersonalData(input.orderFormId),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new VtexCheckoutClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

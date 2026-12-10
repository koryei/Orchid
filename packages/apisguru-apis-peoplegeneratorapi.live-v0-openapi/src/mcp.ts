import { z } from "zod";
import {
  PeopleGeneratorClient,
  type Address,
  type ClientOptions,
  type Lifestory,
  type Person,
} from "./client.js";

export const NoInput = z.object({}).strict();
export type NoInput = z.infer<typeof NoInput>;

export const PersonNumberInput = z
  .object({
    number: z
      .number()
      .int()
      .min(-2147483648)
      .max(2147483647)
      .describe("Signed 32-bit person identifier used in the path."),
  })
  .strict();
export type PersonNumberInput = z.infer<typeof PersonNumberInput>;

export interface SafeParseSuccess {
  readonly success: true;
  readonly data: unknown;
}

export interface SafeParseFailure {
  readonly success: false;
  readonly error: { readonly message: string };
}

export type SafeParseResult = SafeParseSuccess | SafeParseFailure;

export interface McpInputSchema {
  safeParse(input: unknown): SafeParseResult;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: McpInputSchema;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface NoParamDescriptor {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly invoke: (client: PeopleGeneratorClient) => Promise<unknown>;
}

interface NumberDescriptor {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly invoke: (client: PeopleGeneratorClient, number: number) => Promise<string[]>;
}

const NO_PARAM_ROUTES: readonly NoParamDescriptor[] = [
  {
    name: "generate_address",
    description: "Generate a random postal address with street, city, state, zip, country and geonames id.",
    path: "/api/address",
    operationId: "generateAddress",
    invoke: (client: PeopleGeneratorClient): Promise<Address> => client.generateAddress(),
  },
  {
    name: "generate_address_trailing",
    description: "Generate a random postal address, using the trailing-slash variant of the address route.",
    path: "/api/address/",
    operationId: "generateAddress_1",
    invoke: (client: PeopleGeneratorClient): Promise<Address> => client.generateAddressTrailing(),
  },
  {
    name: "generate_life_story",
    description: "Generate a random person together with a narrative life story.",
    path: "/api/lifestory",
    operationId: "generateLifeStory_1",
    invoke: (client: PeopleGeneratorClient): Promise<Lifestory> => client.generateLifeStory(),
  },
  {
    name: "generate_life_story_trailing",
    description: "Generate a random person and life story, using the trailing-slash variant of the route.",
    path: "/api/lifestory/",
    operationId: "generateLifeStory",
    invoke: (client: PeopleGeneratorClient): Promise<Lifestory> => client.generateLifeStoryTrailing(),
  },
  {
    name: "generate_person",
    description: "Generate a fully populated random person: address, demographics, job, income and more.",
    path: "/api/person",
    operationId: "getPerson_1",
    invoke: (client: PeopleGeneratorClient): Promise<Person> => client.getPerson(),
  },
  {
    name: "generate_person_trailing",
    description: "Generate a fully populated random person, using the trailing-slash variant of the route.",
    path: "/api/person/",
    operationId: "getPerson",
    invoke: (client: PeopleGeneratorClient): Promise<Person> => client.getPersonTrailing(),
  },
  {
    name: "person_age",
    description: "Generate a random age in years for a person.",
    path: "/api/person/age",
    operationId: "age_1",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.age(),
  },
  {
    name: "person_age_trailing",
    description: "Generate a random age in years, using the trailing-slash variant of the route.",
    path: "/api/person/age/",
    operationId: "age",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.ageTrailing(),
  },
  {
    name: "person_blood_type",
    description: "Generate a random blood type for a person.",
    path: "/api/person/bloodtype",
    operationId: "bloodtype_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.bloodType(),
  },
  {
    name: "person_blood_type_trailing",
    description: "Generate a random blood type, using the trailing-slash variant of the route.",
    path: "/api/person/bloodtype/",
    operationId: "bloodtype",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.bloodTypeTrailing(),
  },
  {
    name: "person_credit_card_number",
    description: "Generate a synthetic credit card number for a person.",
    path: "/api/person/creditcardnumber",
    operationId: "creditcardnumber",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.creditCardNumber(),
  },
  {
    name: "person_credit_card_number_trailing",
    description: "Generate a synthetic credit card number, using the trailing-slash variant of the route.",
    path: "/api/person/creditcardnumber/",
    operationId: "creditcardnumber_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.creditCardNumberTrailing(),
  },
  {
    name: "person_credit_score",
    description: "Generate a random credit score for a person.",
    path: "/api/person/creditscore",
    operationId: "creditscore_1",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.creditScore(),
  },
  {
    name: "person_credit_score_trailing",
    description: "Generate a random credit score, using the trailing-slash variant of the route.",
    path: "/api/person/creditscore/",
    operationId: "creditscore",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.creditScoreTrailing(),
  },
  {
    name: "person_email",
    description: "Generate a random email address for a person.",
    path: "/api/person/email",
    operationId: "email",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.email(),
  },
  {
    name: "person_email_trailing",
    description: "Generate a random email address, using the trailing-slash variant of the route.",
    path: "/api/person/email/",
    operationId: "email_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.emailTrailing(),
  },
  {
    name: "person_eye_color",
    description: "Generate a random eye color for a person.",
    path: "/api/person/eyecolor",
    operationId: "eyecolor_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.eyeColor(),
  },
  {
    name: "person_eye_color_trailing",
    description: "Generate a random eye color, using the trailing-slash variant of the route.",
    path: "/api/person/eyecolor/",
    operationId: "eyecolor",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.eyeColorTrailing(),
  },
  {
    name: "person_gender",
    description: "Generate a random gender for a person.",
    path: "/api/person/gender",
    operationId: "gender",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.gender(),
  },
  {
    name: "person_gender_trailing",
    description: "Generate a random gender, using the trailing-slash variant of the route.",
    path: "/api/person/gender/",
    operationId: "gender_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.genderTrailing(),
  },
  {
    name: "person_gpa",
    description: "Generate a random grade point average for a person.",
    path: "/api/person/gpa",
    operationId: "gpa",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.gpa(),
  },
  {
    name: "person_gpa_trailing",
    description: "Generate a random grade point average, using the trailing-slash variant of the route.",
    path: "/api/person/gpa/",
    operationId: "gpa_1",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.gpaTrailing(),
  },
  {
    name: "person_has_children",
    description: "Generate whether a person has children.",
    path: "/api/person/haschildren",
    operationId: "haschildren_1",
    invoke: (client: PeopleGeneratorClient): Promise<boolean> => client.hasChildren(),
  },
  {
    name: "person_has_children_trailing",
    description: "Generate whether a person has children, using the trailing-slash variant of the route.",
    path: "/api/person/haschildren/",
    operationId: "haschildren",
    invoke: (client: PeopleGeneratorClient): Promise<boolean> => client.hasChildrenTrailing(),
  },
  {
    name: "person_has_degree",
    description: "Generate whether a person holds a degree.",
    path: "/api/person/hasdegree",
    operationId: "hasdegree",
    invoke: (client: PeopleGeneratorClient): Promise<boolean> => client.hasDegree(),
  },
  {
    name: "person_has_degree_trailing",
    description: "Generate whether a person holds a degree, using the trailing-slash variant of the route.",
    path: "/api/person/hasdegree/",
    operationId: "hasdegree_1",
    invoke: (client: PeopleGeneratorClient): Promise<boolean> => client.hasDegreeTrailing(),
  },
  {
    name: "person_height",
    description: "Generate a random height in centimetres for a person.",
    path: "/api/person/height",
    operationId: "height",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.height(),
  },
  {
    name: "person_height_trailing",
    description: "Generate a random height in centimetres, using the trailing-slash variant of the route.",
    path: "/api/person/height/",
    operationId: "height_1",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.heightTrailing(),
  },
  {
    name: "person_income",
    description: "Generate a random yearly income in US dollars for a person.",
    path: "/api/person/income",
    operationId: "income",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.income(),
  },
  {
    name: "person_income_trailing",
    description: "Generate a random yearly income, using the trailing-slash variant of the route.",
    path: "/api/person/income/",
    operationId: "income_1",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.incomeTrailing(),
  },
  {
    name: "person_job",
    description: "Generate a random job title for a person.",
    path: "/api/person/job",
    operationId: "job",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.job(),
  },
  {
    name: "person_job_trailing",
    description: "Generate a random job title, using the trailing-slash variant of the route.",
    path: "/api/person/job/",
    operationId: "job_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.jobTrailing(),
  },
  {
    name: "person_marital_status",
    description: "Generate the marital status of a person.",
    path: "/api/person/maritalstatus",
    operationId: "maritalstatus_1",
    invoke: (client: PeopleGeneratorClient): Promise<boolean> => client.maritalStatus(),
  },
  {
    name: "person_marital_status_trailing",
    description: "Generate the marital status of a person, using the trailing-slash variant of the route.",
    path: "/api/person/maritalstatus/",
    operationId: "maritalstatus",
    invoke: (client: PeopleGeneratorClient): Promise<boolean> => client.maritalStatusTrailing(),
  },
  {
    name: "person_name",
    description: "Generate a random full name for a person.",
    path: "/api/person/name",
    operationId: "name_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.name(),
  },
  {
    name: "person_name_trailing",
    description: "Generate a random full name, using the trailing-slash variant of the route.",
    path: "/api/person/name/",
    operationId: "name",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.nameTrailing(),
  },
  {
    name: "person_political_leaning",
    description: "Generate a political leaning score between the two extremes.",
    path: "/api/person/politicalleaning",
    operationId: "politicalLeaning",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.politicalLeaning(),
  },
  {
    name: "person_political_leaning_trailing",
    description: "Generate a political leaning score, using the trailing-slash variant of the route.",
    path: "/api/person/politicalleaning/",
    operationId: "politicalLeaning_1",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.politicalLeaningTrailing(),
  },
  {
    name: "person_religion",
    description: "Generate a random religion for a person.",
    path: "/api/person/religion",
    operationId: "religion_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.religion(),
  },
  {
    name: "person_religion_trailing",
    description: "Generate a random religion, using the trailing-slash variant of the route.",
    path: "/api/person/religion/",
    operationId: "religion",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.religionTrailing(),
  },
  {
    name: "person_username",
    description: "Generate a random username for a person.",
    path: "/api/person/username",
    operationId: "username_1",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.username(),
  },
  {
    name: "person_username_trailing",
    description: "Generate a random username, using the trailing-slash variant of the route.",
    path: "/api/person/username/",
    operationId: "username",
    invoke: (client: PeopleGeneratorClient): Promise<string> => client.usernameTrailing(),
  },
  {
    name: "person_weight",
    description: "Generate a random weight in kilograms for a person.",
    path: "/api/person/weight",
    operationId: "weight",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.weight(),
  },
  {
    name: "person_weight_trailing",
    description: "Generate a random weight in kilograms, using the trailing-slash variant of the route.",
    path: "/api/person/weight/",
    operationId: "weight_1",
    invoke: (client: PeopleGeneratorClient): Promise<number> => client.weightTrailing(),
  },
];

const NUMBER_ROUTES: readonly NumberDescriptor[] = [
  {
    name: "compressed_person",
    description: "Return a compressed, byte-encoded representation of the person with the given number.",
    path: "/api/person/{number}",
    operationId: "getCompressedPerson_1",
    invoke: (client: PeopleGeneratorClient, number: number): Promise<string[]> =>
      client.getCompressedPerson(number),
  },
  {
    name: "compressed_person_trailing",
    description:
      "Return a compressed, byte-encoded representation of a person, using the trailing-slash variant of the route.",
    path: "/api/person/{number}/",
    operationId: "getCompressedPerson",
    invoke: (client: PeopleGeneratorClient, number: number): Promise<string[]> =>
      client.getCompressedPersonTrailing(number),
  },
];

function buildNoParamTool(descriptor: NoParamDescriptor, options: ClientOptions): McpTool {
  return {
    name: descriptor.name,
    description: descriptor.description,
    method: "GET",
    path: descriptor.path,
    operationId: descriptor.operationId,
    inputSchema: NoInput,
    handler: async (input: unknown): Promise<unknown> => {
      NoInput.parse(input);
      return descriptor.invoke(new PeopleGeneratorClient(options));
    },
  };
}

function buildNumberTool(descriptor: NumberDescriptor, options: ClientOptions): McpTool {
  return {
    name: descriptor.name,
    description: descriptor.description,
    method: "GET",
    path: descriptor.path,
    operationId: descriptor.operationId,
    inputSchema: PersonNumberInput,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = PersonNumberInput.parse(input);
      return descriptor.invoke(new PeopleGeneratorClient(options), parsed.number);
    },
  };
}

export function createTools(options: ClientOptions = {}): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const descriptor of NO_PARAM_ROUTES) {
    tools.push(buildNoParamTool(descriptor, options));
  }
  for (const descriptor of NUMBER_ROUTES) {
    tools.push(buildNumberTool(descriptor, options));
  }
  return tools;
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string, options: ClientOptions = {}): McpTool | undefined {
  return createTools(options).find((tool) => tool.name === name);
}

export function findToolByPath(path: string, options: ClientOptions = {}): McpTool | undefined {
  return createTools(options).find((tool) => tool.path === path);
}

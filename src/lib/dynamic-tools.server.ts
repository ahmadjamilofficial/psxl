import { tool } from "ai";
import { z } from "zod";

const MAX_STEPS = 20;
const MAX_INPUT_FIELDS = 16;
const MAX_ARRAY_ITEMS = 1_000;
const MAX_STRING_LENGTH = 10_000;
const MAX_STEP_OUTPUT_CHARS = 32_000;

const inputFieldSchema = z.object({
  type: z.enum(["number", "string", "boolean", "number_array", "string_array"]),
  required: z.boolean().default(true),
  description: z.string().max(240).optional(),
}).strict();

const valueRefSchema = z.union([
  z.object({ input: z.string().min(1).max(64) }).strict(),
  z.object({ step: z.string().min(1).max(64) }).strict(),
  z.object({ value: z.union([z.string(), z.number(), z.boolean(), z.null()]) }).strict(),
]);

const operationSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]{0,47}$/),
  op: z.enum([
    "add", "subtract", "multiply", "divide", "percent_change", "round",
    "sum", "mean", "min", "max", "count", "unique", "sort_asc",
    "sort_desc", "take", "filter_gt", "filter_lt", "concat", "uppercase", "lowercase",
  ]),
  args: z.array(valueRefSchema).min(1).max(4),
}).strict();

const definitionSchema = z.object({
  name: z.string().regex(/^custom_[a-z][a-z0-9_]{1,43}$/).max(52),
  description: z.string().min(8).max(500),
  inputs: z.record(z.string().regex(/^[a-z][a-zA-Z0-9_]{0,47}$/), inputFieldSchema),
  steps: z.array(operationSchema).min(1).max(MAX_STEPS),
}).strict();

export type DynamicToolDefinition = z.infer<typeof definitionSchema>;

interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}
interface CapabilityQuery extends PromiseLike<QueryResult> {
  select(columns: string): CapabilityQuery;
  insert(values: Record<string, unknown>): CapabilityQuery;
  eq(column: string, value: string): CapabilityQuery;
  limit(count: number): CapabilityQuery;
  maybeSingle(): Promise<QueryResult>;
  single(): Promise<QueryResult>;
}
interface CapabilityClient {
  from(table: string): CapabilityQuery;
}

export interface DynamicToolStore {
  save(definition: DynamicToolDefinition, orgId: string, userId: string): Promise<void>;
  get(name: string, orgId: string): Promise<DynamicToolDefinition | null>;
  list(orgId: string): Promise<Array<{ name: string; description: string }>>;
}

export function validateDynamicToolDefinition(raw: unknown): DynamicToolDefinition {
  const parsed = definitionSchema.parse(raw);
  const inputNames = Object.keys(parsed.inputs);
  if (inputNames.length > MAX_INPUT_FIELDS) throw new Error(`A custom tool can define at most ${MAX_INPUT_FIELDS} inputs.`);
  if (JSON.stringify(parsed).length > 16_000) throw new Error("A custom tool definition cannot exceed 16 KB.");
  const ids = new Set<string>();
  for (const step of parsed.steps) {
    const exactArgs: Partial<Record<DynamicToolDefinition["steps"][number]["op"], number[]>> = {
      add: [2], subtract: [2], multiply: [2], divide: [2], percent_change: [2],
      round: [1, 2], sum: [1], mean: [1], min: [1], max: [1], count: [1],
      unique: [1], sort_asc: [1], sort_desc: [1], take: [2],
      filter_gt: [2], filter_lt: [2], concat: [1, 2, 3, 4], uppercase: [1], lowercase: [1],
    };
    if (!exactArgs[step.op]?.includes(step.args.length)) {
      throw new Error(`Operation "${step.op}" received an invalid number of arguments.`);
    }
    if (ids.has(step.id)) throw new Error(`Duplicate step id: ${step.id}`);
    for (const ref of step.args) {
      if ("input" in ref && !Object.hasOwn(parsed.inputs, ref.input)) {
        throw new Error(`Step "${step.id}" references unknown input "${ref.input}".`);
      }
      if ("step" in ref && !ids.has(ref.step)) {
        throw new Error(`Step "${step.id}" must reference an earlier step; "${ref.step}" is unavailable.`);
      }
    }
    ids.add(step.id);
  }
  return parsed;
}

function validateInput(definition: DynamicToolDefinition, input: Record<string, unknown>) {
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(definition.inputs, key)) throw new Error(`Unexpected input field: ${key}`);
  }
  for (const [name, field] of Object.entries(definition.inputs)) {
    const value = input[name];
    if (value === undefined || value === null) {
      if (field.required) throw new Error(`Missing required input: ${name}`);
      continue;
    }
    if (field.type === "number" && (typeof value !== "number" || !Number.isFinite(value))) {
      throw new Error(`Input "${name}" must be a finite number.`);
    }
    if (field.type === "string" && (typeof value !== "string" || value.length > MAX_STRING_LENGTH)) {
      throw new Error(`Input "${name}" must be a string no longer than ${MAX_STRING_LENGTH} characters.`);
    }
    if (field.type === "boolean" && typeof value !== "boolean") throw new Error(`Input "${name}" must be a boolean.`);
    if (field.type === "number_array" && (!Array.isArray(value) || value.length > MAX_ARRAY_ITEMS || value.some((item) => typeof item !== "number" || !Number.isFinite(item)))) {
      throw new Error(`Input "${name}" must be an array of at most ${MAX_ARRAY_ITEMS} finite numbers.`);
    }
    if (field.type === "string_array" && (!Array.isArray(value) || value.length > MAX_ARRAY_ITEMS || value.some((item) => typeof item !== "string" || item.length > MAX_STRING_LENGTH))) {
      throw new Error(`Input "${name}" must be an array of at most ${MAX_ARRAY_ITEMS} strings.`);
    }
  }
}

function finite(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label} must resolve to a finite number.`);
  return value;
}

function evaluateOperation(op: DynamicToolDefinition["steps"][number]["op"], args: unknown[]): unknown {
  const numeric = (index: number) => finite(args[index], `Argument ${index + 1}`);
  const array = (index = 0) => {
    const value = args[index];
    if (!Array.isArray(value) || value.length > MAX_ARRAY_ITEMS) throw new Error("This operation requires a bounded array input.");
    return value as unknown[];
  };
  switch (op) {
    case "add": return numeric(0) + numeric(1);
    case "subtract": return numeric(0) - numeric(1);
    case "multiply": return numeric(0) * numeric(1);
    case "divide": {
      const divisor = numeric(1);
      if (divisor === 0) throw new Error("Division by zero is not allowed.");
      return numeric(0) / divisor;
    }
    case "percent_change": {
      const previous = numeric(0);
      if (previous === 0) throw new Error("Percent change is undefined when the starting value is zero.");
      return ((numeric(1) - previous) / Math.abs(previous)) * 100;
    }
    case "round": {
      const digits = args.length > 1 ? Math.trunc(numeric(1)) : 2;
      if (digits < 0 || digits > 10) throw new Error("Round precision must be between 0 and 10.");
      const factor = 10 ** digits;
      return Math.round((numeric(0) + Number.EPSILON) * factor) / factor;
    }
    case "sum": return array().reduce<number>((total, item) => total + finite(item, "Array item"), 0);
    case "mean": {
      const values = array().map((item) => finite(item, "Array item"));
      if (!values.length) throw new Error("Mean requires at least one value.");
      return values.reduce((total, value) => total + value, 0) / values.length;
    }
    case "min": return Math.min(...array().map((item) => finite(item, "Array item")));
    case "max": return Math.max(...array().map((item) => finite(item, "Array item")));
    case "count": return array().length;
    case "unique": return [...new Map(array().map((item) => [JSON.stringify(item), item])).values()];
    case "sort_asc": return [...array()].sort((a, b) => finite(a, "Array item") - finite(b, "Array item"));
    case "sort_desc": return [...array()].sort((a, b) => finite(b, "Array item") - finite(a, "Array item"));
    case "take": {
      const count = Math.trunc(numeric(1));
      if (count < 0 || count > MAX_ARRAY_ITEMS) throw new Error("Take count is outside the allowed range.");
      return array().slice(0, count);
    }
    case "filter_gt": return array().filter((item) => finite(item, "Array item") > numeric(1));
    case "filter_lt": return array().filter((item) => finite(item, "Array item") < numeric(1));
    case "concat": {
      if (args.some((value) => typeof value !== "string")) throw new Error("Concat accepts strings only.");
      const result = (args as string[]).join("");
      if (result.length > MAX_STRING_LENGTH) throw new Error("Concatenated text exceeds the output limit.");
      return result;
    }
    case "uppercase":
      if (typeof args[0] !== "string") throw new Error("Uppercase accepts a string.");
      return args[0].toUpperCase();
    case "lowercase":
      if (typeof args[0] !== "string") throw new Error("Lowercase accepts a string.");
      return args[0].toLowerCase();
  }
}

export function executeDynamicTool(
  definitionInput: unknown,
  input: Record<string, unknown>,
): { result: unknown; steps: Record<string, unknown> } {
  const definition = validateDynamicToolDefinition(definitionInput);
  validateInput(definition, input);
  const outputs: Record<string, unknown> = {};
  const resolve = (ref: z.infer<typeof valueRefSchema>): unknown => {
    if ("input" in ref) return input[ref.input];
    if ("step" in ref) return outputs[ref.step];
    return ref.value;
  };
  for (const step of definition.steps) {
    const values = step.args.map(resolve);
    const result = evaluateOperation(step.op, values);
    if (typeof result === "number" && !Number.isFinite(result)) throw new Error(`Step "${step.id}" produced a non-finite number.`);
    if (JSON.stringify(result).length > MAX_STEP_OUTPUT_CHARS) {
      throw new Error(`Step "${step.id}" exceeded the ${MAX_STEP_OUTPUT_CHARS}-character output limit.`);
    }
    outputs[step.id] = result;
  }
  const lastStep = definition.steps[definition.steps.length - 1]!;
  return { result: outputs[lastStep.id], steps: outputs };
}

export function createDynamicToolStore(clientInput: unknown): DynamicToolStore {
  const client = clientInput as CapabilityClient;
  return {
    async save(definition, orgId, userId) {
      const existing = await this.list(orgId);
      if (existing.length >= 100) throw new Error("This organisation has reached the 100 custom-tool limit.");
      if (existing.some((item) => item.name === definition.name)) {
        throw new Error(`A tool named "${definition.name}" already exists. Choose a new name or reuse the existing tool.`);
      }
      const { error } = await client.from("agent_capabilities").insert({
        org_id: orgId,
        name: definition.name,
        description: definition.description,
        definition,
        status: "active",
        created_by: userId,
      }).select("name").single();
      if (error) throw new Error(error.message);
    },
    async get(name, orgId) {
      const { data, error } = await client.from("agent_capabilities")
        .select("definition").eq("org_id", orgId).eq("name", name).eq("status", "active").maybeSingle();
      if (error) throw new Error(error.message);
      if (!data || typeof data !== "object" || !("definition" in data)) return null;
      return validateDynamicToolDefinition((data as { definition: unknown }).definition);
    },
    async list(orgId) {
      const { data, error } = await client.from("agent_capabilities")
        .select("name,description").eq("org_id", orgId).eq("status", "active").limit(100);
      if (error) throw new Error(error.message);
      return Array.isArray(data) ? data.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const item = row as Record<string, unknown>;
        return typeof item.name === "string" && typeof item.description === "string"
          ? [{ name: item.name, description: item.description }] : [];
      }) : [];
    },
  };
}

export function createDynamicToolCapabilities(store: DynamicToolStore, orgId: string, userId: string) {
  return {
    list_dynamic_tools: tool({
      description: "List reusable custom tools already created in this organisation. Discover and reuse an existing tool before creating another one.",
      inputSchema: z.object({}),
      execute: async () => ({ tools: await store.list(orgId) }),
    }),
    create_dynamic_tool: tool({
      description: "Create a reusable deterministic custom tool when no existing PSXL capability can complete a computation or transformation. Design a small validated JSON workflow using only the supported operations; include representative testInput, execute the test before saving, and use a custom_ prefixed unique name. This does not generate or execute arbitrary JavaScript, shell commands, network requests, or database writes.",
      inputSchema: z.object({
        definition: definitionSchema,
        testInput: z.record(
          z.string(),
          z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.null(),
            z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])),
          ]),
        ),
      }),
      execute: async ({ definition: rawDefinition, testInput }) => {
        const definition = validateDynamicToolDefinition(rawDefinition);
        const test = executeDynamicTool(definition, testInput);
        try {
          await store.save(definition, orgId, userId);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (/duplicate|unique|already exists/i.test(message)) {
            throw new Error(`A tool named "${definition.name}" already exists. Choose a new name or reuse the existing tool.`);
          }
          throw error;
        }
        return { created: true, name: definition.name, description: definition.description, testPassed: true, testResult: test.result };
      },
    }),
    run_dynamic_tool: tool({
      description: "Execute a previously created custom_ tool by name with JSON inputs. Use only after checking the tool exists; the tool definition is validated again before every execution.",
      inputSchema: z.object({
        name: z.string().regex(/^custom_[a-z][a-z0-9_]{1,43}$/),
        input: z.record(z.string(), z.unknown()),
      }),
      execute: async ({ name, input }) => {
        const definition = await store.get(name, orgId);
        if (!definition) throw new Error(`No active custom tool named "${name}" exists in this organisation.`);
        const execution = executeDynamicTool(definition, input);
        return { name, result: execution.result, steps: execution.steps };
      },
    }),
  };
}

export const __dynamicToolTestUtils = { definitionSchema, evaluateOperation };

import { describe, expect, it } from "vitest";
import {
  executeDynamicTool,
  validateDynamicToolDefinition,
} from "./dynamic-tools.server";

const sumTool = {
  name: "custom_sum_returns",
  description: "Calculate the sum and average of a numeric series.",
  inputs: { values: { type: "number_array", required: true } },
  steps: [
    { id: "total", op: "sum", args: [{ input: "values" }] },
    { id: "average", op: "mean", args: [{ input: "values" }] },
  ],
};

describe("PSXL dynamic tool runtime", () => {
  it("validates and executes a generated multi-step tool", () => {
    const result = executeDynamicTool(sumTool, { values: [2, 4, 6] });
    expect(result.result).toBe(4);
    expect(result.steps["total"]).toBe(12);
    expect(result.steps["average"]).toBe(4);
  });

  it("rejects unknown inputs and missing required fields", () => {
    expect(() => executeDynamicTool(sumTool, {})).toThrow(/Missing required input/);
    expect(() => executeDynamicTool(sumTool, { values: [1], extra: true })).toThrow(/Unexpected input/);
  });

  it("rejects forward references and duplicate step identifiers", () => {
    expect(() => validateDynamicToolDefinition({
      ...sumTool,
      steps: [{ id: "first", op: "add", args: [{ step: "later" }, { value: 1 }] }],
    })).toThrow(/earlier step/);
    expect(() => validateDynamicToolDefinition({
      ...sumTool,
      steps: [
        { id: "same", op: "add", args: [{ value: 1 }, { value: 2 }] },
        { id: "same", op: "add", args: [{ value: 2 }, { value: 3 }] },
      ],
    })).toThrow(/Duplicate step/);
  });

  it("blocks division by zero and non-finite values", () => {
    expect(() => executeDynamicTool({
      ...sumTool,
      steps: [{ id: "quotient", op: "divide", args: [{ value: 4 }, { value: 0 }] }],
    }, { values: [1] })).toThrow(/Division by zero/);
    expect(() => executeDynamicTool({
      ...sumTool,
      steps: [{ id: "bad", op: "multiply", args: [{ value: Number.MAX_VALUE }, { value: Number.MAX_VALUE }] }],
    }, { values: [1] })).toThrow(/non-finite/);
  });

  it("bounds arrays and text outputs", () => {
    expect(() => executeDynamicTool(sumTool, { values: Array.from({ length: 1001 }, () => 1) })).toThrow(/array of at most 1000/);
    expect(() => executeDynamicTool({
      ...sumTool,
      inputs: { text: { type: "string", required: true } },
      steps: [{ id: "upper", op: "uppercase", args: [{ input: "text" }] }],
    }, { text: "x".repeat(10_001) })).toThrow(/no longer than/);
  });

  it("rejects operations with the wrong number of arguments", () => {
    expect(() => validateDynamicToolDefinition({
      ...sumTool,
      steps: [{ id: "broken", op: "add", args: [{ value: 1 }] }],
    })).toThrow(/invalid number of arguments/);
  });

  it("caps generated tool output size", () => {
    expect(() => executeDynamicTool({
      name: "custom_large_output",
      description: "Test the maximum generated tool output size.",
      inputs: { values: { type: "string_array", required: true } },
      steps: [{ id: "unique", op: "unique", args: [{ input: "values" }] }],
    }, { values: ["a".repeat(10_000), "b".repeat(10_000), "c".repeat(10_000), "d".repeat(10_000)] }))
      .toThrow(/output limit/);
  });

  it("supports chained calculations and numeric filtering", () => {
    const definition = {
      ...sumTool,
      steps: [
        { id: "positive", op: "filter_gt", args: [{ input: "values" }, { value: 0 }] },
        { id: "total", op: "sum", args: [{ step: "positive" }] },
        { id: "rounded", op: "round", args: [{ step: "total" }, { value: 1 }] },
      ],
    };
    expect(executeDynamicTool(definition, { values: [-2, 1.24, 2.26] }).result).toBe(3.5);
  });
});

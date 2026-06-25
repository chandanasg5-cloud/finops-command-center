import { expect, test } from "vitest";
import { generateDataset } from "../data/generate";
import { computeMetrics } from "../finance/metrics";
import { presetQuestions } from "./questions";

const qa = presetQuestions(computeMetrics(generateDataset()));

test("returns answered preset questions", () => {
  expect(qa.length).toBeGreaterThanOrEqual(3);
  for (const item of qa) {
    expect(item.question.length).toBeGreaterThan(0);
    expect(item.answer.length).toBeGreaterThan(20);
  }
});

test("the runway question cites burn", () => {
  const q = qa.find(x => /runway/i.test(x.question));
  expect(q).toBeDefined();
  expect(q!.answer).toMatch(/burn/i);
});

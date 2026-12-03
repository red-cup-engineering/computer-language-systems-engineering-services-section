import assert from "node:assert/strict";
import test from "node:test";
import { createTag } from "@red-cup-engineering/computer-language-systems-engineering-services-section/tag";
import { rawBundle } from "@lenticule-science/english-language-algebra/bundle";

test("public tag projection preserves settled roles and original multi-sentence offsets", () => {
  const { tagText, tagWordPos, tokenize } = createTag(rawBundle);
  const text = "The teacher graded the exam. Mary reads a book.";
  const { sentences } = tagText(text);
  assert.equal(sentences.length, 2);
  assert.deepEqual(sentences[0].sourceSpan, [0, 28]);
  assert.deepEqual(sentences[1].sourceSpan, [29, 47]);
  assert.deepEqual(sentences[1].wordSourceSpans, [[29, 33], [34, 39], [40, 41], [42, 46]]);
  assert.ok(sentences.every(sentence => sentence.sourceBinding === "native-exact"));
  assert.ok(sentences[0].arcs.some(arc => arc.rel === "dobj" && arc.value === "potential"));
  assert.equal(sentences[1].roles[0].agent, "Mary");
  assert.deepEqual(tokenize(text).slice(-4), ["Mary", "reads", "a", "book"]);
  assert.ok(tagWordPos("Mary").includes("noun"));
});

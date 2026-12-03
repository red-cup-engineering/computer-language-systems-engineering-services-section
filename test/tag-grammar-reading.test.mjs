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

test("tagging supplies opt-in token indices over original document spans", () => {
  const { tagText } = createTag(rawBundle);
  const text = "Mary reads a book. The teacher graded the teacher.";
  const { sentences } = tagText(text, { sourceOccurrences: true });
  const { occurrences, ...baseline } = sentences[1];
  assert.deepEqual(baseline, tagText(text).sentences[1]);
  assert.equal(occurrences.kind, "communicating.source-occurrences.v1");
  const { agent, patient } = occurrences.roles[0];
  assert.deepEqual(baseline.wordSourceSpans[agent], [23, 30]);
  assert.deepEqual(baseline.wordSourceSpans[patient], [42, 49]);
  assert.equal(text.slice(...baseline.wordSourceSpans[patient]), "teacher");
  const directObject = baseline.arcs.findIndex(arc => arc.rel === "dobj");
  assert.deepEqual(occurrences.arcs[directObject], [occurrences.roles[0].verb, patient]);
});

test("attribution indices preserve original offsets for a quote in a later sentence", () => {
  const { tagText } = createTag(rawBundle);
  const text = "Mary read the book. Mary said, “The café graded the exam.”";
  const { sentences } = tagText(text, { sourceAttributions: true });
  const first = sentences[0].attributions;
  assert.deepEqual(first.entries, []);
  const { kind, entries: [attribution] } = sentences[1].attributions;
  assert.equal(kind, "communicating.source-attributions.v1");
  assert.deepEqual(attribution.speaker.sourceSpan, [20, 24]);
  assert.deepEqual(attribution.cue.sourceSpan, [25, 29]);
  assert.deepEqual(attribution.content.sourceSpan, [31, 58]);
  assert.equal(text.slice(...attribution.content.sourceSpan), "“The café graded the exam.”");
  assert.equal(tagText(text).sentences[1].attributions, undefined);
});

import assert from "node:assert/strict";
import test from "node:test";
import { createTranslator, formatHtml, formatMessage, signatureOf, trustedHtml } from "../src/messages.mjs";

test("selects exact values, locale plural categories, and offset pound values", () => {
  const message = "{n, plural, offset:1 =0 {Nobody} one {You and # guest} other {You and # guests}}";
  assert.equal(formatMessage(message, "en", { n: 0 }), "Nobody");
  assert.equal(formatMessage(message, "en", { n: 2n }), "You and 1 guest");
  assert.equal(formatMessage(message, "en", { n: 1235 }), "You and 1,234 guests");
  const ordinal = "{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}";
  assert.equal(formatMessage(ordinal, "en", { n: 22 }), "22nd");
  const russian = "{n, plural, few {few} other {other}}";
  assert.equal(formatMessage(russian, "ru", { n: 3 }), "few");
  assert.equal(formatMessage(russian, "en", { n: 3 }), "other");
});

test("select dispatch and apostrophe quoting preserve nested message syntax", () => {
  const message = "{kind, select, helpful {{name}: '{example}'} other {Unspecified}}";
  assert.equal(formatMessage(message, "en", { kind: "helpful", name: "Ari" }), "Ari: {example}");
  assert.equal(formatMessage(message, "en", { kind: "constructor" }), "Unspecified");
  assert.deepEqual(signatureOf(message).arguments, { kind: "string", name: "any" });
});

test("formats named styles and localized numeric and date skeletons", () => {
  assert.equal(formatMessage("{ratio, number, percent}", "en", { ratio: 0.125 }), "13%");
  assert.equal(formatMessage("{n, number, ::currency/EUR}", "en", { n: 1200n }), "€1,200.00");
  assert.equal(formatMessage("{n, number, ::scale/100}", "en", { n: 12n }), "1,200");
  const date = new Date(2026, 1, 3, 9, 45, 30);
  const options = { month: "short", day: "numeric", year: "numeric" };
  assert.equal(formatMessage("{d, date, medium}", "en", { d: date }), new Intl.DateTimeFormat("en", options).format(date));
  assert.equal(formatMessage("{d, date, ::yMMMd}", "en", { d: date }), new Intl.DateTimeFormat("en", options).format(date));
  const timeOptions = { hour: "numeric", minute: "numeric", second: "numeric" };
  assert.equal(formatMessage("{d, time}", "en", { d: date }), new Intl.DateTimeFormat("en", timeOptions).format(date));
});

test("rich text preserves object parts and escapes plain HTML before rendering tags", () => {
  const message = "{n, plural, other {<outer>A & <inner>{raw}: #</inner> {safe}</outer>}}";
  const values = { n: 4, raw: "<X>", safe: trustedHtml("<i>ok</i>") };
  const tags = { outer: (html) => `<p>${html}</p>`, inner: (html) => `<b>${html}</b>` };
  assert.equal(formatHtml(message, "en", values, tags), "<p>A &amp; <b>&lt;X&gt;: 4</b> <i>ok</i></p>");
  assert.equal(formatHtml("<b>{name}</b>", "en", { name: "A & B" }), "A &amp; B");
  const marker = { toString: () => "object" };
  assert.equal(
    formatMessage("<b>a{marker}b</b>", "en", { marker, b: (chunks) => {
      assert.deepEqual(chunks, ["a", marker, "b"]);
      return ["[", ...chunks, "]"];
    } }),
    "[aobjectb]",
  );
});

test("keeps missing placeholders and invalid tag renderers observable", () => {
  assert.throws(() => formatMessage("Hello {name}", "en"), { code: "MISSING_VALUE" });
  assert.throws(() => formatMessage("<b>Hello</b>", "en", { b: "bold" }), { code: "INVALID_VALUE" });
  const translate = createTranslator(new Map([["price", { message: "{n, number}", language: "de" }]]), { locale: "en" });
  assert.deepEqual(translate.t("price", { n: 1.25 }), { text: "1,25", language: "de" });
});

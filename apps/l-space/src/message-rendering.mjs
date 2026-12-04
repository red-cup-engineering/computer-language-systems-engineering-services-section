// Interpret the parsed ICU message at the formatting boundary. Keep object parts
// intact so the HTML renderer can distinguish trusted markup from plain text.
import { TYPE } from "@formatjs/icu-messageformat-parser";

const fullDate = { year: "numeric", month: "long", day: "numeric" };
const shortTime = { hour: "numeric", minute: "numeric" };
const mediumTime = { ...shortTime, second: "numeric" };
const zonedTime = { ...mediumTime, timeZoneName: "short" };

const namedStyles = {
  [TYPE.number]: {
    integer: { maximumFractionDigits: 0 },
    currency: { style: "currency" },
    percent: { style: "percent" },
  },
  [TYPE.date]: {
    short: { year: "2-digit", month: "numeric", day: "numeric" },
    medium: { year: "numeric", month: "short", day: "numeric" },
    long: fullDate,
    full: { ...fullDate, weekday: "long" },
  },
  [TYPE.time]: { short: shortTime, medium: mediumTime, long: zonedTime, full: zonedTime },
};

function optionsFor({ type, style }) {
  if (typeof style === "string") {
    const styles = namedStyles[type];
    return Object.hasOwn(styles, style) ? styles[style] : undefined;
  }
  return style?.parsedOptions ?? (type === TYPE.time ? mediumTime : undefined);
}

function scaleNumber(value, scale) {
  if (!scale) return value;
  if (typeof value !== "bigint") return value * scale;
  if (!Number.isInteger(scale)) {
    throw new TypeError("Cannot apply fractional scale to a bigint message argument");
  }
  return value * BigInt(scale);
}

function argumentPart(value) {
  if (["string", "number", "bigint"].includes(typeof value)) return String(value);
  return value || "";
}

function append(parts, value) {
  if (typeof value === "string" && typeof parts.at(-1) === "string") {
    parts[parts.length - 1] += value;
  } else {
    parts.push(value);
  }
}

function findBranch(options, key) {
  return Object.hasOwn(options, key) ? options[key] : undefined;
}

function formattingError(code, reason, message) {
  return Object.assign(new Error(reason), { code, originalMessage: message });
}

export function createMessageRenderer(elements, locale, message) {
  const formatters = new Map();
  const formatter = (Formatter, options) => {
    const key = JSON.stringify([Formatter.name, options]);
    if (!formatters.has(key)) formatters.set(key, new Formatter(locale, options));
    return formatters.get(key);
  };

  function render(nodes, values, pound) {
    const parts = [];
    for (const node of nodes) {
      const name = node.value;
      if (node.type === TYPE.literal) {
        append(parts, name);
        continue;
      }
      if (node.type === TYPE.pound) {
        if (pound !== undefined) append(parts, formatter(Intl.NumberFormat).format(pound));
        continue;
      }
      if (values == null || !(name in values)) {
        throw formattingError("MISSING_VALUE", `The intl string context variable "${name}" was not provided to the string "${message}"`, message);
      }

      const value = values[name];
      switch (node.type) {
        case TYPE.argument:
          append(parts, argumentPart(value));
          break;
        case TYPE.number: {
          const options = optionsFor(node);
          append(parts, formatter(Intl.NumberFormat, options).format(scaleNumber(value, options?.scale)));
          break;
        }
        case TYPE.date:
        case TYPE.time:
          append(parts, formatter(Intl.DateTimeFormat, optionsFor(node)).format(value));
          break;
        case TYPE.tag: {
          if (typeof value !== "function") {
            throw formattingError("INVALID_VALUE", `Value for "${name}" must be of type function`, message);
          }
          const formatted = value(render(node.children, values, pound));
          for (const part of Array.isArray(formatted) ? formatted : [formatted]) append(parts, part);
          break;
        }
        case TYPE.select: {
          const selected = findBranch(node.options, value) ?? node.options.other;
          for (const part of render(selected.value, values)) append(parts, part);
          break;
        }
        case TYPE.plural: {
          const exact = findBranch(node.options, `=${value}`);
          const count = (typeof value === "bigint" ? Number(value) : value) - node.offset;
          const selected = exact ?? findBranch(node.options, formatter(Intl.PluralRules, { type: node.pluralType }).select(count))
            ?? node.options.other;
          for (const part of render(selected.value, values, count)) append(parts, part);
          break;
        }
      }
    }
    return parts;
  }

  return (values) => {
    const parts = render(elements, values);
    return parts.length > 1 ? parts : parts.length === 1 ? parts[0] : "";
  };
}

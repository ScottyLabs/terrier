import { isValidPhoneNumber } from "libphonenumber-js/max";
import type { Field } from "./types";

export function wordCount(text: string) {
  return text.match(/[^\p{White_Space}]+/gu)?.length ?? 0;
}

const site = (host: string) => host.toLowerCase().replace(/^www\./u, "");

export function allowedLinkHosts(rules: Field["link_rules"]) {
  return [rules?.hostname ?? "", ...(rules?.hostnames ?? [])]
    .map((host) => host.trim())
    .filter(Boolean);
}

export function textAnswerError(field: Field, text: string): string | undefined {
  if (!text.trim()) return undefined;

  if (field.type === "long_text") {
    if (typeof field.max_words === "number" && wordCount(text) > field.max_words) {
      return `Use at most ${field.max_words} words.`;
    }
    if (
      typeof field.max_characters === "number" &&
      Array.from(text).length > field.max_characters
    ) {
      return `Use at most ${field.max_characters} characters.`;
    }
  }

  if (field.type === "phone" && (!text.trim().startsWith("+") || !isValidPhoneNumber(text))) {
    return "Enter a valid phone number with its country code.";
  }

  if (field.type === "url") {
    const link = URL.parse(text);
    if (!link || !["http:", "https:"].includes(link.protocol)) {
      return "Enter a full link starting with https://.";
    }
    if (field.link_rules?.https_required === true && link.protocol !== "https:") {
      return "Enter a link starting with https://.";
    }
    const allowed = allowedLinkHosts(field.link_rules).map((host) => site(host));
    if (allowed.length > 0 && !allowed.includes(site(link.hostname))) {
      return `Enter a link on ${allowed.join(", ")}.`;
    }
  }

  return undefined;
}

import { Lexer, type Token } from "marked";

export function inlineTokens(text: string) {
  return Lexer.lexInline(text, { gfm: true });
}

export function blockTokens(text: string) {
  return Lexer.lex(text, { gfm: true });
}

function isToken(value: unknown): value is Token {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string" &&
    "raw" in value &&
    typeof value.raw === "string"
  );
}

export function children(token: Token): Token[] {
  const tokens: unknown = "tokens" in token ? token.tokens : undefined;
  return Array.isArray(tokens) ? tokens.filter((value) => isToken(value)) : [];
}

export function tokenText(token: Token): string {
  const text: unknown = "text" in token ? token.text : undefined;
  return typeof text === "string" ? text : token.raw;
}

export function listItems(token: Token): Token[] {
  const items: unknown = "items" in token ? token.items : undefined;
  return Array.isArray(items) ? items.filter((value) => isToken(value)) : [];
}

export function safeLink(token: Token): string | undefined {
  const href: unknown = "href" in token ? token.href : undefined;
  if (typeof href === "string" && /^https?:\/\//iu.test(href) && URL.canParse(href)) return href;
  return undefined;
}

function plainTokens(tokens: Token[]): string {
  return tokens
    .map((token) => {
      if (token.type === "list") {
        return listItems(token)
          .map((item) => plainTokens(children(item)))
          .join(" ");
      }
      const nested = children(token);
      return nested.length > 0 ? plainTokens(nested) : tokenText(token);
    })
    .join("");
}

export function plainPrompt(text: string): string {
  return blockTokens(text)
    .map((token) => plainTokens([token]))
    .join(" ")
    .replaceAll(/\s+/gu, " ")
    .trim();
}

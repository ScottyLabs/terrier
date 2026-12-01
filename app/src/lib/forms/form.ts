import type { Answers, Field, Form } from "./types";

export function isDisplayContent(type: Field["type"]) {
  return type === "display_text";
}

/** List every question on the form in display order. */
export function formFields(form: Form): Field[] {
  return (form.sections ?? [])
    .flatMap((section) => section.rows.flat())
    .filter((field) => !isDisplayContent(field.type));
}

export function hiddenFields(form: Form, answers: Answers) {
  const hidden = new Set<string>();

  for (const section of form.sections ?? []) {
    for (const field of section.rows.flat()) {
      const rule = field.show_when;
      if (!rule) continue;

      const answer = answers[rule.field_id];
      const matches =
        typeof rule.value === "boolean"
          ? (answer === true) === rule.value
          : Array.isArray(answer)
            ? answer.includes(rule.value)
            : typeof answer === "string" &&
              // Short text rules ignore case and surrounding spaces, as the server does
              answer.trim().toLowerCase() === rule.value.trim().toLowerCase();

      if (hidden.has(rule.field_id) || !matches) hidden.add(field.id);
    }
  }

  return hidden;
}

type IdentityField = NonNullable<Field["identity"]>;

/** Sign-in values from the applicant's account. Missing values leave linked questions editable. */
export type Identity = Partial<Record<IdentityField, string | null>>;

export const identityLabels: Record<IdentityField, string> = {
  given_name: "First name",
  family_name: "Last name",
  email: "Email",
  school: "School",
};

/** Sign-in values that can fill a question of `type`, matching the server's rules. */
export function identityChoices(type: Field["type"]): IdentityField[] {
  if (type === "email") return ["email"];
  if (type === "text") return ["given_name", "family_name", "school"];
  return [];
}

/** The account value that fills and locks `field`, or `null` when the applicant answers it. */
export function identityValue(field: Field, identity: Identity | undefined) {
  const value =
    field.identity === undefined || field.identity === null
      ? undefined
      : identity?.[field.identity]?.trim();

  return value === undefined || value === null || value === "" ? null : value;
}

/** Fills questions linked to sign-in values the account has, as the server does on every save. */
export function applyIdentity(form: Form, answers: Answers, identity: Identity) {
  for (const field of formFields(form)) {
    const value = identityValue(field, identity);
    if (value !== null) answers[field.id] = value;
  }
}

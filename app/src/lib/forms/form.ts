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
            : answer === rule.value;

      if (hidden.has(rule.field_id) || !matches) hidden.add(field.id);
    }
  }

  return hidden;
}

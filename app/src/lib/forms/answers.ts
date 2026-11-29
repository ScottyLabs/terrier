import { formFields } from "./form";
import type { Answer, Answers, Form } from "./types";

/** JSON for comparing one answer. */
export function canonicalAnswer(answer: Answer | undefined) {
  return JSON.stringify(answer ?? null);
}

/** JSON with sorted keys, because the database does not keep answer order. */
export function canonicalAnswers(answers: Answers) {
  return JSON.stringify(
    Object.entries(answers)
      .toSorted(([a], [b]) => a.localeCompare(b))
      .map(([key, answer]) => [key, answer ?? null]),
  );
}

/** The answer as text, or `""` for an unanswered question or an answer that is not text or a number. */
export function answerText(answer: Answer | undefined) {
  if (
    answer === undefined ||
    answer === null ||
    answer === true ||
    answer === false ||
    Array.isArray(answer)
  ) {
    return "";
  }

  return String(answer);
}

/** The answer as a number, or `""` when it is not one, to leave a number input empty. */
export function answerNumber(answer: Answer | undefined) {
  const text = answerText(answer);
  const value = Number(text);

  return text === "" || !Number.isFinite(value) ? "" : value;
}

/**
 * Puts back the `saved` answer to each question missing from `form`, because the server keeps
 * answers to removed questions only while they are unchanged. Lists the questions it put back.
 */
export function restoreRemovedAnswers(answers: Answers, saved: Answers, form: Form) {
  const questions = new Set(formFields(form).map((field) => field.id));
  const restored: Answers = {};
  const removed: string[] = [];

  for (const [key, answer] of Object.entries(answers)) {
    if (questions.has(key) || canonicalAnswer(answer) === canonicalAnswer(saved[key])) {
      restored[key] = answer;
    } else {
      removed.push(key);

      if (saved[key] !== undefined) {
        restored[key] = saved[key];
      }
    }
  }

  return { answers: restored, removed };
}

/**
 * Combines this tab's answers with answers saved elsewhere since `base`, the copy both started
 * from. Each question keeps whichever side changed it. When both sides changed the same question,
 * this tab's answer wins and the question is listed in `overlapping`.
 */
export function merge(base: Answers, mine: Answers, theirs: Answers) {
  const merged: Answers = {};
  const overlapping: string[] = [];
  const keys = new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)]);

  for (const key of keys) {
    const original = canonicalAnswer(base[key]);
    const changedHere = canonicalAnswer(mine[key]) !== original;
    const changedThere = canonicalAnswer(theirs[key]) !== original;

    if (
      changedHere &&
      changedThere &&
      canonicalAnswer(mine[key]) !== canonicalAnswer(theirs[key])
    ) {
      overlapping.push(key);
    }

    const answer = changedHere ? mine[key] : theirs[key];

    if (answer !== undefined) {
      merged[key] = answer;
    }
  }

  return { merged, overlapping };
}

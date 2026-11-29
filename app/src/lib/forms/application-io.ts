import type { Answer, Answers } from "./types";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type Unsaved = { base: Answers; answers: Answers };

function isString(value: unknown): value is string {
  return value?.constructor === String;
}

function isRecord(value: unknown): value is Record<string, Json> {
  return value instanceof Object && !Array.isArray(value);
}

function isAnswer(value: unknown): value is Answer {
  return (
    value === null ||
    isString(value) ||
    Number.isFinite(value) ||
    value === true ||
    value === false ||
    (Array.isArray(value) && value.every((item) => isString(item)))
  );
}

function isAnswers(value: unknown): value is Answers {
  return isRecord(value) && Object.values(value).every((answer) => isAnswer(answer));
}

export function readUnsaved(stored: string) {
  try {
    const parsed: unknown = JSON.parse(stored);

    if (isRecord(parsed) && isAnswers(parsed.base) && isAnswers(parsed.answers)) {
      return { base: parsed.base, answers: parsed.answers };
    }
  } catch {
    // Unreadable storage is reported by the caller.
  }

  return null;
}

type ApplicationPath = { slug: string; user_id: string };

export async function postApplicationFile(
  path: ApplicationPath,
  field: string,
  file: File,
  csrfToken: string,
) {
  const form = new FormData();
  form.append("file", file);

  const response = await fetch(
    `/api/hackathons/${encodeURIComponent(path.slug)}/applications/${path.user_id}/files?field=${encodeURIComponent(
      field,
    )}`,
    { method: "POST", body: form, headers: { "x-csrf-token": csrfToken } },
  );

  const body: unknown = await response.json().catch(() => null);
  const payload = isRecord(body) ? body : {};
  const fields = isRecord(payload.fields) ? payload.fields : {};

  const message =
    [fields.file, fields.field, payload.message].find((item) => isString(item)) ??
    "The file could not be uploaded. Try again.";

  const id = response.ok && isString(payload.id) ? payload.id : null;

  return { response, result: { id, message } };
}

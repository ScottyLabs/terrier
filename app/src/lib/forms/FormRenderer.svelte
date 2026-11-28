<script lang="ts">
  import Field from "./Field.svelte";
  import type {
    Answers,
    AttachedFile,
    FieldErrors,
    FileRules,
    Form,
    Upload,
  } from "./types";

  let {
    form,
    answers = $bindable(),
    errors = {},
    readonly = false,
    upload,
    files = {},
    fileRules = {},
  }: {
    form: Form;
    /** Answers to questions not on the form are kept but not shown. */
    answers: Answers;
    errors?: FieldErrors;
    readonly?: boolean;
    /** Omit to show file questions as unavailable, as in a setup preview. */
    upload?: Upload;
    /** Uploaded files keyed by ID, to name and link the attached file. */
    files?: Record<string, AttachedFile>;
    /** Upload rules keyed by file question `id`. */
    fileRules?: Record<string, FileRules>;
  } = $props();

  const fields = $derived(form.fields ?? []);
</script>

{#if fields.some((field) => field.required)}
  <p>Questions marked * are required to submit.</p>
{/if}
{#each fields as field (field.id)}
  <Field
    {field}
    bind:value={answers[field.id]}
    error={errors[field.id]}
    {readonly}
    {upload}
    {files}
    rules={fileRules[field.id]}
  />
{/each}

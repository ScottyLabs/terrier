<script lang="ts">
  import Field from "./Field.svelte";
  import FormattedText from "./FormattedText.svelte";
  import { formFields } from "./form";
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
    requiredHint = true,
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
    /** Whether to explain that * marks required questions. Off when the page explains it once elsewhere. */
    requiredHint?: boolean;
  } = $props();

  const required = $derived(formFields(form).some((field) => field.required));
</script>

{#if required && requiredHint}
  <p class="hint"><span class="mark" aria-hidden="true">*</span> Indicates required question</p>
{/if}
{#each form.sections ?? [] as section, sectionIndex (sectionIndex)}
  <section class="form-section">
    <h2>{section.title}</h2>
    {#if section.description}
      <p class="description">{section.description}</p>
    {/if}
    {#each section.rows as row, rowIndex (rowIndex)}
      <div class="row">
        {#each row as field (field.id)}
          {#if field.type === "display_text"}
            <div class="inline-text"><FormattedText text={field.label} block /></div>
          {:else}
            <div>
              <Field
                {field}
                bind:value={answers[field.id]}
                error={errors[field.id]}
                {readonly}
                {upload}
                {files}
                rules={fileRules[field.id]}
              />
            </div>
          {/if}
        {/each}
      </div>
    {/each}
  </section>
{/each}

<style>
  .hint,
  .description {
    color: var(--text-muted);
  }

  .mark {
    color: var(--error);
  }

  section {
    margin-top: 2rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--border);
  }

  h2 {
    margin: 0 0 0.25rem;
    font-size: 1.5rem;
    font-weight: 500;
  }

  .description {
    margin-top: 0;
  }

  .inline-text {
    grid-column: 1 / -1;
    margin: .25rem 0;
    padding: .75rem 1rem;
    border-inline-start: 2px solid var(--accent);
    border-radius: var(--radius);
    background: var(--accent-soft);
    color: var(--text);
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .row {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 1rem;
  }

  @media (max-width: 40rem) {
    .row {
      grid-auto-flow: row;
    }
  }
</style>

<script lang="ts">
  import Field from "./Field.svelte";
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

  const required = $derived(formFields(form).some((field) => field.required));
</script>

{#if required}
  <p class="hint">Questions marked * are required to submit.</p>
{/if}
{#each form.sections ?? [] as section, sectionIndex (sectionIndex)}
  <section>
    <h2>{section.title}</h2>
    {#if section.description}
      <p class="description">{section.description}</p>
    {/if}
    {#each section.rows as row, rowIndex (rowIndex)}
      <div class="row">
        {#each row as field (field.id)}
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

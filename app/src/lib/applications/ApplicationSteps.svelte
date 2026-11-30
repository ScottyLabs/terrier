<!-- The application form one section at a time, with a list of sections to jump
     between and a final review step that submits. Shared by the apply page and
     the organizer's full preview. -->
<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import FormRenderer from "$lib/forms/FormRenderer.svelte";
  import type { Answers, AttachedFile, FieldErrors, FileRules, Form, Upload } from "$lib/forms/types";

  let {
    form,
    answers = $bindable(),
    errors = {},
    upload,
    files = {},
    fileRules = {},
    onsubmit,
    intro,
    badge,
    notices,
    status,
    submit,
  }: {
    form: Form;
    answers: Answers;
    errors?: FieldErrors;
    upload?: Upload;
    files?: Record<string, AttachedFile>;
    fileRules?: Record<string, FileRules>;
    /** Submits from the review step. Resolves to whether it succeeded. */
    onsubmit: () => Promise<boolean>;
    /** Shown above the progress bar, such as the page title and application status. */
    intro: Snippet;
    /** Shown beside the step count, such as the application's status pill. */
    badge?: Snippet;
    /** Shown at the top of every step, such as save problems. */
    notices?: Snippet;
    /** Shown at the bottom of every step, such as the save state. */
    status?: Snippet;
    /** The submit button, shown on the review step. */
    submit: Snippet;
  } = $props();

  let step = $state(0);
  let panel: HTMLFormElement | undefined = $state();

  const sections = $derived(form.sections ?? []);
  const reviewStep = $derived(sections.length);
  // Organizers can remove sections while the preview is open.
  const current = $derived(Math.min(step, reviewStep));
  const required = $derived(current < reviewStep && sections[current].rows.flat().some((field) => field.required));
  const flagged = $derived(
    sections.map((section) => section.rows.flat().some((field) => errors[field.id] !== undefined)),
  );

  async function go(next: number) {
    step = next;
    await tick();
    panel?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();

    // Enter in a field moves on rather than submitting from the middle of the form.
    if (current < reviewStep) {
      await go(current + 1);
    } else if (!(await onsubmit())) {
      const first = flagged.indexOf(true);

      if (first !== -1) {
        await go(first);
      }
    }
  }
</script>

<div class="steps">
  <div class="sidebar">
    {@render intro()}
    <div class="bar" aria-hidden="true">
      <div style:width="{((current + 1) / (reviewStep + 1)) * 100}%"></div>
    </div>
    <p class="count">Step {current + 1} out of {reviewStep + 1}</p>
    <nav aria-label="Application sections">
      <ol>
        {#each sections as section, index (index)}
          <li>
            <button
              type="button"
              class="step"
              class:current={index === current}
              aria-current={index === current ? "step" : undefined}
              onclick={() => go(index)}
            >
              <span class="number">{index + 1}</span>
              <span>{section.title}</span>
              {#if flagged[index]}
                <span class="pill warning">Needs attention</span>
              {/if}
            </button>
          </li>
        {/each}
        <li>
          <button
            type="button"
            class="step"
            class:current={current === reviewStep}
            aria-current={current === reviewStep ? "step" : undefined}
            onclick={() => go(reviewStep)}
          >
            <span class="number">{reviewStep + 1}</span>
            <span>Review application</span>
          </button>
        </li>
      </ol>
    </nav>
  </div>

  <form class="sheet panel" tabindex="-1" bind:this={panel} onsubmit={handleSubmit}>
    {@render notices?.()}
    <div class="panel-head">
      <p class="count">Step {current + 1} out of {reviewStep + 1}</p>
      {@render badge?.()}
    </div>
    {#if current < reviewStep}
      <FormRenderer
        form={{ sections: [sections[current]] }}
        bind:answers
        {errors}
        {upload}
        {files}
        {fileRules}
        requiredHint={false}
      />
      {#if required}
        <p class="hint"><span class="mark" aria-hidden="true">*</span> Indicates required question</p>
      {/if}
    {:else}
      <h2>Review your application</h2>
      <p class="description">Make sure your answers are correct before submitting.</p>
      <ul class="review">
        {#each sections as section, index (index)}
          <li>
            <div>
              <h3>{section.title}</h3>
              {#if section.description}
                <p class="description">{section.description}</p>
              {/if}
              {#if flagged[index]}
                <span class="pill warning">Needs attention</span>
              {/if}
            </div>
            <button type="button" class="secondary" onclick={() => go(index)}>
              Edit<span class="visually-hidden"> {section.title}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <div class="step-footer">
      <div class="status">{@render status?.()}</div>
      <div class="buttons">
        {#if current > 0}
          <button type="button" class="secondary" onclick={() => go(current - 1)}>Back</button>
        {/if}
        {#if current < reviewStep}
          <button type="submit">Next</button>
        {:else}
          {@render submit()}
        {/if}
      </div>
    </div>
  </form>
</div>

<style>
  .steps {
    display: grid;
    grid-template-columns: minmax(14rem, 18rem) minmax(0, 1fr);
    gap: 2.5rem;
    align-items: start;
  }

  .bar {
    height: 0.5rem;
    margin-top: 1.5rem;
    overflow: hidden;
    border-radius: 999px;
    background: var(--border);
  }

  .bar div {
    height: 100%;
    border-radius: 999px;
    background: var(--accent);
  }

  .count,
  .hint,
  .description {
    color: var(--text-muted);
  }

  .hint {
    margin: 1.5rem 0 0;
    font-size: 0.875rem;
  }

  .mark {
    color: var(--error);
  }

  .count {
    margin: 0.5rem 0 1rem;
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .step {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    margin-bottom: 0.25rem;
    padding: 0.75rem 1rem;
    border: none;
    border-radius: var(--radius);
    background: transparent;
    color: var(--text);
    font-weight: 400;
    text-align: left;
  }

  .step.current {
    background: var(--surface);
    font-weight: 700;
  }

  .number {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border: 1px solid var(--text);
    border-radius: 999px;
    font-weight: 400;
  }

  .current .number {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }

  .panel:focus {
    outline: none;
  }

  .panel-head {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  .panel-head .count {
    margin: 0;
  }

  .panel-head :global(.pill) {
    margin-left: auto;
  }

  /* The panel is the card, so the section inside it is not one too. */
  .panel :global(.form-section) {
    margin: 0;
    padding: 0;
    border: none;
    background: none;
  }

  h2 {
    margin: 0 0 0.25rem;
    font-size: 1.5rem;
    font-weight: 500;
  }

  .review {
    margin: 1.5rem 0 0;
    padding: 0;
    list-style: none;
  }

  .review li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1rem 0;
    border-bottom: 1px solid var(--border);
  }

  h3 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 500;
  }

  .review .description {
    margin: 0.25rem 0;
  }

  .step-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-top: 2rem;
    padding-top: 1rem;
    border-top: 1px solid var(--border);
  }

  .status :global(p) {
    margin: 0;
  }

  .buttons {
    display: flex;
    gap: 0.75rem;
    margin-left: auto;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* Phones show the progress bar and step count; the review step lists every section. */
  @media (max-width: 48rem) {
    .steps {
      grid-template-columns: minmax(0, 1fr);
      gap: 1rem;
    }

    nav,
    .panel .count {
      display: none;
    }
  }
</style>

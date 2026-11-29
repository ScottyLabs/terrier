<!-- Full participant preview, opened from the Application form tab. It skips the
     organizer layout (`@`) and uses the applicant page's renderer, so organizers
     see and fill in the form the way applicants will. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { withFileRules } from "$lib/components/organizer/file-rules";
  import type { Form } from "$lib/components/organizer/form-editor";
  import { openPreviewChannel } from "$lib/components/organizer/preview-channel";
  import FormRenderer from "$lib/forms/FormRenderer.svelte";
  import type { Answers, AttachedFile, Upload } from "$lib/forms/types";
  import { scottylabsTheme, themeStyle } from "$lib/themes";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const hackathon = untrack(() => data.hackathon);
  const theme = scottylabsTheme;

  // Start from the saved form; switch to the editor's live draft once it answers.
  // SAFETY: the server validates `application_schema` on every save, so stored fields have the editor's `Field` shape.
  let form = $state<Form>({
    fields: structuredClone(hackathon.settings.application_schema.fields ?? []) as Form["fields"],
  });

  let source = $state<"saved" | "live" | "editor-closed">("saved");

  // Rules the form would be saved with, so new file questions show their limits too.
  const fileRules = $derived(withFileRules(form, hackathon.settings.file_fields));

  // Answers stay in this window. Files are kept in the browser, never uploaded:
  // the renderer still checks type and size and shows the attached file.
  let answers = $state<Answers>({});
  let files = $state<Record<string, AttachedFile>>({});

  const previewUpload: Upload = (_field, file) => {
    const id = crypto.randomUUID();
    files[id] = { filename: file.name, href: URL.createObjectURL(file) };

    return Promise.resolve(id);
  };

  onMount(() => {
    const channel = openPreviewChannel(hackathon.slug, (message) => {
      if (message.type === "draft") {
        form = message.form;
        source = "live";
      } else if (message.type === "closed") {
        source = "editor-closed";
      }
    });

    channel.send({ type: "hello" });

    return () => {
      channel.close();

      for (const file of Object.values(files)) URL.revokeObjectURL(file.href);
    };
  });
</script>

<svelte:head>
  <title>Preview: {hackathon.settings.name} application</title>
  {#each theme.fontsHrefs ?? [] as href (href)}
    <link rel="stylesheet" {href} />
  {/each}
</svelte:head>

<div class="preview-page" style={themeStyle(theme)}>
  <p class="preview-banner" role="status">
    {#if source === "live"}
      Preview · Updating live from the form editor. Unsaved changes included.
    {:else if source === "editor-closed"}
      Preview · The editor was closed. Showing its last draft.
    {:else}
      Preview · Showing the saved form. Open the Application form tab to see edits live.
    {/if}
  </p>

  <main class="applicant">
    <h1>Apply to {hackathon.settings.name}</h1>
    <p class="intro">{hackathon.settings.description}</p>
    <form onsubmit={(event) => event.preventDefault()}>
      {#if form.fields.length === 0}
        <p class="intro">No questions yet.</p>
      {:else}
        <FormRenderer {form} bind:answers upload={previewUpload} {files} {fileRules} />
      {/if}
      <button type="submit" disabled title="Submissions are off in the preview">Submit application</button>
      <p class="note">This is a preview. Answers aren't saved and files stay on this computer.</p>
    </form>
  </main>
</div>

<style>
  .preview-page {
    min-height: 100vh;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-body);
  }

  .preview-banner {
    margin: 0;
    padding: 0.5rem 1rem;
    background: var(--card);
    color: var(--text-muted);
    font-size: 0.875rem;
    text-align: center;
  }

  .applicant {
    max-width: 40rem;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
  }

  h1 {
    margin: 0;
    font-family: var(--font-heading);
  }

  .intro,
  .note {
    color: var(--text-muted);
  }

  .applicant :global(input:not([type="checkbox"]):not([type="radio"])),
  .applicant :global(textarea) {
    box-sizing: border-box;
    display: block;
    width: 100%;
    min-height: 2.75rem;
    margin-top: 0.25rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
  }

  .applicant :global(legend) {
    padding: 0;
    font-weight: 500;
  }

  .applicant :global(:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  button {
    margin-top: 2rem;
    padding: 0.5rem 1.25rem;
    border: none;
    border-radius: 999px;
    background: var(--accent);
    color: var(--on-accent);
    font: inherit;
    font-weight: 600;
  }

  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>

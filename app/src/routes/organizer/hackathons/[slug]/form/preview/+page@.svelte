<!-- Full participant preview, opened from the Application form tab. It skips the
     organizer layout (`@`) and uses the applicant page's renderer, so organizers
     see and fill in the form the way applicants will. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import ApplicantPage from "$lib/applications/ApplicantPage.svelte";
  import ApplicationSteps from "$lib/applications/ApplicationSteps.svelte";
  import { normalizeFileFields } from "$lib/components/organizer/form-editor";
  import { openPreviewChannel } from "$lib/components/organizer/preview-channel";
  import { formFields } from "$lib/forms/form";
  import type { Answers, AttachedFile, Upload } from "$lib/forms/types";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const hackathon = untrack(() => data.hackathon);

  let form = $state(structuredClone(hackathon.settings.application_schema));
  let fileRules = $state(normalizeFileFields(hackathon.settings.application_schema, hackathon.settings.file_fields));
  let source = $state<"saved" | "live" | "editor-closed">("saved");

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
        fileRules = message.fileRules;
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
</svelte:head>

<div>
  <p class="preview-banner" role="status">
    {#if source === "live"}
      Preview · Updating live from the form editor. Unsaved changes included.
    {:else if source === "editor-closed"}
      Preview · The editor was closed. Showing its last draft.
    {:else}
      Preview · Showing the saved form. Open the Application form tab to see edits live.
    {/if}
  </p>

  {#snippet intro()}
    <h1>Apply to {hackathon.settings.name}</h1>
    <p class="intro">{hackathon.settings.description}</p>
  {/snippet}

  <ApplicantPage hackathonName={hackathon.settings.name} wide={formFields(form).length > 0}>
    {#if formFields(form).length === 0}
      <div class="sheet">
        {@render intro()}
        <p class="intro">No questions yet.</p>
      </div>
    {:else}
      <ApplicationSteps
        {form}
        bind:answers
        upload={previewUpload}
        {files}
        {fileRules}
        onsubmit={() => Promise.resolve(true)}
        {intro}
      >
        {#snippet status()}
          <p class="note">This is a preview. Answers aren't saved and files stay on this computer.</p>
        {/snippet}
        {#snippet submit()}
          <button type="submit" disabled title="Submissions are off in the preview">Submit application</button>
        {/snippet}
      </ApplicationSteps>
    {/if}
  </ApplicantPage>
</div>

<style>
  .preview-banner {
    margin: 0;
    padding: 0.5rem 1rem;
    background: var(--surface);
    color: var(--text-muted);
    font-size: 0.875rem;
    text-align: center;
  }

  .intro,
  .note {
    color: var(--text-muted);
  }

  .intro:last-child {
    margin-bottom: 0;
  }
</style>

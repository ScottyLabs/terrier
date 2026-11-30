<!-- Page frame shared by the application page and the organizer's full preview,
     so the preview matches what applicants see. Content goes in white `sheet`
     cards; form sections placed directly in the frame each get their own card. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Brand from "$lib/components/Brand.svelte";

  let {
    hackathonName,
    wide = false,
    children,
  }: {
    hackathonName?: string;
    /** Room for a sidebar beside the content, as the step-by-step form uses. */
    wide?: boolean;
    children: Snippet;
  } = $props();
</script>

<div class="backdrop">
  <div class="applicant" class:wide>
    <header class="topbar">
      <Brand section={hackathonName} />
    </header>
    <main class="sheets">
      {@render children()}
    </main>
  </div>
</div>

<style>
  .backdrop {
    min-height: 100vh;
    background: var(--card);
  }

  .applicant {
    box-sizing: border-box;
    max-width: 48rem;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
  }

  .applicant.wide {
    max-width: 72rem;
  }

  .topbar {
    margin-bottom: 2rem;
    padding-bottom: 0.75rem;
    background: var(--brand-gradient) bottom / 100% 2px no-repeat;
  }

  .sheets :global(.sheet),
  .sheets > :global(.form-section) {
    margin: 0 0 1.25rem;
    padding: 2.5rem;
    border: none;
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .sheets :global(.row:last-child .field) {
    margin-bottom: 0;
  }

  .sheets :global(h1) {
    margin: 0;
  }

  .sheets :global(legend) {
    padding: 0;
    font-weight: 500;
  }

  .sheets :global(label) {
    font-weight: 500;
  }

  @media (max-width: 40rem) {
    .applicant {
      padding: 1.5rem 1rem 3rem;
    }

    .sheets :global(.sheet),
    .sheets > :global(.form-section) {
      padding: 1.5rem;
      border-radius: var(--radius);
    }
  }
</style>

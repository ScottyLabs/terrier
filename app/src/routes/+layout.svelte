<script lang="ts">
  import type { Snippet } from "svelte";
  import scottylabsDog from "$lib/assets/scottylabs-dog-only.svg";
  import { scottylabsTheme, themeStyle } from "$lib/themes";

  let { children }: { children: Snippet } = $props();

  // Colors, fonts, and corner radius live in src/lib/themes/index.ts; change them there.
  const theme = scottylabsTheme;
</script>

<svelte:head>
  <link rel="icon" type="image/svg+xml" href={scottylabsDog} />
  {#each theme.fontsHrefs ?? [] as href (href)}
    <link rel="stylesheet" {href} />
  {/each}
</svelte:head>

<div class="app" style={themeStyle(theme)}>
  {@render children()}
</div>

<style>
  :global(body) {
    margin: 0;
  }

  .app {
    min-height: 100vh;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-body);
  }

  /* Base styles use bare element selectors so any component's own styles override them. */
  :global(h1),
  :global(h2) {
    font-family: var(--font-heading);
  }

  :global(a) {
    color: var(--accent);
  }

  :global(input:not([type="checkbox"]):not([type="radio"])),
  :global(select),
  :global(textarea) {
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

  :global(input[type="checkbox"]),
  :global(input[type="radio"]) {
    accent-color: var(--accent);
  }

  :global(:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  :global(button) {
    padding: 0.5rem 1.25rem;
    border: none;
    border-radius: 999px;
    background: var(--accent);
    color: var(--on-accent);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  :global(button:disabled) {
    opacity: 0.5;
    cursor: not-allowed;
  }

  :global(button.secondary) {
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text);
  }

  :global([role="alert"]) {
    color: var(--error);
  }

  :global([role="status"]) {
    color: var(--text-muted);
  }

  :global(.saved) {
    color: var(--success);
  }

  /* Status labels such as "Accepted" or "Under review". */
  :global(.pill) {
    display: inline-block;
    padding: 0.35rem 1rem;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }

  :global(.pill.success) {
    background: var(--success-soft);
    color: var(--success);
  }

  :global(.pill.warning) {
    background: var(--warning-soft);
    color: var(--warning);
  }

  :global(.pill.neutral) {
    background: var(--card);
    color: var(--text-muted);
  }
</style>

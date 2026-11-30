<script lang="ts">
  let { section }: { section?: string } = $props();
</script>

<span class="brand">
  TERRIER{#if section}&nbsp;<span class="slash">/</span>&nbsp;{section}{/if}
</span>

<style>
  .brand {
    display: block;
    font-family: var(--font-heading);
    font-size: 1.5rem;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .slash {
    background: var(--brand-gradient);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
</style>

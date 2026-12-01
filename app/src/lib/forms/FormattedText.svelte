<script lang="ts">
  import type { Token } from "marked";
  import { blockTokens, children, inlineTokens, listItems, safeLink, tokenText } from "./formatted-text";

  let { text, block = false }: { text: string; block?: boolean } = $props();
</script>

{#snippet inline(tokens: Token[])}
  {#each tokens as token, index (index)}
    {#if token.type === "strong"}
      <strong>{@render inline(children(token))}</strong>
    {:else if token.type === "em"}
      <em>{@render inline(children(token))}</em>
    {:else if token.type === "del"}
      <del>{@render inline(children(token))}</del>
    {:else if token.type === "codespan"}
      <code>{tokenText(token)}</code>
    {:else if token.type === "link" && block && safeLink(token)}
      <a href={safeLink(token)} target="_blank" rel="noreferrer">{@render inline(children(token))}</a>
    {:else if token.type === "br"}
      <br />
    {:else if children(token).length > 0}
      {@render inline(children(token))}
    {:else}
      {tokenText(token)}
    {/if}
  {/each}
{/snippet}

{#snippet blocks(tokens: Token[])}
  {#each tokens as token, index (index)}
    {#if token.type === "list"}
      {@const items = listItems(token)}
      {#snippet renderItems()}
        {#each items as item, itemIndex (itemIndex)}
          <li>{@render blocks(children(item))}</li>
        {/each}
      {/snippet}
      {#if "ordered" in token && token.ordered}
        <ol start={"start" in token && typeof token.start === "number" ? token.start : undefined}>
          {@render renderItems()}
        </ol>
      {:else}
        <ul>{@render renderItems()}</ul>
      {/if}
    {:else if token.type === "heading" && "depth" in token && typeof token.depth === "number"}
      <svelte:element this={`h${Math.min(6, token.depth + 2)}`}>{@render inline(children(token))}</svelte:element>
    {:else if token.type === "blockquote"}
      <blockquote>{@render blocks(children(token))}</blockquote>
    {:else if token.type === "code"}
      <pre><code>{tokenText(token)}</code></pre>
    {:else if token.type === "paragraph" || token.type === "text"}
      <p>{@render inline(children(token).length > 0 ? children(token) : [token])}</p>
    {:else if token.type !== "space"}
      <p>{token.raw}</p>
    {/if}
  {/each}
{/snippet}

{#if block}
  {@render blocks(blockTokens(text))}
{:else}
  {@render inline(inlineTokens(text))}
{/if}

<style>
  p,
  ul,
  ol,
  blockquote,
  pre {
    margin: 0;
  }

  :is(p, ul, ol, blockquote, pre) + :is(p, ul, ol, blockquote, pre) {
    margin-top: .75rem;
  }

  ul,
  ol {
    padding-inline-start: 1.25rem;
  }
  blockquote {
    padding-inline-start: .75rem;
    border-inline-start: 2px solid var(--border);
  }

  pre {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>

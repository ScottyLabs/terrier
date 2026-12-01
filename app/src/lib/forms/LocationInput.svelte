<script lang="ts">
  import type { Answer, Field } from "./types";

  let { id, labelId, rules, value, readonly, errorId, onchange }: {
    id: string;
    labelId: string;
    rules: Field["location"];
    value: Answer | undefined;
    readonly: boolean;
    errorId?: string;
    onchange: (answer: Answer) => void;
  } = $props();

  let pending = $state("");
  let problem = $state("");
  const locations = $derived(Array.isArray(value) ? value : []);
  const list = $derived(`${id}-suggestions`);
  const localError = $derived(`${id}-location-error`);

  function add() {
    const name = pending.trim();
    if (!name) return;
    if (locations.length >= 20) {
      problem = "Add at most 20 locations.";
    } else if (locations.some((item) => item.toLowerCase() === name.toLowerCase())) {
      problem = "This location is already selected.";
    } else {
      onchange([...locations, name]);
      pending = "";
      problem = "";
    }
  }
</script>

{#if rules?.multiple}
  {#if locations.length}
    <ul aria-label="Selected locations">
      {#each locations as location (location)}
        <li>
          {location}
          {#if !readonly}
            <button type="button" class="secondary" aria-label="Remove {location}"
              onclick={() => {
                onchange(locations.filter((item) => item !== location));
                problem = "";
              }}>Remove</button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if !readonly}
    <div class="entry">
      <input {id} aria-labelledby={labelId} aria-invalid={Boolean(problem || errorId)}
        aria-describedby={problem ? localError : errorId}
        list={list} autocomplete="off" maxlength={255} bind:value={pending}
        onkeydown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            add();
          }
        }}
        oninput={() => (problem = "")}
      />
      <button type="button" class="secondary" onclick={add}>Add</button>
    </div>
    {#if problem}<p id={localError} role="alert">{problem}</p>{/if}
  {/if}
{:else}
  <input {id} aria-labelledby={labelId} aria-invalid={Boolean(errorId)} aria-describedby={errorId}
    list={list} autocomplete="off" maxlength={255} {readonly}
    value={typeof value === "string" ? value : ""}
    oninput={(event) => onchange(event.currentTarget.value)}
  />
{/if}

<datalist id={list}>
  {#each rules?.suggestions ?? [] as suggestion}
    <option value={suggestion}></option>
  {/each}
</datalist>

<style>
  ul, .entry {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
  }
  ul {
    padding: 0;
    list-style: none;
    margin: 0 0 .5rem;
  }
  li {
    display: flex;
    align-items: center;
    gap: .4rem;
    padding: .15rem .5rem;
    border: 1px solid var(--border);
    border-radius: 1rem;
  }
  .entry input {
    flex: 1;
  }
  p {
    color: var(--error);
  }
</style>

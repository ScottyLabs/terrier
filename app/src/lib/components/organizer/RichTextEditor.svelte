<script lang="ts">
  import { Editor } from "@tiptap/core";
  import { Markdown } from "@tiptap/markdown";
  import StarterKit from "@tiptap/starter-kit";
  import { onMount } from "svelte";

  let { value = $bindable(), label }: {
    value: string;
    label: string;
  } = $props();

  let mount: HTMLDivElement;
  let editor = $state.raw<Editor>();
  let lastValue = "";
  function formatting(instance?: Editor) {
    return {
      heading: [1, 2, 3].find((level) => instance?.isActive("heading", { level })) ?? 0,
      bold: instance?.isActive("bold") ?? false,
      italic: instance?.isActive("italic") ?? false,
      strike: instance?.isActive("strike") ?? false,
      bullets: instance?.isActive("bulletList") ?? false,
      numbered: instance?.isActive("orderedList") ?? false,
      quote: instance?.isActive("blockquote") ?? false,
      code: instance?.isActive("code") ?? false,
      codeBlock: instance?.isActive("codeBlock") ?? false,
      link: instance?.isActive("link") ?? false,
      undo: instance?.can().undo() ?? false,
      redo: instance?.can().redo() ?? false,
    };
  }

  let toolbarState = $state(formatting());
  let markdown = $state(false);
  let showLink = $state(false);
  let url = $state("");
  let linkError = $state("");

  onMount(() => {
    lastValue = value;
    const instance = new Editor({
      element: mount,
      content: value,
      contentType: "markdown",
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
          horizontalRule: false,
          underline: false,
          link: { openOnClick: false, autolink: false, linkOnPaste: false },
        }),
        Markdown,
      ],
      editorProps: {
        attributes: {
          role: "textbox",
          "aria-label": label,
          "aria-multiline": "true",
          "data-rich-editor": "",
        },
        handlePaste: (_, event) => {
          const clipboard = event.clipboardData;
          if (!clipboard || clipboard.getData("text/html")) return false;
          const text = clipboard.getData("text/plain");
          return text.length > 0 && (editor?.commands.insertContent(text, { contentType: "markdown" }) ?? false);
        },
      },
      onUpdate: ({ editor: instance }) => {
        lastValue = instance.isEmpty ? "" : instance.getMarkdown();
        value = lastValue;
      },
      onTransaction: ({ editor: instance }) => (toolbarState = formatting(instance)),
    });
    editor = instance;
    toolbarState = formatting(instance);
    return () => instance.destroy();
  });

  $effect(() => {
    if (editor && !markdown && lastValue !== value) {
      lastValue = value;
      editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    }
  });

  function selectHeading(value: string) {
    const commands = editor?.chain().focus();
    if (value === "1" || value === "2" || value === "3") {
      commands?.setHeading({ level: value === "1" ? 1 : value === "2" ? 2 : 3 }).run();
    } else {
      commands?.setParagraph().run();
    }
  }

  function editLink() {
    url = editor?.getAttributes("link").href ?? "";
    linkError = "";
    showLink = !showLink;
  }

  function saveLink() {
    const href = url.trim();
    if (!/^https?:\/\/[^\s]+$/iu.test(href) || !URL.canParse(href)) {
      linkError = "Enter a valid HTTP or HTTPS URL.";
      return;
    }
    if (!editor) return;
    if (editor.state.selection.empty && !editor.isActive("link")) {
      editor.chain().focus().insertContent({
        type: "text",
        text: href,
        marks: [{ type: "link", attrs: { href } }],
      }).run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    showLink = false;
  }
</script>

{#snippet icon(path: string)}
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d={path} />
  </svg>
{/snippet}

<div class="rich-editor">
  <div class="formatting">
    {#if !markdown}
      <div class="tools" role="group" aria-label="{label} formatting">
        <select aria-label="Paragraph style" value={String(toolbarState.heading)}
          onchange={(event) => selectHeading(event.currentTarget.value)}>
          <option value="0">Paragraph</option>
          <option value="1">Heading 1</option>
          <option value="2">Heading 2</option>
          <option value="3">Heading 3</option>
        </select>
        <button type="button" aria-label="Bold" title="Bold" aria-pressed={toolbarState.bold} onclick={() => editor?.chain().focus().toggleBold().run()}>{@render icon("M6 12h8a3.5 3.5 0 0 1 0 7H6V5h7a3.5 3.5 0 0 1 0 7")}</button>
        <button type="button" aria-label="Italic" title="Italic" aria-pressed={toolbarState.italic} onclick={() => editor?.chain().focus().toggleItalic().run()}>{@render icon("M19 5h-9m4 14H5M15 5 9 19")}</button>
        <button type="button" aria-label="Strikethrough" title="Strikethrough" aria-pressed={toolbarState.strike} onclick={() => editor?.chain().focus().toggleStrike().run()}>{@render icon("M3 12h18M7 8a5 4 0 0 1 10-1m-9 9a5 4 0 0 0 9 0m-7-5 5 2")}</button>
        <button type="button" aria-label="Block quote" title="Block quote" aria-pressed={toolbarState.quote} onclick={() => editor?.chain().focus().toggleBlockquote().run()}>{@render icon("M3 21c3 0 7-3 7-8V5H3v8h5m6 8c3 0 7-3 7-8V5h-7v8h5")}</button>
        <button type="button" aria-label="Bulleted list" title="Bulleted list" aria-pressed={toolbarState.bullets} onclick={() => editor?.chain().focus().toggleBulletList().run()}>{@render icon("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01")}</button>
        <button type="button" aria-label="Numbered list" title="Numbered list" aria-pressed={toolbarState.numbered} onclick={() => editor?.chain().focus().toggleOrderedList().run()}>{@render icon("M10 6h11m-11 6h11m-11 6h11M4 4h1v4M3 8h4m-4 4a2 2 0 1 1 3 2l-3 3h4")}</button>
        <button type="button" aria-label="Link" title="Link" aria-expanded={showLink} onclick={editLink}>{@render icon("M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-5.5-5.8l-2.2 2.2m1.7 5.1a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 5.5 5.8l2.2-2.2")}</button>
        <button type="button" aria-label="Inline code" title="Inline code" aria-pressed={toolbarState.code} onclick={() => editor?.chain().focus().toggleCode().run()}>{@render icon("m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18")}</button>
        <button type="button" aria-label="Code block" title="Code block" aria-pressed={toolbarState.codeBlock} onclick={() => editor?.chain().focus().toggleCodeBlock().run()}>{@render icon("M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm4 6-3 3 3 3m6-6 3 3-3 3")}</button>
        <button type="button" aria-label="Undo" title="Undo" disabled={!toolbarState.undo} onclick={() => editor?.chain().focus().undo().run()}>{@render icon("m9 14-5-5 5-5M4 9h10a6 6 0 0 1 6 6v3")}</button>
        <button type="button" aria-label="Redo" title="Redo" disabled={!toolbarState.redo} onclick={() => editor?.chain().focus().redo().run()}>{@render icon("m15 14 5-5-5-5m5 5H10a6 6 0 0 0-6 6v3")}</button>
      </div>
    {/if}
    <div class="modes" role="group" aria-label="{label} editor mode">
      <button type="button" aria-pressed={!markdown} onclick={() => (markdown = false)}>Visual</button>
      <button type="button" aria-pressed={markdown} onclick={() => {
        showLink = false;
        markdown = true;
      }}>Markdown</button>
    </div>
  </div>
  {#if showLink}
    <div class="link-entry">
      <label>Link URL <input type="url" placeholder="https://" bind:value={url} /></label>
      <button type="button" onclick={saveLink}>Apply link</button>
      {#if toolbarState.link}
        <button type="button" onclick={() => {
          editor?.chain().focus().extendMarkRange("link").unsetLink().run();
          showLink = false;
        }}>Remove link</button>
      {/if}
      {#if linkError}<p role="alert">{linkError}</p>{/if}
    </div>
  {/if}
  <div hidden={markdown} bind:this={mount}></div>
  {#if markdown}
    <textarea aria-label="{label} Markdown" bind:value rows="6" spellcheck="false"></textarea>
  {/if}
</div>

<style>
  .rich-editor {
    min-width: 0;
    margin-top: .5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .rich-editor:focus-within {
    border-color: var(--accent);
  }

  .formatting,
  .tools,
  .modes,
  .link-entry {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: .35rem;
  }

  .formatting,
  .link-entry {
    padding: .375rem;
    border-bottom: 1px solid var(--border);
  }

  .modes {
    margin-inline-start: auto;
  }

  .tools select {
    width: auto;
    font-size: .875rem;
  }

  textarea {
    display: block;
    width: 100%;
    min-height: 6rem;
    border: 0;
    padding: .625rem .75rem;
    background: transparent;
    font-family: monospace;
  }

  .formatting button {
    padding: .35rem .6rem;
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--text);
    font-size: .875rem;
  }

  .formatting button[aria-pressed="true"],
  .formatting button[aria-expanded="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .tools {
    gap: .125rem;
  }

  .formatting .tools button {
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border-radius: .375rem;
  }

  .formatting button:hover:not(:disabled) {
    background: var(--accent-soft);
  }

  .modes {
    gap: .125rem;
  }

  .link-entry label {
    flex: 1 1 12rem;
    min-width: 0;
    margin: 0;
  }

  .rich-editor :global(.tiptap) {
    min-height: 6rem;
    padding: .625rem .75rem;
    outline: none;
    overflow-wrap: anywhere;
  }

  .rich-editor :global(.tiptap > :first-child) { margin-top: 0; }
  .rich-editor :global(.tiptap > :last-child) { margin-bottom: 0; }
</style>

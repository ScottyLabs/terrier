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
        <button type="button" class="bold" aria-pressed={toolbarState.bold} onclick={() => editor?.chain().focus().toggleBold().run()}>Bold</button>
        <button type="button" class="italic" aria-pressed={toolbarState.italic} onclick={() => editor?.chain().focus().toggleItalic().run()}>Italic</button>
        <button type="button" aria-pressed={toolbarState.strike} onclick={() => editor?.chain().focus().toggleStrike().run()}>Strike</button>
        <button type="button" aria-pressed={toolbarState.quote} onclick={() => editor?.chain().focus().toggleBlockquote().run()}>Quote</button>
        <button type="button" aria-pressed={toolbarState.bullets} onclick={() => editor?.chain().focus().toggleBulletList().run()}>Bullets</button>
        <button type="button" aria-pressed={toolbarState.numbered} onclick={() => editor?.chain().focus().toggleOrderedList().run()}>Numbered list</button>
        <button type="button" aria-expanded={showLink} onclick={editLink}>Link</button>
        <button type="button" aria-pressed={toolbarState.code} onclick={() => editor?.chain().focus().toggleCode().run()}>Code</button>
        <button type="button" aria-pressed={toolbarState.codeBlock} onclick={() => editor?.chain().focus().toggleCodeBlock().run()}>Code block</button>
        <button type="button" disabled={!toolbarState.undo} onclick={() => editor?.chain().focus().undo().run()}>Undo</button>
        <button type="button" disabled={!toolbarState.redo} onclick={() => editor?.chain().focus().redo().run()}>Redo</button>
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

  .bold { font-weight: 700; }
  .italic { font-style: italic; }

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

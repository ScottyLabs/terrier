<!-- should use same imported types later -->
<script lang="ts">
    import { onDestroy, tick } from "svelte";
    import type { Form, Field, FieldType, FileField, FileFields, Section } from "./form-editor";
    import { FILE_TYPES, BYTES_PER_MIB, DEFAULT_FILE_SIZE, MAX_FILE_SIZE,
            isChoiceType, validateForm } from "./form-editor";
    import { moveQuestion, type QuestionDrop } from "./question-reorder";
    import { edgeScrollDelta } from "./drag-scroll";

    let {
        schema = $bindable(),
        fileFields = $bindable(),
    }: {
        schema: Form;
        fileFields: FileFields;
    } = $props();

    let sections = $derived(schema.sections ?? []);
    let movingQuestionId = $state<string | null>(null);
    let draggedQuestionId = $state<string | null>(null);
    let activeDrop = $state<string | null>(null);
    let activeQuestionId = $derived(draggedQuestionId ?? movingQuestionId);
    let sectionsElement: HTMLDivElement | undefined;
    let scrollFrame: number | undefined;
    let dragPointer: { x: number; y: number; at: number } | undefined;

    function stopAutoScroll() {
        if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame);
        scrollFrame = undefined;
        dragPointer = undefined;
    }

    function scrollDrag() {
        scrollFrame = undefined;
        if (draggedQuestionId === null || dragPointer === undefined ||
            performance.now() - dragPointer.at > 500) return;

        const { x, y } = dragPointer;
        const vertical = edgeScrollDelta(y, 0, window.innerHeight);
        if (vertical !== 0) window.scrollBy(0, vertical);

        let horizontal = 0;
        for (const row of sectionsElement?.querySelectorAll<HTMLElement>(".questions") ?? []) {
            const bounds = row.getBoundingClientRect();
            if (y < bounds.top || y > bounds.bottom) continue;
            horizontal = edgeScrollDelta(x, bounds.left, bounds.right);
            if (horizontal !== 0) row.scrollLeft += horizontal;
            break;
        }

        if (vertical !== 0 || horizontal !== 0) scrollFrame = requestAnimationFrame(scrollDrag);
    }

    function trackDrag(event: DragEvent) {
        if (draggedQuestionId === null) return;
        dragPointer = { x: event.clientX, y: event.clientY, at: performance.now() };
        if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(scrollDrag);
    }

    function endDrag() {
        if (draggedQuestionId !== null) movingQuestionId = draggedQuestionId;
        draggedQuestionId = null;
        activeDrop = null;
        stopAutoScroll();
    }

    function dropOutside(event: DragEvent) {
        if (draggedQuestionId === null) return;
        event.preventDefault();
        endDrag();
    }

    onDestroy(stopAutoScroll);

    function dropKey(target: QuestionDrop) {
        return target.kind === "row"
            ? `row-${target.sectionIndex}-${target.rowIndex}`
            : `column-${target.sectionIndex}-${target.rowIndex}-${target.fieldIndex}`;
    }

    function startDrag(event: DragEvent, fieldId: string) {
        if (!event.dataTransfer) return;
        movingQuestionId = null;
        draggedQuestionId = fieldId;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", fieldId);
    }

    function toggleMoving(fieldId: string) {
        movingQuestionId = movingQuestionId === fieldId ? null : fieldId;
    }

    function selectHandle(event: KeyboardEvent, fieldId: string) {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggleMoving(fieldId);
    }

    function dragOver(event: DragEvent, target: QuestionDrop) {
        if (!draggedQuestionId || !event.dataTransfer) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        activeDrop = dropKey(target);
    }

    function dragLeave(target: QuestionDrop) {
        if (activeDrop === dropKey(target)) activeDrop = null;
    }

    async function finishMoving() {
        const fieldId = movingQuestionId;
        movingQuestionId = null;
        if (fieldId === null) return;

        await tick();
        sectionsElement?.querySelector<HTMLElement>(
            `[data-question-grip="${CSS.escape(fieldId)}"]`,
        )?.focus();
    }

    function placeQuestion(target: QuestionDrop) {
        if (activeQuestionId) moveQuestion(schema, activeQuestionId, target);
        void finishMoving();
        draggedQuestionId = null;
        activeDrop = null;
        stopAutoScroll();
    }

    function dropQuestion(event: DragEvent, target: QuestionDrop) {
        if (!draggedQuestionId) return;
        event.preventDefault();
        placeQuestion(target);
    }

    function generateId(prefix: string = "q") {
        return prefix + "_" + crypto.randomUUID().replaceAll("-", "");
    }

    function addSection() {
        schema.sections ??= [];
        schema.sections.push({ title: "", rows: [] });
    }

    function removeSection(index: number) {
        const count = sections[index].rows.flat().length;

        if (
            count > 0 &&
            !window.confirm(`Remove this section and its ${count === 1 ? "question" : `${count} questions`}?`)
        ) {
            return;
        }

        sections.splice(index, 1);
        movingQuestionId = null;
    }

    function moveSection(index: number, direction: -1 | 1) {
        const [section] = sections.splice(index, 1);
        sections.splice(index + direction, 0, section);
    }

    function setDescription(section: Section, description: string) {
        if (description.trim() === "") {
            delete section.description;
        } else {
            section.description = description;
        }
    }

    function newField(): Field {
        return {
            id: generateId(),
            label: "",
            type: "text",
            required: false,
        };
    }

    function addField(section: Section) {
        section.rows.push([newField()]);
    }

    function addFieldToRow(row: Field[]) {
        row.push(newField());
    }

    /** Removes the question at `index` in the row, and the row if it is left empty. */
    function takeField(section: Section, rowIndex: number, index: number) {
        const row = section.rows[rowIndex];
        const [field] = row.splice(index, 1);

        if (movingQuestionId === field.id) movingQuestionId = null;

        if (row.length === 0) {
            section.rows.splice(rowIndex, 1);
        }

        return field;
    }

    /** Moves a row up or down, into the neighboring section at the edges. */
    function moveRow(sectionIndex: number, rowIndex: number, direction: -1 | 1) {
        const rows = sections[sectionIndex].rows;
        const target = rowIndex + direction;

        if (target >= 0 && target < rows.length) {
            [rows[rowIndex], rows[target]] = [rows[target], rows[rowIndex]];
            return;
        }

        const [row] = rows.splice(rowIndex, 1);
        const neighbor = sections[sectionIndex + direction].rows;

        if (direction === -1) {
            neighbor.push(row);
        } else {
            neighbor.unshift(row);
        }
    }

    function moveField(row: Field[], index: number, direction: -1 | 1) {
        const target = index + direction;
        [row[index], row[target]] = [row[target], row[index]];
    }

    function joinRowAbove(section: Section, rowIndex: number, index: number) {
        const above = section.rows[rowIndex - 1];
        above.push(takeField(section, rowIndex, index));
    }

    function ownRow(section: Section, rowIndex: number, index: number) {
        const field = takeField(section, rowIndex, index);
        section.rows.splice(rowIndex + 1, 0, [field]);
    }

    function changeFieldType(field: Field, type: FieldType) {
        const previousType = field.type;

        field.type = type;

        if (isChoiceType(type)) {
            if (field.options === undefined) {
                field.options = [];
            }
        } else {
            delete field.options;
        }

        if (type === "file" && fileFields[field.id] === undefined) {
            fileFields[field.id] = {
                types: ["application/pdf"],
                max_bytes: DEFAULT_FILE_SIZE,
            };
        } else if (previousType === "file" && type !== "file") {
            delete fileFields[field.id];
        }
    }

    function addOption(field: Field) {
        if (!isChoiceType(field.type)) {
            return;
        }

        if (field.options === undefined) {
            field.options = [];
        }

        field.options.push({
            id: generateId("opt"),
            label: "",
        });
    }

    function removeOption(field: Field, optionId: string) {
        if (field.options === undefined) {
            return;
        }

        field.options = field.options.filter(
            (option) => option.id !== optionId
        );
    }

    function toggleFileType(config: FileField, type: string) {
        if (config.types.includes(type)) {
            config.types = config.types.filter(
                (value) => value !== type
            );
        } else if (type === "*/*") {
            config.types = ["*/*"];
        } else {
            config.types = [
                ...config.types.filter((value) => value !== "*/*"),
                type,
            ];
        }
    }

    function changeFileSize(config: FileField, size: number) {
        config.max_bytes = Number.isFinite(size)
            ? Math.round(size * BYTES_PER_MIB)
            : 0;
    }

    let errors = $derived(validateForm(schema, fileFields));
</script>

<svelte:window ondragover={trackDrag} ondrop={dropOutside} />

<h1>Application Form Editor</h1>

{#if movingQuestionId}
    <button type="button" onclick={finishMoving}>Cancel moving question</button>
{/if}

<div class="sections" bind:this={sectionsElement}>
{#each sections as section, sectionIndex (sectionIndex)}
    <section class="section" aria-label="Section {sectionIndex + 1}">
        <h2>Section {sectionIndex + 1}</h2>

        <label>
            Title:
            <input type="text" bind:value={section.title} placeholder="Personal information" />
        </label>
        <label>
            Description (optional):
            <input
                type="text"
                value={section.description ?? ""}
                placeholder="Tell us a little about yourself"
                oninput={(event) => setDescription(section, event.currentTarget.value)}
            />
        </label>

        {#each errors.filter(
            (error) => error.sectionIndex === sectionIndex &&
                error.rowIndex === undefined
        ) as error}
            <p>{error.message}</p>
        {/each}

        {#each section.rows as row, rowIndex (rowIndex)}
            {#if activeQuestionId}
                {@const target = { kind: "row", sectionIndex, rowIndex } as const}
                <button
                    type="button"
                    class="row-drop"
                    class:active={activeDrop === dropKey(target)}
                    aria-label="Place question in a new row before row {rowIndex + 1} in section {sectionIndex + 1}"
                    onclick={() => placeQuestion(target)}
                    ondragover={(event) => dragOver(event, target)}
                    ondragleave={() => dragLeave(target)}
                    ondrop={(event) => dropQuestion(event, target)}
                >New row here</button>
            {/if}
            <div class="row" role="group" aria-label="Row {rowIndex + 1}">
                <div class="row-head">
                    <span>Row {rowIndex + 1}</span>
                    <button
                        type="button"
                        onclick={() => moveRow(sectionIndex, rowIndex, -1)}
                        disabled={sectionIndex === 0 && rowIndex === 0}
                    >
                        Move row up
                    </button>
                    <button
                        type="button"
                        onclick={() => moveRow(sectionIndex, rowIndex, 1)}
                        disabled={sectionIndex === sections.length - 1 &&
                            rowIndex === section.rows.length - 1}
                    >
                        Move row down
                    </button>
                    <button type="button" onclick={() => addFieldToRow(row)}>
                        + Add question to row
                    </button>
                </div>

                {#each errors.filter(
                    (error) => error.sectionIndex === sectionIndex &&
                        error.rowIndex === rowIndex
                ) as error}
                    <p>{error.message}</p>
                {/each}

                <div class="questions">
                {#each row as field, index (field.id)}
                    {#if activeQuestionId}
                        {@const target = { kind: "column", sectionIndex, rowIndex, fieldIndex: index } as const}
                        <button
                            type="button"
                            class="column-drop"
                            class:active={activeDrop === dropKey(target)}
                            aria-label="Place question before question {index + 1} in row {rowIndex + 1}, section {sectionIndex + 1}"
                            onclick={() => placeQuestion(target)}
                            ondragover={(event) => dragOver(event, target)}
                            ondragleave={() => dragLeave(target)}
                            ondrop={(event) => dropQuestion(event, target)}
                        >Place here</button>
                    {/if}
                    <fieldset class="question" class:moving={activeQuestionId === field.id}>
                        <legend>Question</legend>

                        <span
                            class="drag-handle"
                            data-question-grip={field.id}
                            draggable="true"
                            role="button"
                            tabindex="0"
                            aria-label="Move question {field.label || index + 1}"
                            aria-pressed={movingQuestionId === field.id}
                            title="Drag or select to move this question"
                            onclick={() => toggleMoving(field.id)}
                            onkeydown={(event) => selectHandle(event, field.id)}
                            ondragstart={(event) => startDrag(event, field.id)}
                            ondragend={endDrag}
                        >
                            <svg viewBox="0 0 12 18" aria-hidden="true" focusable="false">
                                <circle cx="3" cy="3" r="1.5" />
                                <circle cx="9" cy="3" r="1.5" />
                                <circle cx="3" cy="9" r="1.5" />
                                <circle cx="9" cy="9" r="1.5" />
                                <circle cx="3" cy="15" r="1.5" />
                                <circle cx="9" cy="15" r="1.5" />
                            </svg>
                        </span>

                        <label>
                            Question:
                            <input type="text" bind:value={field.label} />
                        </label>
                        <label>
                            Input type:
                            <select
                                value={field.type}
                                onchange={(event) =>
                                    changeFieldType(field, event.currentTarget.value as FieldType)}
                            >
                                <option value="text">Short text</option>
                                <option value="long_text">Long text</option>
                                <option value="email">Email</option>
                                <option value="url">URL</option>
                                <option value="integer">Integer (whole number)</option>
                                <option value="number">Number (decimal allowed)</option>
                                <option value="single_choice">Single choice</option>
                                <option value="multi_choice">Multiple choice</option>
                                <option value="checkbox">Checkbox</option>
                                <option value="file">File upload</option>
                            </select>
                        </label>

                        {#if isChoiceType(field.type)}
                            <div>
                                <h4>Options</h4>

                                {#each field.options ?? [] as option, optionIndex (option.id)}
                                    <div>
                                        <label>
                                            Option {optionIndex + 1}:
                                            <input
                                                type="text"
                                                bind:value={option.label}
                                                placeholder="Enter an option"
                                            />
                                        </label>

                                        <button
                                            type="button"
                                            onclick={() => removeOption(field, option.id)}
                                        >
                                            Remove option
                                        </button>

                                        {#each errors.filter(
                                            (error) => error.fieldId === field.id &&
                                                error.optionIndex === optionIndex
                                        ) as error}
                                            <p>{error.message}</p>
                                        {/each}
                                    </div>
                                {/each}

                                <button
                                    type="button"
                                    onclick={() => addOption(field)}
                                >
                                    + Add option
                                </button>
                            </div>
                        {/if}

                        {#if field.type === "file"}
                            {@const config = fileFields[field.id]}

                            {#if config !== undefined}
                                <div>
                                    <h4>Accepted file types</h4>

                                    {#each FILE_TYPES as fileType (fileType.value)}
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={config.types.includes(fileType.value)}
                                                onchange={() =>
                                                    toggleFileType(config, fileType.value)}
                                            />
                                            {fileType.label}
                                        </label>
                                    {/each}

                                    <label>
                                        Maximum file size (MiB):
                                        <input
                                            type="number"
                                            min={1 / BYTES_PER_MIB}
                                            max={MAX_FILE_SIZE / BYTES_PER_MIB}
                                            step="any"
                                            value={config.max_bytes === 0
                                                ? ""
                                                : config.max_bytes / BYTES_PER_MIB}
                                            oninput={(event) =>
                                                changeFileSize(config, event.currentTarget.valueAsNumber)}
                                        />
                                    </label>
                                </div>
                            {:else}
                                <button
                                    type="button"
                                    onclick={() => changeFieldType(field, "file")}
                                >
                                    Initialize file settings
                                </button>
                            {/if}
                        {/if}

                        <label>
                            <input type="checkbox" bind:checked={field.required} />
                            Required
                        </label>

                        {#if row.length > 1}
                            <button
                                type="button"
                                onclick={() => moveField(row, index, -1)}
                                disabled={index === 0}
                            >
                                Move left
                            </button>

                            <button
                                type="button"
                                onclick={() => moveField(row, index, 1)}
                                disabled={index === row.length - 1}
                            >
                                Move right
                            </button>

                            <button
                                type="button"
                                onclick={() => ownRow(section, rowIndex, index)}
                            >
                                Own row
                            </button>
                        {/if}

                        {#if rowIndex > 0}
                            <button
                                type="button"
                                onclick={() => joinRowAbove(section, rowIndex, index)}
                            >
                                Join row above
                            </button>
                        {/if}

                        <button type="button" onclick={() => takeField(section, rowIndex, index)}>
                            Remove question
                        </button>

                        {#each errors.filter(
                            (error) => error.fieldId === field.id &&
                                error.optionIndex === undefined
                        ) as error}
                            <p>{error.message}</p>
                        {/each}
                    </fieldset>
                {/each}
                {#if activeQuestionId}
                    {@const target = { kind: "column", sectionIndex, rowIndex, fieldIndex: row.length } as const}
                    <button
                        type="button"
                        class="column-drop"
                        class:active={activeDrop === dropKey(target)}
                        aria-label="Place question at the end of row {rowIndex + 1}, section {sectionIndex + 1}"
                        onclick={() => placeQuestion(target)}
                        ondragover={(event) => dragOver(event, target)}
                        ondragleave={() => dragLeave(target)}
                        ondrop={(event) => dropQuestion(event, target)}
                    >Place here</button>
                {/if}
                </div>
            </div>
        {/each}

        {#if activeQuestionId}
            {@const target = { kind: "row", sectionIndex, rowIndex: section.rows.length } as const}
            <button
                type="button"
                class="row-drop"
                class:active={activeDrop === dropKey(target)}
                aria-label="Place question in a new row at the end of section {sectionIndex + 1}"
                onclick={() => placeQuestion(target)}
                ondragover={(event) => dragOver(event, target)}
                ondragleave={() => dragLeave(target)}
                ondrop={(event) => dropQuestion(event, target)}
            >New row here</button>
        {/if}

        <div class="section-actions">
            <button type="button" onclick={() => addField(section)}>
                + Add row
            </button>
            <button
                type="button"
                onclick={() => moveSection(sectionIndex, -1)}
                disabled={sectionIndex === 0}
            >
                Move section up
            </button>
            <button
                type="button"
                onclick={() => moveSection(sectionIndex, 1)}
                disabled={sectionIndex === sections.length - 1}
            >
                Move section down
            </button>
            <button type="button" onclick={() => removeSection(sectionIndex)}>
                Remove section
            </button>
        </div>
    </section>
{/each}
</div>

<button type="button" onclick={addSection}>
    + Add section
</button>

<style>
    .sections {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 1.5rem;
    }

    .section {
        min-width: 0;
        padding: 1.5rem 2rem 2rem;
        border: 0;
        border-radius: var(--radius-lg);
        background: var(--card);
    }

    .section h2 {
        margin-top: 0;
        font-size: 1.125rem;
    }

    .row {
        margin: 1rem 0;
        padding: 0.75rem;
        border: 1px solid var(--border);
        border-radius: var(--radius);
        background: var(--surface);
    }

    .row-head,
    .section-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
    }

    .row-head span {
        margin-right: auto;
        color: var(--text-muted);
    }

    .questions {
        display: flex;
        align-items: stretch;
        gap: 0.5rem;
        overflow-x: auto;
        padding-top: 0.75rem;
    }

    .questions fieldset.question {
        position: relative;
        flex: 1 0 14rem;
        min-width: 0;
        margin: 0;
        padding: 1rem;
        border: 1px solid var(--border);
        border-radius: var(--radius);
        background: var(--surface);
    }

    .questions fieldset.question.moving {
        outline: 2px solid var(--accent);
    }

    .drag-handle {
        position: absolute;
        top: 0.5rem;
        right: 0.5rem;
        display: grid;
        place-items: center;
        width: 2rem;
        height: 2rem;
        border-radius: var(--radius);
        color: var(--text-muted);
        cursor: grab;
    }

    .drag-handle:hover,
    .drag-handle[aria-pressed="true"] {
        background: var(--accent-soft);
        color: var(--accent);
    }

    .drag-handle:active {
        cursor: grabbing;
    }

    .drag-handle svg {
        width: 0.75rem;
        height: 1.125rem;
        fill: currentColor;
    }

    .row-drop,
    .column-drop {
        border: 2px dashed var(--border);
        border-radius: var(--radius);
        background: var(--surface);
        color: var(--text-muted);
    }

    .row-drop {
        display: block;
        width: 100%;
        min-height: 2.5rem;
        margin: 0.5rem 0;
    }

    .column-drop {
        flex: 0 0 5rem;
        min-height: 5rem;
    }

    .row-drop.active,
    .column-drop.active {
        border-color: var(--accent);
        background: var(--bg);
        color: var(--text);
    }
</style>

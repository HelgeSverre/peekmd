import { type MarkdownIt, type StateCore, type Token } from "markdown-it";

const TASK_PREFIX_REGEX = /^\[([ xX])\](?:\s+|$)/;

function isListOpen(type: string | undefined): boolean {
  return type === "bullet_list_open" || type === "ordered_list_open";
}

function isListClose(type: string | undefined): boolean {
  return type === "bullet_list_close" || type === "ordered_list_close";
}

export function createTaskListPlugin(md: MarkdownIt): void {
  md.core.ruler.after("inline", "task_list", (state: StateCore) => {
    for (let i = 0; i < state.tokens.length; i++) {
      if (isListOpen(state.tokens[i]?.type)) {
        processTaskList(state, i);
      }
    }
  });
}

function processTaskList(state: StateCore, listIdx: number): void {
  let hasTaskItem = false;
  let depth = 0;

  for (let i = listIdx; i < state.tokens.length; i++) {
    const token = state.tokens[i];
    if (!token) continue;

    if (isListOpen(token.type)) {
      depth++;
    } else if (isListClose(token.type)) {
      depth--;
      if (depth === 0) break;
    }

    if (depth === 1 && token.type === "list_item_open") {
      const nextToken = state.tokens[i + 1];
      const inlineToken = state.tokens[i + 2];
      if (
        nextToken?.type === "paragraph_open" &&
        inlineToken?.type === "inline" &&
        processTaskItem(state, inlineToken)
      ) {
        hasTaskItem = true;
        token.attrJoin("class", "task-list-item");
      }
    }
  }

  if (hasTaskItem) {
    state.tokens[listIdx]?.attrJoin("class", "contains-task-list");
  }
}

function processTaskItem(state: StateCore, inlineToken: Token): boolean {
  const firstChild = inlineToken.children?.[0];
  if (!firstChild || firstChild.type !== "text") return false;

  const match = firstChild.content.match(TASK_PREFIX_REGEX);
  const marker = match?.[1];
  if (!marker) return false;

  const checked = marker.toLowerCase() === "x";
  firstChild.content = firstChild.content.slice(match[0].length);

  const checkboxToken = new state.Token("html_inline", "", 0);
  checkboxToken.content = checked
    ? '<input type="checkbox" class="task-list-item-checkbox" checked disabled>'
    : '<input type="checkbox" class="task-list-item-checkbox" disabled>';

  inlineToken.children?.unshift(checkboxToken);

  return true;
}

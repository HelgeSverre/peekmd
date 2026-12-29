import { readdirSync, lstatSync } from "fs";
import { join } from "path";
import { FILE_ICON, FOLDER_ICON } from "../template/icons.ts";
import { escapeHtml } from "./html.ts";

export interface FileNode {
  name: string;
  type: "file" | "folder";
  children?: FileNode[];
  size?: string;
}

const IGNORED_ENTRIES = new Set([".git", ".DS_Store"]);

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getFileTree(
  dir: string,
  maxDepth: number = 3,
  currentDepth: number = 0,
): FileNode[] {
  if (currentDepth >= maxDepth) return [];

  try {
    const entries = readdirSync(dir, { withFileTypes: true }).filter(
      (entry) => !IGNORED_ENTRIES.has(entry.name),
    );

    // GitHub-style sort: folders first, then files, case-insensitively
    entries.sort((a, b) => {
      const aDir = a.isDirectory() ? 0 : 1;
      const bDir = b.isDirectory() ? 0 : 1;
      if (aDir !== bDir) return aDir - bDir;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });

    const nodes: FileNode[] = [];
    for (const entry of entries.slice(0, 20)) {
      try {
        const fullPath = join(dir, entry.name);
        const isDir = entry.isDirectory();
        const size = isDir ? "" : formatSize(lstatSync(fullPath).size);
        nodes.push({
          name: entry.name,
          type: isDir ? "folder" : "file",
          children: isDir
            ? currentDepth + 1 < maxDepth
              ? getFileTree(fullPath, maxDepth, currentDepth + 1)
              : []
            : undefined,
          size,
        });
      } catch {
        // Skip unreadable entries
      }
    }
    return nodes;
  } catch {
    return [];
  }
}

export function renderFileTree(nodes: FileNode[]): string {
  const rows = nodes.map((node, index) => {
    const icon = node.type === "folder" ? FOLDER_ICON : FILE_ICON;
    const safeName = escapeHtml(node.name);
    const safeSize = escapeHtml(node.size || "");
    return `<tr class="react-directory-row" id="folder-row-${index}">
      <td class="react-directory-row-name-cell-small-screen" colspan="2">
        <div class="react-directory-filename-column">
          ${icon}
          <div class="overflow-hidden">
            <div class="react-directory-filename-cell">
              <div class="react-directory-truncate"><a title="${safeName}" class="Link--primary" href="#">${safeName}</a></div>
            </div>
          </div>
        </div>
      </td>
      <td class="react-directory-row-commit-cell hide-sm">
        <div class="react-directory-commit-message"><a data-pjax="true" title="Initial commit" class="Link--secondary" href="#">Initial commit</a></div>
      </td>
      <td>
        <div class="react-directory-commit-age">${safeSize}</div>
      </td>
    </tr>`;
  });

  return `<table class="Table-module__Box--KyMHK" aria-labelledby="folders-and-files">
  <thead class="DirectoryContent-module__OverviewHeaderRow--FlrUZ Table-module__Box_1--DkRqs">
    <tr class="Table-module__Box_2--l1wjV">
      <th colspan="2" class="DirectoryContent-module__Box--y3Nvf"><span class="text-bold">Name</span></th>
      <th class="hide-sm"><span class="text-bold">Last commit message</span></th>
      <th colspan="1" class="DirectoryContent-module__Box_2--h912w"><span class="text-bold">Last commit date</span></th>
    </tr>
  </thead>
  <tbody>
    ${rows.join("\n    ")}
  </tbody>
</table>`;
}

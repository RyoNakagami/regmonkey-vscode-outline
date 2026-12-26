import * as vscode from 'vscode';
import { Cell, CHECKLIST, Heading, listsCodeCellsOnly, Outline, parseOutline, Todo } from './parser';

const REFRESH_DELAY_MS = 200;
/** The same outline is shown in the Explorer sidebar and in its own Activity Bar container. */
const VIEW_IDS = ['RegmonkeyOutlineView', 'RegmonkeyOutlineActivityView'];
const DEFAULT_LANGUAGES = 'python, R';
const DEFAULT_TODO_KEYWORDS = 'TODO, FIXME, HACK, XXX, BUG';

export class OutlineItem extends vscode.TreeItem {
  children: OutlineItem[] = [];

  /** Leaf / heading entry that jumps to `line` when clicked. */
  static entry(label: string, line: number, children: OutlineItem[] = []): OutlineItem {
    const item = new OutlineItem(
      label,
      children.length > 0 ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None,
    );
    item.children = children;
    item.command = {
      command: 'RegmonkeyOutline.revealLine',
      title: '',
      arguments: [line]
    };
    return item;
  }

  /** Top-level section (TODO / Markdown / Cells). */
  static group(id: string, label: string, icon: string, children: OutlineItem[], count: number): OutlineItem {
    const item = new OutlineItem(label, vscode.TreeItemCollapsibleState.Expanded);
    item.id = `RegmonkeyOutline.group.${id}`;
    item.description = String(count);
    item.iconPath = new vscode.ThemeIcon(icon);
    item.children = children;
    return item;
  }
}

function splitList(value: string): string[] {
  return value.split(',').map(s => s.trim()).filter(Boolean);
}

export class RegmonkeyOutlineProvider implements vscode.TreeDataProvider<OutlineItem>, vscode.Disposable {
  private _onDidChangeTreeData: vscode.EventEmitter<OutlineItem | undefined> = new vscode.EventEmitter<OutlineItem | undefined>();
  readonly onDidChangeTreeData: vscode.Event<OutlineItem | undefined> = this._onDidChangeTreeData.event;

  private availableLangs: string[] = [];
  private todoKeywords: string[] = [];
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly views: vscode.TreeView<OutlineItem>[];
  /** Last parse result; valid while the document, its version, and its language mode are unchanged. */
  private cache: { document: vscode.TextDocument; version: number; languageId: string; outline: Outline } | undefined;
  /** Serialized outline the view currently shows, to skip refreshes that would redraw the same tree. */
  private rendered: string | undefined;

  constructor() {
    this.loadConfig();
    this.views = VIEW_IDS.map(id => vscode.window.createTreeView(id, { treeDataProvider: this }));

    this.disposables.push(
      ...this.views,
      this._onDidChangeTreeData,
      vscode.window.onDidChangeActiveTextEditor(() => this.refresh()),
      vscode.workspace.onDidChangeTextDocument(e => {
        if (e.document === vscode.window.activeTextEditor?.document) {
          this.scheduleRefresh();
        }
      }),
      vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('RegmonkeyOutline')) {
          this.loadConfig();
          this.refresh();
        }
      }),
    );
  }

  dispose(): void {
    clearTimeout(this.refreshTimer);
    this.disposables.forEach(d => d.dispose());
  }

  private loadConfig() {
    const config = vscode.workspace.getConfiguration('RegmonkeyOutline');
    this.availableLangs = splitList(config.get<string>('availableLanguages', DEFAULT_LANGUAGES)).map(s => s.toLowerCase());
    this.todoKeywords = splitList(config.get<string>('todoKeywords', DEFAULT_TODO_KEYWORDS));
    this.cache = undefined;
  }

  refresh(): void {
    clearTimeout(this.refreshTimer);
    this._onDidChangeTreeData.fire(undefined);
  }

  private scheduleRefresh(): void {
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.refreshIfChanged(), REFRESH_DELAY_MS);
  }

  /** After an edit: redraw only when the outline differs from what the view shows. */
  private refreshIfChanged(): void {
    // A hidden view is not redrawn; VS Code asks for the tree again when it becomes visible.
    if (this.views.some(v => v.visible) && this.serialize(vscode.window.activeTextEditor?.document) === this.rendered) {
      return;
    }
    this.refresh();
  }

  private serialize(document: vscode.TextDocument | undefined): string {
    return document ? JSON.stringify(this.parse(document)) : '';
  }

  /** Outline of a document under the current settings. Shared by the view and the JSON export. */
  parse(document: vscode.TextDocument): Outline {
    const languageId = document.languageId.toLowerCase();
    const cache = this.cache;
    if (cache && cache.document === document && cache.version === document.version && cache.languageId === languageId) {
      return cache.outline;
    }
    const outline = parseOutline(document.getText(), {
      languageId,
      todoKeywords: this.todoKeywords,
      // TODOs are collected for every language; headings / cells only for the configured ones.
      structure: this.availableLangs.includes(languageId),
    });
    this.cache = { document, version: document.version, languageId, outline };
    return outline;
  }

  getTreeItem(item: OutlineItem): vscode.TreeItem {
    return item;
  }

  getChildren(element?: OutlineItem): Thenable<OutlineItem[]> {
    if (element) {
      return Promise.resolve(element.children);
    }

    const document = vscode.window.activeTextEditor?.document;
    this.rendered = this.serialize(document);
    if (!document) {
      return Promise.resolve([]);
    }

    const outline = this.parse(document);
    const cellsLabel = listsCodeCellsOnly(document.languageId) ? 'Python Cells' : 'Cells';

    const groups = [
      OutlineItem.group('todo', 'TODO', 'checklist', this.todoGroups(outline.todos), outline.todos.length),
      OutlineItem.group('markdown', 'Markdown', 'markdown', outline.headings.map(headingItem), countHeadings(outline.headings)),
      OutlineItem.group('cells', cellsLabel, 'notebook', outline.cells.map(cellItem), outline.cells.length),
    ];
    return Promise.resolve(groups.filter(g => g.children.length > 0));
  }

  /** One sub-group per category: checklist items first, then keywords in configured order. */
  private todoGroups(todos: Todo[]): OutlineItem[] {
    return [CHECKLIST, ...this.todoKeywords]
      .map(category => {
        const items = todos.filter(t => t.category === category);
        const icon = category === CHECKLIST ? 'tasklist' : 'comment';
        return OutlineItem.group(`todo.${category}`, category, icon, items.map(todoItem), items.length);
      })
      .filter(g => g.children.length > 0);
  }
}

function countHeadings(headings: Heading[]): number {
  return headings.reduce((n, h) => n + 1 + countHeadings(h.children), 0);
}

function headingItem(heading: Heading): OutlineItem {
  return OutlineItem.entry(heading.label, heading.line, heading.children.map(headingItem));
}

function todoItem(todo: Todo): OutlineItem {
  const item = OutlineItem.entry(todo.label, todo.line);
  item.description = `L${todo.line + 1}`;
  return item;
}

function cellItem(cell: Cell): OutlineItem {
  const item = OutlineItem.entry(cell.label, cell.line);
  item.description = cell.detail;
  item.iconPath = new vscode.ThemeIcon(cell.kind === 'markdown' ? 'markdown' : 'code');
  return item;
}

import * as path from 'path';
import * as vscode from 'vscode';
import { RegmonkeyOutlineProvider } from './OutlineProvider';
import { DEFAULT_OUTPUT_PATH, resolveOutputPath, toOutlineJson } from './outlineJson';

export function activate(context: vscode.ExtensionContext) {
  const provider = new RegmonkeyOutlineProvider();
  context.subscriptions.push(
    provider,
    vscode.commands.registerCommand('RegmonkeyOutline.revealLine', (line: number) => {
      const editor = vscode.window.activeTextEditor;
      if (editor) {
        const position = new vscode.Position(line, 0);
        editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.AtTop);
      }
    }),
    vscode.commands.registerCommand('RegmonkeyOutline.exportJson', () => exportJson(provider)),
    vscode.commands.registerCommand('RegmonkeyOutline.openSettings', () =>
      vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${context.extension.id}`)),
  );
}

/**
 * Writes the outline of the active file as JSON to `RegmonkeyOutline.jsonOutputPath`.
 * Returns the written file, so other extensions can call the command and read the result.
 */
async function exportJson(provider: RegmonkeyOutlineProvider): Promise<vscode.Uri | undefined> {
  const document = vscode.window.activeTextEditor?.document;
  if (!document) {
    vscode.window.showWarningMessage('FileOutline: open a file to export its outline.');
    return undefined;
  }

  const folder = vscode.workspace.getWorkspaceFolder(document.uri) ?? vscode.workspace.workspaceFolders?.[0];
  const isFile = document.uri.scheme === 'file';
  // Relative output paths start at the workspace folder; without one, next to the source file.
  const base = folder?.uri ?? (isFile ? vscode.Uri.file(path.dirname(document.uri.fsPath)) : undefined);
  if (!base) {
    vscode.window.showWarningMessage('FileOutline: open a folder or save the file before exporting its outline.');
    return undefined;
  }

  const insideFolder = vscode.workspace.getWorkspaceFolder(document.uri) !== undefined;
  const relativeFile = insideFolder
    ? vscode.workspace.asRelativePath(document.uri, false).replace(/\\/g, '/')
    : path.basename(document.uri.path);

  const template = vscode.workspace
    .getConfiguration('RegmonkeyOutline', document.uri)
    .get<string>('jsonOutputPath', DEFAULT_OUTPUT_PATH).trim() || DEFAULT_OUTPUT_PATH;
  const resolved = resolveOutputPath(template, relativeFile);
  const target = path.isAbsolute(resolved) ? vscode.Uri.file(resolved) : vscode.Uri.joinPath(base, resolved);

  const json = toOutlineJson(provider.parse(document), relativeFile, document.languageId);
  try {
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(target, '..'));
    await vscode.workspace.fs.writeFile(target, Buffer.from(JSON.stringify(json, null, 2) + '\n', 'utf8'));
  } catch (error) {
    vscode.window.showErrorMessage(`FileOutline: could not write ${target.fsPath}: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }

  const shown = vscode.workspace.asRelativePath(target, false);
  vscode.window.showInformationMessage(`FileOutline: exported to ${shown}`, 'Open').then(choice => {
    if (choice === 'Open') {
      vscode.window.showTextDocument(target);
    }
  });
  return target;
}

export function deactivate() {}

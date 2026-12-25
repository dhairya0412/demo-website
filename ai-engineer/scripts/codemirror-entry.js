// Source of vendor/codemirror.js. You only need this to update CodeMirror.
// In an empty folder:
//   npm i esbuild @codemirror/state @codemirror/view @codemirror/commands @codemirror/language @codemirror/lang-python @lezer/highlight
//   npx esbuild codemirror-entry.js --bundle --format=esm --minify --outfile=codemirror.js
export { EditorState, Compartment } from "@codemirror/state";
export { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from "@codemirror/view";
export { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
export { indentUnit, bracketMatching, syntaxHighlighting } from "@codemirror/language";
export { python } from "@codemirror/lang-python";
export { classHighlighter } from "@lezer/highlight";

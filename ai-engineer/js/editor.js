// CodeMirror setup. Tab indents. Press Escape, then Tab, to leave the editor.
import {
  EditorState, Compartment, EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection,
  defaultKeymap, history, historyKeymap, indentWithTab, indentUnit, bracketMatching,
  syntaxHighlighting, classHighlighter, python,
} from "../vendor/codemirror.js";

export function createEditor({ code = "", label, readOnly = false, onChange, onRun }) {
  const lock = new Compartment();
  const locked = (on) => [EditorState.readOnly.of(on), EditorView.editable.of(!on)];
  const view = new EditorView({
    state: EditorState.create({
      doc: code,
      extensions: [
        lineNumbers(), history(), drawSelection(), highlightActiveLine(), bracketMatching(),
        python(), indentUnit.of("    "), EditorState.tabSize.of(4), syntaxHighlighting(classHighlighter),
        EditorView.contentAttributes.of({ "aria-label": label }),
        lock.of(locked(readOnly)),
        keymap.of([
          { key: "Mod-Enter", run: () => (onRun?.(), true) },
          ...defaultKeymap, ...historyKeymap, indentWithTab,
        ]),
        EditorView.updateListener.of((update) => update.docChanged && onChange?.(update.state.doc.toString())),
      ],
    }),
  });
  // Line numbers are placed by measured height, so measure again when the code font arrives.
  document.fonts.load('1rem "Atkinson Mono"').then(() => view.requestMeasure(), () => {});
  return {
    dom: view.dom,
    get: () => view.state.doc.toString(),
    set: (text) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }),
    lock: (on) => view.dispatch({ effects: lock.reconfigure(locked(on)) }),
    focus: () => view.focus(),
  };
}

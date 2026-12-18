import type * as Monaco from 'monaco-editor';
import { useEffect, useRef, useState } from 'react';

import { CodeSkeleton } from './skeleton';

type MonacoApi = typeof Monaco;

/**
 * Monaco: highlighting, line numbers, folding, minimap, Ctrl+F. Read only, unless `onEdit` takes what is typed;
 * another `value` while it is edited replaces the text only when it differs from what is typed.
 */
export function CodeView({
  value,
  language,
  wrap,
  locked,
  onEdit,
}: {
  value: string;
  language: string;
  wrap: boolean;
  /** What to say when one types in it while it is read only. */
  locked: string;
  onEdit?: (text: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const api = useRef<MonacoApi | null>(null);
  const [ready, setReady] = useState(false);
  const edit = useRef(onEdit);
  edit.current = onEdit;
  const editable = onEdit !== undefined;

  useEffect(() => {
    let disposed = false;
    void import('../lib/monaco').then(({ monaco }) => {
      if (disposed || !host.current) return;
      api.current = monaco;
      editor.current = monaco.editor.create(host.current, {
        model: null,
        theme: 'plonk',
        readOnly: true,
        domReadOnly: true,
        automaticLayout: true,
        fontFamily: "'JetBrains Mono', Consolas, monospace",
        fontSize: 12.5,
        lineHeight: 21,
        minimap: { enabled: true, renderCharacters: false },
        scrollBeyondLastLine: false,
        stickyScroll: { enabled: true },
        folding: true,
        renderLineHighlight: 'line',
        padding: { top: 14, bottom: 56 },
        overviewRulerBorder: false,
      });
      setReady(true);
    });
    return () => {
      disposed = true;
      editor.current?.getModel()?.dispose();
      editor.current?.dispose();
      editor.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = editor.current;
    const monaco = api.current;
    if (!ready || !instance || !monaco) return;
    const previous = instance.getModel();
    if (previous && previous.getLanguageId() === language && previous.getValue() === value) return;
    const model = monaco.editor.createModel(value, language);
    model.onDidChangeContent(() => edit.current?.(model.getValue()));
    instance.setModel(model);
    previous?.dispose();
    instance.setScrollTop(0);
  }, [ready, value, language]);

  useEffect(() => {
    editor.current?.updateOptions({
      readOnly: !editable,
      domReadOnly: !editable,
      readOnlyMessage: { value: locked },
    });
  }, [ready, editable, locked]);

  useEffect(() => {
    editor.current?.updateOptions({ wordWrap: wrap ? 'on' : 'off' });
  }, [ready, wrap]);

  return (
    <div className="relative min-h-0 flex-1 select-text">
      <div ref={host} className="absolute inset-0" />
      {!ready && <CodeSkeleton />}
    </div>
  );
}

'use client';

import { Editor, type OnChange, type OnMount } from '@monaco-editor/react';
import { useCallback, useState } from 'react';

interface CodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  language?: 'javascript' | 'markdown' | 'json';
  height?: string | number;
  readOnly?: boolean;
  label?: string;
  onRevert?: () => void;
  onSave?: (current: string) => void;
  dirty?: boolean;
}

/**
 * Editorial code editor: light paper theme matching the rest of the app,
 * thin chrome on top with file label + revert/save actions.
 */
export function CodeEditor({
  value,
  onChange,
  language = 'javascript',
  height = '320px',
  readOnly = false,
  label,
  onRevert,
  onSave,
  dirty,
}: CodeEditorProps) {
  const [confirmRevert, setConfirmRevert] = useState(false);

  const handleChange = useCallback<OnChange>(
    (val) => onChange(val ?? ''),
    [onChange],
  );

  const handleMount: OnMount = (_editor, monacoApi) => {
    monacoApi.editor.defineTheme('paper', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: '', foreground: '171513', background: 'FFFFFF' },
        { token: 'comment', foreground: '8B867B', fontStyle: 'italic' },
        { token: 'keyword', foreground: '1E3A5F' },
        { token: 'string', foreground: '1F6E3A' },
        { token: 'number', foreground: '9A6B12' },
        { token: 'type', foreground: '1E3A5F' },
        { token: 'identifier', foreground: '171513' },
        { token: 'delimiter', foreground: '5E5A52' },
      ],
      colors: {
        'editor.background': '#FFFFFF',
        'editor.foreground': '#171513',
        'editorLineNumber.foreground': '#D4CFC2',
        'editorLineNumber.activeForeground': '#5E5A52',
        'editor.selectionBackground': '#E5EAF1',
        'editor.inactiveSelectionBackground': '#F4F1EA',
        'editor.lineHighlightBackground': '#FAF8F4',
        'editorCursor.foreground': '#1E3A5F',
        'editorBracketMatch.background': '#E5EAF1',
        'editorBracketMatch.border': '#1E3A5F',
        'editorIndentGuide.background': '#F4F1EA',
        'editorIndentGuide.activeBackground': '#E5E1D8',
        'editorWidget.background': '#FFFFFF',
        'editorWidget.border': '#D4CFC2',
      },
    });
    monacoApi.editor.setTheme('paper');
  };

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border-soft)',
        borderRadius: 'var(--radius-card)',
        overflow: 'hidden',
      }}
    >
      {(label || onRevert || onSave) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 14px',
            borderBottom: '1px solid var(--border-soft)',
            background: 'var(--bg)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {label && (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  color: 'var(--ink-dim)',
                }}
              >
                {label}
              </span>
            )}
            {dirty && <span className="pill pill-warning">unsaved</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {onRevert &&
              (confirmRevert ? (
                <>
                  <span style={{ fontSize: 12, color: 'var(--ink-mute)' }}>
                    revert to default?
                  </span>
                  <button
                    className="btn btn-danger"
                    onClick={() => {
                      onRevert();
                      setConfirmRevert(false);
                    }}
                  >
                    Yes, revert
                  </button>
                  <button className="btn" onClick={() => setConfirmRevert(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button className="btn" onClick={() => setConfirmRevert(true)}>
                  Revert to default
                </button>
              ))}
            {onSave && (
              <button
                className={`btn ${dirty ? 'btn-primary' : ''}`}
                onClick={() => onSave(value)}
                disabled={!dirty}
              >
                Save
              </button>
            )}
          </div>
        </div>
      )}
      <Editor
        height={height}
        language={language}
        value={value}
        onChange={handleChange}
        onMount={handleMount}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          tabSize: 2,
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          renderWhitespace: 'selection',
          fontFamily:
            'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace',
          fontLigatures: true,
          lineDecorationsWidth: 8,
          padding: { top: 14, bottom: 14 },
          guides: { indentation: false },
          overviewRulerLanes: 0,
          overviewRulerBorder: false,
          scrollbar: {
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
          },
        }}
      />
    </div>
  );
}

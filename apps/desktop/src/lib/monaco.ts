// Monaco, bundled locally (no CDN) and loaded on first use: import this module with `import()`.
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';

import { currentTheme, onThemeChange, token } from './theme';

self.MonacoEnvironment = {
  getWorker: (_id: string, label: string) => (label === 'json' ? new JsonWorker() : new EditorWorker()),
};

/** A token as Monaco wants it: `#rrggbb` or `#rrggbbaa`. */
function hex(name: `--${string}`): string {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return '#808080';
  context.fillStyle = token(name);
  const value = context.fillStyle;
  if (value.startsWith('#')) return value;
  const [red = 0, green = 0, blue = 0, alpha = 1] = value.match(/[\d.]+/g)?.map(Number) ?? [];
  return `#${[red, green, blue, alpha * 255].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

/** The editor in the colours on show: the kit's three code colours, on the stage every document stands on. */
function paint() {
  const bare = (name: `--${string}`) => hex(name).slice(1, 7);
  monaco.editor.defineTheme('plonk', {
    base: currentTheme() === 'dark' ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: bare('--app-text') },
      { token: 'comment', foreground: bare('--app-muted') },
      { token: 'delimiter', foreground: bare('--app-muted') },
      { token: 'tag', foreground: bare('--app-code-tag') },
      { token: 'metatag', foreground: bare('--app-code-tag') },
      { token: 'keyword', foreground: bare('--app-code-tag') },
      { token: 'attribute.name', foreground: bare('--app-code-name') },
      { token: 'string.key.json', foreground: bare('--app-code-name') },
      { token: 'attribute.value', foreground: bare('--app-code-value') },
      { token: 'string', foreground: bare('--app-code-value') },
      { token: 'string.value.json', foreground: bare('--app-code-value') },
      { token: 'number', foreground: bare('--app-code-value') },
    ],
    colors: {
      'editor.background': hex('--app-stage'),
      'editor.foreground': hex('--app-text'),
      'editor.lineHighlightBackground': hex('--app-hover'),
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': hex('--app-selected'),
      'editor.inactiveSelectionBackground': hex('--app-pressed'),
      'editor.findMatchBackground': hex('--app-selected'),
      'editor.findMatchHighlightBackground': hex('--app-pressed'),
      'editorCursor.foreground': hex('--app-accent'),
      'editorLineNumber.foreground': hex('--app-muted'),
      'editorLineNumber.activeForeground': hex('--app-text'),
      'editorIndentGuide.background1': hex('--app-line'),
      'editorIndentGuide.activeBackground1': hex('--app-pressed'),
      'editorWidget.background': hex('--app-pop-solid'),
      'editorWidget.border': hex('--app-line'),
      'editorStickyScroll.background': hex('--app-stage'),
      'editorStickyScrollHover.background': hex('--app-stage'),
      'inputValidation.infoBackground': hex('--app-pop-solid'),
      'inputValidation.infoForeground': hex('--app-text'),
      'inputValidation.infoBorder': hex('--app-line'),
      'input.background': hex('--app-field'),
      'input.border': hex('--app-line'),
      focusBorder: hex('--app-accent'),
      'scrollbarSlider.background': hex('--app-pressed'),
      'scrollbarSlider.hoverBackground': hex('--app-pressed'),
      'minimap.background': hex('--app-stage'),
    },
  });
}

paint();
onThemeChange(paint);

export { monaco };

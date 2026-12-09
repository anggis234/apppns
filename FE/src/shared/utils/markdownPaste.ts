import type React from 'react';

function nodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? '';
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const childrenText = Array.from(el.childNodes).map(nodeToMarkdown).join('');

  switch (tag) {
    case 'br':
      return '\n';
    case 'hr':
      return '\n---\n\n';
    case 'h1':
      return `\n# ${childrenText.trim()}\n\n`;
    case 'h2':
      return `\n## ${childrenText.trim()}\n\n`;
    case 'h3':
      return `\n### ${childrenText.trim()}\n\n`;
    case 'h4':
    case 'h5':
    case 'h6':
      return `\n#### ${childrenText.trim()}\n\n`;
    case 'strong':
    case 'b': {
      const t = childrenText.trim();
      return t ? `**${t}**` : '';
    }
    case 'em':
    case 'i': {
      const t = childrenText.trim();
      return t ? `*${t}*` : '';
    }
    case 'code': {
      if (el.parentElement?.tagName.toLowerCase() === 'pre') {
        return el.textContent ?? '';
      }
      const t = (el.textContent ?? '').trim();
      return t ? `\`${t}\`` : '';
    }
    case 'pre': {
      const code = (el.textContent ?? '').trim();
      return code ? `\n\`\`\`\n${code}\n\`\`\`\n\n` : '';
    }
    case 'blockquote': {
      const lines = childrenText
        .trim()
        .split('\n')
        .map((l) => `> ${l}`);
      return `\n${lines.join('\n')}\n\n`;
    }
    case 'a': {
      const href = el.getAttribute('href');
      const label = childrenText.trim();
      if (href && label) return `[${label}](${href})`;
      return label;
    }
    case 'ul': {
      const items = Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === 'li')
        .map((li) => `- ${nodeToMarkdown(li).trim().replace(/\n+/g, ' ')}`);
      return `\n${items.join('\n')}\n\n`;
    }
    case 'ol': {
      const items = Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === 'li')
        .map((li, i) => `${i + 1}. ${nodeToMarkdown(li).trim().replace(/\n+/g, ' ')}`);
      return `\n${items.join('\n')}\n\n`;
    }
    case 'li':
      return childrenText;
    case 'p':
      return `${childrenText.trim()}\n\n`;
    case 'table':
      return tableToMarkdown(el);
    default:
      return childrenText;
  }
}

function tableToMarkdown(table: HTMLElement): string {
  const rows = Array.from(table.querySelectorAll('tr'));
  if (rows.length === 0) return '';

  const matrix = rows.map((tr) =>
    Array.from(tr.querySelectorAll('th, td')).map((cell) =>
      nodeToMarkdown(cell).trim().replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|')
    )
  );

  const colCount = Math.max(...matrix.map((r) => r.length), 0);
  if (colCount === 0) return '';

  const padRow = (r: string[]) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push('');
    return `| ${padded.join(' | ')} |`;
  };

  const header = padRow(matrix[0]);
  const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
  const body = matrix.slice(1).map(padRow);

  return `\n${[header, separator, ...body].join('\n')}\n\n`;
}

/**
 * Handles paste events on a Markdown textarea: if the clipboard contains rich HTML
 * (e.g. highlighted directly from ChatGPT, Gemini, Claude, or Docs) while plain text
 * does not already look like Markdown, converts the HTML to clean Markdown at the cursor.
 */
export function handleRichMarkdownPaste(
  e: React.ClipboardEvent<HTMLTextAreaElement>,
  currentValue: string,
  setValue: (next: string) => void
) {
  const html = e.clipboardData.getData('text/html');
  const plain = e.clipboardData.getData('text/plain');

  if (!html) return;

  // If plain text already looks like raw Markdown (e.g. from AI "Copy" button), keep default paste.
  const looksLikeMarkdown =
    /(\*\*[^*]+\*\*|^#{1,4}\s|^\|.+\|$|^```)/m.test(plain);
  if (looksLikeMarkdown) return;

  const hasRichTags = /<(table|strong|b|em|i|h[1-6]|ul|ol|blockquote|pre|code)\b/i.test(html);
  if (!hasRichTags) return;

  e.preventDefault();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const converted = nodeToMarkdown(doc.body)
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const textarea = e.currentTarget;
  const start = textarea.selectionStart ?? currentValue.length;
  const end = textarea.selectionEnd ?? currentValue.length;
  const next = currentValue.slice(0, start) + converted + currentValue.slice(end);
  setValue(next);

  requestAnimationFrame(() => {
    textarea.focus();
    const cursor = start + converted.length;
    textarea.setSelectionRange(cursor, cursor);
  });
}

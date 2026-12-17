import { Fragment } from 'react';
import katex from 'katex';

function formatPlainMathToLatex(expr: string): string {
  return expr
    .replace(/\*/g, ' \\times ')
    .replace(/([A-Za-z0-9)]+)\^\(([^)]+)\)/g, '$1^{$2}')
    .replace(/([A-Za-z0-9)]+)\^(-?[A-Za-z0-9]+)/g, '$1^{$2}')
    .trim();
}

function renderKatex(latex: string, displayMode: boolean): string {
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    strict: false,
  });
}

type Segment =
  | { type: 'text'; value: string }
  | { type: 'math'; latex: string; display: boolean };

const EXPLICIT_MATH_REGEX = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$)/g;
const AUTO_MATH_REGEX =
  /(\([^()\n]+\)\s*\/\s*\([^()\n]+\)|(?:^|[^\w/:.])\d{1,4}\/\d{1,4}(?=$|[^\w/:.])|[A-Za-z0-9)]+\^(?:\([^)\n]+\)|-?[A-Za-z0-9]+))/g;

function splitPlainTextWithAutoMath(text: string): Segment[] {
  const result: Segment[] = [];
  let lastIndex = 0;
  const regex = new RegExp(AUTO_MATH_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    let raw = match[0];
    let startIdx = match.index;

    // Preserve any leading separator character captured by (^|[^\w/:.]) for simple fractions
    if (/^[^\w(]/.test(raw)) {
      const lead = raw[0];
      raw = raw.slice(1);
      startIdx += 1;
      if (startIdx > lastIndex) {
        result.push({ type: 'text', value: text.slice(lastIndex, startIdx) });
      }
      void lead;
    } else if (startIdx > lastIndex) {
      result.push({ type: 'text', value: text.slice(lastIndex, startIdx) });
    }

    const parenFrac = raw.match(/^\(([^()]+)\)\s*\/\s*\(([^()]+)\)$/);
    if (parenFrac) {
      const num = formatPlainMathToLatex(parenFrac[1]);
      const den = formatPlainMathToLatex(parenFrac[2]);
      result.push({ type: 'math', latex: `\\dfrac{${num}}{${den}}`, display: false });
    } else {
      const simpleFrac = raw.match(/^(\d{1,4})\/(\d{1,4})$/);
      if (simpleFrac) {
        result.push({
          type: 'math',
          latex: `\\dfrac{${simpleFrac[1]}}{${simpleFrac[2]}}`,
          display: false,
        });
      } else {
        result.push({
          type: 'math',
          latex: formatPlainMathToLatex(raw),
          display: false,
        });
      }
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    result.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return result;
}

function parseMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  let lastIndex = 0;
  const regex = new RegExp(EXPLICIT_MATH_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push(...splitPlainTextWithAutoMath(input.slice(lastIndex, match.index)));
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'math', latex: token.slice(2, -2).trim(), display: true });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({ type: 'math', latex: token.slice(2, -2).trim(), display: true });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({ type: 'math', latex: token.slice(2, -2).trim(), display: false });
    } else {
      segments.push({ type: 'math', latex: token.slice(1, -1).trim(), display: false });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push(...splitPlainTextWithAutoMath(input.slice(lastIndex)));
  }

  return segments;
}

interface MathTextProps {
  text: string;
  className?: string;
}

export function MathText({ text, className = '' }: MathTextProps) {
  if (!text) return null;
  const segments = parseMathSegments(text);

  return (
    <span className={`whitespace-pre-line ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return <Fragment key={idx}>{seg.value}</Fragment>;
        }
        const html = renderKatex(seg.latex, seg.display);
        return (
          <span
            key={idx}
            className={seg.display ? 'my-2 block overflow-x-auto' : 'mx-0.5 inline-block align-middle'}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}

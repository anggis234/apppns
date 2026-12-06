import { Fragment } from 'react';

const IMAGE_SYNTAX_REGEX = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g;

export function stripArticleImageSyntax(content: string): string {
  return content.replace(IMAGE_SYNTAX_REGEX, '').replace(/\n{3,}/g, '\n\n').trim();
}

interface ArticleContentProps {
  content: string;
  className?: string;
}

export function ArticleContent({ content, className = '' }: ArticleContentProps) {
  const parts: Array<
    | { type: 'text'; value: string }
    | { type: 'image'; alt: string; url: string }
  > = [];

  let lastIndex = 0;
  const regex = new RegExp(IMAGE_SYNTAX_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    parts.push({
      type: 'image',
      alt: match[1].trim(),
      url: match[2].trim(),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < content.length) {
    parts.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return (
    <div className={`space-y-4 text-base leading-relaxed text-slate-700 ${className}`}>
      {parts.map((part, idx) => {
        if (part.type === 'image') {
          const showCaption = part.alt && part.alt.toLowerCase() !== 'gambar';
          return (
            <figure key={idx} className="my-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              <img
                src={part.url}
                alt={part.alt || 'Gambar artikel'}
                className="max-h-[480px] w-full object-contain bg-white"
              />
              {showCaption && (
                <figcaption className="border-t border-slate-100 px-4 py-2 text-center text-xs text-slate-500">
                  {part.alt}
                </figcaption>
              )}
            </figure>
          );
        }

        const trimmed = part.value.replace(/^\n+|\n+$/g, '');
        if (!trimmed) return <Fragment key={idx} />;

        return (
          <div key={idx} className="whitespace-pre-line">
            {trimmed}
          </div>
        );
      })}
    </div>
  );
}


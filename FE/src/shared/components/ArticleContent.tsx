import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const IMAGE_SYNTAX_REGEX = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g;

export function stripArticleImageSyntax(content: string): string {
  return content
    .replace(IMAGE_SYNTAX_REGEX, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*[-*>|]+\s?/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface ArticleContentProps {
  content: string;
  className?: string;
}

export function ArticleContent({ content, className = '' }: ArticleContentProps) {
  return (
    <div className={`space-y-4 text-base leading-relaxed text-slate-700 ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-slate-900">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-6 border-b border-slate-200 pb-2 text-xl font-extrabold text-slate-900">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-5 text-lg font-bold text-slate-900">{children}</h3>
          ),
          h4: ({ children }) => (
            <h4 className="mt-4 text-base font-bold text-slate-900">{children}</h4>
          ),
          p: ({ children }) => <p className="leading-relaxed text-slate-700">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-bold text-slate-900">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-slate-700">{children}</em>,
          ul: ({ children }) => (
            <ul className="my-3 list-disc space-y-1.5 pl-6 text-slate-700">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-3 list-decimal space-y-1.5 pl-6 text-slate-700">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-4 rounded-r-2xl border-l-4 border-blue-500 bg-blue-50/60 px-4 py-3 text-slate-700 italic">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-6 border-slate-200" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700"
            >
              {children}
            </a>
          ),
          code: ({ className: codeClass, children }) => {
            const isBlock = Boolean(codeClass);
            if (isBlock) {
              return (
                <code className="block overflow-x-auto rounded-2xl bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {children}
                </code>
              );
            }
            return (
              <code className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] font-semibold text-slate-800">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <pre className="my-4 overflow-x-auto">{children}</pre>,
          table: ({ children }) => (
            <div className="my-5 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full border-collapse text-left text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-700">
              {children}
            </thead>
          ),
          tbody: ({ children }) => <tbody className="divide-y divide-slate-100">{children}</tbody>,
          tr: ({ children }) => <tr className="hover:bg-slate-50/70">{children}</tr>,
          th: ({ children }) => <th className="px-4 py-3 font-bold">{children}</th>,
          td: ({ children }) => <td className="px-4 py-3 text-slate-700">{children}</td>,
          img: ({ src, alt }) => {
            const cleanAlt = (alt || '').trim();
            const showCaption = Boolean(cleanAlt && cleanAlt.toLowerCase() !== 'gambar');
            return (
              <figure className="my-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                <img
                  src={src}
                  alt={cleanAlt || 'Gambar konten'}
                  className="max-h-[480px] w-full bg-white object-contain"
                />
                {showCaption && (
                  <figcaption className="border-t border-slate-100 px-4 py-2 text-center text-xs text-slate-500">
                    {cleanAlt}
                  </figcaption>
                )}
              </figure>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

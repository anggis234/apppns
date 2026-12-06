interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
}

const iconSizes = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
};

export function Logo({ size = 'md', showText = true, subtitle }: LogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconSizes[size]} shrink-0 drop-shadow-xs`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="jn-grad-c" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="jn-gold-c" x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#jn-grad-c)" />
        <path
          d="M32 10L50 18V31C50 42.4 42.3 51.9 32 55C21.7 51.9 14 42.4 14 31V18L32 10Z"
          fill="white"
          fillOpacity="0.1"
          stroke="white"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <path
          d="M32 17L35.4 24.4L43.5 25.4L37.5 31L39.1 39L32 35L24.9 39L26.5 31L20.5 25.4L28.6 24.4L32 17Z"
          fill="url(#jn-gold-c)"
        />
        <path
          d="M21 43.5C24.5 41.5 28.2 41.5 32 43.5C35.8 41.5 39.5 41.5 43 43.5"
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>

      {showText && (
        <div className="flex items-center gap-2">
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            Jadi <span className="text-blue-600">Negri</span>
          </span>
          {subtitle && (
            <span className="hidden rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-blue-700 sm:inline-block">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}


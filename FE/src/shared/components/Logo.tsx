interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
}

const iconSizes = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

export function Logo({ size = 'md', showText = true, subtitle }: LogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconSizes[size]} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="jn-navy-c" x1="12" y1="8" x2="46" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#003E92" />
            <stop offset="100%" stopColor="#002157" />
          </linearGradient>
          <linearGradient id="jn-gold-c" x1="10" y1="44" x2="58" y2="8" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#FACC15" />
          </linearGradient>
        </defs>

        <path d="M31 7L53 17.5L31 25L9 17.5L31 7Z" fill="url(#jn-navy-c)" />
        <path d="M19 21.5L31 26L42 22V25.5C36.5 28.5 25.5 29.5 19 26.5V21.5Z" fill="url(#jn-navy-c)" />

        <path d="M12.5 19V28.5" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M12.5 28C10.8 29.8 10.5 32.5 11.2 33.8C12 34.4 13 34.4 13.8 33.8C14.5 32.5 14.2 29.8 12.5 28Z"
          fill="#F59E0B"
        />

        <path
          d="M34 27.5L43 24.5V39.5C43 49.5 36.2 56.5 26.2 56.5C19.8 56.5 14.8 53 10.5 49.2C8.5 47.4 6.5 47 4.5 48.2C7.2 43.2 13.2 42 19.8 45.8C24.8 48.6 31.2 48.2 33.5 41.5C33.8 40.5 34 39.2 34 37.8V27.5Z"
          fill="url(#jn-navy-c)"
        />

        <path
          d="M9.5 41.2C15.2 38.6 21.6 40.4 27.5 46.2C22 43.2 15.8 41.8 9.5 41.2Z"
          fill="url(#jn-gold-c)"
        />

        <path
          d="M27.5 40.5C37.5 36.8 46.5 28.8 52.5 17C50.8 29.5 42.5 39.5 29.2 43.5L27.5 40.5Z"
          fill="url(#jn-gold-c)"
        />

        <path
          d="M54 4.5L55.8 9.7L61 11.5L55.8 13.3L54 18.5L52.2 13.3L47 11.5L52.2 9.7L54 4.5Z"
          fill="url(#jn-gold-c)"
        />
      </svg>

      {showText && (
        <div className="flex items-center gap-2">
          <div className="leading-none">
            <span className="text-lg font-extrabold tracking-tight text-[#002B6B]">
              Jadi<span className="text-[#F59E0B]">Negri</span>
            </span>
            <p className="mt-0.5 hidden text-[10px] font-semibold tracking-wide text-[#002B6B]/80 sm:block">
              Belajar <span className="text-[#F59E0B]">•</span> Berlatih{' '}
              <span className="text-[#F59E0B]">•</span> Raih Sukses
            </p>
          </div>
          {subtitle && (
            <span className="hidden rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#002B6B] sm:inline-block">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

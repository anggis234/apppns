import { Link } from 'react-router-dom';
import { Clock, FileQuestion, Layers, Sparkles } from 'lucide-react';
import type { TryoutPackage } from '@/types/api';
import { Badge } from '@/shared/components/Badge';
import { formatRupiah, getScoringLabel } from '@/shared/utils/formatters';

interface ProgramCardProps {
  pkg: TryoutPackage;
}

export function ProgramCard({ pkg }: ProgramCardProps) {
  const hasDiscount = !pkg.is_free && pkg.discount_price != null && pkg.discount_price < pkg.original_price;
  const effectivePrice = pkg.is_free ? 0 : (pkg.discount_price ?? pkg.original_price);

  return (
    <Link
      to={`/program/${pkg.slug || pkg.id}`}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
    >
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {pkg.category && <Badge variant="blue">{pkg.category.name}</Badge>}
          {pkg.package_type === 'bundling' && (
            <Badge variant="purple">
              <Layers className="mr-1 h-3 w-3" /> Bundling
            </Badge>
          )}
          <Badge variant={pkg.is_free ? 'green' : 'amber'}>
            {pkg.is_free ? 'Gratis' : formatRupiah(effectivePrice)}
          </Badge>
        </div>

        <h3 className="line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-blue-600">
          {pkg.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-sm text-slate-500">
          {pkg.description || 'Simulasi ujian seleksi terstruktur lengkap dengan pembahasan.'}
        </p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <FileQuestion className="h-4 w-4 text-blue-500" />
            {pkg.total_questions} Soal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-blue-500" />
            {pkg.duration_minutes} Menit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-500" />
            {getScoringLabel(pkg.scoring_type)}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div>
            {hasDiscount && (
              <span className="mr-2 text-xs text-slate-400 line-through">
                {formatRupiah(pkg.original_price)}
              </span>
            )}
            <span className="text-base font-extrabold text-slate-900">
              {pkg.is_free ? 'Gratis' : formatRupiah(effectivePrice)}
            </span>
          </div>
          <span className="text-sm font-semibold text-blue-600 group-hover:translate-x-0.5 transition">
            Lihat Detail →
          </span>
        </div>
      </div>
    </Link>
  );
}


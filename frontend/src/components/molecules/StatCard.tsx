import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: number; direction: 'up' | 'down' };
  className?: string;
}

export function StatCard({ label, value, icon, trend, className }: StatCardProps) {
  return (
    <Card className={cn('transition-shadow hover:shadow-es-md', className)}>
      <CardContent className="flex items-center gap-4 pt-0">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-es-primary-50 text-es-primary-700">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-es-neutral-500">{label}</p>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold text-es-neutral-900">{value}</p>
            {trend && (
              <span
                className={cn(
                  'text-xs font-medium',
                  trend.direction === 'up' ? 'text-es-secondary-700' : 'text-es-danger-700'
                )}
              >
                {trend.direction === 'up' ? '+' : '-'}{trend.value}%
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

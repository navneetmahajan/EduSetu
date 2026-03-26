'use client';

import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface DataTablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export function DataTablePagination({
  currentPage, totalPages, totalCount, limit, onPageChange, onLimitChange,
}: DataTablePaginationProps) {
  const start = (currentPage - 1) * limit + 1;
  const end = Math.min(currentPage * limit, totalCount);

  return (
    <div className="flex items-center justify-between px-2 py-3">
      <div className="text-sm text-muted-foreground">
        Showing {start}-{end} of {totalCount}
      </div>
      <div className="flex items-center gap-2">
        <select
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          className="h-7 rounded-md border border-input bg-transparent px-2 text-xs"
        >
          {[10, 20, 50].map((val) => (
            <option key={val} value={val}>{val} / page</option>
          ))}
        </select>
        <div className="flex gap-1">
          <Button variant="outline" size="icon-sm" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>
            <ChevronLeft />
          </Button>
          <span className="flex items-center px-2 text-sm">
            {currentPage} / {totalPages}
          </span>
          <Button variant="outline" size="icon-sm" disabled={currentPage >= totalPages} onClick={() => onPageChange(currentPage + 1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}

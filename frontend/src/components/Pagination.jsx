import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ meta, onPage }) {
  if (!meta || meta.totalPages <= 1) return null;
  const { page, totalPages, total } = meta;

  return (
    <div className="pagination">
      <span>
        Halaman {page} dari {totalPages} · {total} data
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="icon-button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          aria-label="Halaman berikutnya"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

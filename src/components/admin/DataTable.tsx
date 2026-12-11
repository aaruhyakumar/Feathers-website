"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  RefreshCw,
  Search,
} from "lucide-react";
import { PAGE_SIZES } from "@/config/admin";
import { csvCell } from "@/lib/security/sanitize";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

export interface DataTableFilterConfig {
  key: string;
  label: string;
  options: Array<{ value: string; label: string }>;
}

export interface DataTableProps<T extends { id: string }> {
  data: T[];
  total: number;
  columns: ColumnDef<T, unknown>[];
  page: number;
  pageSize: number;
  sort?: string;
  search?: string;
  filters?: Record<string, string | undefined>;
  filterConfigs?: DataTableFilterConfig[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onQueryChange: (next: {
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }) => void;
  onRowClick?: (row: T) => void;
  bulkActions?: (selectedRows: T[], clearSelection: () => void) => React.ReactNode;
  csvFilename?: string;
  csvMapper?: (row: T) => Record<string, string | number | null | undefined>;
  syncUrl?: boolean;
  searchPlaceholder?: string;
}

const VIRTUAL_ROW_HEIGHT = 48;
const VIRTUAL_VIEWPORT_HEIGHT = 520;
const VIRTUAL_OVERSCAN = 8;

export function DataTable<T extends { id: string }>({
  data,
  total,
  columns,
  page,
  pageSize,
  sort = "",
  search = "",
  filters = {},
  filterConfigs = [],
  isLoading = false,
  error = null,
  onRetry,
  onQueryChange,
  onRowClick,
  bulkActions,
  csvFilename = "feathers-export.csv",
  csvMapper,
  syncUrl = true,
  searchPlaceholder = "Search...",
}: DataTableProps<T>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [localSearch, setLocalSearch] = useState(search);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [scrollTop, setScrollTop] = useState(0);

  const tableWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  const pushUrlState = useCallback(
    (next: {
      page: number;
      pageSize: number;
      sort?: string;
      search?: string;
      filters?: Record<string, string | undefined>;
    }) => {
      if (!syncUrl) return;
      const params = new URLSearchParams(searchParams.toString());
      params.set("page", String(next.page));
      params.set("pageSize", String(next.pageSize));
      if (next.sort) params.set("sort", next.sort);
      else params.delete("sort");
      if (next.search?.trim()) params.set("search", next.search.trim());
      else params.delete("search");

      filterConfigs.forEach((fc) => {
        const val = next.filters?.[fc.key];
        if (val && val !== "all") params.set(fc.key, val);
        else params.delete(fc.key);
      });

      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [filterConfigs, pathname, router, searchParams, syncUrl]
  );

  const applyQuery = useCallback(
    (patch: Partial<{
      page: number;
      pageSize: number;
      sort?: string;
      search?: string;
      filters?: Record<string, string | undefined>;
    }>) => {
      const next = {
        page: patch.page ?? 1,
        pageSize: patch.pageSize ?? pageSize,
        sort: patch.sort !== undefined ? patch.sort : sort,
        search: patch.search !== undefined ? patch.search : localSearch,
        filters: patch.filters !== undefined ? patch.filters : filters,
      };
      onQueryChange(next);
      pushUrlState(next);
    },
    [filters, localSearch, onQueryChange, pageSize, pushUrlState, sort]
  );

  // Debounced search
  useEffect(() => {
    if (localSearch === search) return;
    const t = window.setTimeout(() => {
      applyQuery({ page: 1, search: localSearch });
    }, 220);
    return () => window.clearTimeout(t);
  }, [applyQuery, localSearch, search]);

  const tableColumns = useMemo<ColumnDef<T, unknown>[]>(() => {
    const selectCol: ColumnDef<T, unknown> = {
      id: "_select",
      header: ({ table }) => (
        <input
          type="checkbox"
          aria-label="Select all rows"
          checked={table.getIsAllRowsSelected()}
          onChange={table.getToggleAllRowsSelectedHandler()}
          className="h-4 w-4 rounded border-[var(--admin-border)] accent-[#111111]"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label={`Select row ${row.id}`}
          checked={row.getIsSelected()}
          onClick={(e) => e.stopPropagation()}
          onChange={row.getToggleSelectedHandler()}
          className="h-4 w-4 rounded border-[var(--admin-border)] accent-[#111111]"
        />
      ),
      enableHiding: false,
      enableSorting: false,
      size: 40,
    };
    return [selectCol, ...columns];
  }, [columns]);

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns: tableColumns,
    state: {
      columnVisibility,
      rowSelection,
    },
    getRowId: (row) => row.id,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  const rows = table.getRowModel().rows;
  const selectedRows = useMemo(
    () => data.filter((item) => Boolean(rowSelection[item.id])),
    [data, rowSelection]
  );

  // Virtualized slicing when > 100 rows on screen
  const isVirtualized = rows.length > 100;
  const startIdx = isVirtualized
    ? Math.max(0, Math.floor(scrollTop / VIRTUAL_ROW_HEIGHT) - VIRTUAL_OVERSCAN)
    : 0;
  const endIdx = isVirtualized
    ? Math.min(
        rows.length,
        Math.ceil((scrollTop + VIRTUAL_VIEWPORT_HEIGHT) / VIRTUAL_ROW_HEIGHT) +
          VIRTUAL_OVERSCAN
      )
    : rows.length;
  const visibleRows = rows.slice(startIdx, endIdx);
  const topPad = isVirtualized ? startIdx * VIRTUAL_ROW_HEIGHT : 0;
  const bottomPad = isVirtualized
    ? Math.max(0, (rows.length - endIdx) * VIRTUAL_ROW_HEIGHT)
    : 0;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const toggleSort = (colId: string) => {
    const [curField, curDir] = sort.split(":");
    let nextSort = `${colId}:desc`;
    if (curField === colId && curDir === "desc") nextSort = `${colId}:asc`;
    else if (curField === colId && curDir === "asc") nextSort = "";
    applyQuery({ page: 1, sort: nextSort });
  };

  const handleExportCsv = () => {
    const exportRows = selectedRows.length > 0 ? selectedRows : data;
    if (exportRows.length === 0) return;

    const mapped = exportRows.map((item) =>
      csvMapper
        ? csvMapper(item)
        : (item as unknown as Record<string, string | number | null | undefined>)
    );
    const headers = Object.keys(mapped[0]);
    const esc = (v: unknown) => csvCell(v);
    const csv = [
      headers.join(","),
      ...mapped.map((r) => headers.map((h) => esc(r[h])).join(",")),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (rows.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((prev) => Math.min(rows.length - 1, prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === "Enter" && focusedIndex >= 0 && rows[focusedIndex]) {
      e.preventDefault();
      onRowClick?.(rows[focusedIndex].original);
    } else if (e.key === "Escape") {
      setFocusedIndex(-1);
      setRowSelection({});
      setShowColumnsMenu(false);
    }
  };

  return (
    <div
      ref={tableWrapRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="admin-card overflow-hidden focus:outline-none"
    >
      {/* Toolbar */}
      <div className="p-4 border-b border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--admin-muted)]"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {filterConfigs.map((fc) => (
            <select
              key={fc.key}
              aria-label={fc.label}
              value={filters[fc.key] ?? "all"}
              onChange={(e) =>
                applyQuery({
                  page: 1,
                  filters: { ...filters, [fc.key]: e.target.value },
                })
              }
              className="h-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-[13px] text-[var(--admin-text)]"
            >
              {fc.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}
        </div>

        <div className="flex items-center gap-2 relative">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowColumnsMenu((s) => !s)}
            aria-expanded={showColumnsMenu}
          >
            <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
            Columns
          </Button>

          {showColumnsMenu && (
            <div className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-2 shadow-lg space-y-1">
              {table
                .getAllLeafColumns()
                .filter((col) => col.getCanHide())
                .map((col) => (
                  <label
                    key={col.id}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer hover:bg-[var(--admin-card-subtle)]"
                  >
                    <input
                      type="checkbox"
                      checked={col.getIsVisible()}
                      onChange={col.getToggleVisibilityHandler()}
                      className="accent-[#111111]"
                    />
                    <span className="capitalize">
                      {typeof col.columnDef.header === "string"
                        ? col.columnDef.header
                        : col.id}
                    </span>
                  </label>
                ))}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={data.length === 0}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {selectedRows.length > 0 && (
        <div className="px-4 py-2.5 bg-[#FFD60A]/20 border-b border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-[var(--admin-text)]">
            {selectedRows.length} row(s) selected
          </span>
          <div className="flex items-center gap-2">
            {bulkActions?.(selectedRows, () => setRowSelection({}))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRowSelection({})}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Error State */}
      {error ? (
        <div className="p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[#DC2626]">{error}</p>
          {onRetry && (
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
          )}
        </div>
      ) : (
        <div
          className="overflow-x-auto overflow-y-auto"
          style={isVirtualized ? { maxHeight: VIRTUAL_VIEWPORT_HEIGHT } : undefined}
          onScroll={
            isVirtualized
              ? (e) => setScrollTop(e.currentTarget.scrollTop)
              : undefined
          }
        >
          <table className="w-full text-left border-collapse admin-table">
            <thead className="sticky top-0 z-10 bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const [sortCol, sortDir] = sort.split(":");
                    const isSorted = sortCol === header.column.id;
                    return (
                      <th
                        key={header.id}
                        className="py-3 px-4 text-[12px] font-semibold text-[var(--admin-muted)] whitespace-nowrap"
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(header.column.id)}
                            className="inline-flex items-center gap-1 hover:text-[var(--admin-text)]"
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                            {isSorted && sortDir === "asc" ? (
                              <ArrowUp className="w-3.5 h-3.5" />
                            ) : isSorted && sortDir === "desc" ? (
                              <ArrowDown className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpDown className="w-3.5 h-3.5 opacity-45" />
                            )}
                          </button>
                        ) : (
                          flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>

            <tbody className="divide-y divide-[var(--admin-border)]">
              {isLoading ? (
                Array.from({ length: Math.min(pageSize, 8) }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={tableColumns.length} className="py-3 px-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={tableColumns.length}
                    className="py-12 px-4 text-center text-sm text-[var(--admin-muted)]"
                  >
                    No matching records found. Try adjusting search or filters.
                  </td>
                </tr>
              ) : (
                <>
                  {topPad > 0 && (
                    <tr>
                      <td colSpan={tableColumns.length} style={{ height: topPad }} />
                    </tr>
                  )}
                  {visibleRows.map((row, vIdx) => {
                    const realIdx = startIdx + vIdx;
                    const isFocused = realIdx === focusedIndex;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => {
                          setFocusedIndex(realIdx);
                          onRowClick?.(row.original);
                        }}
                        className={`transition-colors ${
                          onRowClick ? "cursor-pointer" : ""
                        } ${
                          isFocused
                            ? "bg-[#FFD60A]/15"
                            : "hover:bg-[var(--admin-card-subtle)]"
                        }`}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="py-3 px-4 align-middle">
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                  {bottomPad > 0 && (
                    <tr>
                      <td colSpan={tableColumns.length} style={{ height: bottomPad }} />
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Server-side Pagination Footer */}
      <div className="px-4 py-3 border-t border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--admin-muted)]">
        <div className="flex items-center gap-3">
          <span>
            Showing{" "}
            <strong className="text-[var(--admin-text)] tabular-nums">
              {total === 0 ? 0 : (page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, total)}
            </strong>{" "}
            of{" "}
            <strong className="text-[var(--admin-text)] tabular-nums">
              {total}
            </strong>
          </span>
          <label className="inline-flex items-center gap-1.5">
            <span>Rows</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) =>
                applyQuery({ page: 1, pageSize: Number(e.target.value) })
              }
              className="h-7 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] px-2 text-xs text-[var(--admin-text)]"
            >
              {PAGE_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || isLoading}
            onClick={() => applyQuery({ page: page - 1 })}
            aria-label="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </Button>
          <span className="font-mono tabular-nums px-2 text-[var(--admin-text)]">
            Page {page} / {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isLoading}
            onClick={() => applyQuery({ page: page + 1 })}
            aria-label="Next page"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

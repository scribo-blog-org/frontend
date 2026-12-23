'use client';

import { useMemo, useState } from 'react';
import type {
    AnimationEvent,
    CSSProperties,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
} from 'react';

import ChevronDownIcon from '../../../assets/svg/chevron-down.svg';
import { useSlow } from '../../../hooks/useSlow';
import { Skeleton } from '../Skeleton';

import './DataTable.scss';

export type DataTableSort = { key: string; order: 'asc' | 'desc' };

export type DataTableColumn<T> = {
    key: string;
    header?: ReactNode;
    /** Accessible name for a header without visible text. */
    ariaLabel?: string;
    /** Grid track, e.g. `minmax(0, 1.4fr)` or `28px`. */
    width?: string;
    /** Track on narrow screens; `null` hides the column there. */
    mobileWidth?: string | null;
    /** Makes the header a sort toggle. */
    sortable?: boolean;
    /** First order when the column is picked. Defaults to `asc`. */
    defaultOrder?: 'asc' | 'desc';
    /** Value used for client-side sorting (ignored with `manualSort`). */
    sortValue?: (row: T) => string | number | null | undefined;
    align?: 'start' | 'end';
    className?: string;
    /** Clicks inside the cell do not open the row (menus, checkboxes). */
    interactive?: boolean;
    render: (row: T, index: number) => ReactNode;
    /** Placeholder of the cell while loading; a short bar by default. */
    skeleton?: ReactNode;
};

type DataTableProps<T> = {
    columns: DataTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => string;
    ariaLabel: string;
    /** Controlled sort. Omit both to let the table keep its own. */
    sort?: DataTableSort | null;
    onSort?: (sort: DataTableSort) => void;
    defaultSort?: DataTableSort | null;
    /** Rows already come sorted (e.g. by the server). */
    manualSort?: boolean;
    /** Links and buttons inside the row keep their own click. */
    onRowClick?: (row: T) => void;
    /** Rows that `onRowClick` does not apply to look and act as plain ones. */
    isRowClickable?: (row: T) => boolean;
    isRowSelected?: (row: T) => boolean;
    /**
     * Shows skeleton rows: at once while there is nothing to show, and only
     * for a slow answer when rows are already on screen.
     */
    loading?: boolean;
    /** How many skeleton rows to show before the first answer. */
    skeletonRows?: number;
    empty?: ReactNode;
    className?: string;
};

// A row appears once. Without this the browser plays the animation again
// each time sorting moves the row to another place.
const keepEntered = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
        event.currentTarget.style.animation = 'none';
    }
};

const compare = (a: unknown, b: unknown) => {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), undefined, {
        sensitivity: 'base',
        numeric: true,
    });
};

/**
 * Rounded, framed table (the look of the logs list) built on CSS grid.
 * Columns declare their own track, rendering and, optionally, sorting.
 */
function DataTable<T>({
    columns,
    rows,
    rowKey,
    ariaLabel,
    sort: sortProp,
    onSort,
    defaultSort = null,
    manualSort = false,
    onRowClick,
    isRowClickable,
    isRowSelected,
    loading = false,
    skeletonRows = 6,
    empty = 'Nothing here yet',
    className = '',
}: DataTableProps<T>) {
    const [ownSort, setOwnSort] = useState<DataTableSort | null>(defaultSort);
    const sort = sortProp !== undefined ? sortProp : ownSort;
    const slow = useSlow(loading);
    const showSkeleton = loading && (slow || !rows.length);

    const toggleSort = (column: DataTableColumn<T>) => {
        const next: DataTableSort =
            sort?.key === column.key
                ? {
                      key: column.key,
                      order: sort.order === 'asc' ? 'desc' : 'asc',
                  }
                : { key: column.key, order: column.defaultOrder ?? 'asc' };

        if (sortProp === undefined) {
            setOwnSort(next);
        }
        onSort?.(next);
    };

    const sorted = useMemo(() => {
        if (manualSort || !sort) return rows;
        const column = columns.find((item) => item.key === sort.key);
        if (!column?.sortValue) return rows;
        const direction = sort.order === 'asc' ? 1 : -1;
        return [...rows].sort(
            (a, b) =>
                compare(column.sortValue!(a), column.sortValue!(b)) * direction,
        );
    }, [rows, columns, sort, manualSort]);

    const style = {
        '--data-table-columns': columns
            .map((column) => column.width ?? 'minmax(0, 1fr)')
            .join(' '),
        '--data-table-columns-mobile': columns
            .filter((column) => column.mobileWidth !== null)
            .map(
                (column) =>
                    column.mobileWidth ?? column.width ?? 'minmax(0, 1fr)',
            )
            .join(' '),
    } as CSSProperties;

    const cellClass = (column: DataTableColumn<T>, base: string) =>
        `${base}${column.align === 'end' ? ' data_table_cell_end' : ''}${
            column.mobileWidth === null ? ' data_table_cell_desktop' : ''
        }${column.interactive ? ' data_table_cell_interactive' : ''} ${column.className ?? ''}`.trim();

    const openRow = (row: T) => onRowClick?.(row);

    const onRowPress = (event: MouseEvent<HTMLDivElement>, row: T) => {
        const target = event.target as Element;
        // A click in a card or menu opened from the row also bubbles up here.
        if (
            event.currentTarget.contains(target) &&
            !target.closest('a, button')
        ) {
            openRow(row);
        }
    };

    const onRowKeyDown = (event: KeyboardEvent<HTMLDivElement>, row: T) => {
        if (
            event.target === event.currentTarget &&
            (event.key === 'Enter' || event.key === ' ')
        ) {
            event.preventDefault();
            openRow(row);
        }
    };

    return (
        <div
            className={`data_table ${className}`.trim()}
            role="table"
            aria-label={ariaLabel}
            aria-busy={loading}
            style={style}
        >
            <div className="data_table_row data_table_head" role="row">
                {columns.map((column) => {
                    const active = sort?.key === column.key;
                    return (
                        <span
                            key={column.key}
                            role="columnheader"
                            aria-label={column.ariaLabel}
                            aria-sort={
                                column.sortable
                                    ? active
                                        ? sort!.order === 'asc'
                                            ? 'ascending'
                                            : 'descending'
                                        : 'none'
                                    : undefined
                            }
                            className={cellClass(column, 'data_table_th')}
                        >
                            {column.sortable ? (
                                <button
                                    type="button"
                                    className={`data_table_sort app-transition${
                                        active ? ' data_table_sort_active' : ''
                                    }${
                                        active && sort!.order === 'asc'
                                            ? ' data_table_sort_asc'
                                            : ''
                                    }`}
                                    onClick={() => toggleSort(column)}
                                >
                                    {column.header}
                                    <ChevronDownIcon />
                                </button>
                            ) : (
                                column.header
                            )}
                        </span>
                    );
                })}
            </div>

            {showSkeleton ? (
                Array.from(
                    { length: rows.length || skeletonRows },
                    (_, index) => (
                        <div
                            key={index}
                            className="data_table_row data_table_skeleton"
                            aria-hidden="true"
                        >
                            {columns.map((column) => (
                                <span
                                    key={column.key}
                                    className={cellClass(
                                        column,
                                        'data_table_td',
                                    )}
                                >
                                    {column.skeleton !== undefined ? (
                                        column.skeleton
                                    ) : (
                                        <Skeleton width="60%" height={12} />
                                    )}
                                </span>
                            ))}
                        </div>
                    ),
                )
            ) : sorted.length ? (
                sorted.map((row, index) => {
                    const clickable =
                        Boolean(onRowClick) && (isRowClickable?.(row) ?? true);
                    return (
                        <div
                            key={rowKey(row)}
                            role="row"
                            tabIndex={clickable ? 0 : undefined}
                            onAnimationEnd={keepEntered}
                            className={`data_table_row data_table_item app-transition${
                                clickable ? ' data_table_item_clickable' : ''
                            }${
                                isRowSelected?.(row)
                                    ? ' data_table_item_selected'
                                    : ''
                            }`}
                            onClick={
                                clickable
                                    ? (event) => onRowPress(event, row)
                                    : undefined
                            }
                            onKeyDown={
                                clickable
                                    ? (event) => onRowKeyDown(event, row)
                                    : undefined
                            }
                        >
                            {columns.map((column) => (
                                <span
                                    key={column.key}
                                    role="cell"
                                    className={cellClass(
                                        column,
                                        'data_table_td',
                                    )}
                                    onClick={
                                        column.interactive
                                            ? (event) => event.stopPropagation()
                                            : undefined
                                    }
                                    onKeyDown={
                                        column.interactive
                                            ? (event) => event.stopPropagation()
                                            : undefined
                                    }
                                >
                                    {column.render(row, index)}
                                </span>
                            ))}
                        </div>
                    );
                })
            ) : (
                <div className="data_table_empty" role="row">
                    <span role="cell">{empty}</span>
                </div>
            )}
        </div>
    );
}

export default DataTable;

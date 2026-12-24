'use client';

import { useEffect, useRef, useState } from 'react';
import './Pagination.scss';

import IconButton from '../IconButton';
import { pageSlots } from './pageSlots';

import ChevronLeft from '../../../assets/svg/chevron-left.svg';
import ChevronRight from '../../../assets/svg/chevron-right.svg';

const Pagination = ({
    content = [],
    limit = 5,
    page,
    pagesCount: pagesCountProp,
    onPageChange,
    children,
    // The list is the page itself: a new page of it opens at the top.
    scrollToTop = false,
}: any) => {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const isServer =
        typeof pagesCountProp === 'number' &&
        typeof onPageChange === 'function';
    const [currentPage, setCurrentPage] = useState<any>(0);

    const pagesCount = isServer
        ? pagesCountProp
        : Math.ceil(content.length / limit);

    const activePage = isServer ? (page ?? 0) : currentPage;

    useEffect(() => {
        if (isServer) {
            return;
        }

        setCurrentPage((prev: any) => {
            if (pagesCount === 0) {
                return 0;
            }

            return Math.min(prev, pagesCount - 1);
        });
    }, [isServer, pagesCount]);

    const goTo = (next: any) => {
        if (scrollToTop) {
            rootRef.current
                ?.closest('.app-shell_content')
                ?.scrollTo({ top: 0, behavior: 'instant' });
        }

        if (isServer) {
            onPageChange(next);
            return;
        }

        setCurrentPage(next);
    };

    const visibleContent = isServer
        ? content
        : content.slice(activePage * limit, activePage * limit + limit);

    return (
        <div className="pagination" ref={rootRef}>
            <div className="pagination_content">{children(visibleContent)}</div>

            {pagesCount > 1 && (
                <nav className="pagination_panel" aria-label="Pages">
                    <IconButton
                        label="Previous page"
                        className="pagination_arrow"
                        disabled={activePage <= 0}
                        onMouseDown={(e: any) => e.stopPropagation()}
                        onClick={() => goTo(activePage - 1)}
                    >
                        <ChevronLeft />
                    </IconButton>

                    {pageSlots(activePage, pagesCount).map((slot) =>
                        typeof slot === 'number' ? (
                            <button
                                type="button"
                                key={slot}
                                className={`pagination_page app-transition${
                                    activePage === slot
                                        ? ' pagination_page_active'
                                        : ''
                                }`}
                                aria-label={`Page ${slot + 1}`}
                                aria-current={
                                    activePage === slot ? 'page' : undefined
                                }
                                onMouseDown={(e: any) => e.stopPropagation()}
                                onClick={() => goTo(slot)}
                            >
                                {slot + 1}
                            </button>
                        ) : (
                            <span
                                key={slot}
                                className="pagination_gap"
                                aria-hidden="true"
                            >
                                …
                            </span>
                        ),
                    )}

                    <IconButton
                        label="Next page"
                        className="pagination_arrow"
                        disabled={activePage >= pagesCount - 1}
                        onMouseDown={(e: any) => e.stopPropagation()}
                        onClick={() => goTo(activePage + 1)}
                    >
                        <ChevronRight />
                    </IconButton>
                </nav>
            )}
        </div>
    );
};

export default Pagination;

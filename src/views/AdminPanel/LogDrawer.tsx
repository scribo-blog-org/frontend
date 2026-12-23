'use client';

import {
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';

import Drawer from '../../components/Ui/Drawer';
import { useHighlight } from '../../components/Ui/Highlight';
import IconButton from '../../components/Ui/IconButton';

import ChevronDownIcon from '../../assets/svg/chevron-down.svg';

/**
 * Which entry of a list is open. The entry stays while the drawer slides out,
 * and also when the list moves on without it.
 */
export const useLogDrawer = <T,>(items: T[], keyOf: (item: T) => string) => {
    const [state, setState] = useState<{ item: T | null; open: boolean }>({
        item: null,
        open: false,
    });
    const key = state.item ? keyOf(state.item) : '';
    const index = key ? items.findIndex((item) => keyOf(item) === key) : -1;

    const show = (item: T) => setState({ item, open: true });
    const close = useCallback(
        () => setState((current) => ({ ...current, open: false })),
        [],
    );
    const step = (offset: number) => {
        const next = index === -1 ? undefined : items[index + offset];

        return next ? () => show(next) : undefined;
    };

    return {
        item: index === -1 ? state.item : items[index],
        key,
        open: state.open,
        position: index + 1,
        total: items.length,
        isOpen: (item: T) => state.open && keyOf(item) === key,
        show,
        close,
        previous: step(-1),
        next: step(1),
    };
};

/** Brings the first match inside `root` into view when it is further down. */
export const scrollToMatch = (root: Element | null) => {
    const body = root?.closest('.drawer_body');
    const mark = root?.querySelector('mark');

    if (!body || !mark) {
        return;
    }

    const top =
        mark.getBoundingClientRect().top - body.getBoundingClientRect().top;

    if (top > body.clientHeight * 0.8) {
        body.scrollTop += top - body.clientHeight / 3;
    }
};

const Body = ({
    entryKey,
    children,
}: {
    entryKey: string;
    children: ReactNode;
}) => {
    const ref = useRef<HTMLDivElement | null>(null);
    const query = useHighlight();

    // Every entry opens at its top, or at the match when it is further down.
    useLayoutEffect(() => {
        const body = ref.current?.closest('.drawer_body');

        if (!body) {
            return;
        }

        body.scrollTop = 0;

        if (query) {
            scrollToMatch(ref.current);
        }
    }, [entryKey, query]);

    return <div ref={ref}>{children}</div>;
};

/** Details of one log entry, with the way to the entries around it. */
const LogDrawer = ({
    drawer,
    title,
    time,
    hasMore,
    action,
    children,
}: {
    drawer: ReturnType<typeof useLogDrawer<any>>;
    title: string;
    time: string;
    hasMore: boolean;
    /** What can be done with the entry, next to the arrows. */
    action?: ReactNode;
    children: ReactNode;
}) => (
    <Drawer
        open={drawer.open}
        onClose={drawer.close}
        title={title}
        subtitle={time}
        size="large"
        footer={
            <div className="log_drawer_nav">
                <span className="log_drawer_nav_counter">
                    {drawer.position
                        ? `${drawer.position} of ${drawer.total}${hasMore ? '+' : ''}`
                        : ''}
                </span>
                {action}
                <IconButton
                    label="Previous entry"
                    title="Previous entry"
                    className="log_drawer_nav_previous"
                    disabled={!drawer.previous}
                    onClick={drawer.previous}
                >
                    <ChevronDownIcon />
                </IconButton>
                <IconButton
                    label="Next entry"
                    title="Next entry"
                    disabled={!drawer.next}
                    onClick={drawer.next}
                >
                    <ChevronDownIcon />
                </IconButton>
            </div>
        }
    >
        <Body entryKey={drawer.key}>{children}</Body>
    </Drawer>
);

export default LogDrawer;

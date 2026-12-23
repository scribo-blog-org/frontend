'use client';

import {
    useContext,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';

import { AppContext } from '@/providers/AppProviders';

import ActionButton from '../../components/Ui/ActionButton';
import Highlight, { useHighlight } from '../../components/Ui/Highlight';
import IconButton from '../../components/Ui/IconButton';

import CopyIcon from '../../assets/svg/copy.svg';

import { matcher } from '../../utils/highlight';
import { scrollToMatch } from './LogDrawer';
import { Arrow, RoleChange, StatusChange } from './LogEntities';
import { toneClass, type DetailRow } from './logFormat';

type CardRow = DetailRow & { list?: string[] };

const useCopy = () => {
    const { showToast } = useContext(AppContext);

    return async (text: string, message: string) => {
        try {
            await navigator.clipboard.writeText(text);
            showToast({ type: 'success', message });
        } catch {
            showToast({ type: 'error', message: 'Could not copy' });
        }
    };
};

const RowValue = ({ row, setFilter }: { row: CardRow; setFilter?: any }) => {
    if (row.change?.kind === 'role') {
        return (
            <RoleChange
                from={row.change.from}
                to={row.change.to}
                setFilter={setFilter}
            />
        );
    }

    if (row.change?.kind === 'status') {
        return <StatusChange from={row.change.from} to={row.change.to} />;
    }

    if (row.change) {
        return (
            <span className="log_card_change">
                {row.change.from !== null ? (
                    <>
                        <span className="log_card_change_from">
                            <Highlight>{row.change.from}</Highlight>
                        </span>
                        <Arrow />
                    </>
                ) : null}
                <span>
                    <Highlight>{row.change.to}</Highlight>
                </span>
            </span>
        );
    }

    if (row.list) {
        return (
            <span className="rt_values">
                {row.list.map((item, index) => (
                    <span key={`${item}-${index}`}>
                        <Highlight>{item}</Highlight>
                    </span>
                ))}
            </span>
        );
    }

    return <Highlight>{row.value}</Highlight>;
};

const CopyValue = ({ row }: { row: CardRow }) => {
    const copy = useCopy();
    const label = `Copy the ${row.label}`;

    return (
        <IconButton
            size="sm"
            className="log_card_copy"
            label={label}
            title={label}
            onClick={() => copy(row.value, `${row.label} copied`)}
        >
            <CopyIcon />
        </IconButton>
    );
};

export const LogCard = ({
    rows,
    children,
    setFilter,
}: {
    rows?: CardRow[];
    children?: ReactNode;
    setFilter?: any;
}) => (
    <div className="log_card">
        {rows?.map((row, index) => (
            <div key={`${row.label}-${index}`} className="log_card_row">
                <span className="log_card_label">{row.label}</span>
                <span
                    className={`log_card_value${row.mono ? ' log_card_mono' : ''}${toneClass(row.tone)}`}
                >
                    <RowValue row={row} setFilter={setFilter} />
                    {row.copy ? <CopyValue row={row} /> : null}
                </span>
            </div>
        ))}
        {children}
    </div>
);

/**
 * The whole record as it is stored: copied at once, shown on demand, or by
 * itself when the search matched something only it has.
 */
export const RawData = ({ value }: { value: unknown }) => {
    const copy = useCopy();
    const [shown, setShown] = useState(false);
    const raw = JSON.stringify(value, null, 2);
    const query = useHighlight();
    const footerRef = useRef<HTMLDivElement | null>(null);
    const preRef = useRef<HTMLPreElement | null>(null);
    const [openedBySearch, setOpenedBySearch] = useState(false);
    const isOpen = shown || openedBySearch;

    useLayoutEffect(() => {
        const marks = footerRef.current
            ?.closest('.log_details')
            ?.querySelectorAll('mark');
        const markedAbove = Array.from(marks ?? []).some(
            (mark) => !preRef.current?.contains(mark),
        );

        setOpenedBySearch(!markedAbove && Boolean(matcher(query)?.test(raw)));
    }, [raw, query]);

    useLayoutEffect(() => {
        if (openedBySearch) {
            scrollToMatch(preRef.current);
        }
    }, [openedBySearch, raw, query]);

    return (
        <>
            <div className="log_details_footer" ref={footerRef}>
                <ActionButton
                    variant="quiet"
                    size="sm"
                    onClick={() => {
                        setShown(!isOpen);
                        setOpenedBySearch(false);
                    }}
                >
                    {isOpen ? 'Hide raw data' : 'Raw data'}
                </ActionButton>
                <ActionButton
                    variant="quiet"
                    size="sm"
                    onClick={() => copy(raw, 'Copied')}
                >
                    <CopyIcon />
                    Copy
                </ActionButton>
            </div>
            {isOpen ? (
                <pre className="log_pre log_pre_raw" ref={preRef}>
                    <Highlight>{raw}</Highlight>
                </pre>
            ) : null}
        </>
    );
};

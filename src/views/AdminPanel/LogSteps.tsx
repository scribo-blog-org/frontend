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
import CopyButton from '../../components/Ui/CopyButton';
import CopyValue from '../../components/Ui/CopyValue';
import { useOverlayPresence } from '../../components/Ui/useOverlayEnter';

import ChevronDownIcon from '../../assets/svg/chevron-down.svg';
import CopyIcon from '../../assets/svg/copy.svg';

import { matcher } from '../../utils/highlight';
import { scrollToMatch } from './LogDrawer';
import { Arrow, RoleChange, StatusChange } from './LogEntities';
import { toneClass, type DetailRow } from './logFormat';

type CardRow = DetailRow & { list?: string[] };

// The button itself says "copied"; only a failure needs a message.
const useCopyError = () => {
    const { showToast } = useContext(AppContext);

    return () => showToast({ type: 'error', message: 'Could not copy' });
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

const CopyRow = ({ row, children }: { row: CardRow; children: ReactNode }) => {
    const onError = useCopyError();

    return (
        <CopyValue
            // Another entry in the same drawer has not been copied yet.
            key={row.value}
            text={row.value}
            label={`Copy the ${row.label}`}
            iconShown
            onError={onError}
        >
            {children}
        </CopyValue>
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
                    {row.copy ? (
                        <CopyRow row={row}>
                            <RowValue row={row} setFilter={setFilter} />
                        </CopyRow>
                    ) : (
                        <RowValue row={row} setFilter={setFilter} />
                    )}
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
    const onCopyError = useCopyError();
    const [shown, setShown] = useState(false);
    const raw = JSON.stringify(value, null, 2);
    const query = useHighlight();
    const footerRef = useRef<HTMLDivElement | null>(null);
    const preRef = useRef<HTMLPreElement | null>(null);
    const [openedBySearch, setOpenedBySearch] = useState(false);
    const isOpen = shown || openedBySearch;
    const { mounted, visible } = useOverlayPresence(isOpen);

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
        if (openedBySearch && visible) {
            scrollToMatch(preRef.current);
        }
    }, [openedBySearch, visible, raw, query]);

    return (
        <div>
            <div className="log_details_footer" ref={footerRef}>
                <ActionButton
                    variant="quiet"
                    size="sm"
                    aria-expanded={isOpen}
                    onClick={() => {
                        setShown(!isOpen);
                        setOpenedBySearch(false);
                    }}
                >
                    <ChevronDownIcon
                        className={`log_raw_chevron${isOpen ? ' log_raw_chevron_open' : ''}`}
                    />
                    Raw data
                </ActionButton>
                <CopyButton
                    key={raw}
                    variant="quiet"
                    size="sm"
                    text={raw}
                    icon={<CopyIcon />}
                    onError={onCopyError}
                />
            </div>
            {mounted ? (
                <div
                    // Opened by a search it is part of the entry: at full
                    // height at once, so the drawer can go to the match.
                    className={`log_raw${visible ? ' log_raw_open' : ''}${openedBySearch ? ' log_raw_instant' : ''}`}
                >
                    <div className="log_raw_content">
                        <pre className="log_pre log_pre_raw" ref={preRef}>
                            <Highlight>{raw}</Highlight>
                        </pre>
                    </div>
                </div>
            ) : null}
        </div>
    );
};

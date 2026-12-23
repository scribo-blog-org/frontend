'use client';

import { useContext, useState, type ReactNode } from 'react';

import { AppContext } from '@/providers/AppProviders';

import ActionButton from '../../components/Ui/ActionButton';
import Highlight from '../../components/Ui/Highlight';
import IconButton from '../../components/Ui/IconButton';

import CopyIcon from '../../assets/svg/copy.svg';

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

/** One point of the line that tells an entry in order. */
export const LogStep = ({ title, meta, tone = 'default', children }: any) => (
    <section className="log_step">
        <header className="log_step_header">
            <span className={`log_step_node log_step_node_${tone}`} />
            <h4>{title}</h4>
            {meta ? <span className="log_step_meta">{meta}</span> : null}
        </header>
        <div className="log_step_body">{children}</div>
    </section>
);

/** The whole record as it is stored: copied at once, shown on demand. */
export const RawData = ({ value }: { value: unknown }) => {
    const copy = useCopy();
    const [shown, setShown] = useState(false);
    const raw = JSON.stringify(value, null, 2);

    return (
        <>
            <div className="log_details_footer">
                <ActionButton
                    variant="quiet"
                    size="sm"
                    onClick={() => setShown((current) => !current)}
                >
                    {shown ? 'Hide raw data' : 'Raw data'}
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
            {shown ? (
                <pre className="log_pre log_pre_raw">
                    <Highlight>{raw}</Highlight>
                </pre>
            ) : null}
        </>
    );
};

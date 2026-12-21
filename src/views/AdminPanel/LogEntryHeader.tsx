'use client';

import ChevronDownIcon from '../../assets/svg/chevron-down.svg';
import CopyIcon from '../../assets/svg/copy.svg';

import ActionButton from '../../components/Ui/ActionButton';
import IconButton from '../../components/Ui/IconButton';
import { Pill } from '../../components/Ui/Panel';

/** Id of an entry with a button that copies it. */
export const EntryId = ({ id, onCopy }: { id: string; onCopy: () => void }) => (
    <span className="log_details_id">
        <Pill mono>{id}</Pill>
        <IconButton
            size="sm"
            label="Copy the ID"
            title="Copy the ID"
            onClick={onCopy}
        >
            <CopyIcon />
        </IconButton>
    </span>
);

/** Place in the list, previous / next, extra actions and Copy. */
export const EntryActions = ({
    position,
    total,
    hasMore,
    onPrev,
    onNext,
    onCopy,
    children,
}: any) => (
    <span className="log_details_actions">
        {position ? (
            <span className="log_details_counter">
                {position} of {total}
                {hasMore ? '+' : ''}
            </span>
        ) : null}
        <IconButton
            size="sm"
            label="Previous entry"
            title="Previous entry"
            className="log_details_previous"
            disabled={!onPrev}
            onClick={onPrev}
        >
            <ChevronDownIcon />
        </IconButton>
        <IconButton
            size="sm"
            label="Next entry"
            title="Next entry"
            disabled={!onNext}
            onClick={onNext}
        >
            <ChevronDownIcon />
        </IconButton>
        <span className="log_details_divider" />
        {children}
        <ActionButton variant="quiet" size="sm" onClick={onCopy}>
            <CopyIcon />
            Copy
        </ActionButton>
    </span>
);

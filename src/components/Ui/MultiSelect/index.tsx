'use client';

import {
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';

import { useOverlayPresence } from '../useOverlayEnter';
import { useLayer } from '../layers';

import SearchIcon from '../../../assets/svg/search.svg';
import CrossIcon from '../../../assets/svg/cross-icon.svg';
import PlusIcon from '../../../assets/svg/plus-icon.svg';
import TickIcon from '../../../assets/svg/tick.svg';

import './MultiSelect.scss';

export type MultiSelectOption = {
    value: string;
    label: string;
    description?: string;
    icon?: React.ReactNode;
    disabled?: boolean;
};

type MultiSelectProps = {
    options: MultiSelectOption[];
    value: string[];
    onChange: (next: string[], option?: MultiSelectOption) => void;
    /** Called on every input change; use it to load options from the server. */
    onSearch?: (query: string) => void;
    /** When set, options are not filtered locally (the parent does it). */
    external?: boolean;
    placeholder?: string;
    emptyLabel?: string;
    loading?: boolean;
    multiple?: boolean;
    disabled?: boolean;
    autoFocus?: boolean;
    /** Keeps the match list open below the field instead of floating. */
    inline?: boolean;
    className?: string;
};

const CHIP_EXIT_MS = 180;

/**
 * Text field that suggests matches while typing. A picked option becomes a
 * chip inside the field (with a cross to remove it); several options can be
 * picked. Matches are chosen with a click or the arrow keys + Enter.
 */
const MultiSelect = ({
    options,
    value,
    onChange,
    onSearch,
    external = false,
    placeholder = 'Search',
    emptyLabel = 'Nothing found',
    loading = false,
    multiple = true,
    disabled = false,
    autoFocus = false,
    inline = false,
    className = '',
}: MultiSelectProps) => {
    const listId = useId();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const [query, setQuery] = useState('');
    const [focused, setFocused] = useState(false);
    const [active, setActive] = useState(-1);
    const [leaving, setLeaving] = useState<string[]>([]);
    // Remember labels of picked options, so chips survive a new search that
    // no longer returns them.
    const [known, setKnown] = useState<Record<string, MultiSelectOption>>({});
    const valueRef = useRef(value);

    valueRef.current = value;

    useEffect(() => {
        setKnown((current) => {
            let changed = false;
            const next = { ...current };

            options.forEach((option) => {
                if (value.includes(option.value) && !next[option.value]) {
                    next[option.value] = option;
                    changed = true;
                }
            });

            return changed ? next : current;
        });
    }, [options, value]);

    const matches = useMemo(() => {
        const needle = query.trim().toLowerCase();

        if (external || !needle) {
            return options;
        }

        return options.filter(
            (option) =>
                option.label.toLowerCase().includes(needle) ||
                option.description?.toLowerCase().includes(needle),
        );
    }, [options, query, external]);

    const open = !disabled && (inline || (focused && query.trim() !== ''));
    const { mounted, visible } = useOverlayPresence(open);

    const close = useCallback(() => {
        setFocused(false);
        inputRef.current?.blur();
    }, []);

    useLayer(open && !inline, close);

    useEffect(() => {
        setActive(matches.length ? 0 : -1);
    }, [matches]);

    useEffect(() => {
        if (active >= 0) {
            optionRefs.current[active]?.scrollIntoView({ block: 'nearest' });
        }
    }, [active]);

    useEffect(() => {
        if (autoFocus) {
            inputRef.current?.focus({ preventScroll: true });
        }
    }, [autoFocus]);

    useEffect(() => {
        if (!focused) {
            return;
        }

        const onPointerDown = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) {
                setFocused(false);
            }
        };

        document.addEventListener('pointerdown', onPointerDown);

        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [focused]);

    const updateQuery = (next: string) => {
        setQuery(next);
        onSearch?.(next);
    };

    const pick = (option: MultiSelectOption) => {
        if (option.disabled) {
            return;
        }

        if (value.includes(option.value)) {
            remove(option.value);
            return;
        }

        setKnown((current) => ({ ...current, [option.value]: option }));
        onChange(multiple ? [...value, option.value] : [option.value], option);
        updateQuery('');
        inputRef.current?.focus({ preventScroll: true });
    };

    const remove = (id: string) => {
        setLeaving((current) => [...current, id]);
        window.setTimeout(() => {
            setLeaving((current) => current.filter((item) => item !== id));
            onChange(valueRef.current.filter((item) => item !== id));
        }, CHIP_EXIT_MS);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setFocused(true);
            setActive((index) =>
                matches.length ? (index + 1) % matches.length : -1,
            );
            return;
        }

        if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) =>
                matches.length
                    ? (index - 1 + matches.length) % matches.length
                    : -1,
            );
            return;
        }

        if (event.key === 'Enter') {
            if (open && active >= 0 && matches[active]) {
                event.preventDefault();
                pick(matches[active]);
            }
            return;
        }

        if (event.key === 'Backspace' && !query && value.length) {
            remove(value[value.length - 1]);
        }
    };

    const chips = value.map((id) => known[id] ?? { value: id, label: id });

    return (
        <div
            ref={rootRef}
            className={`multi_select${inline ? ' multi_select_inline' : ''}${
                disabled ? ' multi_select_disabled' : ''
            } ${className}`.trim()}
        >
            <div
                className={`multi_select_field app-transition${
                    focused ? ' multi_select_field_focused' : ''
                }`}
                onMouseDown={(event) => {
                    if (event.target !== inputRef.current) {
                        event.preventDefault();
                        inputRef.current?.focus();
                    }
                }}
            >
                <SearchIcon className="multi_select_search_icon" />
                {chips.map((chip) => (
                    <span
                        key={chip.value}
                        className={`multi_select_chip${
                            leaving.includes(chip.value)
                                ? ' multi_select_chip_leaving'
                                : ''
                        }`}
                    >
                        {chip.icon ? (
                            <span className="multi_select_chip_icon">
                                {chip.icon}
                            </span>
                        ) : null}
                        <span className="multi_select_chip_label">
                            {chip.label}
                        </span>
                        <button
                            type="button"
                            className="multi_select_chip_remove app-transition"
                            aria-label={`Remove ${chip.label}`}
                            disabled={disabled}
                            onClick={() => remove(chip.value)}
                        >
                            <CrossIcon />
                        </button>
                    </span>
                ))}
                <input
                    ref={inputRef}
                    className="multi_select_input"
                    value={query}
                    placeholder={chips.length ? '' : placeholder}
                    disabled={disabled}
                    role="combobox"
                    aria-expanded={open}
                    aria-controls={listId}
                    aria-autocomplete="list"
                    onFocus={() => setFocused(true)}
                    onChange={(event) => {
                        updateQuery(event.target.value);
                        setFocused(true);
                    }}
                    onKeyDown={handleKeyDown}
                />
            </div>

            {mounted ? (
                <div
                    id={listId}
                    role="listbox"
                    aria-multiselectable={multiple}
                    className={`multi_select_list${
                        inline ? '' : ' multi_select_list_floating'
                    }${visible ? ' multi_select_list_visible' : ''}`}
                >
                    {matches.length ? (
                        matches.map((option, index) => {
                            const selected = value.includes(option.value);

                            return (
                                <button
                                    key={option.value}
                                    ref={(node) => {
                                        optionRefs.current[index] = node;
                                    }}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    disabled={option.disabled}
                                    className={`multi_select_option app-transition${
                                        index === active
                                            ? ' multi_select_option_active'
                                            : ''
                                    }${selected ? ' multi_select_option_selected' : ''}`}
                                    onMouseDown={(event) =>
                                        event.preventDefault()
                                    }
                                    onMouseEnter={() => setActive(index)}
                                    onClick={() => pick(option)}
                                >
                                    {option.icon ? (
                                        <span className="multi_select_option_icon">
                                            {option.icon}
                                        </span>
                                    ) : null}
                                    <span className="multi_select_option_copy">
                                        <span className="multi_select_option_label">
                                            {option.label}
                                        </span>
                                        {option.description ? (
                                            <span className="multi_select_option_description">
                                                {option.description}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span className="multi_select_option_mark">
                                        {selected ? <TickIcon /> : <PlusIcon />}
                                    </span>
                                </button>
                            );
                        })
                    ) : (
                        <p className="multi_select_empty">
                            {loading ? 'Searching…' : emptyLabel}
                        </p>
                    )}
                </div>
            ) : null}
        </div>
    );
};

export default MultiSelect;

'use client';

import {
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import {
    autoUpdate,
    flip,
    FloatingPortal,
    offset,
    size,
    useFloating,
} from '@floating-ui/react';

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
    /** What kind of thing it is, on the right of its line. */
    hint?: string;
    icon?: React.ReactNode;
    disabled?: boolean;
};

type MultiSelectProps = {
    options: MultiSelectOption[];
    value: string[];
    onChange: (next: string[], option?: MultiSelectOption) => void;
    /** Called on every input change; use it to load options from the server. */
    onSearch?: (query: string) => void;
    /**
     * The typed text when it is a search of its own next to the chips; pass
     * its setter as `onSearch`. Options are then only suggestions: none is
     * highlighted until an arrow key, so Enter keeps the text.
     */
    text?: string;
    maxLength?: number;
    /** Names of the picked values, when `options` may lack them. */
    chips?: MultiSelectOption[];
    /** When set, options are not filtered locally (the parent does it). */
    external?: boolean;
    placeholder?: string;
    emptyLabel?: string;
    loading?: boolean;
    multiple?: boolean;
    disabled?: boolean;
    autoFocus?: boolean;
    /** Keeps one line: chips that do not fit scroll sideways inside. */
    singleLine?: boolean;
    /** @deprecated The match list always floats below the field now. */
    inline?: boolean;
    className?: string;
};

const CHIP_EXIT_MS = 340;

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
    text,
    maxLength,
    chips: namedChips,
    external = false,
    placeholder = 'Search',
    emptyLabel = 'Nothing found',
    loading = false,
    multiple = true,
    disabled = false,
    autoFocus = false,
    singleLine = false,
    className = '',
}: MultiSelectProps) => {
    const listId = useId();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const fieldRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const [ownQuery, setQuery] = useState('');
    const freeText = text !== undefined;
    const query = text ?? ownQuery;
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

    // Floats under the field like SearchSelect: opens on focus when there is
    // something to show (suggestions or a typed query).
    const open =
        !disabled &&
        focused &&
        ((!freeText && query.trim() !== '') || matches.length > 0);
    const { mounted, visible } = useOverlayPresence(open);

    const close = useCallback(() => {
        setFocused(false);
        inputRef.current?.blur();
    }, []);

    const zIndex = useLayer(open, close);
    const listRef = useRef<HTMLDivElement | null>(null);

    const { refs, floatingStyles } = useFloating({
        open: mounted,
        placement: 'bottom-start',
        strategy: 'fixed',
        transform: false,
        middleware: [
            offset(6),
            flip({ padding: 8 }),
            size({
                padding: 8,
                apply({ rects, availableHeight, elements }) {
                    Object.assign(elements.floating.style, {
                        width: `${rects.reference.width}px`,
                        maxHeight: `${Math.max(160, Math.min(320, availableHeight))}px`,
                    });
                },
            }),
        ],
        whileElementsMounted: autoUpdate,
    });

    useEffect(() => {
        setActive(matches.length && !freeText ? 0 : -1);
    }, [matches, freeText]);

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
            const target = event.target as Node;

            if (
                !rootRef.current?.contains(target) &&
                !listRef.current?.contains(target)
            ) {
                setFocused(false);
            }
        };

        document.addEventListener('pointerdown', onPointerDown);

        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [focused]);

    // A new chip lands at the end of the line: show it.
    const chipsCount = useRef(value.length);

    useEffect(() => {
        const field = fieldRef.current;

        if (singleLine && field && value.length > chipsCount.current) {
            field.scrollTo({ left: field.scrollWidth, behavior: 'smooth' });
        }

        chipsCount.current = value.length;
    }, [singleLine, value.length]);

    // Typing happens at the end of the line too.
    useEffect(() => {
        const field = fieldRef.current;

        if (singleLine && field && query) {
            field.scrollLeft = field.scrollWidth;
        }
    }, [singleLine, query]);

    // A mouse wheel only scrolls down, so turn it sideways over the line.
    useEffect(() => {
        const field = fieldRef.current;

        if (!singleLine || !field) {
            return;
        }

        const onWheel = (event: WheelEvent) => {
            if (
                field.scrollWidth <= field.clientWidth ||
                Math.abs(event.deltaX) > Math.abs(event.deltaY)
            ) {
                return;
            }

            event.preventDefault();
            field.scrollLeft += event.deltaY;
        };

        field.addEventListener('wheel', onWheel, { passive: false });

        return () => field.removeEventListener('wheel', onWheel);
    }, [singleLine]);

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
            setActive((index) => (index > 0 ? index - 1 : matches.length - 1));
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

    const chips = value.map(
        (id) =>
            namedChips?.find((chip) => chip.value === id) ??
            known[id] ?? { value: id, label: id },
    );

    return (
        <div
            ref={rootRef}
            className={`multi_select${
                disabled ? ' multi_select_disabled' : ''
            } ${className}`.trim()}
        >
            <div
                ref={(node) => {
                    fieldRef.current = node;
                    refs.setReference(node);
                }}
                className={`multi_select_field app-transition${
                    focused ? ' multi_select_field_focused' : ''
                }${singleLine ? ' multi_select_field_single' : ''}`}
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
                    maxLength={maxLength}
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
                <FloatingPortal>
                    <div
                        ref={(node) => {
                            listRef.current = node;
                            refs.setFloating(node);
                        }}
                        style={{ ...floatingStyles, zIndex }}
                        id={listId}
                        role="listbox"
                        aria-multiselectable={multiple}
                        className={`multi_select_list multi_select_list_floating${
                            visible ? ' multi_select_list_visible' : ''
                        }`}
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
                                        {option.hint ? (
                                            <span className="multi_select_option_hint">
                                                {option.hint}
                                            </span>
                                        ) : null}
                                        <span className="multi_select_option_mark">
                                            {selected ? (
                                                <TickIcon />
                                            ) : (
                                                <PlusIcon />
                                            )}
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
                </FloatingPortal>
            ) : null}
        </div>
    );
};

export default MultiSelect;

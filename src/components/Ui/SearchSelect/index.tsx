'use client';

import {
    useCallback,
    useEffect,
    useLayoutEffect,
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

import './SearchSelect.scss';
import { useOverlayPresence } from '../useOverlayEnter';
import { useLayer } from '../layers';

import InputField from '../InputField';

import ArrowDownUpIcon from '../../../assets/svg/chevron-down-up.svg';
import CloseIcon from '../../../assets/svg/cross-icon.svg';
import TickIcon from '../../../assets/svg/tick.svg';

const optionLabel = (option: any) => option?.label ?? option?.name ?? '';

const optionKey = (option: any, index: any) =>
    option?.id ??
    option?._id ??
    (typeof option?.value === 'object' ? index : option?.value) ??
    index;

const SearchSelect = ({
    options = [],
    value = '',
    onChange,
    onSetValue,
    error,
    className = '',
    onFocus,
    placeholder = 'Choose',
    emptyLabel = 'Nothing found',
    onInput,
    loading = false,
    hasMore = false,
    onLoadMore,
    minSearchLength = 0,
    clearOnSelect = false,
    onSelect,
    disabled = false,
    multiple = false,
}: any) => {
    const setValue = onChange ?? onSetValue;
    const external = typeof onInput === 'function';
    const pinned = multiple === 'pinned';

    const [isOpen, setIsOpen] = useState<any>(false);
    const [inputValue, setInputValue] = useState<any>('');
    const [isSearching, setIsSearching] = useState<any>(false);
    const [highlightedIndex, setHighlightedIndex] = useState<any>(-1);

    const wrapperRef = useRef<any>(null);
    const listRef = useRef<HTMLDivElement | null>(null);
    const optionRefs = useRef<any[]>([]);
    const inputRef = useRef<any>(null);
    const selectOnFocusRef = useRef(false);
    const { mounted: listMounted, visible: listVisible } =
        useOverlayPresence(isOpen);

    const valueKey = Array.isArray(value) ? value.join('\u0000') : value;

    const selectedValues: any[] = useMemo(() => {
        if (!multiple) return [];
        if (Array.isArray(value)) return value;
        return value ? [value] : [];
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [multiple, valueKey]);

    const [pinnedAtOpen, setPinnedAtOpen] = useState<any[]>([]);

    useLayoutEffect(() => {
        if (pinned && isOpen) {
            setPinnedAtOpen(selectedValues);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pinned, isOpen]);

    const joinedLabels = useMemo(
        () =>
            multiple
                ? options
                      .filter((option: any) =>
                          selectedValues.includes(option.value),
                      )
                      .map(optionLabel)
                      .join(', ')
                : '',
        [multiple, options, selectedValues],
    );

    const selectedOption = useMemo(() => {
        if (multiple) return undefined;

        return options.find((option: any) => option.value === value);
    }, [multiple, options, value]);

    const filteredOptions = useMemo(() => {
        const search = isSearching ? inputValue.trim().toLowerCase() : '';
        const found =
            external || !search
                ? options
                : options.filter((option: any) =>
                      optionLabel(option).toLowerCase().includes(search),
                  );

        if (!pinned) return found;

        return [
            ...found.filter((option: any) =>
                pinnedAtOpen.includes(option.value),
            ),
            ...found.filter(
                (option: any) => !pinnedAtOpen.includes(option.value),
            ),
        ];
    }, [options, inputValue, external, isSearching, pinned, pinnedAtOpen]);

    const resetValue = useCallback(() => {
        const search = inputValue.trim().toLowerCase();

        if (multiple) {
            setInputValue(joinedLabels);
            if (external && search) onInput('');
            setIsSearching(false);
            setHighlightedIndex(-1);
            return;
        }

        if (clearOnSelect) {
            setInputValue('');
            if (external && search) onInput('');
            setIsSearching(false);
            setHighlightedIndex(-1);
            return;
        }

        const exactOption = options.find(
            (option: any) =>
                optionLabel(option).trim().toLowerCase() === search,
        );

        if (!exactOption) {
            if (value !== '' && value != null) {
                setValue?.('');
            }
            setInputValue('');
            if (external && search) onInput('');
        } else if (exactOption.value !== value) {
            setValue?.(exactOption.value);
            setInputValue(optionLabel(exactOption));
        } else {
            setInputValue(optionLabel(exactOption));
        }

        setIsSearching(false);
        setHighlightedIndex(-1);
    }, [
        inputValue,
        options,
        setValue,
        value,
        external,
        onInput,
        clearOnSelect,
        multiple,
        joinedLabels,
    ]);

    const closeSelect = useCallback(() => {
        setIsOpen(false);
        inputRef.current?.blur();
        resetValue();
    }, [resetValue]);

    const zIndex = useLayer(isOpen, closeSelect);

    // Over the page, not inside the parent: a modal or a scroll area would cut
    // the list off.
    const { refs, floatingStyles } = useFloating({
        open: listMounted,
        placement: 'bottom-start',
        strategy: 'fixed',
        transform: false,
        middleware: [
            offset(8),
            flip({ padding: 8 }),
            size({
                padding: 8,
                apply({ rects, availableHeight, elements }) {
                    Object.assign(elements.floating.style, {
                        width: `${rects.reference.width}px`,
                        maxHeight: `${Math.max(160, Math.min(400, availableHeight))}px`,
                    });
                },
            }),
        ],
        whileElementsMounted: autoUpdate,
    });

    const optionsRef = useRef(options);
    optionsRef.current = options;

    useEffect(() => {
        if (!multiple || isSearching) return;
        setInputValue(pinned && isOpen ? '' : joinedLabels);
    }, [multiple, pinned, isOpen, isSearching, joinedLabels]);

    useEffect(() => {
        if (multiple || external || clearOnSelect) return;
        const option = options.find((o: any) => o.value === value);
        setInputValue(optionLabel(option));
    }, [multiple, external, clearOnSelect, options, value]);

    useEffect(() => {
        if (multiple || !external || clearOnSelect) return;
        const option = optionsRef.current.find((o: any) => o.value === value);
        setInputValue(optionLabel(option));
    }, [multiple, external, clearOnSelect, value]);

    useEffect(() => {
        const handleClickOutside = (e: any) => {
            if (
                !wrapperRef.current?.contains(e.target) &&
                !listRef.current?.contains(e.target)
            ) {
                closeSelect();
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [closeSelect]);

    useEffect(() => {
        if (!isOpen) {
            setHighlightedIndex(-1);
            return;
        }
        setHighlightedIndex(-1);
    }, [filteredOptions, isOpen]);

    useEffect(() => {
        if (highlightedIndex < 0) return;

        optionRefs.current[highlightedIndex]?.scrollIntoView({
            block: 'nearest',
        });
    }, [highlightedIndex]);

    const queryReady = (text: any) =>
        !external || String(text || '').trim().length >= minSearchLength;

    const handleChange = (e: any) => {
        const next = e.target.value;
        setInputValue(next);
        setIsSearching(true);
        onInput?.(next);

        if (!queryReady(next)) {
            setIsOpen(false);
            return;
        }

        if (!isOpen) setIsOpen(true);
    };

    const handleSelect = (option: any) => {
        if (multiple) {
            const next = selectedValues.includes(option.value)
                ? selectedValues.filter((item: any) => item !== option.value)
                : [...selectedValues, option.value];

            setValue?.(
                options
                    .filter((item: any) => next.includes(item.value))
                    .map((item: any) => item.value),
            );
            setIsSearching(false);
            onSelect?.(option);
            return;
        }

        if (clearOnSelect) {
            setInputValue('');
        } else {
            setValue?.(option.value);
            setInputValue(optionLabel(option));
        }
        setIsSearching(false);
        setHighlightedIndex(-1);
        setIsOpen(false);
        onSelect?.(option);
    };

    const handleKeyDown = (e: any) => {
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();

                if (!isOpen) {
                    if (queryReady(inputValue)) {
                        setIsOpen(true);
                    }
                    return;
                }

                setHighlightedIndex((prev: any) =>
                    prev >= filteredOptions.length - 1 ? -1 : prev + 1,
                );

                break;

            case 'ArrowUp':
                e.preventDefault();

                if (!isOpen) {
                    if (queryReady(inputValue)) {
                        setIsOpen(true);
                    }
                    return;
                }

                setHighlightedIndex((prev: any) =>
                    prev === 0
                        ? -1
                        : prev < 0
                          ? filteredOptions.length - 1
                          : prev - 1,
                );

                break;

            case 'Enter':
                if (
                    isOpen &&
                    highlightedIndex >= 0 &&
                    filteredOptions[highlightedIndex]
                ) {
                    e.preventDefault();
                    handleSelect(filteredOptions[highlightedIndex]);
                } else if (
                    isOpen &&
                    isSearching &&
                    filteredOptions.length === 1
                ) {
                    e.preventDefault();
                    handleSelect(filteredOptions[0]);
                } else if (multiple && isOpen && !isSearching) {
                    e.preventDefault();
                    closeSelect();
                }

                break;

            default:
                break;
        }
    };

    const ShowSelected = !isSearching && selectedOption;
    const Icon = ShowSelected?.iconObject;

    return (
        <div
            ref={wrapperRef}
            className={`search_select ${className} app-transition${disabled ? ' search_select_disabled' : ''}`}
        >
            <div
                ref={refs.setReference}
                className={`search_select_input ${error ? 'incorrect_field' : ''} app-transition`}
            >
                {Icon ? (
                    <div className={`search_select_icon ${className}`}>
                        <Icon />
                    </div>
                ) : null}

                <InputField
                    ref={inputRef}
                    value={inputValue}
                    placeholder={placeholder}
                    disabled={disabled}
                    onFocus={(e: any) => {
                        if (queryReady(inputValue)) {
                            setIsOpen(true);
                        }
                        // With a value picked, the next keystroke starts a new
                        // search instead of being appended to the label.
                        if (!multiple && selectedOption) {
                            e.target.select();
                            selectOnFocusRef.current = true;
                        }
                        onFocus?.();
                    }}
                    onMouseDown={(e: any) => {
                        // Picking with Enter keeps the focus, so a click on the
                        // field gets no focus event: reopen it here.
                        if (
                            document.activeElement !== e.target ||
                            isOpen ||
                            !queryReady(inputValue)
                        ) {
                            return;
                        }
                        setIsOpen(true);
                        if (!multiple && selectedOption) {
                            e.preventDefault();
                            e.target.select();
                        }
                    }}
                    onMouseUp={(e: any) => {
                        // The mouseup of the focusing click would drop the
                        // selection made on focus.
                        if (selectOnFocusRef.current) {
                            e.preventDefault();
                            selectOnFocusRef.current = false;
                        }
                    }}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                />

                <button
                    type="button"
                    disabled={disabled}
                    className={`search_select_right_icon ${isOpen ? 'search_select_right_icon_close' : ''} app-transition`}
                    onMouseDown={(e: any) => {
                        e.preventDefault();

                        if (isOpen) {
                            setValue?.(multiple ? [] : '');
                            setInputValue('');
                            setIsSearching(false);
                        } else {
                            setIsOpen(true);
                        }
                    }}
                >
                    {isOpen ? <CloseIcon /> : <ArrowDownUpIcon />}
                </button>
            </div>

            {listMounted && !disabled && (
                <FloatingPortal>
                    <div
                        ref={(node) => {
                            listRef.current = node;
                            refs.setFloating(node);
                        }}
                        style={{ ...floatingStyles, zIndex }}
                        className={`search_select_list overlay_surface${listVisible ? ' search_select_list_visible' : ''}`}
                        onScroll={(e: any) => {
                            const el = e.currentTarget;

                            if (
                                hasMore &&
                                !loading &&
                                el.scrollTop + el.clientHeight >=
                                    el.scrollHeight - 24
                            ) {
                                onLoadMore?.();
                            }
                        }}
                    >
                        {filteredOptions.length ? (
                            filteredOptions.map((option: any, index: any) => {
                                const picked = multiple
                                    ? selectedValues.includes(option.value)
                                    : option.value === value;

                                return (
                                    <button
                                        key={optionKey(option, index)}
                                        ref={(el: any) =>
                                            (optionRefs.current[index] = el)
                                        }
                                        type="button"
                                        className={`search_select_item ${option.className ?? ''} ${highlightedIndex === index ? 'search_select_item_selected' : ''}${picked ? ' search_select_item_active' : ''} app-transition`}
                                        onMouseDown={() => handleSelect(option)}
                                    >
                                        {option.render?.() ?? (
                                            <>
                                                {option.iconObject ? (
                                                    <div
                                                        className={`search_select_icon ${option.className ?? ''}`}
                                                    >
                                                        <option.iconObject />
                                                    </div>
                                                ) : null}
                                                <p>{optionLabel(option)}</p>
                                            </>
                                        )}
                                        {picked ? (
                                            <TickIcon className="search_select_item_check" />
                                        ) : null}
                                    </button>
                                );
                            })
                        ) : loading ? null : (
                            <div className="search_select_empty">
                                <p>{emptyLabel}</p>
                            </div>
                        )}
                        {loading && !filteredOptions.length ? (
                            <div className="search_select_empty">
                                <p>Loading…</p>
                            </div>
                        ) : null}
                    </div>
                </FloatingPortal>
            )}
        </div>
    );
};

export default SearchSelect;

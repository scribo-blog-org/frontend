'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    FloatingPortal,
    autoUpdate,
    flip,
    offset,
    useFloating,
} from '@floating-ui/react';

import './DropDown.scss';
import { useOverlayPresence } from '../useOverlayEnter';
import { useLayer } from '../layers';

import ChevronDownIcon from '../../../assets/svg/chevron-down.svg';

const optionLabel = (option: any) => option?.name ?? option?.label ?? '';

// An option with `options` is a group: a label with its own options under it.
const isGroup = (option: any) => Array.isArray(option?.options);

const flattenOptions = (options: any[]): any[] =>
    options.flatMap((option: any) =>
        isGroup(option) ? flattenOptions(option.options) : [option],
    );

const DropDown = ({
    options = [],
    value,
    onChange,
    placeholder = 'Choose',
    error = false,
    className = '',
    renderOption,
    disabled = false,
    // The list opens over the page, not cut by a scroll area or a card.
    floating = false,
}: any) => {
    const [isOpen, setIsOpen] = useState<any>(false);
    const wrapperRef = useRef<any>(null);
    const { mounted: listMounted, visible: listVisible } =
        useOverlayPresence(isOpen);

    const selectedOption = useMemo(
        () =>
            flattenOptions(options).find(
                (option: any) => option.value === value,
            ),
        [options, value],
    );

    const close = useCallback(() => setIsOpen(false), []);

    const zIndex = useLayer(isOpen, close);

    const { refs, floatingStyles } = useFloating({
        open: floating && listMounted,
        placement: 'bottom-start',
        strategy: 'fixed',
        middleware: [offset(8), flip({ padding: 8 })],
        whileElementsMounted: autoUpdate,
    });

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleClickOutside = (event: any) => {
            if (
                !wrapperRef.current?.contains(event.target) &&
                !refs.floating.current?.contains(event.target)
            ) {
                close();
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [close, isOpen, refs]);

    const handleSelect = (option: any) => {
        onChange?.(option.value);
        close();
    };

    const renderItem = (option: any, nested: boolean) => (
        <button
            type="button"
            key={String(option.value)}
            className={`dropdown_item app-transition ${option.value === value ? 'dropdown_item_selected' : ''}${nested ? ' dropdown_item_nested' : ''}`}
            onClick={() => handleSelect(option)}
        >
            {option.icon ? (
                <span className="dropdown_icon">{option.icon}</span>
            ) : null}
            {renderOption ? (
                <span className="dropdown_custom">{renderOption(option)}</span>
            ) : (
                <p>{optionLabel(option)}</p>
            )}
        </button>
    );

    const list = (
        <div
            className={`dropdown_list overlay_surface${listVisible ? ' dropdown_list_visible' : ''}`}
        >
            {options.flatMap((entry: any, groupIndex: number) =>
                isGroup(entry)
                    ? [
                          <p
                              className="dropdown_group"
                              key={`group-${groupIndex}`}
                          >
                              {optionLabel(entry)}
                          </p>,
                          ...entry.options.map((option: any) =>
                              renderItem(option, true),
                          ),
                      ]
                    : [renderItem(entry, false)],
            )}
        </div>
    );

    return (
        <div
            ref={(element) => {
                wrapperRef.current = element;
                refs.setReference(element);
            }}
            className={`dropdown ${isOpen ? 'dropdown_open' : ''} ${error ? 'dropdown_error' : ''} ${disabled ? 'dropdown_disabled' : ''} ${className}`.trim()}
        >
            <button
                type="button"
                className="dropdown_select app-transition"
                aria-expanded={isOpen}
                disabled={disabled}
                onClick={() => setIsOpen((open: any) => !open)}
            >
                {selectedOption?.icon ? (
                    <span className="dropdown_icon">{selectedOption.icon}</span>
                ) : null}
                {selectedOption && renderOption ? (
                    <span className="dropdown_custom">
                        {renderOption(selectedOption)}
                    </span>
                ) : (
                    <p
                        className={
                            selectedOption ? '' : 'dropdown_select_placeholder'
                        }
                    >
                        {selectedOption
                            ? optionLabel(selectedOption)
                            : placeholder}
                    </p>
                )}
                <ChevronDownIcon className="dropdown_chevron" />
            </button>

            {listMounted && !disabled && !floating ? list : null}
            {listMounted && !disabled && floating ? (
                <FloatingPortal>
                    <div
                        ref={refs.setFloating}
                        style={{ ...floatingStyles, zIndex }}
                        className={`dropdown_floating ${className}`.trim()}
                    >
                        {list}
                    </div>
                </FloatingPortal>
            ) : null}
        </div>
    );
};

export default DropDown;

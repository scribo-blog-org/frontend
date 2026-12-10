'use client';

import { useEffect, useRef, useState } from 'react';

import AutoHeight from '../../components/CommandPalette/AutoHeight';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import { useLayer } from '../../components/Ui/layers';
import { useOverlayPresence } from '../../components/Ui/useOverlayEnter';
import TagIcon from '../../assets/svg/tag.svg';
import Verified from '../../assets/svg/verified.svg';

export type Suggestion =
    | { kind: 'tag'; id: string; tag: string }
    | { kind: 'user'; id: string; user: any };

type SearchSuggestionsProps = {
    id: string;
    open: boolean;
    items: Suggestion[];
    highlight: number;
    onHighlight: (index: number) => void;
    onPick: (item: Suggestion) => void;
    onDismiss: () => void;
};

/** Animated dropdown of hashtag and people suggestions under the field. */
export default function SearchSuggestions({
    id,
    open,
    items,
    highlight,
    onHighlight,
    onPick,
    onDismiss,
}: SearchSuggestionsProps) {
    const { mounted, visible } = useOverlayPresence(open);
    const zIndex = useLayer(open, onDismiss);
    // Keep the last list on screen while the dropdown fades out.
    const [lastItems, setLastItems] = useState<Suggestion[]>(items);

    if (open && items.length && lastItems !== items) {
        setLastItems(items);
    }

    const shown = open ? items : lastItems;
    const listRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        listRef.current
            ?.querySelector<HTMLElement>(`[data-index="${highlight}"]`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [highlight]);

    if (!mounted) {
        return null;
    }

    const tags = shown.filter((item) => item.kind === 'tag');
    const people = shown.filter((item) => item.kind === 'user');

    const renderItem = (item: Suggestion) => {
        const index = shown.indexOf(item);
        const active = index === highlight && open;

        return (
            <div
                key={item.id}
                id={`${id}-${index}`}
                data-index={index}
                role="option"
                aria-selected={active}
                className={`search_suggest_item${active ? ' search_suggest_item_active' : ''}`}
                onMouseMove={() => {
                    if (index !== highlight) {
                        onHighlight(index);
                    }
                }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(item)}
            >
                {item.kind === 'tag' ? (
                    <>
                        <span className="search_suggest_lead">
                            <TagIcon className="search_suggest_icon" />
                        </span>
                        <span className="search_suggest_tag">{item.tag}</span>
                    </>
                ) : (
                    <>
                        <span className="search_suggest_lead">
                            <UserAvatar
                                data={item.user}
                                className="search_suggest_avatar"
                            />
                        </span>
                        <span className="search_suggest_name">
                            {item.user.nick_name}
                            {item.user.is_verified ? (
                                <Verified className="search_suggest_verified verified-icon" />
                            ) : null}
                        </span>
                        {item.user.description ? (
                            <span className="search_suggest_meta">
                                {item.user.description}
                            </span>
                        ) : null}
                    </>
                )}
            </div>
        );
    };

    return (
        <div
            className={`search_suggest${visible && open ? ' search_suggest_visible' : ''}`}
            style={{ zIndex }}
        >
            <AutoHeight
                className="search_suggest_body"
                id={id}
                role="listbox"
                aria-label="Suggestions"
            >
                <div ref={listRef} className="search_suggest_list">
                    {tags.length ? (
                        <div className="search_suggest_group" role="group">
                            <p
                                className="search_suggest_title"
                                aria-hidden="true"
                            >
                                Tags
                            </p>
                            {tags.map(renderItem)}
                        </div>
                    ) : null}
                    {people.length ? (
                        <div className="search_suggest_group" role="group">
                            <p
                                className="search_suggest_title"
                                aria-hidden="true"
                            >
                                People
                            </p>
                            {people.map(renderItem)}
                        </div>
                    ) : null}
                </div>
            </AutoHeight>
        </div>
    );
}

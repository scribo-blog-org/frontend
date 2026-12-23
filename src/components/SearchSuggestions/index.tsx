'use client';

import { useEffect, useRef, useState } from 'react';

import AutoHeight from '../CommandPalette/AutoHeight';
import UserAvatar from '../UserBadge/UserAvatar';
import Highlight from '../Ui/Highlight';
import { useLayer } from '../Ui/layers';
import { useOverlayPresence } from '../Ui/useOverlayEnter';
import SearchIcon from '../../assets/svg/search.svg';
import TagIcon from '../../assets/svg/tag.svg';
import Verified from '../../assets/svg/verified.svg';

import './SearchSuggestions.scss';

export type Suggestion =
    | { kind: 'tag'; id: string; tag: string }
    | { kind: 'user'; id: string; user: any }
    | { kind: 'post'; id: string; post: any }
    /** Leads to the search page. */
    | { kind: 'all'; id: string };

type SearchSuggestionsProps = {
    id: string;
    open: boolean;
    items: Suggestion[];
    /** Shown instead of the list while there are no items. */
    empty?: string;
    highlight: number;
    onHighlight: (index: number) => void;
    onPick: (item: Suggestion) => void;
    onDismiss: () => void;
};

/** Animated dropdown of suggestions (tags, people, posts) under a field. */
export default function SearchSuggestions({
    id,
    open,
    items,
    empty,
    highlight,
    onHighlight,
    onPick,
    onDismiss,
}: SearchSuggestionsProps) {
    const { mounted, visible } = useOverlayPresence(open);
    const zIndex = useLayer(open, onDismiss);
    // Keep the last list on screen while the dropdown fades out.
    const [lastItems, setLastItems] = useState<Suggestion[]>(items);

    if (open && (items.length || empty) && lastItems !== items) {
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
    const posts = shown.filter((item) => item.kind === 'post');
    const all = shown.filter((item) => item.kind === 'all');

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
                        <span className="search_suggest_tag">
                            <Highlight>{item.tag}</Highlight>
                        </span>
                    </>
                ) : item.kind === 'post' ? (
                    <>
                        <span className="search_suggest_lead">
                            <UserAvatar data={item.post.author} size={24} />
                        </span>
                        <span className="search_suggest_text">
                            <Highlight>
                                {item.post.snippet || item.post.excerpt}
                            </Highlight>
                        </span>
                    </>
                ) : item.kind === 'all' ? (
                    <>
                        <span className="search_suggest_lead">
                            <SearchIcon className="search_suggest_icon" />
                        </span>
                        <span className="search_suggest_all">All results</span>
                    </>
                ) : (
                    <>
                        <span className="search_suggest_lead">
                            <UserAvatar data={item.user} size={24} />
                        </span>
                        <span className="search_suggest_name">
                            <Highlight>{item.user.nick_name}</Highlight>
                            {item.user.is_verified ? (
                                <Verified className="search_suggest_verified verified-icon" />
                            ) : null}
                        </span>
                        {item.user.description ? (
                            <span className="search_suggest_meta">
                                <Highlight>{item.user.description}</Highlight>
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
                    {posts.length ? (
                        <div className="search_suggest_group" role="group">
                            <p
                                className="search_suggest_title"
                                aria-hidden="true"
                            >
                                Posts
                            </p>
                            {posts.map(renderItem)}
                        </div>
                    ) : null}
                    {all.map(renderItem)}
                    {empty && !shown.length ? (
                        <p className="search_suggest_empty">{empty}</p>
                    ) : null}
                </div>
            </AutoHeight>
        </div>
    );
}

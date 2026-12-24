'use client';

import { useId, useMemo, useState } from 'react';
import { useNavigate } from '@/navigation';

import { useQuickSearch } from '../CommandPalette/useQuickSearch';
import { useRecentSearches } from '../CommandPalette/useRecentSearches';
import SearchSuggestions, { type Suggestion } from '../SearchSuggestions';
import { HighlightProvider } from '../Ui/Highlight';
import InputField from '../Ui/InputField';
import SearchIcon from '../../assets/svg/search.svg';

import './FeedSearch.scss';

const TAGS = 2;
const PEOPLE = 3;
const POSTS = 3;

/**
 * Search next to the feed tabs: a few results under the field, the rest on the
 * search page. Wide screens only; phones have Search in the bottom bar.
 */
export default function FeedSearch() {
    const navigate = useNavigate();
    const { remember } = useRecentSearches();
    const [value, setValue] = useState('');
    const [focused, setFocused] = useState(false);
    const [dismissedFor, setDismissedFor] = useState<string | null>(null);
    const [picked, setPicked] = useState({ key: '', index: -1 });
    const listId = useId();

    const query = value.trim();
    const quick = useQuickSearch(value, { hashtags: true });

    const items = useMemo<Suggestion[]>(() => {
        const found: Suggestion[] = [
            ...quick.tags.slice(0, TAGS).map((tag): Suggestion => ({
                kind: 'tag',
                id: `tag-${tag}`,
                tag,
            })),
            ...quick.users.slice(0, PEOPLE).map((user: any): Suggestion => ({
                kind: 'user',
                id: `user-${user._id}`,
                user,
            })),
            ...quick.posts.slice(0, POSTS).map((post: any): Suggestion => ({
                kind: 'post',
                id: `post-${post._id}`,
                post,
            })),
        ];

        return found.length ? [...found, { kind: 'all', id: 'all' }] : found;
    }, [quick.tags, quick.users, quick.posts]);

    const open =
        focused &&
        query.length >= 2 &&
        dismissedFor !== query &&
        quick.query !== '';

    // Enter opens all results until a row is chosen with the arrows; a new
    // query or new results take the choice away.
    const listKey = `${query}\n${quick.query}`;
    const highlight = picked.key === listKey ? picked.index : -1;
    const setHighlight = (index: number) => setPicked({ key: listKey, index });

    const openAll = (text: string) => {
        remember(text);
        navigate(`/search?q=${encodeURIComponent(text)}`);
    };

    const pick = (item: Suggestion) => {
        switch (item.kind) {
            case 'tag':
                openAll(item.tag);
                return;
            case 'all':
                openAll(query);
                return;
            case 'user':
                remember(query);
                navigate(`/users/${item.user.nick_name}`);
                return;
            case 'post':
                remember(query);
                navigate(`/posts/${item.post._id}`);
        }
    };

    const handleKeyDown = (event: any) => {
        if (event.nativeEvent?.isComposing) {
            return;
        }

        if (
            open &&
            items.length &&
            (event.key === 'ArrowDown' || event.key === 'ArrowUp')
        ) {
            event.preventDefault();
            const next =
                event.key === 'ArrowDown' ? highlight + 1 : highlight - 1;
            setHighlight(next < 0 ? items.length - 1 : next % items.length);
            return;
        }

        if (event.key === 'Enter' && query.length >= 2) {
            event.preventDefault();

            if (open && items[highlight]) {
                pick(items[highlight]);
            } else {
                openAll(query);
            }
        }
    };

    return (
        <div className="feed_search">
            <InputField
                type="search"
                icon={<SearchIcon />}
                value={value}
                placeholder="Search"
                length={80}
                onChange={(event: any) => {
                    setValue(event.target.value);
                    setDismissedFor(null);
                }}
                onClear={() => setValue('')}
                onKeyDown={handleKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                enterKeyHint="search"
                aria-label="Search"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={
                    open && highlight >= 0
                        ? `${listId}-${highlight}`
                        : undefined
                }
                autoComplete="off"
            />
            <HighlightProvider value={quick.query}>
                <SearchSuggestions
                    id={listId}
                    open={open}
                    items={items}
                    empty="Nothing found"
                    highlight={highlight}
                    onHighlight={setHighlight}
                    onPick={pick}
                    onDismiss={() => setDismissedFor(query)}
                />
            </HighlightProvider>
        </div>
    );
}

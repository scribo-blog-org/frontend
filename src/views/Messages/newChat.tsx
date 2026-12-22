'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { searchUsers } from '../../api/search.api';
import { getUsersByIds } from '../../api/users.api';
import UserBadge from '../../components/UserBadge';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import { EmptyState, InputField, Loading } from '../../components/Ui';
import MessageIcon from '../../assets/svg/message.svg';
import PeoplesIcon from '../../assets/svg/peoples.svg';
import SearchIcon from '../../assets/svg/search.svg';

const SEARCH_DELAY_MS = 300;
const MIN_QUERY = 2;
const FOLLOWS_LIMIT = 50;

export const userOption = (user: any, description?: string) => ({
    value: String(user._id),
    label: user.nick_name || 'User',
    description,
    icon: <UserAvatar data={user} size={24} />,
});

/** Debounced people search. `active` is false until the query is long enough. */
function useUserSearch() {
    const [query, setQuery] = useState('');
    const [found, setFound] = useState<{ needle: string; users: any[] }>({
        needle: '',
        users: [],
    });
    const requestRef = useRef(0);
    const needle = query.trim().replace(/^@/, '');
    const active = needle.length >= MIN_QUERY;

    useEffect(() => {
        if (!active) {
            requestRef.current += 1;
            return;
        }

        const requestId = ++requestRef.current;
        const timer = window.setTimeout(async () => {
            const users = await searchUsers(needle);

            if (requestId !== requestRef.current) {
                return;
            }

            setFound({ needle, users: Array.isArray(users) ? users : [] });
        }, SEARCH_DELAY_MS);

        return () => window.clearTimeout(timer);
    }, [active, needle]);

    return {
        query,
        setQuery,
        active,
        users: found.users,
        loading: active && found.needle !== needle,
    };
}

/**
 * People search for MultiSelect. With an empty query it offers `suggestions`
 * (people the viewer already talks to).
 */
export function useUserSearchOptions({
    excludeIds = [],
    suggestions = [],
}: {
    excludeIds?: string[];
    suggestions?: any[];
}) {
    const { setQuery, active, users, loading } = useUserSearch();
    const excludeKey = excludeIds.map(String).join(',');

    const options = useMemo(() => {
        const excluded = new Set(excludeKey.split(',').filter(Boolean));
        const source = !active ? suggestions : loading ? [] : users;

        return source
            .filter((user: any) => user?._id && !excluded.has(String(user._id)))
            .map((user: any) => userOption(user));
    }, [active, loading, users, suggestions, excludeKey]);

    return {
        options,
        loading,
        onSearch: setQuery,
        emptyLabel: active ? 'Nothing found' : 'Type at least 2 characters',
    };
}

type NewChatFormProps = {
    profileId: string;
    /** Accounts the viewer follows; suggested until something is typed. */
    followIds: string[];
    /** People the viewer already has a direct chat with. */
    chatUserIds: string[];
    onPick: (userId: string) => Promise<void> | void;
};

/**
 * "New chat": a plain list of people, one click opens the conversation.
 * Suggestions skip people with a chat; the search finds them too and says so.
 */
export function NewChatForm({
    profileId,
    followIds,
    chatUserIds,
    onPick,
}: NewChatFormProps) {
    const search = useUserSearch();
    const [follows, setFollows] = useState<any[] | null>(null);
    const [openingId, setOpeningId] = useState<string | null>(null);

    const withChat = useMemo(() => new Set(chatUserIds), [chatUserIds]);
    const suggestedKey = followIds
        .filter((id) => id !== String(profileId) && !withChat.has(id))
        .slice(0, FOLLOWS_LIMIT)
        .join(',');

    useEffect(() => {
        if (!suggestedKey) {
            return;
        }

        let cancelled = false;
        getUsersByIds(suggestedKey.split(',')).then((users: any[]) => {
            if (!cancelled) {
                setFollows(users);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [suggestedKey]);

    const loading = search.active
        ? search.loading
        : Boolean(suggestedKey) && follows === null;
    const people = (search.active ? search.users : (follows ?? [])).filter(
        (user: any) => user?._id && String(user._id) !== String(profileId),
    );

    const pick = async (userId: string) => {
        if (openingId) {
            return;
        }

        setOpeningId(userId);
        try {
            await onPick(userId);
        } finally {
            setOpeningId(null);
        }
    };

    return (
        <div className="messages_new_chat">
            <InputField
                autoFocus
                type="search"
                icon={<SearchIcon />}
                placeholder="Search by nickname"
                aria-label="Search by nickname"
                value={search.query}
                onChange={(event: any) => search.setQuery(event.target.value)}
                onClear={() => search.setQuery('')}
                onKeyDown={(event: any) => {
                    if (event.key === 'Enter' && !loading && people.length) {
                        event.preventDefault();
                        void pick(String(people[0]._id));
                    }
                }}
            />

            <div className="messages_new_chat_area" aria-busy={loading}>
                {loading ? (
                    <Loading size={24} />
                ) : people.length ? (
                    <>
                        {search.active ? null : (
                            <p className="messages_new_chat_label">
                                People you follow
                            </p>
                        )}
                        {people.map((user: any) => {
                            const id = String(user._id);
                            const hasChat = withChat.has(id);

                            return (
                                <button
                                    key={id}
                                    type="button"
                                    className="messages_new_chat_person app-transition"
                                    disabled={Boolean(openingId)}
                                    onClick={() => void pick(id)}
                                >
                                    <UserBadge
                                        data={user}
                                        size={36}
                                        asLink={false}
                                        hoverCard={false}
                                        meta={
                                            hasChat
                                                ? 'You already have a chat'
                                                : user.description
                                        }
                                    />
                                    <span className="messages_new_chat_action">
                                        {openingId === id ? (
                                            <Loading size={14} />
                                        ) : (
                                            <>
                                                <MessageIcon />
                                                {hasChat ? 'Open' : 'Write'}
                                            </>
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </>
                ) : (
                    <EmptyState
                        size="sm"
                        icon={search.active ? SearchIcon : PeoplesIcon}
                        title={search.active ? 'Nothing found' : 'Find someone'}
                        hint={
                            search.active
                                ? 'Check the nickname and try again.'
                                : 'Type at least 2 characters of a nickname.'
                        }
                    />
                )}
            </div>
        </div>
    );
}

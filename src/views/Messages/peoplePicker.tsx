'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { getUsersByIds } from '../../api/users.api';
import UserBadge from '../../components/UserBadge';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import { EmptyState, InputField, Loading } from '../../components/Ui';
import CrossIcon from '../../assets/svg/cross-icon.svg';
import PeoplesIcon from '../../assets/svg/peoples.svg';
import SearchIcon from '../../assets/svg/search.svg';
import TickIcon from '../../assets/svg/tick.svg';

import { FOLLOWS_LIMIT, useUserSearch } from './newChat';

/** Everyone in a group, its creator included. The backend has the same limit. */
export const GROUP_MAX_PEOPLE = 50;

// --dur and a few frames: the timer starts before the transition does.
const LEAVE_MS = 340;

const idOf = (user: any) => String(user?._id);

/** People to offer before anything is typed: recent chats, then follows. */
function useSuggestedPeople(chatPeople: any[], followIds: string[]) {
    const [follows, setFollows] = useState<any[] | null>(null);
    const followsKey = followIds.slice(0, FOLLOWS_LIMIT).join(',');

    useEffect(() => {
        if (!followsKey) {
            return;
        }

        let cancelled = false;
        getUsersByIds(followsKey.split(',')).then((users: any[]) => {
            if (!cancelled) {
                setFollows(Array.isArray(users) ? users : []);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [followsKey]);

    const people = useMemo(() => {
        const byId = new Map<string, any>();

        [...chatPeople, ...(follows ?? [])].forEach((user) => {
            if (user?._id && !byId.has(idOf(user))) {
                byId.set(idOf(user), user);
            }
        });

        return [...byId.values()];
    }, [chatPeople, follows]);

    return { people, loading: Boolean(followsKey) && follows === null };
}

type PickedPeopleProps = {
    people: any[];
    disabled?: boolean;
    onRemove: (id: string) => void;
};

/**
 * The picked people in one line that scrolls sideways, so its height is the
 * same for one person and for forty. Folds away while nobody is picked.
 */
export function PickedPeople({
    people,
    disabled = false,
    onRemove,
}: PickedPeopleProps) {
    const lineRef = useRef<HTMLDivElement | null>(null);
    // Outlives `people` by one transition, so a removed person can fold away.
    const [shown, setShown] = useState<any[]>(people);
    const count = useRef(people.length);

    useEffect(() => {
        const picked = new Set(people.map(idOf));

        setShown((current) => {
            const known = new Set(current.map(idOf));

            return [
                ...current,
                ...people.filter((user) => !known.has(idOf(user))),
            ];
        });

        const timer = window.setTimeout(
            () =>
                setShown((current) =>
                    current.filter((user) => picked.has(idOf(user))),
                ),
            LEAVE_MS,
        );

        return () => window.clearTimeout(timer);
    }, [people]);

    // A new person lands at the end of the line: show them.
    useEffect(() => {
        const line = lineRef.current;

        if (line && people.length > count.current) {
            line.scrollTo({ left: line.scrollWidth, behavior: 'smooth' });
        }

        count.current = people.length;
    }, [people.length, shown.length]);

    const pickedIds = new Set(people.map(idOf));

    return (
        <div
            className={`messages_picked${
                people.length ? ' messages_picked_open' : ''
            }`}
            inert={!people.length}
        >
            <div ref={lineRef} className="messages_picked_line">
                {shown.map((user) => {
                    const id = idOf(user);
                    const name = user.nick_name || 'User';

                    return (
                        <button
                            key={id}
                            type="button"
                            className={`messages_picked_person${
                                pickedIds.has(id)
                                    ? ''
                                    : ' messages_picked_person_leaving'
                            }`}
                            aria-label={`Remove ${name}`}
                            disabled={disabled || !pickedIds.has(id)}
                            onClick={() => onRemove(id)}
                        >
                            <span className="messages_picked_avatar">
                                <UserAvatar data={user} size={44} />
                                <span className="messages_picked_cross">
                                    <CrossIcon />
                                </span>
                            </span>
                            <span className="messages_picked_name">{name}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

type PeoplePickerProps = {
    profileId: string;
    picked: any[];
    onChange: (people: any[]) => void;
    /** People the viewer has a direct chat with; offered first. */
    chatPeople: any[];
    followIds: string[];
    /** Already in the group: not offered, and marked in the search. */
    memberIds?: string[];
    disabled?: boolean;
};

/**
 * Choosing people for a group, new or existing: a search, the picked ones in
 * a line under it and a list where a click picks or unpicks. The list takes
 * the free height of the window and scrolls inside, so nothing moves around.
 */
export function PeoplePicker({
    profileId,
    picked,
    onChange,
    chatPeople,
    followIds,
    memberIds = [],
    disabled = false,
}: PeoplePickerProps) {
    const search = useUserSearch();
    const suggested = useSuggestedPeople(chatPeople, followIds);
    const members = new Set(memberIds.map(String));
    const pickedIds = new Set(picked.map(idOf));
    // A new group has no members yet, but its creator takes a place.
    const isFull =
        picked.length + Math.max(1, members.size) >= GROUP_MAX_PEOPLE;

    const loading = search.active
        ? search.loading
        : suggested.loading && !suggested.people.length;
    const people = (search.active ? search.users : suggested.people).filter(
        (user: any) =>
            user?._id &&
            idOf(user) !== String(profileId) &&
            (search.active || !members.has(idOf(user))),
    );

    const remove = (id: string) =>
        onChange(picked.filter((user) => idOf(user) !== id));

    const toggle = (user: any) => {
        if (pickedIds.has(idOf(user))) {
            remove(idOf(user));
        } else if (!isFull) {
            onChange([...picked, user]);
        }
    };

    return (
        <div className="messages_people">
            <InputField
                autoFocus
                type="search"
                icon={<SearchIcon />}
                placeholder="Search by nickname"
                aria-label="Search by nickname"
                disabled={disabled}
                value={search.query}
                onChange={(event: any) => search.setQuery(event.target.value)}
                onClear={() => search.setQuery('')}
                onKeyDown={(event: any) => {
                    if (event.key !== 'Enter' || loading) {
                        return;
                    }

                    event.preventDefault();
                    const first = people.find(
                        (user: any) => !members.has(idOf(user)),
                    );

                    if (search.active && first) {
                        toggle(first);
                        search.setQuery('');
                    }
                }}
            />

            <PickedPeople
                people={picked}
                disabled={disabled}
                onRemove={remove}
            />

            <div className="messages_new_chat_area" aria-busy={loading}>
                {loading ? (
                    <Loading size={24} />
                ) : people.length ? (
                    <>
                        {search.active ? null : (
                            <p className="messages_new_chat_label">Suggested</p>
                        )}
                        {people.map((user: any) => {
                            const id = idOf(user);
                            const isMember = members.has(id);
                            const checked = isMember || pickedIds.has(id);

                            return (
                                <button
                                    key={id}
                                    type="button"
                                    role="checkbox"
                                    aria-checked={checked}
                                    className="messages_new_chat_person app-transition"
                                    disabled={
                                        disabled ||
                                        isMember ||
                                        (isFull && !checked)
                                    }
                                    onClick={() => toggle(user)}
                                >
                                    <UserBadge
                                        data={user}
                                        size={36}
                                        asLink={false}
                                        hoverCard={false}
                                        meta={
                                            isMember
                                                ? 'Already in the group'
                                                : user.description
                                        }
                                    />
                                    <span
                                        className={`checkbox checkbox_bare${
                                            checked ? ' checkbox_checked' : ''
                                        }`}
                                        aria-hidden="true"
                                    >
                                        <span className="checkbox_box">
                                            <TickIcon />
                                        </span>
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

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { searchUsers } from '../../api/search.api';
import { ModalFooter, MultiSelect } from '../../components/Ui';
import ActionButton from '../../components/Ui/ActionButton';
import PrimaryButton from '../../components/Ui/PrimaryButton';

import { PresenceAvatar } from './chatPresence';

const SEARCH_DELAY_MS = 300;

export const userOption = (user: any, description?: string) => ({
    value: String(user._id),
    label: user.nick_name || 'User',
    description,
    icon: <PresenceAvatar size="sm" src={user.avatar} />,
});

/**
 * Debounced people search for MultiSelect. With an empty query it offers
 * `suggestions` (people the viewer already talks to).
 */
export function useUserSearchOptions({
    excludeIds = [],
    suggestions = [],
}: {
    excludeIds?: string[];
    suggestions?: any[];
}) {
    const [query, setQuery] = useState('');
    const [found, setFound] = useState<{ needle: string; users: any[] }>({
        needle: '',
        users: [],
    });
    const requestRef = useRef(0);
    const needle = query.trim().replace(/^@/, '');
    const excludeKey = excludeIds.map(String).join(',');

    useEffect(() => {
        if (needle.length < 2) {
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
    }, [needle]);

    const options = useMemo(() => {
        const excluded = new Set(excludeKey.split(',').filter(Boolean));
        const source =
            needle.length < 2
                ? suggestions
                : found.needle === needle
                  ? found.users
                  : [];

        return source
            .filter((user: any) => user?._id && !excluded.has(String(user._id)))
            .map((user: any) => userOption(user));
    }, [needle, found, suggestions, excludeKey]);

    return {
        options,
        loading: needle.length >= 2 && found.needle !== needle,
        onSearch: setQuery,
        emptyLabel:
            needle.length < 2 ? 'Type at least 2 characters' : 'Nothing found',
    };
}

type NewChatFormProps = {
    profileId: string;
    suggestions: any[];
    onStart: (userId: string) => Promise<void> | void;
    onClose: () => void;
};

/** "New chat": pick one person and open the conversation with them. */
export function NewChatForm({
    profileId,
    suggestions,
    onStart,
    onClose,
}: NewChatFormProps) {
    const [picked, setPicked] = useState<string[]>([]);
    const [isStarting, setIsStarting] = useState(false);
    const search = useUserSearchOptions({
        excludeIds: [profileId],
        suggestions,
    });

    const start = async () => {
        const userId = picked[0];
        if (!userId || isStarting) {
            return;
        }

        setIsStarting(true);
        try {
            await onStart(userId);
        } finally {
            setIsStarting(false);
        }
    };

    return (
        <div className="messages_modal_body messages_new_chat">
            <MultiSelect
                inline
                external
                autoFocus
                multiple={false}
                placeholder="Search by nickname"
                options={search.options}
                value={picked}
                loading={search.loading}
                emptyLabel={search.emptyLabel}
                disabled={isStarting}
                onSearch={search.onSearch}
                onChange={(next) => setPicked(next)}
            />
            <ModalFooter>
                <ActionButton onClick={onClose} disabled={isStarting}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    isLoading={isStarting}
                    disabled={!picked.length}
                    onClick={() => void start()}
                >
                    Start chat
                </PrimaryButton>
            </ModalFooter>
        </div>
    );
}

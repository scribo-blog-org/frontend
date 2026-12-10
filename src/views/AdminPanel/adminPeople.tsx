'use client';

import { useEffect, useMemo, useState } from 'react';

import { updateRole } from '../../api/users.api';
import {
    loadOnlineStatusForUsers,
    subscribePresenceChanges,
} from '../../sockets/presence';

import VerifiedIcon from '../../assets/svg/verified.svg';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import UserHoverCard from '../../components/UserHoverCard';

import { UI_LOCALE } from './DashboardParts/format';
import { roleDescription, roleIcon, roleLabel } from './adminRoles';

import './adminPeople.scss';

type Presence = Record<string, { online: boolean; at?: string }>;

/**
 * Live online state for a set of users: one presence query for the whole set
 * plus one shared subscription, instead of a request per row.
 */
export const usePresence = (ids: string[]) => {
    const [presence, setPresence] = useState<Presence>({});
    const key = useMemo(() => [...new Set(ids)].sort().join(','), [ids]);

    useEffect(() => {
        if (!key) {
            return;
        }

        const wanted = new Set(key.split(','));
        let active = true;

        loadOnlineStatusForUsers([...wanted])
            .then((status: any) => {
                if (!active || !status) {
                    return;
                }
                setPresence((current) => {
                    const next = { ...current };
                    wanted.forEach((id) => {
                        next[id] = {
                            ...next[id],
                            online: Boolean(status[id]),
                        };
                    });
                    return next;
                });
            })
            .catch(() => {});

        const unsubscribe = subscribePresenceChanges(
            (userId: any, online: any, at: any) => {
                const id = String(userId);
                if (!active || !wanted.has(id)) {
                    return;
                }
                setPresence((current) => ({
                    ...current,
                    [id]: {
                        online: Boolean(online),
                        at: at ?? current[id]?.at,
                    },
                }));
            },
        );

        return () => {
            active = false;
            unsubscribe?.();
        };
    }, [key]);

    return presence;
};

const dateFormat = new Intl.DateTimeFormat(UI_LOCALE, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});
const shortDateFormat = new Intl.DateTimeFormat(UI_LOCALE, {
    month: 'short',
    day: 'numeric',
});

/** "Dec 5, 2024" */
export const formatDate = (value: any) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? dateFormat.format(date) : '';
};

const isYesterday = (date: Date) => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toDateString() === date.toDateString();
};

/** "Now", "12 min ago", "1 hour ago", "Yesterday", "Dec 8". */
export const lastSeenLabel = (value: any, online = false) => {
    if (online) {
        return 'Now';
    }
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) {
        return 'Never';
    }

    const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
    if (minutes < 1) {
        return 'Now';
    }
    if (minutes < 60) {
        return `${minutes} min ago`;
    }
    const hours = Math.floor(minutes / 60);
    if (hours < 24 && !isYesterday(date)) {
        return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
    }
    if (isYesterday(date)) {
        return 'Yesterday';
    }
    return date.getFullYear() === new Date().getFullYear()
        ? shortDateFormat.format(date)
        : dateFormat.format(date);
};

/** "Now" or "Last seen yesterday", for a line under a name. */
export const lastSeenLine = (value: any, online = false) => {
    const label = lastSeenLabel(value, online);
    if (label === 'Now' || label === 'Never') {
        return label;
    }
    return `Last seen ${label === 'Yesterday' ? 'yesterday' : label}`;
};

export const PersonAvatar = ({ user, online = false, size = 'md' }: any) => (
    <span className={`admin_person_avatar admin_person_avatar_${size}`}>
        <UserAvatar data={user} />
        <i
            className={`admin_person_avatar_dot${online ? ' admin_person_avatar_dot_on' : ''}`}
            aria-label={online ? 'Online' : undefined}
        />
    </span>
);

export const PersonName = ({ user }: any) => (
    <span className="admin_person_name">
        <span className="admin_person_name_text">{user.nick_name}</span>
        {user.is_verified ? (
            <VerifiedIcon
                className="admin_person_name_verified verified-icon"
                aria-label="Verified"
            />
        ) : null}
    </span>
);

/** Avatar + name with the profile card (mini info, Follow, Message) on hover. */
export const PersonCell = ({ user, online = false, size = 'md' }: any) => (
    <UserHoverCard user={user}>
        <span className="admin_person_cell">
            <PersonAvatar user={user} online={online} size={size} />
            <PersonName user={user} />
        </span>
    </UserHoverCard>
);

/** Radio list of roles with what each one can do. */
export const RoleRadioGroup = ({
    roles,
    value,
    onChange,
    disabled = false,
    name = 'role',
}: any) => (
    <div className="admin_role_radio" role="radiogroup" aria-label="Role">
        {roles.map((role: string) => {
            const checked = role === value;
            return (
                <label
                    key={role}
                    className={`admin_role_radio_item app-transition${
                        checked ? ' admin_role_radio_item_checked' : ''
                    }${disabled ? ' admin_role_radio_item_disabled' : ''}`}
                >
                    <input
                        type="radio"
                        name={name}
                        value={role}
                        checked={checked}
                        disabled={disabled}
                        onChange={() => onChange(role)}
                    />
                    <span className="admin_role_radio_mark" aria-hidden />
                    <span className="admin_role_radio_icon">
                        {roleIcon(role)}
                    </span>
                    <span className="admin_role_radio_copy">
                        <span className="admin_role_radio_title">
                            {roleLabel(role)}
                        </span>
                        <span className="admin_role_radio_description">
                            {roleDescription(role)}
                        </span>
                    </span>
                </label>
            );
        })}
    </div>
);

/**
 * Gives one role to several people through the existing per-user endpoint.
 * People who already have the role count as done.
 */
export const assignRole = async (users: any[], role: string) => {
    const done: any[] = [];
    const failed: Array<{ user: any; message: string }> = [];

    for (const user of users) {
        if (user.role === role) {
            done.push(user);
            continue;
        }
        const result = await updateRole(user._id, role);
        if (result?.status) {
            done.push({ ...user, role });
        } else {
            failed.push({
                user,
                message: result?.message || 'Could not change the role',
            });
        }
    }

    return { done, failed };
};

export const roleResultToast = (
    { done, failed }: { done: any[]; failed: any[] },
    role: string,
) => {
    const label =
        role === 'user' ? 'regular users' : roleLabel(role).toLowerCase();
    const names = (list: any[]) =>
        list.length === 1 ? list[0].nick_name : `${list.length} people`;

    if (!failed.length) {
        return {
            type: 'success',
            message:
                done.length === 1
                    ? `${done[0].nick_name} is now ${role === 'user' ? 'a regular user' : label}`
                    : `${names(done)} are now ${role === 'user' ? label : `${label}s`}`,
        };
    }

    const reason = failed[0].message;
    return {
        type: done.length ? 'warning' : 'error',
        message: done.length
            ? `Updated ${names(done)}, not ${names(failed.map((item) => item.user))}: ${reason}`
            : `Could not update ${names(failed.map((item) => item.user))}: ${reason}`,
    };
};

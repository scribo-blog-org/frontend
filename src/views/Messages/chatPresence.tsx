'use client';

import { useEffect, useState } from 'react';

import FadeImage from '../../components/Ui/FadeImage';
import DefaultProfileAvatar from '../../assets/images/default-profile-avatar.png';
import { imageSrc } from '../../utils/image';
import { format_list_date, is_same_calendar_day } from '../../utils/format';

const MINUTE = 60_000;

/** Re-renders the caller once a minute so relative times stay fresh. */
export function useMinuteTick() {
    const [tick, setTick] = useState(0);

    useEffect(() => {
        const timer = window.setInterval(
            () => setTick((value) => value + 1),
            MINUTE,
        );
        return () => window.clearInterval(timer);
    }, []);

    return tick;
}

const isYesterday = (date: Date) => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return is_same_calendar_day(date, yesterday);
};

/** "Last seen 10 min ago", "Last seen 1 h ago", "Last seen yesterday". */
export const lastSeenLabel = (value: any) => {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const minutes = Math.floor((Date.now() - date.getTime()) / MINUTE);

    if (minutes < 1) {
        return 'Last seen just now';
    }
    if (minutes < 60) {
        return `Last seen ${minutes} min ago`;
    }
    if (minutes < 60 * 24 && is_same_calendar_day(date, new Date())) {
        return `Last seen ${Math.floor(minutes / 60)} h ago`;
    }
    if (isYesterday(date)) {
        return 'Last seen yesterday';
    }
    if (minutes < 60 * 24 * 7) {
        return `Last seen ${date.toLocaleDateString('en-US', { weekday: 'long' })}`;
    }

    return `Last seen ${date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(date.getFullYear() === new Date().getFullYear()
            ? {}
            : { year: 'numeric' }),
    })}`;
};

/** Chat list stamp: "11:42", "Yesterday", "Mon", "Dec 4", "04.12.2024". */
export const conversationStamp = (value: any) => {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const now = new Date();

    if (is_same_calendar_day(date, now)) {
        return date.toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
        });
    }
    if (isYesterday(date)) {
        return 'Yesterday';
    }
    if (now.getTime() - date.getTime() < 6 * 24 * 60 * MINUTE) {
        return date.toLocaleDateString('en-US', { weekday: 'short' });
    }
    if (date.getFullYear() === now.getFullYear()) {
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
        });
    }

    return format_list_date(date);
};

/** Whether a user lets others see their online state and last activity. */
export const canShowPresence = (user: any) =>
    Boolean(user?._id) && user?.is_last_activity_public !== false;

type PresenceAvatarProps = {
    src?: string | null;
    online?: boolean;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    className?: string;
};

/** Round avatar with an online dot on its corner. */
export function PresenceAvatar({
    src,
    online = false,
    size = 'md',
    className = '',
}: PresenceAvatarProps) {
    return (
        <span
            className={`messages_avatar messages_avatar_${size} ${className}`.trim()}
        >
            <FadeImage src={imageSrc(src, DefaultProfileAvatar)} alt="" />
            <span
                className={`messages_avatar_dot${
                    online ? ' messages_avatar_dot_on' : ''
                }`}
                aria-hidden="true"
            />
        </span>
    );
}

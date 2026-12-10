import { describe, expect, it } from 'vitest';

import {
    countUnreadNotifications,
    groupNotifications,
    notificationSection,
} from './notifications';

const at = (hoursAgo: number) =>
    new Date(Date.now() - hoursAgo * 3_600_000).toISOString();

describe('groupNotifications', () => {
    it('stacks likes on the same post from the same day', () => {
        const groups = groupNotifications([
            {
                type: 'like_post',
                user: 'a',
                post: 'p1',
                time: at(0.1),
                is_read: false,
            },
            {
                type: 'like_post',
                user: 'b',
                post: 'p1',
                time: at(0.2),
                is_read: true,
            },
            {
                type: 'like_post',
                user: 'c',
                post: 'p2',
                time: at(0.3),
                is_read: true,
            },
        ]);

        expect(groups).toHaveLength(2);
        expect(groups[0].actors).toEqual(['a', 'b']);
        expect(groups[0].unread).toBe(true);
        expect(groups[1].actors).toEqual(['c']);
    });

    it('keeps replies and mentions as single entries', () => {
        const groups = groupNotifications([
            {
                type: 'reply_comment',
                user: 'a',
                post: 'p1',
                comment: 'c1',
                time: at(1),
                is_read: true,
            },
            {
                type: 'reply_comment',
                user: 'a',
                post: 'p1',
                comment: 'c2',
                time: at(2),
                is_read: true,
            },
        ]);

        expect(groups).toHaveLength(2);
    });

    it('dedupes repeated actors and orders newest first', () => {
        const groups = groupNotifications([
            { type: 'follow', user: 'a', time: at(3), is_read: true },
            { type: 'follow', user: 'b', time: at(1), is_read: true },
            { type: 'follow', user: 'a', time: at(2), is_read: true },
        ]);

        expect(groups).toHaveLength(1);
        expect(groups[0].actors).toEqual(['b', 'a']);
    });

    it('counts unread stacks once', () => {
        const profile = {
            notifications: [
                {
                    type: 'like_post',
                    user: 'a',
                    post: 'p1',
                    time: at(0.1),
                    is_read: false,
                },
                {
                    type: 'like_post',
                    user: 'b',
                    post: 'p1',
                    time: at(0.2),
                    is_read: false,
                },
                { type: 'follow', user: 'c', time: at(0.3), is_read: false },
                { type: 'follow', user: 'd', time: at(0.3), is_read: true },
            ],
        };

        expect(countUnreadNotifications(profile)).toBe(2);
        expect(countUnreadNotifications({ notifications: [] })).toBe(0);
        expect(countUnreadNotifications(null)).toBe(0);
    });
});

describe('notificationSection', () => {
    it('labels days', () => {
        expect(notificationSection(new Date())).toBe('Today');

        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        expect(notificationSection(yesterday)).toBe('Yesterday');

        const older = new Date();
        older.setDate(older.getDate() - 30);
        expect(notificationSection(older)).toBe('Earlier');
    });
});

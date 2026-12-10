/**
 * Notification stacking. Similar events collapse into one entry instead of a
 * row each: "Nazar, Ilona and 3 others liked your post".
 *
 * - likes and comments stack per post and per day;
 * - follows stack per day;
 * - replies, mentions and support updates stay single (they carry text).
 */

export type NotificationItem = {
    is_read: boolean;
    time: string | Date;
    type: string;
    user?: string;
    post?: string;
    comment?: string;
    support_request?: string;
    support_status?: string;
};

export type NotificationGroup = {
    key: string;
    type: string;
    time: string | Date;
    unread: boolean;
    /** Distinct actor ids, newest first. */
    actors: string[];
    items: NotificationItem[];
    /** Newest item of the group; carries post/comment ids. */
    head: NotificationItem;
};

const STACKABLE = new Set(['like_post', 'comment_post', 'follow']);

const dayKey = (time: string | Date) => {
    const date = new Date(time);

    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

const groupKey = (item: NotificationItem, index: number) => {
    if (!STACKABLE.has(item.type)) {
        return `${item.type}:${String(item.time)}:${index}`;
    }

    const day = dayKey(item.time);

    return item.type === 'follow'
        ? `follow:${day}`
        : `${item.type}:${item.post ?? ''}:${day}`;
};

/** Groups notifications, newest group first. Input order does not matter. */
export function groupNotifications(
    list: NotificationItem[] = [],
): NotificationGroup[] {
    const sorted = [...list].sort(
        (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime(),
    );
    const groups = new Map<string, NotificationGroup>();

    sorted.forEach((item, index) => {
        const key = groupKey(item, index);
        const existing = groups.get(key);

        if (!existing) {
            groups.set(key, {
                key,
                type: item.type,
                time: item.time,
                unread: item.is_read === false,
                actors: item.user ? [String(item.user)] : [],
                items: [item],
                head: item,
            });
            return;
        }

        existing.items.push(item);
        existing.unread = existing.unread || item.is_read === false;

        if (item.user && !existing.actors.includes(String(item.user))) {
            existing.actors.push(String(item.user));
        }
    });

    return [...groups.values()];
}

/** Number of unread entries as the user sees them (stacks count once). */
export function countUnreadNotifications(profile: any) {
    const list: NotificationItem[] = Array.isArray(profile?.notifications)
        ? profile.notifications
        : [];

    if (!list.some((item) => item.is_read === false)) {
        return 0;
    }

    return groupNotifications(list).filter((group) => group.unread).length;
}

/** Section label for the list: Today / Yesterday / This week / Earlier. */
export function notificationSection(time: string | Date) {
    const date = new Date(time);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - day.getTime()) / 86_400_000);

    if (diff <= 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff < 7) return 'This week';

    return 'Earlier';
}

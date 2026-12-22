'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Link, useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { read_notifications } from '../../api/users.api';
import { getNotificationsFeed } from '../../api/notifications.api';
import { socketService } from '../../sockets/socket.service';
import { format_date_time, format_short_ago } from '../../utils/format';
import {
    groupNotifications,
    notificationSection,
    type NotificationGroup,
} from '../../utils/notifications';
import { statusLabel } from '../Support/constants';

import ActionButton from '../../components/Ui/ActionButton';
import EmptyState from '../../components/Ui/EmptyState';
import Tooltip from '../../components/Ui/Tooltip';
import { Skeleton } from '../../components/Ui/Skeleton';
import FollowButton from '../../components/FollowButton';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import UserHoverCard from '../../components/UserHoverCard';
import NotificationIcon from '../../assets/svg/notification.svg';
import SupportIcon from '../../assets/svg/support.svg';
import Verified from '../../assets/svg/verified.svg';

import './Notifications.scss';

const STACK_AVATARS = 5;
const REFRESH_DEBOUNCE_MS = 300;

type Feed = {
    items: any[];
    follows: string[];
    users: Record<string, any>;
    posts: Record<string, { excerpt?: string }>;
    comments: Record<string, { text?: string }>;
};

const EMPTY_FEED: Feed = {
    items: [],
    follows: [],
    users: {},
    posts: {},
    comments: {},
};

const VERBS: Record<string, string> = {
    like_post: 'liked your post',
    comment_post: 'commented on your post',
    follow: 'followed you',
    reply_comment: 'replied to your comment',
    mention_post: 'mentioned you in a post',
    mention_comment: 'mentioned you in a comment',
};

const isSupport = (type: string) => type.startsWith('support_');

const commentState = (group: NotificationGroup) => ({
    comment: group.head.comment,
    time: Date.now(),
});

/** Where a click on the entry leads. */
const targetOf = (group: NotificationGroup, users: Feed['users']) => {
    const { head } = group;

    if (isSupport(group.type)) {
        return { href: `/support/${head.support_request}` };
    }

    if (group.type === 'follow') {
        const actor = users[group.actors[0]];
        return actor ? { href: `/users/${actor.nick_name}` } : null;
    }

    if (!head.post) {
        return null;
    }

    return group.type === 'reply_comment' || group.type === 'mention_comment'
        ? { href: `/posts/${head.post}`, state: commentState(group) }
        : { href: `/posts/${head.post}` };
};

function ActorName({ user }: { user: any }) {
    if (!user) {
        return <strong className="notifications_actor">Someone</strong>;
    }

    return (
        <UserHoverCard user={user}>
            <Link
                href={`/users/${user.nick_name}`}
                className="notifications_actor"
                onClick={(event: any) => event.stopPropagation()}
            >
                {user.nick_name}
                {user.is_verified ? (
                    <Verified className="notifications_actor_verified verified-icon" />
                ) : null}
            </Link>
        </UserHoverCard>
    );
}

/** "Nazar", "Nazar and Ilona", "Nazar, Ilona and 3 others". */
function Actors({ ids, users }: { ids: string[]; users: Feed['users'] }) {
    const [first, second] = ids;
    const rest = ids.length - 2;

    if (ids.length <= 1) {
        return <ActorName user={users[first]} />;
    }

    if (ids.length === 2) {
        return (
            <>
                <ActorName user={users[first]} /> and{' '}
                <ActorName user={users[second]} />
            </>
        );
    }

    return (
        <>
            <ActorName user={users[first]} />,{' '}
            <ActorName user={users[second]} /> and{' '}
            <span className="notifications_others">
                {rest} {rest === 1 ? 'other' : 'others'}
            </span>
        </>
    );
}

function Sentence({
    group,
    users,
}: {
    group: NotificationGroup;
    users: Feed['users'];
}) {
    if (group.type === 'support_reply') {
        return (
            <>
                <strong className="notifications_actor">Support</strong> replied
                to your request
            </>
        );
    }

    if (group.type === 'support_status') {
        return (
            <>
                Your request is now{' '}
                <strong className="notifications_actor">
                    {statusLabel(group.head.support_status)}
                </strong>
            </>
        );
    }

    return (
        <>
            <Actors ids={group.actors} users={users} />{' '}
            {VERBS[group.type] ?? 'sent you a notification'}
        </>
    );
}

function NotificationEntry({
    group,
    feed,
    index,
}: {
    group: NotificationGroup;
    feed: Feed;
    index: number;
}) {
    const navigate = useNavigate();
    const { users, posts, comments } = feed;
    const target = targetOf(group, users);
    const firstActor = users[group.actors[0]];
    const stacked = group.actors.length > 1;

    const preview =
        group.type === 'reply_comment' ||
        group.type === 'mention_comment' ||
        group.type === 'comment_post'
            ? comments[String(group.head.comment)]?.text ||
              posts[String(group.head.post)]?.excerpt
            : group.type === 'like_post' || group.type === 'mention_post'
              ? posts[String(group.head.post)]?.excerpt
              : '';

    const canReply =
        group.type === 'reply_comment' || group.type === 'mention_comment';
    const canFollowBack =
        group.type === 'follow' &&
        !stacked &&
        firstActor &&
        !feed.follows.includes(String(firstActor._id));

    const open = () => {
        if (target) {
            navigate(target.href, target.state ? { state: target.state } : {});
        }
    };

    return (
        <article
            className={`notifications_entry app-transition${
                group.unread ? ' notifications_entry_unread' : ''
            }${target ? ' notifications_entry_link' : ''}`}
            style={{ animationDelay: `${Math.min(index, 10) * 24}ms` }}
            onClick={open}
            onKeyDown={(event) => {
                if (
                    event.key === 'Enter' &&
                    event.target === event.currentTarget
                ) {
                    open();
                }
            }}
            tabIndex={target ? 0 : undefined}
            role={target ? 'link' : undefined}
        >
            <span className="notifications_entry_avatar">
                {isSupport(group.type) ? (
                    <span className="notifications_entry_icon">
                        <SupportIcon />
                    </span>
                ) : (
                    <UserAvatar data={firstActor} size={40} live />
                )}
            </span>

            <div className="notifications_entry_body">
                <div className="notifications_entry_head">
                    <p className="notifications_entry_text">
                        <Sentence group={group} users={users} />
                    </p>
                    <span className="notifications_entry_meta">
                        <Tooltip text={format_date_time(group.time)}>
                            <time className="notifications_entry_time">
                                {format_short_ago(group.time)}
                            </time>
                        </Tooltip>
                        {group.unread ? (
                            <span
                                className="notifications_entry_dot"
                                aria-label="Unread"
                            />
                        ) : null}
                    </span>
                </div>

                {preview ? (
                    <p className="notifications_entry_preview">{preview}</p>
                ) : null}

                {stacked ? (
                    <span
                        className="notifications_entry_stack"
                        aria-hidden="true"
                    >
                        {group.actors.slice(0, STACK_AVATARS).map((id) => (
                            <UserAvatar
                                key={id}
                                data={users[id]}
                                className="notifications_entry_stack_avatar"
                            />
                        ))}
                    </span>
                ) : null}

                {canReply || canFollowBack ? (
                    <div
                        className="notifications_entry_actions"
                        onClick={(event) => event.stopPropagation()}
                    >
                        {canReply ? (
                            <ActionButton size="sm" onClick={open}>
                                Reply
                            </ActionButton>
                        ) : null}
                        {canFollowBack ? (
                            <FollowButton
                                authorId={firstActor._id}
                                size="sm"
                                followLabel="Follow back"
                            />
                        ) : null}
                    </div>
                ) : null}
            </div>
        </article>
    );
}

function NotificationsSkeleton() {
    return (
        <div className="notifications_list" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="notifications_entry">
                    <Skeleton width={36} height={36} circle />
                    <div className="notifications_entry_body">
                        <Skeleton width="55%" height={12} />
                        <Skeleton width="80%" height={10} />
                    </div>
                </div>
            ))}
        </div>
    );
}

const Notifications = () => {
    const { profile, setProfile } = useContext(AppContext);
    const [feed, setFeed] = useState<Feed | null>(null);
    const refreshTimer = useRef<number>(0);

    const markRead = useCallback(async () => {
        const result = await read_notifications();

        if (result?.status !== true) {
            return;
        }

        setProfile((current: any) =>
            current
                ? { ...current, notifications: result.data.notifications }
                : current,
        );
    }, [setProfile]);

    const load = useCallback(async () => {
        const data = await getNotificationsFeed();

        setFeed(data ? { ...EMPTY_FEED, ...data } : EMPTY_FEED);

        if (data?.items?.some((item: any) => item.is_read === false)) {
            void markRead();
        }
    }, [markRead]);

    useEffect(() => {
        if (!profile?._id) {
            return;
        }

        void load();
    }, [profile?._id, load]);

    useEffect(() => {
        if (!profile?._id) {
            return;
        }

        const unsubscribe = socketService.on('notification', () => {
            window.clearTimeout(refreshTimer.current);
            refreshTimer.current = window.setTimeout(
                () => void load(),
                REFRESH_DEBOUNCE_MS,
            );
        });

        return () => {
            window.clearTimeout(refreshTimer.current);
            unsubscribe();
        };
    }, [profile?._id, load]);

    const sections = useMemo(() => {
        const groups = groupNotifications(feed?.items || []);
        const result: Array<{ title: string; groups: NotificationGroup[] }> =
            [];

        groups.forEach((group) => {
            const title = notificationSection(group.time);
            const last = result[result.length - 1];

            if (last?.title === title) {
                last.groups.push(group);
            } else {
                result.push({ title, groups: [group] });
            }
        });

        return result;
    }, [feed?.items]);

    let index = 0;

    return (
        <div className="notifications_page">
            {feed === null ? (
                <NotificationsSkeleton />
            ) : sections.length ? (
                sections.map((section) => (
                    <section
                        key={section.title}
                        className="notifications_section"
                        aria-label={section.title}
                    >
                        <h2 className="notifications_section_title">
                            {section.title}
                        </h2>
                        <div className="notifications_list">
                            {section.groups.map((group) => (
                                <NotificationEntry
                                    key={group.key}
                                    group={group}
                                    feed={feed}
                                    index={index++}
                                />
                            ))}
                        </div>
                    </section>
                ))
            ) : (
                <EmptyState
                    fill
                    icon={NotificationIcon}
                    title="No notifications yet"
                    hint="Likes, comments, follows and replies will show up here."
                />
            )}
        </div>
    );
};

export default Notifications;

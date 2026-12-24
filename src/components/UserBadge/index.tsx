'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';

import './UserBadge.scss';

import Verified from '../../assets/svg/verified.svg';
import Highlight from '../Ui/Highlight';
import Tooltip from '../Ui/Tooltip/index';
import UserAvatar from './UserAvatar';
import UserHoverCard from '../UserHoverCard';

type UserBadgeProps = {
    data: any;
    /** Second line under the name; switches the badge to its two-line look. */
    meta?: ReactNode;
    /** Avatar diameter in px. 28 for one line, 36 for two. */
    size?: number;
    /** Online dot. Live by default; pass a value to set it yourself. */
    online?: boolean;
    asLink?: boolean;
    interactive?: boolean;
    avatarOnly?: boolean;
    /** Profile card on hover. */
    hoverCard?: boolean;
    className?: string;
};

/**
 * The one way to show a person: avatar, name, verified mark and, on hover, the
 * profile card (mini info, Follow, Message). Used by post authors, the feed
 * side panel, admin tables, people lists and modals.
 */
const UserBadge = ({
    data,
    meta,
    size,
    online,
    className = '',
    asLink = true,
    hoverCard = true,
    interactive = asLink || hoverCard,
    avatarOnly = false,
}: UserBadgeProps) => {
    if (!data) {
        return null;
    }

    const classes =
        `user_badge${interactive ? '' : ' user_badge_static'} ${className}`.trim();

    const content = (
        <>
            <UserAvatar
                data={data}
                size={size ?? (meta ? 36 : 28)}
                online={online}
                live={online === undefined}
            />
            {avatarOnly ? null : (
                <span className="user_badge_info">
                    <span className="user_badge_info_line">
                        <span className="user_badge_info_name">
                            <Highlight>{data.nick_name}</Highlight>
                        </span>
                        {data.is_verified ? (
                            <Tooltip text="Verified user">
                                <Verified className="user_badge_info_verified verified-icon" />
                            </Tooltip>
                        ) : null}
                    </span>
                    {meta ? (
                        <span className="user_badge_info_meta">{meta}</span>
                    ) : null}
                </span>
            )}
        </>
    );

    return (
        <UserHoverCard user={data} disabled={!hoverCard}>
            {asLink ? (
                <Link
                    className={classes}
                    href={`/users/${data.nick_name}`}
                    aria-label={avatarOnly ? data.nick_name : undefined}
                >
                    {content}
                </Link>
            ) : (
                <span className={classes}>{content}</span>
            )}
        </UserHoverCard>
    );
};

export default UserBadge;

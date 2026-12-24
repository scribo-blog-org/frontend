'use client';

import type { CSSProperties } from 'react';

import ProfileIcon from '../../assets/svg/profile.svg';
import { useOnline } from '../../sockets/useOnline';
import { mediaUrl } from '../../utils/image';
import { initials } from '../../utils/initials';
import FadeImage from '../Ui/FadeImage';

import './UserAvatar.scss';

type UserAvatarProps = {
    /** A user, or `{ avatar: group.photo, title: group.title }`. */
    data?: any;
    /** Diameter in px. */
    size?: number;
    online?: boolean;
    /** Follow the real online state of `data`. */
    live?: boolean;
    className?: string;
};

/**
 * Round avatar, with an online dot on its edge when the person is online.
 * Without a picture it shows the initials, without a name a person icon.
 */
const UserAvatar = ({
    data,
    size,
    online = false,
    live = false,
    className = '',
}: UserAvatarProps) => {
    const isLiveOnline = useOnline(live ? data : null);
    const showDot = online || isLiveOnline;
    const picture = mediaUrl(data?.avatar);
    const letters = picture ? '' : initials(data?.nick_name ?? data?.title);

    return (
        <span
            className={`user_badge_avatar${
                showDot ? ' user_badge_avatar_online' : ''
            } ${className}`.trim()}
            style={
                size
                    ? ({ '--avatar-size': `${size}px` } as CSSProperties)
                    : undefined
            }
        >
            {picture ? (
                <FadeImage src={picture} alt="" />
            ) : (
                <span className="user_badge_avatar_empty" aria-hidden="true">
                    {letters ? (
                        <span className="user_badge_avatar_letters">
                            {letters}
                        </span>
                    ) : (
                        <ProfileIcon />
                    )}
                </span>
            )}
            <span
                className="user_badge_avatar_dot"
                role="img"
                aria-label="Online"
                aria-hidden={!showDot}
            />
        </span>
    );
};

export default UserAvatar;

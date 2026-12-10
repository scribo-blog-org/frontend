'use client';

import type { CSSProperties } from 'react';

import DefaultProfileAvatar from '../../assets/images/default-profile-avatar.png';
import { useOnline } from '../../sockets/useOnline';
import { imageSrc } from '../../utils/image';
import FadeImage from '../Ui/FadeImage';

import './UserAvatar.scss';

type UserAvatarProps = {
    /** Anything with an `avatar`: a user, or `{ avatar: group.photo }`. */
    data?: any;
    /** Diameter in px. */
    size?: number;
    online?: boolean;
    /** Follow the real online state of `data`. */
    live?: boolean;
    className?: string;
};

/** Round avatar, with an online dot on its edge when the person is online. */
const UserAvatar = ({
    data,
    size,
    online = false,
    live = false,
    className = '',
}: UserAvatarProps) => {
    const isLiveOnline = useOnline(live ? data : null);
    const showDot = online || isLiveOnline;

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
            <FadeImage
                src={imageSrc(data?.avatar, DefaultProfileAvatar)}
                alt=""
            />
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

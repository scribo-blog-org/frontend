'use client';

import type { CSSProperties } from 'react';

import DefaultProfileAvatar from '../../assets/images/default-profile-avatar.png';
import { imageSrc } from '../../utils/image';
import FadeImage from '../Ui/FadeImage';

import './UserAvatar.scss';

type UserAvatarProps = {
    /** Anything with an `avatar`: a user, or `{ avatar: group.photo }`. */
    data?: any;
    /** Diameter in px. */
    size?: number;
    online?: boolean;
    className?: string;
};

/** Round avatar, with an online dot on its edge when `online` is set. */
const UserAvatar = ({
    data,
    size,
    online = false,
    className = '',
}: UserAvatarProps) => (
    <span
        className={`user_badge_avatar${
            online ? ' user_badge_avatar_online' : ''
        } ${className}`.trim()}
        style={
            size
                ? ({ '--avatar-size': `${size}px` } as CSSProperties)
                : undefined
        }
    >
        <FadeImage src={imageSrc(data?.avatar, DefaultProfileAvatar)} alt="" />
        {online ? (
            <span
                className="user_badge_avatar_dot"
                role="img"
                aria-label="Online"
            />
        ) : null}
    </span>
);

export default UserAvatar;

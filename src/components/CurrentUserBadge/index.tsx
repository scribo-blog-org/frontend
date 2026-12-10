'use client';

import UserBadge from '../UserBadge/index';
import './CurrentUserBadge.scss';
import { useContext } from 'react';
import { AppContext } from '@/providers/AppProviders';
import { Link } from '@/navigation';
import UserAvatar from '../UserBadge/UserAvatar';
import ProfileIcon from '../../assets/svg/profile.svg';

const guestIcon = (useIcon: any, size?: number) =>
    useIcon ? (
        <ProfileIcon className="user_badge_guest_icon" aria-hidden="true" />
    ) : (
        <UserAvatar data={null} size={size} />
    );

const CurrentUserBadge = ({
    className,
    asLink = true,
    interactive = asLink,
    guestAsIcon = false,
    avatarOnly = false,
    size,
}: any) => {
    const { profile } = useContext(AppContext);
    const staticClass = interactive ? '' : ' user_badge_static';

    if (profile) {
        return (
            <UserBadge
                data={profile}
                className={className}
                asLink={asLink}
                interactive={interactive}
                avatarOnly={avatarOnly}
                size={size}
                hoverCard={false}
                online={false}
            />
        );
    }

    const classes = `user_badge${staticClass} ${className ?? ''} app-transition`;

    return asLink ? (
        <Link href={'/auth/login'} className={classes}>
            {guestIcon(guestAsIcon, size)}
        </Link>
    ) : (
        <div className={classes}>{guestIcon(guestAsIcon, size)}</div>
    );
};

export default CurrentUserBadge;

'use client';

import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { createConversation } from '../../api/chat.api';
import { loadUserSummary, peekUserSummary } from '../../utils/userSummary';
import { sameId } from '../../utils/ids';
import { formatCount, pluralize } from '../../utils/format';

import Flyout from '../Ui/Flyout';
import ActionButton from '../Ui/ActionButton';
import FollowButton from '../FollowButton';
import { Skeleton } from '../Ui/Skeleton';
import UserAvatar from '../UserBadge/UserAvatar';
import Verified from '../../assets/svg/verified.svg';

import './UserHoverCard.scss';

const canHover = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const followersCount = (user: any) =>
    typeof user?.followers_count === 'number'
        ? user.followers_count
        : Array.isArray(user?.followers)
          ? user.followers.length
          : 0;

function UserHoverCardContent({ user: initial }: { user: any }) {
    const { profile, showToast } = useContext(AppContext);
    const navigate = useNavigate();
    const [user, setUser] = useState<any>(
        () => peekUserSummary(initial?.nick_name) ?? initial,
    );
    const [followers, setFollowers] = useState<number>(() =>
        followersCount(peekUserSummary(initial?.nick_name) ?? initial),
    );
    const [starting, setStarting] = useState(false);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        let cancelled = false;

        loadUserSummary(initial?.nick_name).then((data: any) => {
            if (cancelled) {
                return;
            }
            if (data) {
                setUser(data);
                setFollowers(followersCount(data));
            }
            setLoaded(true);
        });

        return () => {
            cancelled = true;
        };
    }, [initial?.nick_name]);

    const isSelf = sameId(profile?._id, user?._id);
    // A mention knows only the name until the profile arrives, and the name
    // may belong to nobody.
    const isPending = !user?._id && !loaded;
    const isMissing = !user?._id && loaded;

    const startChat = async () => {
        if (!profile) {
            navigate('/auth/login');
            return;
        }

        setStarting(true);
        const result: any = await createConversation(user._id);
        setStarting(false);

        if (!result?.status) {
            showToast?.({
                type: 'error',
                message: result?.message || 'Could not open the conversation',
            });
            return;
        }

        navigate(`/messages/${result.data._id}`);
    };

    // A click anywhere but the buttons opens the profile.
    return (
        <div
            className="user_hover_card"
            onClick={(event) => {
                if (!(event.target as Element).closest('a, button')) {
                    navigate(`/users/${user.nick_name}`);
                }
            }}
        >
            <Link
                href={`/users/${user.nick_name}`}
                className="user_hover_card_head"
            >
                <UserAvatar data={user} size={56} live />
                <span className="user_hover_card_copy">
                    <span className="user_hover_card_name">
                        <span className="user_hover_card_name_text">
                            {user.nick_name}
                        </span>
                        {user.is_verified ? (
                            <Verified className="user_hover_card_verified verified-icon" />
                        ) : null}
                    </span>
                    <span className="user_hover_card_meta">
                        {isPending ? (
                            <Skeleton width={80} height={12} />
                        ) : isMissing ? (
                            'User not found'
                        ) : (
                            <>
                                {formatCount(followers)}{' '}
                                {pluralize(followers, 'follower', 'followers')}
                            </>
                        )}
                    </span>
                </span>
            </Link>

            {user.description ? (
                <p className="user_hover_card_bio">{user.description}</p>
            ) : null}

            {isSelf || !user._id ? null : (
                <div className="user_hover_card_actions">
                    <FollowButton
                        authorId={user._id}
                        size="sm"
                        variant="primary"
                        onOptimisticChange={(following: boolean) =>
                            setFollowers((count) =>
                                Math.max(0, count + (following ? 1 : -1)),
                            )
                        }
                    />
                    <ActionButton
                        size="sm"
                        isLoading={starting}
                        onClick={startChat}
                    >
                        Message
                    </ActionButton>
                </div>
            )}
        </div>
    );
}

/**
 * Wraps a user mention (name, avatar) and shows a short profile summary on
 * hover with Follow and Message actions. Touch devices get the plain link.
 */
const UserHoverCard = ({
    user,
    children,
    placement = 'bottom-start',
    disabled = false,
}: any) => {
    const [enabled, setEnabled] = useState(false);

    useEffect(() => {
        setEnabled(canHover());
    }, []);

    if (!enabled || disabled || !user?.nick_name) {
        return children;
    }

    return (
        <Flyout
            placement={placement}
            surfaceClassName="user_hover_card_surface"
            content={<UserHoverCardContent user={user} />}
        >
            {children}
        </Flyout>
    );
};

export default UserHoverCard;

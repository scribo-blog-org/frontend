'use client';

import { useContext, useRef } from 'react';
import { AppContext } from '@/providers/AppProviders';

import { follow } from '../../api/users.api';
import { hasId, sameId, setIdPresent } from '../../utils/ids';

import './FollowButton.scss';

import CrossIcon from '../../assets/svg/cross-icon.svg';
import NewUserIcon from '../../assets/svg/new-user.svg';
import TickIcon from '../../assets/svg/tick.svg';

import ActionButton from '../Ui/ActionButton';

const FollowButton = ({
    setNewData,
    authorId,
    className,
    size = 'md',
    variant = 'action',
    followLabel = 'Follow',
    onOptimisticChange,
}: any) => {
    const { profile, setProfile, showToast } = useContext(AppContext);
    const pendingRef = useRef(false);

    const isFollowing = Boolean(
        profile?.follows?.some((item: any) => hasId([item], authorId)),
    );

    const toggleFollow = async () => {
        if (pendingRef.current) return;
        pendingRef.current = true;
        const willFollow = !isFollowing;
        const canPredict = Boolean(profile);

        if (canPredict) {
            setProfile((prev: any) =>
                prev
                    ? {
                          ...prev,
                          follows: setIdPresent(
                              prev.follows,
                              authorId,
                              willFollow,
                          ),
                      }
                    : prev,
            );
            onOptimisticChange?.(willFollow);
        }

        const rollback = () => {
            if (!canPredict) return;
            setProfile((prev: any) =>
                prev
                    ? {
                          ...prev,
                          follows: setIdPresent(
                              prev.follows,
                              authorId,
                              !willFollow,
                          ),
                      }
                    : prev,
            );
            onOptimisticChange?.(!willFollow);
        };

        try {
            const result = await follow({
                method: willFollow ? 'POST' : 'DELETE',
                user_id: authorId,
            });

            if (result?.status === true) {
                await setNewData?.(result.data);
                showToast({
                    message: `You ${willFollow ? 'followed' : 'unfollowed'} ${result.data.followed.nick_name}!`,
                    type: 'success',
                });
            } else {
                rollback();
                showToast(
                    result?.statusCode === 401
                        ? {
                              type: 'warning',
                              message: `Log in to ${willFollow ? 'follow' : 'unfollow'}!`,
                          }
                        : {
                              type: 'error',
                              message: `Could not ${willFollow ? 'follow' : 'unfollow'}. Try again.`,
                          },
                );
            }
        } catch {
            rollback();
            showToast({
                type: 'error',
                message: `Could not ${willFollow ? 'follow' : 'unfollow'}. Try again.`,
            });
        } finally {
            pendingRef.current = false;
        }
    };

    return (
        <ActionButton
            size={size}
            onClick={toggleFollow}
            aria-label={isFollowing ? 'Unfollow' : undefined}
            className={[
                'follow_button app-transition',
                variant === 'primary' ? 'follow_button_primary' : '',
                isFollowing ? 'follow_button_following' : '',
                className ?? '',
                sameId(profile?._id, authorId) ? 'non_visible' : '',
            ]
                .filter(Boolean)
                .join(' ')}
        >
            <span className="follow_button_faces">
                <span
                    className="follow_button_face follow_button_face_follow"
                    aria-hidden={isFollowing}
                >
                    <NewUserIcon />
                    {followLabel}
                </span>
                <span
                    className="follow_button_face follow_button_face_following"
                    aria-hidden={!isFollowing}
                >
                    <TickIcon />
                    Following
                </span>
                <span
                    className="follow_button_face follow_button_face_unfollow"
                    aria-hidden
                >
                    <CrossIcon />
                    Unfollow
                </span>
            </span>
        </ActionButton>
    );
};

export default FollowButton;

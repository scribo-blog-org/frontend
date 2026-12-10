'use client';

import { useContext, useRef } from 'react';
import { AppContext } from '@/providers/AppProviders';

import { follow } from '../../api/users.api';
import { hasId, sameId, setIdPresent } from '../../utils/ids';

import './FollowButton.scss';

import ActionButton from '../Ui/ActionButton';
import PrimaryButton from '../Ui/PrimaryButton';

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

    const Button =
        variant === 'primary' && !isFollowing ? PrimaryButton : ActionButton;

    return (
        <Button
            size={size}
            onClick={toggleFollow}
            className={`follow_button app-transition ${className ?? ''} ${sameId(profile?._id, authorId) ? 'non_visible' : ''}`}
        >
            {isFollowing ? 'Unfollow' : followLabel}
        </Button>
    );
};

export default FollowButton;

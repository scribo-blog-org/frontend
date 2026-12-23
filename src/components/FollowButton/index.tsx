'use client';

import { useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AppContext } from '@/providers/AppProviders';

import { follow } from '../../api/users.api';
import { hasId, sameId, setIdPresent } from '../../utils/ids';

import './FollowButton.scss';

import CrossIcon from '../../assets/svg/cross-icon.svg';
import NewUserIcon from '../../assets/svg/new-user.svg';
import TickIcon from '../../assets/svg/tick.svg';

import Button from '../Ui/Button';

// Touch screens report a hover after a tap and never end it.
const canHover = () =>
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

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
    const [hovered, setHovered] = useState(false);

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

    const face = !isFollowing ? 'follow' : hovered ? 'unfollow' : 'following';
    // The kit's PrimaryButton, ActionButton and DangerButton in turn.
    const look = {
        follow: variant === 'primary' ? 'primary' : 'action',
        following: 'action',
        unfollow: 'danger',
    }[face];

    const renderFace = (name: string, icon: ReactNode, label: ReactNode) => (
        <span
            className={`follow_button_face${face === name ? ' follow_button_face_active' : ''}`}
            aria-hidden={face !== name}
        >
            {icon}
            {label}
        </span>
    );

    return (
        <Button
            look={look}
            size={size}
            onClick={toggleFollow}
            onMouseEnter={() => setHovered(canHover())}
            onMouseLeave={() => setHovered(false)}
            aria-label={isFollowing ? 'Unfollow' : undefined}
            className={`follow_button ${className ?? ''} ${sameId(profile?._id, authorId) ? 'non_visible' : ''}`.trim()}
        >
            <span className="follow_button_faces">
                {renderFace('follow', <NewUserIcon />, followLabel)}
                {renderFace('following', <TickIcon />, 'Following')}
                {renderFace('unfollow', <CrossIcon />, 'Unfollow')}
            </span>
        </Button>
    );
};

export default FollowButton;

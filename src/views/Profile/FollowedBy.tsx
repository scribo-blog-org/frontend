'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from '@/navigation';

import { getUsers } from '../../api/users.api';
import { followedByParts, mutualIds } from '../../utils/followedBy';
import { sameId } from '../../utils/ids';

import UserBadge from '../../components/UserBadge';
import UserHoverCard from '../../components/UserHoverCard';

const SHOWN = 3;

/** People the viewer follows who also follow this user. */
const FollowedBy = ({
    user,
    profile,
    onShowAll,
}: {
    user: any;
    profile: any;
    onShowAll: () => void;
}) => {
    const ids = useMemo(
        () =>
            sameId(profile?._id, user?._id)
                ? []
                : mutualIds(profile?.follows, user?.followers),
        [profile?._id, profile?.follows, user?._id, user?.followers],
    );
    const shownKey = ids.slice(0, SHOWN).join(',');
    const [loaded, setLoaded] = useState<{ key: string; people: any[] }>({
        key: '',
        people: [],
    });

    useEffect(() => {
        if (!shownKey) {
            return;
        }

        let cancelled = false;
        const shown = shownKey.split(',');

        void getUsers(shown.map((id) => ({ _id: id }))).then((result: any) => {
            if (cancelled || result?.status !== true) {
                return;
            }

            // The server does not keep the order of the ids.
            setLoaded({
                key: shownKey,
                people: shown
                    .map((id) =>
                        result.data.find((item: any) => sameId(item._id, id)),
                    )
                    .filter(Boolean),
            });
        });

        return () => {
            cancelled = true;
        };
    }, [shownKey]);

    if (!shownKey || loaded.key !== shownKey || !loaded.people.length) {
        return null;
    }

    const { named, rest } = followedByParts(loaded.people, ids.length);

    return (
        <div className="profile_info_followed_by">
            <span className="profile_info_followed_by_avatars">
                {loaded.people.map((person: any) => (
                    <span key={person._id}>
                        <UserBadge
                            data={person}
                            size={24}
                            online={false}
                            avatarOnly
                        />
                    </span>
                ))}
                {ids.length > SHOWN ? (
                    <span className="profile_info_followed_by_more">
                        +{ids.length - SHOWN}
                    </span>
                ) : null}
            </span>
            <span>
                Followed by{' '}
                {named.map((person: any, index: number) => (
                    <Fragment key={person._id}>
                        {index > 0 ? (rest > 0 ? ', ' : ' and ') : null}
                        <UserHoverCard user={person}>
                            <Link
                                className="profile_info_followed_by_link"
                                href={`/users/${person.nick_name}`}
                            >
                                {person.nick_name}
                            </Link>
                        </UserHoverCard>
                    </Fragment>
                ))}
                {rest > 0 ? (
                    <>
                        {' and '}
                        <button
                            type="button"
                            className="profile_info_followed_by_link"
                            onClick={onShowAll}
                        >
                            {rest} {rest === 1 ? 'other' : 'others'}
                        </button>
                    </>
                ) : null}
            </span>
        </div>
    );
};

export default FollowedBy;

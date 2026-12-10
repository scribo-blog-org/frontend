'use client';

import { useContext } from 'react';
import { Link } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { useDiscover } from '../../hooks/useDiscover';
import { formatCount, pluralize } from '../../utils/format';

import FollowButton from '../FollowButton';
import UserAvatar from '../UserBadge/UserAvatar';
import UserHoverCard from '../UserHoverCard';
import { Skeleton } from '../Ui/Skeleton';
import { PageAside } from '../../layouts/PageAside';
import Verified from '../../assets/svg/verified.svg';

import './Discover.scss';

const tagHref = (tag: string) => `/search?q=${encodeURIComponent(tag)}`;

export function DiscoverSection({
    title,
    action,
    children,
    className = '',
}: any) {
    return (
        <section className={`discover_section ${className}`.trim()}>
            <header className="discover_section_head">
                <h2 className="discover_section_title">{title}</h2>
                {action ?? null}
            </header>
            {children}
        </section>
    );
}

/** Row: avatar, name, a short line under it and a Follow button. */
export function DiscoverPerson({ user, meta = 'bio', size = 'md' }: any) {
    const followers = Number(user.followers_count) || 0;
    const line =
        meta === 'followers'
            ? `${formatCount(followers)} ${pluralize(followers, 'follower', 'followers')}`
            : user.description || '';

    return (
        <li className={`discover_person discover_person_${size}`}>
            <UserHoverCard user={user}>
                <Link
                    href={`/users/${user.nick_name}`}
                    className="discover_person_link"
                >
                    <UserAvatar
                        data={user}
                        className="discover_person_avatar"
                    />
                    <span className="discover_person_copy">
                        <span className="discover_person_name">
                            {user.nick_name}
                            {user.is_verified ? (
                                <Verified className="discover_person_verified verified-icon" />
                            ) : null}
                        </span>
                        {line ? (
                            <span className="discover_person_meta">{line}</span>
                        ) : null}
                    </span>
                </Link>
            </UserHoverCard>
            <FollowButton
                authorId={user._id}
                size="sm"
                className="discover_person_follow"
            />
        </li>
    );
}

export function PopularTags({ tags }: { tags: any[] }) {
    return (
        <ul className="discover_tags">
            {tags.map((item: any) => (
                <li key={item.tag}>
                    <Link
                        href={tagHref(item.tag)}
                        className="discover_tag app-transition"
                    >
                        {item.tag}
                    </Link>
                </li>
            ))}
        </ul>
    );
}

function PeopleSkeleton({ rows = 3 }: { rows?: number }) {
    return (
        <ul className="discover_people">
            {Array.from({ length: rows }, (_, index) => (
                <li key={index} className="discover_person">
                    <span className="discover_person_link">
                        <Skeleton width={32} height={32} circle />
                        <span className="discover_person_copy">
                            <Skeleton width={96} height={12} />
                            <Skeleton width={64} height={10} />
                        </span>
                    </span>
                </li>
            ))}
        </ul>
    );
}

/** Right column of the feed: people to follow and popular tags. */
export default function FeedAside() {
    const { profile } = useContext(AppContext);
    const { data, loading } = useDiscover(profile?._id);
    const people = (data?.people || []).slice(0, 3);
    const tags = data?.tags || [];

    if (!loading && !people.length && !tags.length) {
        return null;
    }

    return (
        <PageAside>
            {loading || people.length ? (
                <DiscoverSection title="Who to follow">
                    {loading ? (
                        <PeopleSkeleton />
                    ) : (
                        <ul className="discover_people">
                            {people.map((user: any) => (
                                <DiscoverPerson
                                    key={user._id}
                                    user={user}
                                    size="sm"
                                />
                            ))}
                        </ul>
                    )}
                </DiscoverSection>
            ) : null}

            {tags.length ? (
                <DiscoverSection title="Popular tags">
                    <PopularTags tags={tags} />
                </DiscoverSection>
            ) : null}
        </PageAside>
    );
}

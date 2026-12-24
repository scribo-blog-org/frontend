'use client';

import { useContext, useEffect, useMemo, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';

import { getUsers } from '../../api/users.api';
import { formatCount } from '../../utils/format';
import { sameId, toId } from '../../utils/ids';

import PeoplesIcon from '../../assets/svg/peoples.svg';
import SearchIcon from '../../assets/svg/search.svg';

import FollowButton from '../../components/FollowButton';
import { Panel, PanelRow } from '../../components/Ui';
import EmptyState from '../../components/Ui/EmptyState';
import InputField from '../../components/Ui/InputField';
import { UserSkeleton } from '../../components/Ui/Skeleton';
import Tabs from '../../components/Ui/Tabs';
import UserRow from '../../components/UserRow';

const CHUNK = 100;

export type FollowTab = 'followers' | 'following';

/** People by id, in the order of the ids; `null` when a request failed. */
const loadPeople = async (ids: string[]) => {
    const chunks = Array.from(
        { length: Math.ceil(ids.length / CHUNK) },
        (_, index) => ids.slice(index * CHUNK, (index + 1) * CHUNK),
    );
    const results = await Promise.all(
        chunks.map((chunk) => getUsers(chunk.map((id) => ({ _id: id })))),
    );

    if (results.some((result: any) => result?.status !== true)) {
        return null;
    }

    const byId = new Map(
        results
            .flatMap((result: any) => result.data)
            .map((person: any) => [toId(person._id), person]),
    );

    return ids.map((id) => byId.get(id)).filter(Boolean);
};

/** Content of the followers window: both lists, search, Follow buttons. */
const FollowList = ({
    user,
    initialTab,
    viewerId,
    setNewData,
}: {
    user: any;
    initialTab: FollowTab;
    viewerId?: string;
    setNewData: (data: any) => void;
}) => {
    const { profile } = useContext(AppContext);
    const [tab, setTab] = useState<FollowTab>(initialTab);
    const [search, setSearch] = useState('');
    const [people, setPeople] = useState<Partial<Record<FollowTab, any[]>>>({});
    const [failed, setFailed] = useState(false);

    // `user` is the one the window was opened with, so a person unfollowed
    // here stays in the list.
    const ids = useMemo<Record<FollowTab, string[]>>(
        () => ({
            followers: (user.followers || []).map(toId).filter(Boolean),
            following: (user.follows || []).map(toId).filter(Boolean),
        }),
        [user],
    );
    const followingCount = sameId(user._id, viewerId)
        ? (profile?.follows?.length ?? ids.following.length)
        : ids.following.length;
    const list = people[tab];
    const isLoaded = Boolean(list);

    useEffect(() => {
        if (isLoaded) {
            return;
        }

        let cancelled = false;

        void loadPeople(ids[tab]).then((loaded) => {
            if (cancelled) {
                return;
            }

            if (loaded) {
                setPeople((prev) => ({ ...prev, [tab]: loaded }));
            } else {
                setFailed(true);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [ids, tab, isLoaded]);

    const query = search.trim().toLowerCase();
    const shown = (list || []).filter((person: any) =>
        [person.nick_name, person.description].some((text) =>
            String(text ?? '')
                .toLowerCase()
                .includes(query),
        ),
    );

    const renderEmpty = (title: string) => (
        <EmptyState size="sm" icon={PeoplesIcon} title={title} />
    );

    const renderList = () => {
        if (!list) {
            return failed ? (
                renderEmpty('Could not load the list')
            ) : (
                <Panel>
                    {[0, 1, 2].map((index) => (
                        <PanelRow key={index} title={<UserSkeleton />} />
                    ))}
                </Panel>
            );
        }

        if (!shown.length) {
            return renderEmpty(list.length ? 'Nothing found' : 'No one yet');
        }

        return (
            <Panel>
                {shown.map((person: any) => (
                    <UserRow
                        key={person._id}
                        className="profile_follow_row"
                        user={person}
                        viewerId={viewerId}
                        description={person.description || undefined}
                        trailing={
                            sameId(viewerId, person._id) ? null : (
                                <FollowButton
                                    size="sm"
                                    setNewData={setNewData}
                                    authorId={person._id}
                                />
                            )
                        }
                    />
                ))}
            </Panel>
        );
    };

    const tabItem = (key: FollowTab, title: string, count: number) => ({
        key,
        title,
        content: (
            <span className="profile_tab_count">{formatCount(count)}</span>
        ),
    });

    return (
        <div className="profile_follow_list">
            <Tabs
                variant="segmented"
                fill
                label="People"
                items={[
                    tabItem('followers', 'Followers', ids.followers.length),
                    tabItem('following', 'Following', followingCount),
                ]}
                activeKey={tab}
                onChange={(key: FollowTab) => {
                    setTab(key);
                    setSearch('');
                    setFailed(false);
                }}
            />
            <InputField
                icon={<SearchIcon />}
                placeholder="Search"
                aria-label="Search people"
                value={search}
                onChange={(event: any) => setSearch(event.target.value)}
                onClear={() => setSearch('')}
            />
            <div className="profile_follow_list_items">{renderList()}</div>
        </div>
    );
};

export default FollowList;

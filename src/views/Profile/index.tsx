'use client';

import { useParams, useNavigate } from '@/navigation';
import {
    useState,
    useEffect,
    useContext,
    useMemo,
    useCallback,
    useRef,
} from 'react';

import { AppContext } from '@/providers/AppProviders';

import './Profile.scss';

import { getUsers } from '../../api/users.api';
import {
    getPosts,
    unwrapPostsResponse,
    POSTS_PAGE_LIMIT,
} from '../../api/posts.api';
import { format_date_time, format_back } from '../../utils/format';

import { scrollTo } from '../../utils/navigation';
import { decodeRouteParam } from '../../utils/routeParam';
import { usePagedList } from '../../hooks/usePagedList';

import Verified from '../../assets/svg/verified.svg';
import Calendar from '../../assets/svg/calendar-icon.svg';
import PostIcon from '../../assets/svg/post.svg';
import BookmarkOutline from '../../assets/svg/bookmark-outline.svg';
import SettingsIcon from '../../assets/svg/settings.svg';
import MessageIcon from '../../assets/svg/message.svg';
import { startConversationWithUser } from '../Messages/index';

import PeoplesIcon from '../../assets/svg/peoples.svg';
import { Panel } from '../../components/Ui';

import AtIcon from '../../assets/svg/at.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';

import Posts from '../../components/Posts/index';
import { useOpenPostComposer } from '../../components/PostComposerModal';
import EmptyState from '../../components/Ui/EmptyState';
import UserRow from '../../components/UserRow';
import DefaultProfileAvatar from '../../assets/images/default-profile-avatar.png';
import { imageSrc } from '../../utils/image';
import FollowButton from '../../components/FollowButton';
import { setIdPresent } from '../../utils/ids';
import ActionButton from '../../components/Ui/ActionButton';
import Tabs from '../../components/Ui/Tabs';
import Tooltip from '../../components/Ui/Tooltip/index';
import RoleBadge from '../../components/RoleBadge/index';
import PageSeo from '../../components/Seo/index';
import UserActivityStatus from '../../components/UserActivityStatus/index';
import FadeImage from '../../components/Ui/FadeImage';

const Profile = ({
    initialUser = null,
}: {
    initialUser?: Record<string, any> | null;
}) => {
    const params = useParams();
    const id = decodeRouteParam(params.id);
    const navigate = useNavigate();
    const openComposer = useOpenPostComposer();
    const { profile, setProfile, showModalWindow, showToast } =
        useContext(AppContext);
    const [isProfileLoading, setIsProfileLoading] = useState<any>(!initialUser);
    const [activeTab, setActiveTab] = useState<any>(0);
    const [user, setUser] = useState<Record<string, any> | null>(initialUser);
    const [followThisUser, setFollowThisUser] = useState<any>(null);
    const [followAnotherUser, setFollowAnotherUser] = useState<any>(null);
    const [isOpeningFollows, setIsOpeningFollows] = useState<any>(false);
    const [isStartingChat, setIsStartingChat] = useState<any>(false);

    useEffect(() => {
        if (!followThisUser) return;

        setProfile((prevProfile: any) => ({
            ...prevProfile,
            follows: followThisUser?.follower?.follows,
        }));

        setUser((prevUser: any) => {
            if (!prevUser) return prevUser;

            return {
                ...prevUser,
                followers: followThisUser?.followed?.followers,
                follows: followThisUser?.followed?.follows,
            };
        });
    }, [followThisUser, setProfile]);

    useEffect(() => {
        if (!followAnotherUser) return;

        setProfile((prevProfile: any) => ({
            ...prevProfile,
            follows: followAnotherUser?.follower?.follows,
        }));

        setUser((prevUser: any) => {
            if (!prevUser) return prevUser;

            if (prevUser._id !== profile?._id) {
                return prevUser;
            }

            return {
                ...prevUser,
                follows: followAnotherUser?.follower?.follows,
                followers: followAnotherUser?.follower?.followers,
            };
        });
    }, [followAnotherUser, profile?._id, setProfile]);

    useEffect(() => {
        let cancelled = false;

        const getUser = async () => {
            if (!initialUser) {
                setIsProfileLoading(true);
                setUser(null);
            }
            const findNeededUser = await getUsers([{ nick_name: id }]);

            if (cancelled) {
                return;
            }

            if (findNeededUser.status !== true || !findNeededUser.data?.[0]) {
                if (!initialUser) {
                    navigate('/404');
                }
                return;
            }

            setActiveTab(0);
            setUser(findNeededUser.data[0]);
            setIsProfileLoading(false);
        };
        getUser();

        return () => {
            cancelled = true;
        };
    }, [id, navigate]);

    const savedPostsIds = useMemo(() => {
        if (!user?._id) {
            return [];
        }

        const ids =
            user._id === profile?._id
                ? profile?.saved_posts
                : user?.saved_posts;

        return (ids || []).map((item: any) => String(item._id || item));
    }, [user?._id, user?.saved_posts, profile?._id, profile?.saved_posts]);

    // The Saved tab pages through the ids it was opened with: saving or
    // removing a post updates its button in place, and the list neither
    // reloads nor shifts its pages until the tab is opened again.
    const savedSnapshot = useRef<string[]>([]);

    const fetchProfilePosts = useCallback(
        async (page: number) => {
            if (page === 1) {
                savedSnapshot.current = savedPostsIds;
            }

            if (activeTab === 1 && savedSnapshot.current.length === 0) {
                return { items: [], pages: 0, total: 0 };
            }

            const query: any = {
                expand: 'author',
                page,
                limit: POSTS_PAGE_LIMIT,
            };

            if (activeTab === 0) {
                query.author = user?._id;
            } else {
                query._id = savedSnapshot.current;
            }

            const response = await getPosts(query);

            if (response?.status !== true) {
                return { items: [], pages: 0, total: 0 };
            }

            const { items, pagination } = unwrapPostsResponse(response);

            return {
                items,
                pages: pagination.pages || 0,
                total: pagination.total,
            };
        },
        [user?._id, activeTab, savedPostsIds],
    );

    const postsFeed = usePagedList({
        fetchPage: fetchProfilePosts,
        resetKey: JSON.stringify([
            user?._id,
            activeTab,
            activeTab === 1 ? profile?._id : null,
        ]),
        enabled: Boolean(user?._id),
        keepStale: false,
    });

    const isOwnProfile = Boolean(profile?._id && profile._id === user?._id);
    const canCreatePost = Boolean(
        profile?.permissions?.includes('create_post'),
    );

    const open_settings = () => {
        navigate('/settings');
    };

    const fetchUsers = async (query: any) => {
        setIsOpeningFollows(true);
        try {
            const response = await getUsers(query);
            return response.status === true ? response.data : [];
        } finally {
            setIsOpeningFollows(false);
        }
    };

    const startChat = async () => {
        if (isStartingChat) {
            return;
        }

        setIsStartingChat(true);
        try {
            await startConversationWithUser(user?._id, navigate, showToast);
        } finally {
            setIsStartingChat(false);
        }
    };

    const showFollowList = (title: string, subtitle: string, users: any[]) => {
        showModalWindow({
            title,
            subtitle,
            icon: <PeoplesIcon />,
            content: users.length ? (
                <Panel>
                    {users.map((authorData: any) => (
                        <UserRow
                            key={authorData._id}
                            className="profile_follow_row"
                            user={authorData}
                            viewerId={profile?._id}
                            trailing={
                                profile &&
                                profile._id === authorData._id ? null : (
                                    <FollowButton
                                        size="sm"
                                        setNewData={setFollowAnotherUser}
                                        authorId={authorData._id}
                                    />
                                )
                            }
                        />
                    ))}
                </Panel>
            ) : (
                <EmptyState size="sm" icon={PeoplesIcon} title="No one yet" />
            ),
        });
    };

    const openFollowList = async (
        title: string,
        subtitle: (count: number) => string,
        source: any[],
    ) => {
        const ids = (source || [])
            .map((item: any) => ({ _id: item }))
            .filter((item: any) => item._id);

        if (!ids.length) {
            showFollowList(title, 'Nobody here yet', []);
            return;
        }

        const result = await fetchUsers(ids);

        showFollowList(title, subtitle(result.length), result);
    };

    const open_follows = () =>
        openFollowList(
            'Following',
            (count) => `${count} ${count === 1 ? 'account' : 'accounts'}`,
            user?.follows,
        );

    const open_followers = () =>
        openFollowList(
            'Followers',
            (count) => `${count} ${count === 1 ? 'person' : 'people'}`,
            user?.followers,
        );

    return (
        <div className="profile">
            {user ? (
                <PageSeo
                    title={user.nick_name}
                    description={
                        user.description ||
                        `Profile ${user.nick_name} on Scribo.`
                    }
                    path={`/users/${user.nick_name}`}
                    image={user.avatar || undefined}
                    type="website"
                />
            ) : null}
            <div
                className={`profile_info app-transition${isProfileLoading ? ' profile_info_loading' : ''}`}
            >
                <div className="profile_info_main">
                    <div className="profile_info_avatar">
                        <FadeImage
                            src={imageSrc(user?.avatar, DefaultProfileAvatar)}
                            alt="img"
                        />
                    </div>

                    <div className="profile_info_bio">
                        <div className="profile_info_nick">
                            <h1 className="profile_info_nick_name">
                                {user?.nick_name}
                            </h1>
                            {user?.is_verified && (
                                <Tooltip text="Verified account">
                                    <Verified className="profile_info_nick_verified verified-icon" />
                                </Tooltip>
                            )}
                            {isProfileLoading || user ? (
                                <UserActivityStatus
                                    user={user}
                                    viewerId={profile?._id}
                                    variant="labeled"
                                />
                            ) : null}
                        </div>

                        {user && !isProfileLoading && <RoleBadge user={user} />}
                        {user && user.email && (
                            <div className="profile_info_email">
                                <AtIcon aria-hidden="true" />
                                <p>{user.email}</p>
                            </div>
                        )}
                        {isProfileLoading || user?.description ? (
                            <p className="profile_info_description">
                                {user?.description}
                            </p>
                        ) : null}

                        <div className="profile_info_date">
                            <Calendar />
                            <Tooltip
                                text={format_date_time(user?.created_date)}
                            >
                                <p>
                                    Signed up: {format_back(user?.created_date)}
                                </p>
                            </Tooltip>
                        </div>

                        <div className="profile_info_stats">
                            <button
                                type="button"
                                className="profile_info_stat app-transition"
                                onClick={() =>
                                    scrollTo('posts_column', 'start')
                                }
                            >
                                <span className="profile_info_stat_value">
                                    {postsFeed.total}
                                </span>
                                <span className="profile_info_stat_label">
                                    posts
                                </span>
                            </button>

                            <button
                                type="button"
                                className="profile_info_stat app-transition"
                                disabled={isOpeningFollows}
                                onClick={open_followers}
                            >
                                <span className="profile_info_stat_value">
                                    {user?.followers?.length ?? '0'}
                                </span>
                                <span className="profile_info_stat_label">
                                    followers
                                </span>
                            </button>

                            <button
                                type="button"
                                className="profile_info_stat app-transition"
                                disabled={isOpeningFollows}
                                onClick={open_follows}
                            >
                                <span className="profile_info_stat_value">
                                    {user?.follows?.length ?? '0'}
                                </span>
                                <span className="profile_info_stat_label">
                                    following
                                </span>
                            </button>
                        </div>
                    </div>

                    {profile && profile._id === user?._id ? (
                        <ActionButton
                            className="profile_info_action"
                            onClick={open_settings}
                        >
                            <SettingsIcon className="profile_info_action_icon" />
                            Settings
                        </ActionButton>
                    ) : (
                        <div className="profile_info_actions">
                            <FollowButton
                                setNewData={setFollowThisUser}
                                authorId={user?._id}
                                onOptimisticChange={(isFollowing: boolean) =>
                                    setUser((prev: any) =>
                                        prev && profile?._id
                                            ? {
                                                  ...prev,
                                                  followers: setIdPresent(
                                                      prev.followers,
                                                      profile._id,
                                                      isFollowing,
                                                  ),
                                              }
                                            : prev,
                                    )
                                }
                                className="profile_info_action"
                            />
                            {profile ? (
                                <ActionButton
                                    className="profile_info_action"
                                    isLoading={isStartingChat}
                                    onClick={startChat}
                                >
                                    <MessageIcon className="profile_info_action_icon" />
                                    Start a conversation
                                </ActionButton>
                            ) : null}
                        </div>
                    )}
                </div>
            </div>

            <div className="profile_feed">
                <Tabs
                    className="profile_tabs"
                    label="Profile"
                    items={[
                        {
                            key: 'posts',
                            title: 'Posts',
                            icon: <PostIcon />,
                        },
                        {
                            key: 'saved',
                            title: 'Saved',
                            icon: <BookmarkOutline />,
                        },
                    ]}
                    activeKey={activeTab === 1 ? 'saved' : 'posts'}
                    onChange={(key: string) =>
                        setActiveTab(key === 'saved' ? 1 : 0)
                    }
                />

                <div className="profile_posts">
                    <Posts
                        feed={postsFeed}
                        isLoading={isProfileLoading || postsFeed.loading}
                        showFilters={false}
                        empty={
                            activeTab === 1 ? (
                                <EmptyState
                                    fill
                                    icon={BookmarkOutline}
                                    title="No saved posts"
                                    hint={
                                        isOwnProfile
                                            ? 'Save a post with the bookmark button to find it here later.'
                                            : undefined
                                    }
                                />
                            ) : (
                                <EmptyState
                                    fill
                                    icon={PostIcon}
                                    title="No posts yet"
                                    hint={
                                        isOwnProfile
                                            ? canCreatePost
                                                ? 'Your posts will show up here.'
                                                : undefined
                                            : `${user?.nick_name || 'This user'} hasn't published anything yet.`
                                    }
                                    action={
                                        isOwnProfile && canCreatePost ? (
                                            <ActionButton
                                                className="profile_empty_action"
                                                onClick={() => openComposer()}
                                            >
                                                <PlusIcon />
                                                Create post
                                            </ActionButton>
                                        ) : null
                                    }
                                />
                            )
                        }
                    />
                </div>
            </div>
        </div>
    );
};

export default Profile;

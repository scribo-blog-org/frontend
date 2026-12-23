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
import {
    formatCount,
    format_date_time,
    format_month_year,
    pluralize,
} from '../../utils/format';
import { mediaUrl } from '../../utils/image';

import { scrollTo } from '../../utils/navigation';
import { decodeRouteParam } from '../../utils/routeParam';
import { usePagedList } from '../../hooks/usePagedList';

import Verified from '../../assets/svg/verified.svg';
import Calendar from '../../assets/svg/calendar-icon.svg';
import PostIcon from '../../assets/svg/post.svg';
import BookmarkOutline from '../../assets/svg/bookmark-outline.svg';
import EditIcon from '../../assets/svg/edit.svg';
import MessageIcon from '../../assets/svg/message.svg';
import { startConversationWithUser } from '../Messages/index';

import PlusIcon from '../../assets/svg/plus-icon.svg';

import Posts from '../../components/Posts/index';
import { useOpenPostComposer } from '../../components/PostComposerModal';
import EmptyState from '../../components/Ui/EmptyState';
import MediaViewer from '../../components/MediaViewer';
import FollowButton from '../../components/FollowButton';
import { setIdPresent } from '../../utils/ids';
import ActionButton from '../../components/Ui/ActionButton';
import Tabs from '../../components/Ui/Tabs';
import Tooltip from '../../components/Ui/Tooltip/index';
import RoleBadge from '../../components/RoleBadge/index';
import PageSeo from '../../components/Seo/index';
import UserActivityStatus from '../../components/UserActivityStatus/index';
import UserAvatar from '../../components/UserBadge/UserAvatar';

import FollowedBy from './FollowedBy';
import FollowList, { type FollowTab } from './FollowList';
import ProfileEmail from './ProfileEmail';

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
    // Apart from the feed's own total, which on the Saved tab counts saved posts.
    const [postsTotal, setPostsTotal] = useState<{
        userId: string;
        total: number;
    } | null>(null);
    const [isAvatarOpen, setIsAvatarOpen] = useState(false);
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

            if (activeTab === 0 && user?._id) {
                setPostsTotal({
                    userId: user._id,
                    total: pagination.total || 0,
                });
            }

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

    const openFollowList = (initialTab: FollowTab) =>
        showModalWindow({
            title: user?.nick_name,
            type: 'window',
            content: (
                <FollowList
                    user={user}
                    initialTab={initialTab}
                    viewerId={profile?._id}
                    setNewData={setFollowAnotherUser}
                />
            ),
        });

    const showPosts = () => {
        setActiveTab(0);
        scrollTo('posts_column', 'start');
    };

    const postsCount =
        postsTotal && postsTotal.userId === user?._id ? postsTotal.total : null;
    const followersCount = user?.followers?.length ?? 0;
    const isSavedVisible = isOwnProfile || Array.isArray(user?.saved_posts);
    const isEmailVisible = Boolean(
        user?.email && (isOwnProfile || user.is_email_public !== false),
    );
    const avatarSrc = mediaUrl(user?.avatar);
    const avatar = (
        <UserAvatar data={user} live className="profile_info_avatar" />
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
                    {avatarSrc ? (
                        <button
                            type="button"
                            className="profile_info_avatar_button"
                            aria-label="Open profile photo"
                            onClick={() => setIsAvatarOpen(true)}
                        >
                            {avatar}
                        </button>
                    ) : (
                        avatar
                    )}

                    <div className="profile_info_body">
                        <div className="profile_info_head">
                            <div className="profile_info_id">
                                <div className="profile_info_nick">
                                    <h1 className="profile_info_nick_name">
                                        {user?.nick_name}
                                    </h1>
                                    {user?.is_verified && (
                                        <Tooltip text="Verified account">
                                            <Verified className="profile_info_nick_verified verified-icon" />
                                        </Tooltip>
                                    )}
                                    {user && !isProfileLoading && (
                                        <RoleBadge user={user} />
                                    )}
                                </div>
                                <UserActivityStatus
                                    user={user}
                                    viewerId={profile?._id}
                                    variant="labeled"
                                />
                            </div>

                            <div className="profile_info_actions">
                                {isOwnProfile ? (
                                    <ActionButton onClick={open_settings}>
                                        <EditIcon />
                                        Edit profile
                                    </ActionButton>
                                ) : (
                                    <>
                                        <FollowButton
                                            variant="primary"
                                            setNewData={setFollowThisUser}
                                            authorId={user?._id}
                                            onOptimisticChange={(
                                                isFollowing: boolean,
                                            ) =>
                                                setUser((prev: any) =>
                                                    prev && profile?._id
                                                        ? {
                                                              ...prev,
                                                              followers:
                                                                  setIdPresent(
                                                                      prev.followers,
                                                                      profile._id,
                                                                      isFollowing,
                                                                  ),
                                                          }
                                                        : prev,
                                                )
                                            }
                                        />
                                        {profile ? (
                                            <ActionButton
                                                isLoading={isStartingChat}
                                                onClick={startChat}
                                            >
                                                <MessageIcon />
                                                Message
                                            </ActionButton>
                                        ) : null}
                                    </>
                                )}
                            </div>
                        </div>

                        {user?.description ? (
                            <p className="profile_info_description">
                                {user.description}
                            </p>
                        ) : null}

                        <div className="profile_info_details">
                            {isEmailVisible ? (
                                <ProfileEmail email={user?.email} />
                            ) : null}
                            {user?.created_date ? (
                                <div className="profile_info_detail">
                                    <Calendar aria-hidden="true" />
                                    <Tooltip
                                        text={format_date_time(
                                            user.created_date,
                                        )}
                                    >
                                        <p>
                                            Joined{' '}
                                            {format_month_year(
                                                user.created_date,
                                            )}
                                        </p>
                                    </Tooltip>
                                </div>
                            ) : null}
                        </div>

                        <div className="profile_info_stats">
                            <ActionButton
                                size="sm"
                                className="profile_info_stat"
                                onClick={showPosts}
                            >
                                <span className="profile_info_stat_value">
                                    {formatCount(postsCount ?? 0)}
                                </span>
                                <span>
                                    {pluralize(
                                        postsCount ?? 0,
                                        'post',
                                        'posts',
                                    )}
                                </span>
                            </ActionButton>

                            <ActionButton
                                size="sm"
                                className="profile_info_stat"
                                onClick={() => openFollowList('followers')}
                            >
                                <span className="profile_info_stat_value">
                                    {formatCount(followersCount)}
                                </span>
                                <span>
                                    {pluralize(
                                        followersCount,
                                        'follower',
                                        'followers',
                                    )}
                                </span>
                            </ActionButton>

                            <ActionButton
                                size="sm"
                                className="profile_info_stat"
                                onClick={() => openFollowList('following')}
                            >
                                <span className="profile_info_stat_value">
                                    {formatCount(user?.follows?.length ?? 0)}
                                </span>
                                <span>following</span>
                            </ActionButton>
                        </div>

                        <FollowedBy
                            user={user}
                            profile={profile}
                            onShowAll={() => openFollowList('followers')}
                        />
                    </div>
                </div>
            </div>

            {isAvatarOpen && avatarSrc ? (
                <MediaViewer
                    items={[{ type: 'image', src: avatarSrc }]}
                    onClose={() => setIsAvatarOpen(false)}
                />
            ) : null}

            <div className="profile_feed">
                <Tabs
                    className="profile_tabs"
                    label="Profile"
                    items={[
                        {
                            key: 'posts',
                            title: 'Posts',
                            icon: <PostIcon />,
                            content:
                                postsCount === null ? null : (
                                    <span className="profile_tab_count">
                                        {formatCount(postsCount)}
                                    </span>
                                ),
                        },
                        {
                            key: 'saved',
                            title: 'Saved',
                            icon: <BookmarkOutline />,
                            content: isSavedVisible ? (
                                <span className="profile_tab_count">
                                    {formatCount(savedPostsIds.length)}
                                </span>
                            ) : null,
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

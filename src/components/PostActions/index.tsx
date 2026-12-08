'use client';

import { useContext, useEffect, useRef, useState } from 'react';
import { Link } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';

import { likePost, savePost } from '../../api/posts.api';
import { hasId, setIdPresent, withId, withoutId } from '../../utils/ids';

import './PostActions.scss';

import BookMarkBorder from '../../assets/svg/bookmark-outline.svg';
import BookMarkFilled from '../../assets/svg/bookmark-filled.svg';
import ShareIcon from '../../assets/svg/share.svg';
import CommentIcon from '../../assets/svg/comment.svg';
import EyeIcon from '../../assets/svg/eye.svg';
import LikeIcon from '../../assets/svg/like-outline.svg';
import FilledLikeIcon from '../../assets/svg/like-filled.svg';

import Tooltip from '../Ui/Tooltip/index';
import Presence from '../Ui/Presence';
import SharePostModal from '../SharePostModal';
import { postDisplayTitle } from '../../utils/postText';

const PostActions = ({ className, article, setArticle }: any) => {
    const {
        profile,
        setProfile,
        showToast,
        showModalWindow,
        requestCloseModal,
    } = useContext(AppContext);
    const [isSaved, setIsSaved] = useState<any>(
        hasId(profile?.saved_posts, article?._id),
    );

    const [popped, setPopped] = useState({ like: false, save: false });

    const likeBusy = useRef(false);
    const likeWanted = useRef<any>(null);

    const savedBusy = useRef(false);
    const savedWanted = useRef<any>(null);

    useEffect(() => {
        if (savedWanted.current === null) {
            setIsSaved(hasId(profile?.saved_posts, article?._id));
        }
    }, [profile, article?._id]);

    const patchArticle = (updater: any) => {
        setArticle((prev: any) => {
            const current =
                prev && !Array.isArray(prev) && prev._id ? prev : article;
            if (!current?._id) {
                return prev;
            }
            return updater(current);
        });
    };

    const getCommentsCount = (comments: any) => {
        if (!Array.isArray(comments)) return 0;

        return comments.reduce((count: any, comment: any) => {
            if (!comment || typeof comment !== 'object') {
                return count;
            }
            return count + 1 + getCommentsCount(comment.replies);
        }, 0);
    };

    const commentsCount =
        typeof article.comments_count === 'number'
            ? article.comments_count
            : getCommentsCount(article.comments);
    const isLiked = hasId(article.likes, profile?._id);
    const likesCount = article.likes?.length ?? 0;
    const viewsCount = Number(article.views_count || article.views || 0);
    const firstCommentId = Array.isArray(article.comments)
        ? article.comments.find((comment: any) => comment?._id)?._id
        : '';

    const flushLike = async () => {
        if (likeBusy.current || !article?._id || !profile?._id) {
            return;
        }

        likeBusy.current = true;

        try {
            while (likeWanted.current !== null) {
                const wantLiked = likeWanted.current;
                likeWanted.current = null;

                const result = await likePost(
                    article._id,
                    wantLiked ? 'POST' : 'DELETE',
                );

                if (likeWanted.current !== null) {
                    continue;
                }

                if (result.status === true && result.data?.likes) {
                    patchArticle((current: any) => ({
                        ...current,
                        likes: result.data.likes,
                    }));
                } else if (result.statusCode === 409) {
                    patchArticle((current: any) => ({
                        ...current,
                        likes: setIdPresent(
                            current.likes,
                            profile._id,
                            wantLiked,
                        ),
                    }));
                } else {
                    patchArticle((current: any) => ({
                        ...current,
                        likes: setIdPresent(
                            current.likes,
                            profile._id,
                            !wantLiked,
                        ),
                    }));
                    showToast({
                        message: 'Could not like this. Please try again',
                        type: 'error',
                    });
                }
            }
        } finally {
            likeBusy.current = false;
            if (likeWanted.current !== null) {
                flushLike();
            }
        }
    };

    const doLike = () => {
        if (!profile) {
            showToast({
                message: 'Log in to like this!',
                type: 'warning',
            });
            return;
        }

        if (!article?._id) {
            return;
        }

        const currentlyWantedLiked =
            likeWanted.current !== null
                ? likeWanted.current
                : hasId(article.likes, profile._id);

        const nextLiked = !currentlyWantedLiked;

        likeWanted.current = nextLiked;
        setPopped((prev) => ({ ...prev, like: true }));

        patchArticle((current: any) => ({
            ...current,
            likes: setIdPresent(current.likes, profile._id, nextLiked),
        }));

        flushLike();
    };

    const flushSave = async () => {
        if (savedBusy.current || !article?._id || !profile?._id) {
            return;
        }

        savedBusy.current = true;

        try {
            while (savedWanted.current !== null) {
                const wantSaved = savedWanted.current;
                savedWanted.current = null;

                const result = await savePost(
                    article._id,
                    wantSaved ? 'POST' : 'DELETE',
                );

                if (savedWanted.current !== null) {
                    continue;
                }

                if (result.status === true) {
                    setProfile((prev: any) => ({
                        ...prev,
                        saved_posts: wantSaved
                            ? withId(prev.saved_posts, article._id)
                            : withoutId(prev.saved_posts, article._id),
                    }));
                    showToast({
                        message: wantSaved ? 'Saved!' : 'Removed from saved!',
                        type: 'success',
                    });
                } else if (result.statusCode === 409) {
                    setProfile((prev: any) => ({
                        ...prev,
                        saved_posts: wantSaved
                            ? withId(prev.saved_posts, article._id)
                            : withoutId(prev.saved_posts, article._id),
                    }));
                } else {
                    setIsSaved(!wantSaved);
                    if (result.statusCode === 401) {
                        showToast({
                            message: 'Log in to save this post!',
                            type: 'warning',
                        });
                    } else {
                        showToast({
                            message:
                                'Could not save the post. Please try again',
                            type: 'error',
                        });
                    }
                }
            }
        } finally {
            savedBusy.current = false;
            if (savedWanted.current !== null) {
                flushSave();
            }
        }
    };

    const openShareModal = () => {
        if (!article?._id) {
            return;
        }

        showModalWindow({
            title: 'Share',
            subtitle: postDisplayTitle(article),
            icon: <ShareIcon />,
            size: 'small',
            content: (
                <SharePostModal
                    postId={article._id}
                    postTitle={postDisplayTitle(article)}
                    showToast={showToast}
                    requestCloseModal={requestCloseModal}
                />
            ),
        });
    };

    const doSave = () => {
        if (!profile) {
            showToast({
                message: 'Log in to save this post!',
                type: 'warning',
            });
            return;
        }

        if (!article?._id) {
            return;
        }

        const currentlyWantedSaved =
            savedWanted.current !== null ? savedWanted.current : isSaved;

        const nextSaved = !currentlyWantedSaved;

        savedWanted.current = nextSaved;
        setPopped((prev) => ({ ...prev, save: true }));
        setIsSaved(nextSaved);

        flushSave();
    };

    const likeLabel = isLiked ? 'Unlike' : 'Like';
    const saveLabel = isSaved ? 'Remove from saved' : 'Save';
    const viewsLabel = `${viewsCount} ${viewsCount === 1 ? 'view' : 'views'}`;

    return (
        <div className={`post_actions ${className ?? ''}`}>
            <div className="post_actions_left_side">
                <Tooltip text={likeLabel} clickable={true}>
                    <button
                        type="button"
                        className="post_actions_button app-transition"
                        onClick={doLike}
                        aria-label={likeLabel}
                        aria-pressed={isLiked}
                    >
                        <span
                            key={isLiked ? 'on' : 'off'}
                            className={
                                popped.like ? 'post_actions_pop' : undefined
                            }
                        >
                            {isLiked ? <FilledLikeIcon /> : <LikeIcon />}
                        </span>
                        <p
                            key={likesCount}
                            className={
                                popped.like
                                    ? 'post_actions_count_pop'
                                    : undefined
                            }
                        >
                            {likesCount > 0 ? likesCount : ''}
                        </p>
                    </button>
                </Tooltip>
                <Tooltip
                    text="Comments"
                    className="post_actions_comment"
                    clickable={true}
                >
                    <Link
                        className="post_actions_button post_actions_comment app-transition"
                        href={`/posts/${article._id}${firstCommentId ? `?comment=${firstCommentId}` : ''}`}
                        aria-label={
                            commentsCount > 0
                                ? `Comments (${commentsCount})`
                                : 'Comments'
                        }
                    >
                        <CommentIcon />
                        <Presence
                            as="p"
                            value={commentsCount}
                            animateEnter={false}
                        >
                            {(count) => count}
                        </Presence>
                    </Link>
                </Tooltip>
                <Tooltip text={saveLabel} clickable={true}>
                    <button
                        type="button"
                        className="post_actions_button app-transition"
                        onClick={doSave}
                        aria-label={saveLabel}
                        aria-pressed={!!isSaved}
                    >
                        <span
                            key={isSaved ? 'on' : 'off'}
                            className={
                                popped.save ? 'post_actions_pop' : undefined
                            }
                        >
                            {isSaved ? <BookMarkFilled /> : <BookMarkBorder />}
                        </span>
                    </button>
                </Tooltip>
                <Tooltip text="Views">
                    <span
                        className="post_actions_button post_actions_views"
                        role="img"
                        aria-label={viewsLabel}
                    >
                        <EyeIcon aria-hidden="true" />
                        <p aria-hidden="true">{viewsCount}</p>
                    </span>
                </Tooltip>
                <Tooltip text="Share" clickable={true}>
                    <button
                        type="button"
                        className="post_actions_button app-transition"
                        onClick={openShareModal}
                        aria-label="Share"
                    >
                        <ShareIcon />
                    </button>
                </Tooltip>
            </div>
        </div>
    );
};

export default PostActions;

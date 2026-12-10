'use client';

import { useEffect, useRef, useState, useContext } from 'react';
import { AppContext } from '@/providers/AppProviders';
import { Link, useNavigate } from '@/navigation';

import './PostComments.scss';

import { commentPost, getComments } from '../../api/posts.api';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import {
    deleteComment,
    editComment,
    likeComment,
} from '../../api/comments.api';
import { hasId, sameId, setIdPresent } from '../../utils/ids';

import { format_date_time } from '../../utils/format';
import { scrollTo } from '../../utils/navigation';

import ReplyIcon from '../../assets/svg/reply.svg';
import DeleteIcon from '../../assets/svg/delete.svg';
import EditIcon from '../../assets/svg/edit.svg';
import LikeFilledIcon from '../../assets/svg/like-filled.svg';
import LikeOutlineIcon from '../../assets/svg/like-outline.svg';
import ThreeDotsIcon from '../../assets/svg/three-dots.svg';
import Verified from '../../assets/svg/verified.svg';
import RedirectIcon from '../../assets/svg/redirect.svg';
import CommentIcon from '../../assets/svg/comment.svg';
import InfoIcon from '../../assets/svg/info.svg';

import CurrentUserBadge from '../CurrentUserBadge/index';
import UserAvatar from '../UserBadge/UserAvatar';
import UserHoverCard from '../UserHoverCard';
import RichInputField from '../RichInputField';
import PrimaryButton from '../Ui/PrimaryButton/index';
import CancelButton from '../../components/Ui/CancelButton/index';
import Tooltip from '../Ui/Tooltip/index';
import Popup from '../Ui/Popup/index';
import RichText from '../RichText';
import { Banner } from '../Ui';

// Compact age for the comment header: "now", "5m", "3h", "2d", "Dec 4".
const shortAgo = (value: any) => {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);

    if (Number.isNaN(minutes)) {
        return '';
    }
    if (minutes < 1) {
        return 'now';
    }
    if (minutes < 60) {
        return `${minutes}m`;
    }
    if (minutes < 60 * 24) {
        return `${Math.floor(minutes / 60)}h`;
    }
    if (minutes < 60 * 24 * 7) {
        return `${Math.floor(minutes / (60 * 24))}d`;
    }

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(date.getFullYear() === new Date().getFullYear()
            ? {}
            : { year: 'numeric' }),
    });
};

const CommentForm = ({
    value,
    onChange,
    onSubmit,
    onCancel,
    showModalWindow,
    navigate,
    profile,
    title,
    placeholder = 'Write a comment...',
    isLoading = false,
    compact = false,
    autoFocus = false,
}: any) => {
    const { requestCloseModal } = useContext(AppContext);

    const handleInputMouseDown = (e: any) => {
        if (!profile) {
            e.preventDefault();
            showModalWindow({
                title: 'Log in to leave a comment',
                subtitle: 'Join the conversation',
                icon: <CommentIcon />,
                size: 'small',
                content: (
                    <Banner icon={<InfoIcon />}>
                        Comments, likes and replies are available to signed-in
                        readers.
                    </Banner>
                ),
                footer: (
                    <>
                        <span>It only takes a moment</span>
                        <div className="modal_window_body_footer_actions">
                            <CancelButton
                                size="sm"
                                onClick={() => requestCloseModal()}
                            >
                                Not now
                            </CancelButton>
                            <PrimaryButton
                                size="sm"
                                onClick={() => {
                                    navigate('/auth/login');
                                }}
                            >
                                <RedirectIcon />
                                Log in
                            </PrimaryButton>
                        </div>
                    </>
                ),
            });
        }
    };

    const handleKeyDown = (event: any) => {
        if (
            event.key !== 'Enter' ||
            event.shiftKey ||
            !value.trim() ||
            isLoading
        ) {
            return;
        }

        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
    };

    return (
        <form
            className={`comment_form${compact ? ' comment_form_compact' : ''}`}
            onSubmit={onSubmit}
        >
            {title}

            <div className="comment_form_content">
                {compact ? null : (
                    <CurrentUserBadge asLink={false} avatarOnly size={36} />
                )}

                <RichInputField
                    preset="social"
                    multilineRows={compact ? 2 : 3}
                    autoFocus={autoFocus}
                    length={FIELD_LIMITS.comment.max}
                    value={value}
                    onMouseDown={handleInputMouseDown}
                    placeholder={placeholder}
                    disabled={isLoading}
                    onChange={(e: any) => onChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                />

                <div className="comment_form_actions">
                    {onCancel && (
                        <CancelButton
                            type="button"
                            size="sm"
                            disabled={isLoading}
                            onClick={onCancel}
                        >
                            Cancel
                        </CancelButton>
                    )}

                    <PrimaryButton
                        type="submit"
                        size="sm"
                        disabled={!value.trim()}
                        isLoading={isLoading}
                    >
                        Send
                    </PrimaryButton>
                </div>
            </div>
        </form>
    );
};

const mapCommentTree = (comments: any, commentId: any, updater: any) =>
    (comments || []).map((item: any) => {
        if (sameId(item._id, commentId)) {
            return updater(item);
        }
        if (item.replies?.length) {
            return {
                ...item,
                replies: mapCommentTree(item.replies, commentId, updater),
            };
        }
        return item;
    });

const removeFromTree = (comments: any, commentId: any): any =>
    (comments || [])
        .filter((item: any) => !sameId(item._id, commentId))
        .map((item: any) =>
            item.replies?.length
                ? { ...item, replies: removeFromTree(item.replies, commentId) }
                : item,
        );

const Comment = ({
    comment,
    level = 0,
    replyCommentText,
    setReplyCommentText,
    profile,
    fetchComments,
    patchComment,
    removeComment,
    showToast,
    postId,
}: any) => {
    const [isLeaving, setIsLeaving] = useState<any>(false);
    const [showForm, setShowForm] = useState<any>(false);
    const [editMode, setEditMode] = useState<any>(false);
    const [isLoading, setIsLoading] = useState<any>(false);
    const [replyText, setReplyText] = useState<any>('');
    const [editText, setEditText] = useState<any>(comment.comment_text);
    const { showModalWindow } = useContext(AppContext);
    const navigate = useNavigate();
    const likeBusy = useRef(false);
    const likeWanted = useRef<any>(null);

    const doReply = async (e: any) => {
        e.preventDefault();
        if (isLoading) return;
        setIsLoading(true);

        try {
            const data = {
                commentText: replyText,
                parentCommentId: comment._id,
            };

            const result = await commentPost(postId, data);

            if (result.status) {
                await fetchComments({
                    onSuccessFetch: () => {
                        setReplyText('');
                        setShowForm(false);
                        showToast({
                            type: 'success',
                            message: 'Reply published',
                        });
                    },
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const doEditComment = async (e: any) => {
        e.preventDefault();
        if (isLoading) return;
        setIsLoading(true);

        try {
            const result = await editComment(comment._id, editText);

            if (result.status) {
                setEditMode(false);
                await fetchComments({
                    onSuccessFetch: () => {
                        setReplyText('');
                        setShowForm(false);
                        showToast({
                            type: 'success',
                            message: 'Changes saved',
                        });
                    },
                });
            } else {
                showToast({
                    type: 'error',
                    message: result.message,
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const flushLike = async () => {
        if (likeBusy.current || !comment?._id || !profile?._id) {
            return;
        }

        likeBusy.current = true;

        try {
            while (likeWanted.current !== null) {
                const wantLiked = likeWanted.current;
                likeWanted.current = null;
                const result = await likeComment(
                    comment._id,
                    wantLiked ? 'POST' : 'DELETE',
                );

                if (likeWanted.current !== null) {
                    continue;
                }

                if (result.status === true && result.data?.likes) {
                    patchComment(comment._id, (item: any) => ({
                        ...item,
                        likes: result.data.likes,
                    }));
                } else if (result.statusCode === 409) {
                    patchComment(comment._id, (item: any) => ({
                        ...item,
                        likes: setIdPresent(item.likes, profile._id, wantLiked),
                    }));
                } else {
                    patchComment(comment._id, (item: any) => ({
                        ...item,
                        likes: setIdPresent(
                            item.likes,
                            profile._id,
                            !wantLiked,
                        ),
                    }));
                    if (result.message) {
                        showToast({
                            type: 'error',
                            message: result.message,
                        });
                    }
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
                type: 'error',
                message: 'Log in to like this',
            });
            return;
        }

        const nextLiked = !hasId(comment.likes, profile._id);
        likeWanted.current = nextLiked;
        patchComment(comment._id, (item: any) => ({
            ...item,
            likes: setIdPresent(item.likes, profile._id, nextLiked),
        }));
        flushLike();
    };

    const actionsBody: any[] = [];

    if (profile && profile._id.toString() === comment.author?._id?.toString()) {
        actionsBody.push([
            {
                title: 'Edit',
                onClick: () => {
                    setEditMode(true);
                },
                icon: <EditIcon />,
            },
        ]);
    }

    if (
        (profile &&
            profile._id.toString() === comment.author?._id?.toString()) ||
        (profile && profile.permissions.includes('delete_any_comment'))
    ) {
        actionsBody.push([
            {
                title: 'Delete',
                onClick: () => {
                    setIsLeaving(true);
                    const leaveDelay = window.matchMedia(
                        '(prefers-reduced-motion: reduce)',
                    ).matches
                        ? 0
                        : 220;
                    const request = deleteComment(comment._id).catch(
                        () => null,
                    );
                    setTimeout(() => {
                        const restore = removeComment(comment._id);
                        request.then((result: any) => {
                            if (result?.status === true) {
                                showToast({
                                    type: 'success',
                                    message: 'Comment deleted',
                                });
                            } else {
                                restore();
                                showToast({
                                    type: 'error',
                                    message:
                                        result?.message ||
                                        'Could not delete the comment',
                                });
                            }
                        });
                    }, leaveDelay);
                },
                icon: <DeleteIcon />,
                type: 'danger',
            },
        ]);
    }

    const author = comment.author;
    const liked = hasId(comment.likes, profile?._id);
    const likesCount = comment.likes?.length || 0;
    const authorHref = author?.nick_name ? `/users/${author.nick_name}` : null;

    const openReply = () => setShowForm(true);

    return (
        <div
            className={`comment${level > 0 ? ' comment_reply' : ''}${isLeaving ? ' comment_leaving' : ''}`}
        >
            {authorHref ? (
                <UserHoverCard user={author}>
                    <Link
                        href={authorHref}
                        className="comment_avatar_link"
                        aria-label={author.nick_name}
                    >
                        <UserAvatar
                            data={author}
                            className="comment_avatar"
                            live
                        />
                    </Link>
                </UserHoverCard>
            ) : (
                <UserAvatar data={author} className="comment_avatar" live />
            )}

            <div className="comment_main">
                {editMode ? (
                    <CommentForm
                        value={editText}
                        onChange={setEditText}
                        showModalWindow={showModalWindow}
                        navigate={navigate}
                        profile={profile}
                        onSubmit={doEditComment}
                        isLoading={isLoading}
                        onCancel={() => setEditMode(false)}
                        compact
                    />
                ) : (
                    <>
                        <div className="comment_head">
                            {authorHref ? (
                                <UserHoverCard user={author}>
                                    <Link
                                        href={authorHref}
                                        className="comment_name app-transition"
                                    >
                                        {author.nick_name}
                                    </Link>
                                </UserHoverCard>
                            ) : (
                                <span className="comment_name">
                                    Deleted user
                                </span>
                            )}
                            {author?.is_verified ? (
                                <Tooltip text="Verified user" position="bottom">
                                    <Verified className="comment_verified verified-icon" />
                                </Tooltip>
                            ) : null}
                            <Tooltip
                                text={format_date_time(comment.created_date)}
                            >
                                <time
                                    className="comment_time"
                                    dateTime={comment.created_date}
                                >
                                    {shortAgo(comment.created_date)}
                                </time>
                            </Tooltip>
                        </div>
                        <RichText
                            className="comment_text"
                            id={`comment_${comment._id}`}
                            text={comment.comment_text}
                        />
                        <div className="comment_actions">
                            <button
                                type="button"
                                className={`comment_action comment_action_like app-transition${liked ? ' comment_action_liked' : ''}`}
                                aria-pressed={liked}
                                aria-label={liked ? 'Unlike' : 'Like'}
                                onClick={doLike}
                            >
                                {liked ? (
                                    <LikeFilledIcon className="comment_like_icon" />
                                ) : (
                                    <LikeOutlineIcon className="comment_like_icon" />
                                )}
                                {likesCount > 0 ? (
                                    <span
                                        key={likesCount}
                                        className="comment_action_count"
                                    >
                                        {likesCount}
                                    </span>
                                ) : null}
                            </button>
                            <button
                                type="button"
                                className="comment_action app-transition"
                                onClick={openReply}
                            >
                                <ReplyIcon />
                                <span>Reply</span>
                            </button>
                            {actionsBody.length > 0 ? (
                                <Popup body={actionsBody}>
                                    <span
                                        className="comment_action comment_action_more app-transition"
                                        role="button"
                                        aria-label="More actions"
                                    >
                                        <ThreeDotsIcon />
                                    </span>
                                </Popup>
                            ) : null}
                        </div>
                    </>
                )}

                {showForm ? (
                    <CommentForm
                        value={replyText}
                        onChange={setReplyText}
                        onSubmit={doReply}
                        onCancel={() => {
                            setShowForm(false);
                            setReplyText('');
                        }}
                        isLoading={isLoading}
                        showModalWindow={showModalWindow}
                        navigate={navigate}
                        profile={profile}
                        placeholder={`Reply to ${author?.nick_name || 'comment'}...`}
                        compact
                        autoFocus
                    />
                ) : null}

                {comment.replies?.length > 0 && (
                    <div className="comment_replies">
                        {comment.replies.map((reply: any) => (
                            <Comment
                                key={reply._id}
                                comment={reply}
                                level={level + 1}
                                replyCommentText={replyCommentText}
                                setReplyCommentText={setReplyCommentText}
                                fetchComments={fetchComments}
                                patchComment={patchComment}
                                removeComment={removeComment}
                                showToast={showToast}
                                profile={profile}
                                postId={postId}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

const countCommentTree = (nodes: any) => {
    if (!Array.isArray(nodes)) {
        return 0;
    }
    return nodes.reduce(
        (total: any, comment: any) =>
            total + 1 + countCommentTree(comment.replies),
        0,
    );
};

const PostComments = ({ postId, navigateTo, onCommentsChange }: any) => {
    const [comments, setComments] = useState<any[]>([]);
    const [commentText, setCommentText] = useState<any>('');
    const [isLoading, setIsLoading] = useState<any>(false);
    const { profile, showModalWindow, showToast } = useContext(AppContext);
    const navigate = useNavigate();
    const onCommentsChangeRef = useRef(onCommentsChange);
    onCommentsChangeRef.current = onCommentsChange;

    const fetchComments = async ({ onSuccessFetch }: any) => {
        const result = await getComments(postId);
        if (result.status === true) {
            onSuccessFetch && onSuccessFetch(result.data);

            setComments(result.data);
            onCommentsChangeRef.current?.(
                result.data,
                countCommentTree(result.data),
            );
        }
    };

    const patchComment = (commentId: any, updater: any) => {
        setComments((prev: any) => mapCommentTree(prev, commentId, updater));
    };

    const commentsRef = useRef<any[]>(comments);
    commentsRef.current = comments;

    const applyComments = (next: any) => {
        setComments(next);
        onCommentsChangeRef.current?.(next, countCommentTree(next));
    };

    const removeComment = (commentId: any) => {
        const snapshot = commentsRef.current;
        applyComments(removeFromTree(snapshot, commentId));
        return () => applyComments(snapshot);
    };

    const doComment = async (e: any) => {
        e.preventDefault();
        if (isLoading) return;
        setIsLoading(true);

        try {
            const data = {
                commentText: commentText,
            };

            const result = await commentPost(postId, data);

            if (result.status === true) {
                await fetchComments({
                    onSuccessFetch: () => {
                        setCommentText('');
                        showToast({
                            type: 'success',
                            message: 'Comment published',
                        });
                    },
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (postId) {
            getComments(postId).then((result: any) => {
                if (result.status === true) {
                    setComments(result.data);
                    onCommentsChangeRef.current?.(
                        result.data,
                        countCommentTree(result.data),
                    );
                }
            });
        }
    }, [postId]);

    // Scroll to the linked comment once it has loaded, not again on every
    // later change to the list (a like, an edit).
    const scrolledToRef = useRef<any>(null);
    useEffect(() => {
        if (
            comments.length > 0 &&
            navigateTo &&
            scrolledToRef.current !== navigateTo
        ) {
            const element = document.getElementById(`comment_${navigateTo}`);
            if (element) {
                scrolledToRef.current = navigateTo;
                scrollTo(`comment_${navigateTo}`);
                element.classList.add('comment_highlight');
                setTimeout(() => {
                    element.classList.remove('comment_highlight');
                }, 2000);
            }
        }
    }, [comments, navigateTo]);

    return (
        <div className="post_comments">
            {profile ? (
                <CommentForm
                    value={commentText}
                    onChange={setCommentText}
                    onSubmit={doComment}
                    isLoading={isLoading}
                    showModalWindow={showModalWindow}
                    navigate={navigate}
                    profile={profile}
                />
            ) : (
                <div className="comment_guest">
                    <p className="comment_guest_text">
                        Log in to join the discussion
                    </p>
                    <PrimaryButton
                        type="button"
                        size="sm"
                        onClick={() => navigate('/auth/login')}
                    >
                        Log in
                    </PrimaryButton>
                </div>
            )}
            <div className="post_comments_list">
                {comments?.map((comment: any) => (
                    <Comment
                        key={comment._id}
                        comment={comment}
                        fetchComments={fetchComments}
                        patchComment={patchComment}
                        removeComment={removeComment}
                        showToast={showToast}
                        profile={profile}
                        postId={postId}
                    />
                ))}
            </div>
        </div>
    );
};

export default PostComments;

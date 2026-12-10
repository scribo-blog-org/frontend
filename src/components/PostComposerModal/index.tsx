'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';

import { useNavigate } from '@/navigation';
import { AppContext } from '@/providers/AppProviders';

import PostComposer, { type ComposerCloseGuard } from '../PostComposer';
import { useSubmitPost } from '../PostComposer/useSubmitPost';
import Loading from '../Ui/Loading';
import { getPostById } from '../../api/posts.api';
import { normalizePostMedia } from '../../utils/postMedia';

import './PostComposerModal.scss';

export const canEditPost = (profile: any, post: any) => {
    if (!profile || !post) {
        return false;
    }
    const authorId = post.author?._id ?? post.author;
    return (
        Boolean(profile.permissions?.includes('edit_any_post')) ||
        String(profile._id) === String(authorId)
    );
};

const PostComposerDialog = ({
    postId,
    guardRef,
}: {
    postId?: string;
    guardRef: ComposerCloseGuard;
}) => {
    const { profile, showToast, requestCloseModal } = useContext(AppContext);
    const { submitting, submit } = useSubmitPost(postId);
    const [post, setPost] = useState<any>(null);
    // requestCloseModal is recreated on every provider render; keep effects
    // from re-running (and refetching) because of it.
    const closeRef = useRef(requestCloseModal);

    useEffect(() => {
        closeRef.current = requestCloseModal;
    }, [requestCloseModal]);

    useEffect(() => {
        if (!postId) {
            return;
        }

        let cancelled = false;

        getPostById(postId).then((result: any) => {
            if (cancelled) {
                return;
            }
            if (result?.status === true && result.data?._id) {
                setPost(result.data);
                return;
            }
            showToast({ message: 'Could not load the post.', type: 'error' });
            closeRef.current();
        });

        return () => {
            cancelled = true;
        };
    }, [postId, showToast]);

    const allowed = !post || !profile || canEditPost(profile, post);

    useEffect(() => {
        if (!allowed) {
            showToast({
                message: "You can't edit this post.",
                type: 'error',
            });
            closeRef.current();
        }
    }, [allowed, showToast]);

    const handleSubmit = async (value: any) => {
        const saved = await submit(value);
        if (saved) {
            requestCloseModal();
        }
    };

    if ((postId && !post) || !allowed) {
        return (
            <div className="post_composer_modal_loading">
                <Loading size={32} />
            </div>
        );
    }

    return (
        <PostComposer
            key={post?._id || 'new'}
            mode={postId ? 'edit' : 'create'}
            variant="modal"
            closeGuardRef={guardRef}
            initialHtml={post?.content_text ?? ''}
            initialMedia={post ? normalizePostMedia(post) : []}
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={requestCloseModal}
        />
    );
};

/**
 * Opens the post composer. Contract shared by the sidebar, the feed prompt,
 * the mobile bar and the command palette: `openComposer()` creates a post,
 * `openComposer({ postId })` edits one. The composer opens in the global
 * modal; open lists learn about the saved post through `usePostSaved`.
 */
export function useOpenPostComposer() {
    const { profile, showModalWindow } = useContext(AppContext);
    const navigate = useNavigate();
    const guardRef = useRef<(() => boolean) | null>(null);

    return useCallback(
        (options: { postId?: string } = {}) => {
            if (!profile) {
                navigate('/auth/login');
                return;
            }

            if (
                !options.postId &&
                !profile.permissions?.includes('create_post')
            ) {
                return;
            }

            guardRef.current = null;

            showModalWindow({
                title: options.postId ? 'Edit post' : 'New post',
                size: 'medium',
                className: 'post_composer_modal',
                content: (
                    <PostComposerDialog
                        postId={options.postId}
                        guardRef={guardRef}
                    />
                ),
                beforeClose: () => guardRef.current?.() ?? true,
            });
        },
        [profile, navigate, showModalWindow],
    );
}

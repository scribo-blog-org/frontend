'use client';

import { useCallback, useContext, useRef, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';

import { createPost, editPost, getPostById } from '../../api/posts.api';
import { postErrorMessage } from '../../utils/postErrors';
import { emitPostSaved } from './postEvents';

export type ComposerSubmitValue = {
    formData: FormData;
    onProgress: (percent: number) => void;
    signal: AbortSignal;
};

/**
 * Publishes or saves a post from the composer. On success it reloads the
 * post with its author (the API returns the bare document), tells open
 * lists about it and resolves with it; on failure it shows the error and
 * resolves with null.
 */
export function useSubmitPost(postId?: string) {
    const { profile, showToast } = useContext(AppContext);
    const [submitting, setSubmitting] = useState(false);
    const busy = useRef(false);

    const submit = useCallback(
        async ({ formData, onProgress, signal }: ComposerSubmitValue) => {
            if (busy.current) {
                return null;
            }

            busy.current = true;
            setSubmitting(true);

            try {
                const result = postId
                    ? await editPost(postId, formData, { onProgress, signal })
                    : await createPost(formData, { onProgress, signal });

                if (result?.status !== true) {
                    if (!result?.aborted) {
                        showToast({
                            message: postErrorMessage(
                                result,
                                postId
                                    ? 'Could not update the post!'
                                    : 'Could not create the post!',
                            ),
                            type: 'error',
                        });
                    }
                    return null;
                }

                const saved = result.data || {};
                const fresh = saved._id
                    ? await getPostById(saved._id, { expand: 'author' })
                    : null;
                const post =
                    fresh?.status === true && fresh.data?._id
                        ? fresh.data
                        : {
                              ...saved,
                              author:
                                  saved.author &&
                                  typeof saved.author === 'object'
                                      ? saved.author
                                      : profile,
                          };

                emitPostSaved({ mode: postId ? 'edit' : 'create', post });
                showToast({
                    message: postId ? 'Post updated!' : 'Published!',
                    type: 'success',
                });

                return post;
            } finally {
                busy.current = false;
                setSubmitting(false);
            }
        },
        [postId, profile, showToast],
    );

    return { submitting, submit };
}

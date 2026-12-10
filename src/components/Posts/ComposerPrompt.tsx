'use client';

import { useContext, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';

import PostComposer from '../PostComposer';
import {
    useSubmitPost,
    type ComposerSubmitValue,
} from '../PostComposer/useSubmitPost';

import './Posts.scss';

/** "What's new?" at the top of the feed: the composer itself, folded. */
const ComposerPrompt = () => {
    const { profile } = useContext(AppContext);
    const { submitting, submit } = useSubmitPost();
    // A new key gives an empty composer after publishing.
    const [draft, setDraft] = useState(0);

    if (!profile?.permissions?.includes('create_post')) {
        return null;
    }

    const reset = () => setDraft((current) => current + 1);

    const publish = async (value: ComposerSubmitValue) => {
        if (await submit(value)) {
            reset();
        }
    };

    return (
        <div className="posts_prompt">
            <div className="posts_prompt_inner">
                <PostComposer
                    key={draft}
                    mode="create"
                    variant="inline"
                    submitting={submitting}
                    onSubmit={publish}
                    onCancel={reset}
                />
            </div>
        </div>
    );
};

export default ComposerPrompt;

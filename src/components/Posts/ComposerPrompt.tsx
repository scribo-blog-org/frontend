'use client';

import { useContext } from 'react';

import { AppContext } from '@/providers/AppProviders';

import { useOpenPostComposer } from '../PostComposerModal';
import PrimaryButton from '../Ui/PrimaryButton';
import UserAvatar from '../UserBadge/UserAvatar';

import './Posts.scss';

/** "What's new?" row at the top of the feed; opens the composer modal. */
const ComposerPrompt = () => {
    const { profile } = useContext(AppContext);
    const openComposer = useOpenPostComposer();

    if (!profile?.permissions?.includes('create_post')) {
        return null;
    }

    return (
        <div className="posts_prompt">
            <div className="posts_prompt_inner">
                <div className="posts_prompt_row">
                    <button
                        type="button"
                        className="posts_prompt_field app-transition"
                        onClick={() => openComposer()}
                    >
                        <UserAvatar
                            data={profile}
                            className="posts_prompt_avatar"
                        />
                        <span className="posts_prompt_placeholder">
                            What&apos;s new?
                        </span>
                    </button>
                    <PrimaryButton
                        size="sm"
                        className="posts_prompt_button"
                        onClick={() => openComposer()}
                    >
                        Post
                    </PrimaryButton>
                </div>
            </div>
        </div>
    );
};

export default ComposerPrompt;

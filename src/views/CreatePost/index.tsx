'use client';

import { useNavigate } from '@/navigation';
import { useContext, useEffect, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';

import PostComposer from '../../components/PostComposer';
import {
    type ComposerSubmitValue,
    useSubmitPost,
} from '../../components/PostComposer/useSubmitPost';

const CreatePost = () => {
    const navigate = useNavigate();
    const { profile, profileLoading } = useContext(AppContext);
    const [initialized, setInitialized] = useState<any>(false);
    const { submitting, submit } = useSubmitPost();

    useEffect(() => {
        if (initialized) {
            if (
                !profileLoading &&
                (!profile || !profile.permissions.includes('create_post'))
            ) {
                navigate('/');
            }
        } else {
            setInitialized(true);
        }
    }, [profileLoading, initialized, profile, navigate]);

    const handleSubmit = async (value: ComposerSubmitValue) => {
        if (await submit(value)) {
            navigate('/');
        }
    };

    return (
        <PostComposer
            mode="create"
            variant="page"
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={() => navigate('/')}
        />
    );
};

export default CreatePost;

'use client';

import { useNavigate, useParams } from '@/navigation';
import { useContext, useEffect, useState } from 'react';
import { AppContext } from '@/providers/AppProviders';

import PostComposer from '../../components/PostComposer';
import {
    type ComposerSubmitValue,
    useSubmitPost,
} from '../../components/PostComposer/useSubmitPost';
import { canEditPost } from '../../components/PostComposerModal';
import Loading from '../../components/Ui/Loading';
import { getPostById } from '../../api/posts.api';
import { normalizePostMedia } from '../../utils/postMedia';

const EditPost = () => {
    const navigate = useNavigate();
    const { profile, profileLoading } = useContext(AppContext);
    const { id } = useParams();

    const [post, setPost] = useState<any>(null);
    const { submitting, submit } = useSubmitPost(id);

    useEffect(() => {
        const loadPost = async () => {
            if (!id) return;

            const result = await getPostById(id);
            if (result?.status === true && result?.data) {
                setPost(result.data);
            }
        };

        loadPost();
    }, [id]);

    useEffect(() => {
        if (profileLoading || !profile || !post?.author) {
            return;
        }

        if (!canEditPost(profile, post)) {
            navigate('/');
        }
    }, [profileLoading, profile, post, navigate]);

    const handleSubmit = async (value: ComposerSubmitValue) => {
        if (await submit(value)) {
            navigate(`/posts/${id}`);
        }
    };

    if (!post) {
        return <Loading size={48} />;
    }

    return (
        <PostComposer
            key={post._id}
            mode="edit"
            variant="page"
            initialHtml={post.content_text ?? ''}
            initialMedia={normalizePostMedia(post)}
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={() => navigate(`/posts/${id}`)}
        />
    );
};

export default EditPost;

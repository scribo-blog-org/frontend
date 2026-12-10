'use client';

import { useState, useEffect } from 'react';
import {
    useParams,
    useNavigate,
    useSearchParams,
    useLocation,
} from '@/navigation';
import PostComment from '../../components/PostComments/index';
import { ArticleSkeleton, SkeletonGate } from '../../components/Ui/Skeleton';
import PostActions from '../../components/PostActions';
import './Article.scss';
import HashtagHtml from '../../components/HashtagHtml';
import PostHeader from '../../components/PostHeader';
import { usePostSaved } from '../../components/PostComposer/postEvents';

import { getPostById } from '../../api/posts.api';
import PageSeo from '../../components/Seo/index';
import { plainTextExcerpt } from '../../seo/excerpt';
import PostMedia from '../../components/PostMedia';
import { postDisplayTitle } from '../../utils/postText';
import { firstMediaThumbnail, normalizePostMedia } from '../../utils/postMedia';
import ArrowLeftIcon from '../../assets/svg/arrow-left.svg';

// True when the history entry before this one belongs to the app: either the
// user reached this page by client-side navigation (the document was loaded at
// another URL), or the full page load came from a same-origin referrer.
const hasInAppHistory = () => {
    if (typeof window === 'undefined' || window.history.length <= 1) {
        return false;
    }

    try {
        const entry = performance.getEntriesByType('navigation')[0] as
            PerformanceNavigationTiming | undefined;
        if (entry?.name) {
            const landed = new URL(entry.name);
            if (
                landed.pathname + landed.search !==
                window.location.pathname + window.location.search
            ) {
                return true;
            }
        }
    } catch {}

    try {
        return (
            !!document.referrer &&
            new URL(document.referrer).origin === window.location.origin
        );
    } catch {
        return false;
    }
};

const Article = ({
    initialArticle = null,
}: {
    initialArticle?: Record<string, any> | null;
}) => {
    const { id } = useParams();
    let [searchParams] = useSearchParams();
    const [comment, setComment] = useState<any>(
        searchParams.get('comment') || null,
    );
    const location = useLocation();
    const navigate = useNavigate();

    const [article, setArticle] = useState<Record<string, any> | null>(
        initialArticle,
    );
    const [isLoading, setIsLoading] = useState<any>(!initialArticle?._id);

    // Edited in the composer modal: show the new text and media in place.
    usePostSaved(({ mode, post }) => {
        if (mode === 'edit') {
            setArticle((current) =>
                current && String(current._id) === String(post._id)
                    ? { ...current, ...post }
                    : current,
            );
        }
    });

    useEffect(() => {
        let cancelled = false;

        const getArticle = async () => {
            if (!initialArticle?._id) {
                setIsLoading(true);
            }

            try {
                const result = await getPostById(id, {
                    expand: 'author',
                    view: 1,
                });

                if (cancelled) {
                    return;
                }

                if (result.status) {
                    setArticle(result.data);
                    return;
                }

                if (!initialArticle?._id) {
                    navigate('/404');
                }
            } catch {
                if (!cancelled && !initialArticle?._id) {
                    navigate('/404');
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        getArticle();

        return () => {
            cancelled = true;
        };
    }, [id, navigate]);

    useEffect(() => {
        if (location.state?.comment) {
            setComment(location.state.comment);
            return;
        }

        const commentId = searchParams.get('comment');

        if (commentId) {
            setComment(commentId);
        }
    }, [location.state?.comment, searchParams]);

    const articleMedia = normalizePostMedia(article);

    const goBack = () => {
        if (hasInAppHistory()) {
            navigate(-1);
            return;
        }

        navigate('/');
    };

    return !isLoading && article?._id ? (
        <div>
            <PageSeo
                title={postDisplayTitle(article)}
                description={
                    plainTextExcerpt(article.content_text) ||
                    postDisplayTitle(article)
                }
                path={`/posts/${article._id}`}
                image={firstMediaThumbnail(article) || undefined}
                type="article"
            />
            {article._id ? (
                <div className="article">
                    <button
                        type="button"
                        className="article_back app-transition"
                        onClick={goBack}
                    >
                        <ArrowLeftIcon aria-hidden="true" />
                        Back
                    </button>
                    <div className="article_topic">
                        <PostHeader
                            post={article}
                            onDeletePost={() => navigate('/')}
                        />
                    </div>
                    {article.content_text ? (
                        <HashtagHtml
                            className="article_content"
                            html={article.content_text}
                        />
                    ) : null}
                    {articleMedia.length ? (
                        <div className="article_media">
                            <PostMedia media={articleMedia} variant="article" />
                        </div>
                    ) : null}
                    <div className="article_actions">
                        <PostActions
                            article={article}
                            setArticle={setArticle}
                            onDeletePost={() => navigate('/')}
                        />
                    </div>
                    <PostComment
                        postId={article._id}
                        navigateTo={comment}
                        onCommentsChange={(
                            comments: any,
                            commentsCount: any,
                        ) => {
                            setArticle((current: any) =>
                                current
                                    ? {
                                          ...current,
                                          comments,
                                          comments_count: commentsCount,
                                      }
                                    : current,
                            );
                        }}
                    />
                </div>
            ) : (
                <></>
            )}
        </div>
    ) : (
        <SkeletonGate>
            <ArticleSkeleton />
        </SkeletonGate>
    );
};

export default Article;

'use client';

import { useContext, memo, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';
import { useOpenPostComposer } from '../PostComposerModal';

import './PostHeader.scss';

import { deletePost } from '../../api/posts.api';

import ThreeDotsIcon from '../../assets/svg/three-dots.svg';
import EditIcon from '../../assets/svg/edit.svg';
import DeleteIcon from '../../assets/svg/delete.svg';
import WarningIcon from '../../assets/svg/warning-icon.svg';

import { format_back, format_date_time } from '../../utils/format';

import UserBadge from '../UserBadge';
import Popup from '../Ui/Popup';
import IconButton from '../Ui/IconButton';
import { Panel, Banner, ModalFooter } from '../Ui';
import PostPreview from '../PostPreview';
import ActionButton from '../Ui/ActionButton';
import DangerButton from '../Ui/DangerButton';
import Tooltip from '../Ui/Tooltip/index';

const DeletePostContent = ({
    post,
    requestCloseModal,
    onDeletePost,
    showToast,
}: any) => {
    const [isDeleting, setIsDeleting] = useState<any>(false);

    const handleDelete = async () => {
        if (isDeleting) return;
        setIsDeleting(true);
        try {
            const result = await deletePost(post._id);
            if (result.status) {
                onDeletePost(post._id);
            } else {
                showToast({
                    type: 'error',
                    message: result.message,
                });
            }
            requestCloseModal();
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="modal_delete_post_content">
            <Banner tone="danger" icon={<WarningIcon />}>
                This post will be removed and cannot be restored.
            </Banner>
            <Panel>
                <PostPreview post={post} media="side" showDate />
            </Panel>
            <ModalFooter hint="Deleting is permanent">
                <ActionButton disabled={isDeleting} onClick={requestCloseModal}>
                    Cancel
                </ActionButton>
                <DangerButton
                    onClick={handleDelete}
                    isActive={true}
                    isLoading={isDeleting}
                >
                    Delete
                </DangerButton>
            </ModalFooter>
        </div>
    );
};

const PostHeader = memo(({ post, onDeletePost, className }: any) => {
    const { profile, showModalWindow, requestCloseModal, showToast } =
        useContext(AppContext);
    const openComposer = useOpenPostComposer();

    const handleDeletePost = async () => {
        showModalWindow({
            title: 'Delete this post?',
            subtitle: 'This action cannot be undone',
            icon: <DeleteIcon />,
            size: 'small',
            content: (
                <DeletePostContent
                    post={post}
                    requestCloseModal={requestCloseModal}
                    onDeletePost={onDeletePost}
                    showToast={showToast}
                />
            ),
            showCloseButton: false,
            closeFunc: () => {},
        });
    };

    const popupBody = [
        [
            {
                title: 'Edit',
                icon: <EditIcon />,
                onClick: () => openComposer({ postId: post._id, post }),
            },
        ],
        [
            {
                title: 'Delete',
                icon: <DeleteIcon />,
                type: 'danger',
                onClick: () => handleDeletePost(),
            },
        ],
    ];

    return (
        <div className={`post_header ${className ?? ''}`}>
            <div className="post_header_left">
                <UserBadge data={post.author} />
                <Tooltip
                    text={format_date_time(post.created_date)}
                    position="bottom"
                >
                    <p className="post_header_left_date">
                        {format_back(post.created_date)}
                    </p>
                </Tooltip>
            </div>
            {(profile?.permissions.includes('delete_any_post') &&
                profile?.permissions.includes('edit_any_post')) ||
            profile?._id === post?.author?._id ? (
                <Popup body={popupBody}>
                    <IconButton label="Post actions">
                        <ThreeDotsIcon />
                    </IconButton>
                </Popup>
            ) : (
                <></>
            )}
        </div>
    );
});

PostHeader.displayName = 'PostHeader';

export default PostHeader;

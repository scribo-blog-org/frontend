import CreatePost from '@/views/CreatePost';
import { privatePageMetadata } from '@/lib/metadata';

export const metadata = privatePageMetadata('New post', '/create-post');

export default function CreatePostPage() {
    return <CreatePost />;
}

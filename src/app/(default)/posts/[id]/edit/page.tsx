import EditPost from '@/views/EditPost';
import { privatePageMetadata } from '@/lib/metadata';

export const metadata = privatePageMetadata('Edit post', '/');

export default function EditPostPage() {
    return <EditPost />;
}

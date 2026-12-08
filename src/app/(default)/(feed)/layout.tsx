import FeedLayout from '@/layouts/FeedLayout';

export default function FeedRouteLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <FeedLayout>{children}</FeedLayout>;
}

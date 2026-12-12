import DesignSystem from '@/views/DesignSystem';
import { buildMetadata } from '@/lib/metadata';

export const metadata = buildMetadata({
    title: 'Design system',
    description: 'Tokens and components of the Scribo interface.',
    path: '/design-system',
    noindex: true,
});

export default function DesignSystemPage() {
    return <DesignSystem />;
}

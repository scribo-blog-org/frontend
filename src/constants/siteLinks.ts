/**
 * Links that used to live in the site footer. Shown as a row of small links
 * at the bottom of the right column (desktop) and in Settings → About (phones).
 */
export type SiteLink = {
    key: string;
    label: string;
    href: string;
    external?: boolean;
};

export const SITE_LINKS: SiteLink[] = [
    { key: 'api', label: 'API', href: '/api-docs' },
    { key: 'design-system', label: 'Design system', href: '/design-system' },
    { key: 'dev-blog', label: 'Dev blog', href: '/users/Dev' },
    {
        key: 'github',
        label: 'GitHub',
        href: 'https://github.com/scribo-blog-org',
        external: true,
    },
    {
        key: 'instagram',
        label: 'Instagram',
        href: 'https://www.instagram.com/maks_kos/',
        external: true,
    },
    {
        key: 'telegram',
        label: 'Telegram',
        href: 'https://t.me/maks_k0s',
        external: true,
    },
    {
        key: 'twitter',
        label: 'Twitter',
        href: 'https://twitter.com/maks_k0s',
        external: true,
    },
];

'use client';

import { Link } from '@/navigation';

import { SITE_LINKS } from '../../constants/siteLinks';

import './SiteLinks.scss';

/** API, Design system, Dev blog and socials: a quiet row of small links. */
const SiteLinks = ({ className = '' }: { className?: string }) => (
    <nav className={`site_links ${className}`.trim()} aria-label="About Scribo">
        {SITE_LINKS.map((item) =>
            item.external ? (
                <a
                    key={item.key}
                    href={item.href}
                    className="site_links_item"
                    target="_blank"
                    rel="noreferrer"
                >
                    {item.label}
                </a>
            ) : (
                <Link
                    key={item.key}
                    href={item.href}
                    className="site_links_item"
                >
                    {item.label}
                </Link>
            ),
        )}
    </nav>
);

export default SiteLinks;

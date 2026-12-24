'use client';

import { Link } from '@/navigation';

import { SITE_LINKS } from '../../constants/siteLinks';
import GithubIcon from '../../assets/svg/github.svg';
import InstagramIcon from '../../assets/svg/instagram.svg';
import TelegramIcon from '../../assets/svg/telegram.svg';
import TwitterIcon from '../../assets/svg/twitter.svg';
import Tooltip from '../Ui/Tooltip';

import '../Ui/IconButton/IconButton.scss';
import './SiteLinks.scss';

const SOCIAL_ICONS: Record<string, any> = {
    github: GithubIcon,
    instagram: InstagramIcon,
    telegram: TelegramIcon,
    twitter: TwitterIcon,
};

/** Socials as a row of icons, under them API, Design system and Dev blog. */
const SiteLinks = ({ className = '' }: { className?: string }) => (
    <nav className={`site_links ${className}`.trim()} aria-label="About Scribo">
        <div className="site_links_socials">
            {SITE_LINKS.filter((item) => item.external).map((item) => {
                const Icon = SOCIAL_ICONS[item.key];

                return (
                    <Tooltip key={item.key} text={item.label} clickable>
                        <a
                            href={item.href}
                            className="icon_button icon_button_sm"
                            target="_blank"
                            rel="noreferrer"
                            aria-label={item.label}
                        >
                            <Icon aria-hidden="true" />
                        </a>
                    </Tooltip>
                );
            })}
        </div>
        <div className="site_links_pages">
            {SITE_LINKS.filter((item) => !item.external).map((item) => (
                <Link
                    key={item.key}
                    href={item.href}
                    className="site_links_item"
                >
                    {item.label}
                </Link>
            ))}
        </div>
    </nav>
);

export default SiteLinks;

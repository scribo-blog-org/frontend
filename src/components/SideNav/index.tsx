'use client';

import { Link } from '@/navigation';

import Presence from '../Ui/Presence';

import './SideNav.scss';

export type SideNavItem = {
    key: string;
    label: string;
    hint?: string;
    href?: string;
    icon?: any;
    /** Filled icon for the active row; the outline icon otherwise. */
    activeIcon?: any;
    avatar?: any;
    active?: boolean;
    badge?: number;
    dot?: boolean;
    /** Extra content at the right end of the row, e.g. a shortcut hint. */
    trailing?: any;
    onClick?: (event: any) => void;
};

export const SideNavList = ({ items }: { items: SideNavItem[] }) => (
    <>
        {items.map((item) => {
            const Icon =
                item.active && item.activeIcon ? item.activeIcon : item.icon;
            const className =
                'side_nav_item app-transition' +
                (item.active ? ' side_nav_item_active' : '');
            const content = (
                <>
                    <Presence
                        value={item.badge && item.badge > 0 ? item.badge : 0}
                        className="side_nav_badge"
                    >
                        {(count) =>
                            typeof count === 'number' && count > 99
                                ? '99+'
                                : count
                        }
                    </Presence>
                    <Presence
                        value={Boolean(item.dot)}
                        className="side_nav_dot"
                        aria-hidden="true"
                    />
                    {Icon ? <Icon className="side_nav_icon" /> : null}
                    {item.avatar ?? null}
                    <span className="side_nav_copy">
                        <span className="side_nav_label">{item.label}</span>
                        {item.hint ? (
                            <span className="side_nav_hint">{item.hint}</span>
                        ) : null}
                    </span>
                    {item.trailing ? (
                        <span className="side_nav_trailing">
                            {item.trailing}
                        </span>
                    ) : null}
                </>
            );

            return item.href ? (
                <Link
                    key={item.key}
                    href={item.href}
                    className={className}
                    aria-current={item.active ? 'page' : undefined}
                    onClick={item.onClick}
                >
                    {content}
                </Link>
            ) : (
                <button
                    key={item.key}
                    type="button"
                    className={className}
                    aria-current={item.active ? 'page' : undefined}
                    onClick={item.onClick}
                >
                    {content}
                </button>
            );
        })}
    </>
);

type SideNavProps = {
    variant?: 'app' | 'section';
    label?: string;
    header?: any;
    footer?: any;
    className?: string;
    children?: any;
};

const SideNav = ({
    variant = 'section',
    label,
    header,
    footer,
    className = '',
    children,
}: SideNavProps) => {
    const Root: any = variant === 'app' ? 'aside' : 'div';

    return (
        <Root
            className={`side_nav side_nav_${variant} ${className}`}
            aria-label={label}
        >
            {header ? <div className="side_nav_header">{header}</div> : null}
            <nav className="side_nav_body" aria-label={label}>
                {children}
            </nav>
            {footer ? <div className="side_nav_footer">{footer}</div> : null}
        </Root>
    );
};

export default SideNav;

'use client';

import { useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { useUnreadMessages } from '../../hooks/useUnreadMessages';
import { useAdminAttention } from '../../hooks/useAdminAttention';
import { socketService } from '../../sockets/socket.service';
import { isAdminRole } from '../AccountMenu/getAccountMenuBody';
import { handleSameRouteClick, isPathActive } from '../../utils/navigation';
import { countUnreadNotifications } from '../../utils/notifications';

import SideNav, { SideNavList, SideNavItem } from '../SideNav';
import ShortcutHint from '../CommandPalette/ShortcutHint';
import { openCommandPalette } from '../CommandPalette/store';
import PrimaryButton from '../Ui/PrimaryButton/index';
import UserAvatar from '../UserBadge/UserAvatar';
import { useOpenPostComposer } from '../PostComposerModal';

import MainLogo from '../../assets/svg/full-logo-icon.svg';
import HomeIcon from '../../assets/svg/home-icon.svg';
import SearchIcon from '../../assets/svg/search.svg';
import MessageIcon from '../../assets/svg/message.svg';
import NotificationIcon from '../../assets/svg/notification.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';
import DashboardIcon from '../../assets/svg/dashboard.svg';
import SettingsIcon from '../../assets/svg/settings.svg';
import SupportIcon from '../../assets/svg/support.svg';
import LoginIcon from '../../assets/svg/login.svg';
import HomeFilledIcon from '../../assets/svg/home-filled.svg';
import SearchBoldIcon from '../../assets/svg/search-bold.svg';
import MessageFilledIcon from '../../assets/svg/message-filled.svg';
import NotificationFilledIcon from '../../assets/svg/notification-filled.svg';
import DashboardFilledIcon from '../../assets/svg/dashboard-filled.svg';
import SettingsFilledIcon from '../../assets/svg/settings-filled.svg';
import SupportFilledIcon from '../../assets/svg/support-filled.svg';

import './AppSidebar.scss';

function AppSidebar() {
    const { profile } = useContext(AppContext);
    const location = useLocation();
    const navigate = useNavigate();
    const openComposer = useOpenPostComposer();
    const unreadMessages = useUnreadMessages(profile);

    const unreadNotifications = countUnreadNotifications(profile);
    const canCreate = Boolean(profile?.permissions?.includes('create_post'));
    const isAdmin = isAdminRole(profile?.role);
    const adminAttention = useAdminAttention(profile);

    const link = (
        key: string,
        label: string,
        href: string,
        extra: Partial<SideNavItem> & { path?: string } = {},
    ): SideNavItem => {
        const { path = href, ...rest } = extra;

        return {
            key,
            label,
            href,
            active: isPathActive(location.pathname, path),
            onClick: (event: any) =>
                handleSameRouteClick(event, location.pathname, path),
            ...rest,
        };
    };

    const mainItems: SideNavItem[] = [
        link('home', 'Home', '/', {
            icon: HomeIcon,
            activeIcon: HomeFilledIcon,
        }),
        link('search', 'Search', '/search', {
            icon: SearchIcon,
            activeIcon: SearchBoldIcon,
            trailing: (
                <ShortcutHint
                    keyName="K"
                    title="Quick search"
                    onClick={(event: any) => {
                        event.preventDefault();
                        event.stopPropagation();
                        openCommandPalette();
                    }}
                />
            ),
        }),
        ...(profile
            ? [
                  link('messages', 'Messages', '/messages', {
                      icon: MessageIcon,
                      activeIcon: MessageFilledIcon,
                      badge: unreadMessages,
                  }),
                  link('notifications', 'Notifications', '/notifications', {
                      icon: NotificationIcon,
                      activeIcon: NotificationFilledIcon,
                      badge: unreadNotifications,
                  }),
                  link('support', 'Support', '/support/mine', {
                      icon: SupportIcon,
                      activeIcon: SupportFilledIcon,
                  }),
              ]
            : []),
    ];

    const profileHref = profile ? `/users/${profile.nick_name}` : '';
    const profileActive = Boolean(
        profile && isPathActive(location.pathname, profileHref),
    );

    const footerItems: SideNavItem[] = [
        ...(isAdmin
            ? [
                  link('admin', 'Admin panel', '/admin-panel?tab=dashboard', {
                      path: '/admin-panel',
                      icon: DashboardIcon,
                      activeIcon: DashboardFilledIcon,
                      dot: adminAttention.any,
                  }),
              ]
            : []),
        ...(profile
            ? [
                  link('settings', 'Settings', '/settings', {
                      icon: SettingsIcon,
                      activeIcon: SettingsFilledIcon,
                  }),
              ]
            : []),
    ];

    return (
        <SideNav
            variant="app"
            className="app-sidebar"
            label="Navigation"
            header={
                <Link
                    href="/"
                    className="app-sidebar_logo"
                    onClick={(event: any) =>
                        handleSameRouteClick(event, location.pathname, '/')
                    }
                >
                    <MainLogo className="app-sidebar_logo_icon" />
                </Link>
            }
            footer={
                <>
                    <SideNavList items={footerItems} />
                    {profile ? (
                        <Link
                            href={profileHref}
                            className={`app-sidebar_profile app-transition${
                                profileActive
                                    ? ' app-sidebar_profile_active'
                                    : ''
                            }`}
                            aria-current={profileActive ? 'page' : undefined}
                            onClick={(event: any) =>
                                handleSameRouteClick(
                                    event,
                                    location.pathname,
                                    profileHref,
                                )
                            }
                        >
                            <UserAvatar data={profile} size={36} />
                            <span className="app-sidebar_profile_copy">
                                <span className="app-sidebar_profile_name">
                                    {profile.nick_name}
                                </span>
                                <span className="app-sidebar_profile_hint">
                                    View profile
                                </span>
                            </span>
                        </Link>
                    ) : (
                        <PrimaryButton
                            className="app-sidebar_login"
                            onClick={() => navigate('/auth/login')}
                        >
                            <LoginIcon />
                            Log in
                        </PrimaryButton>
                    )}
                </>
            }
        >
            <SideNavList items={mainItems} />

            {canCreate ? (
                <PrimaryButton
                    className="app-sidebar_create"
                    onClick={() => openComposer()}
                >
                    <PlusIcon />
                    Create post
                </PrimaryButton>
            ) : null}
        </SideNav>
    );
}

export default AppSidebar;

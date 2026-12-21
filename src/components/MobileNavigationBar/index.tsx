'use client';

import './MobileNavigationBar.scss';

import { useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { useUnreadMessages } from '../../hooks/useUnreadMessages';
import { socketService } from '../../sockets/socket.service';

import HomeIcon from '../../assets/svg/home-icon.svg';
import SearchIcon from '../../assets/svg/search.svg';
import NotificationsIcon from '../../assets/svg/notification.svg';
import MessageIcon from '../../assets/svg/message.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';
import DashboardIcon from '../../assets/svg/dashboard.svg';
import HomeFilledIcon from '../../assets/svg/home-filled.svg';
import SearchBoldIcon from '../../assets/svg/search-bold.svg';
import NotificationsFilledIcon from '../../assets/svg/notification-filled.svg';
import MessageFilledIcon from '../../assets/svg/message-filled.svg';

import Tabs from '../Ui/Tabs';
import CountBadge from '../Ui/CountBadge';
import { useOpenPostComposer } from '../PostComposerModal';
import CurrentUserBadge from '../CurrentUserBadge/index';
import { countUnreadNotifications } from '../../utils/notifications';
import { useAdminAttention } from '../../hooks/useAdminAttention';
import { isAdminRole } from '../AccountMenu/getAccountMenuBody';
import { isPathActive, navigateOrScrollTop } from '../../utils/navigation';

const MobileNavigationBar = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const openComposer = useOpenPostComposer();
    const { profile } = useContext(AppContext);

    const unreadMessages = useUnreadMessages(profile);
    const unreadNotifications = countUnreadNotifications(profile);

    const canCreate = Boolean(profile?.permissions?.includes('create_post'));
    const isAdmin = isAdminRole(profile?.role);
    const adminAttention = useAdminAttention(profile);
    const onAdminPanel = location.pathname.startsWith('/admin-panel');
    const isOpenChat = /^\/messages\/[^/]+/.test(location.pathname);

    const { slots, floating } = useMemo(() => {
        const home = {
            id: 'home',
            path: '/',
            node: <HomeIcon />,
            activeNode: <HomeFilledIcon />,
            onClick: () =>
                navigateOrScrollTop(navigate, location.pathname, '/'),
        };

        const search = {
            id: 'search',
            path: '/search',
            node: <SearchIcon />,
            activeNode: <SearchBoldIcon />,
            onClick: () =>
                navigateOrScrollTop(navigate, location.pathname, '/search'),
        };

        const notifications = {
            id: 'notifications',
            path: '/notifications',
            node: (
                <>
                    <CountBadge
                        overlay
                        value={unreadNotifications}
                        className="navigation_bar_count_badge"
                    />
                    <NotificationsIcon />
                </>
            ),
            activeNode: (
                <>
                    <CountBadge
                        overlay
                        value={unreadNotifications}
                        className="navigation_bar_count_badge"
                    />
                    <NotificationsFilledIcon />
                </>
            ),
            onClick: () =>
                navigateOrScrollTop(
                    navigate,
                    location.pathname,
                    '/notifications',
                ),
        };

        const messages = {
            id: 'messages',
            path: '/messages',
            node: (
                <>
                    <CountBadge
                        overlay
                        value={unreadMessages}
                        className="navigation_bar_count_badge"
                    />
                    <MessageIcon />
                </>
            ),
            activeNode: (
                <>
                    <CountBadge
                        overlay
                        value={unreadMessages}
                        className="navigation_bar_count_badge"
                    />
                    <MessageFilledIcon />
                </>
            ),
            onClick: () =>
                navigateOrScrollTop(navigate, location.pathname, '/messages'),
        };

        const create = {
            id: 'create',
            path: '/create-post',
            node: <PlusIcon />,
            onClick: () => openComposer(),
        };

        const admin = {
            id: 'admin',
            path: '/admin-panel',
            node: (
                <>
                    {adminAttention.any ? (
                        <span className="navigation_bar_badge">
                            <span className="navigation_bar_badge_dot" />
                        </span>
                    ) : null}
                    {onAdminPanel ? <HomeIcon /> : <DashboardIcon />}
                </>
            ),
            onClick: () => {
                if (onAdminPanel) {
                    navigateOrScrollTop(navigate, location.pathname, '/');
                    return;
                }

                navigate('/admin-panel?tab=dashboard');
            },
        };

        const profileSlot = profile
            ? {
                  id: 'profile',
                  path: `/users/${profile.nick_name}`,
                  extraPaths: ['/settings', '/support/mine'],
                  node: (
                      <CurrentUserBadge asLink={false} avatarOnly size={24} />
                  ),
                  onClick: () =>
                      navigateOrScrollTop(
                          navigate,
                          location.pathname,
                          `/users/${profile.nick_name}`,
                      ),
              }
            : {
                  id: 'login',
                  path: '/auth/login',
                  extraPaths: ['/auth/register'],
                  node: (
                      <CurrentUserBadge
                          asLink={false}
                          avatarOnly
                          guestAsIcon
                          size={24}
                      />
                  ),
                  onClick: () => navigate('/auth/login'),
              };

        const slots: any[] = [home, search];

        if (profile) {
            slots.push(messages, notifications);
        }

        slots.push(profileSlot);

        return {
            slots,
            floating: onAdminPanel
                ? []
                : [...(canCreate ? [create] : []), ...(isAdmin ? [admin] : [])],
        };
    }, [
        profile,
        navigate,
        openComposer,
        unreadNotifications,
        unreadMessages,
        canCreate,
        isAdmin,
        adminAttention.any,
        onAdminPanel,
        location,
    ]);

    const isSlotActive = (item: any) => {
        if (isPathActive(location.pathname, item.path)) {
            return true;
        }

        return Boolean(
            item.extraPaths?.some((path: any) =>
                isPathActive(location.pathname, path),
            ),
        );
    };

    const activeIndex = slots.findIndex((item: any) => isSlotActive(item));

    if (isOpenChat) {
        return null;
    }

    return (
        <nav
            className={`navigation_bar ${slots.length >= 5 ? 'navigation_bar_compact' : ''}`}
        >
            {floating.length ? (
                <div className="navigation_bar_floating">
                    {floating.map((item: any) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`navigation_bar_fab overlay_surface app-transition${isSlotActive(item) ? ' navigation_bar_fab_active' : ''}`}
                            aria-label={item.id}
                            onClick={item.onClick}
                        >
                            {item.node}
                        </button>
                    ))}
                </div>
            ) : null}
            <Tabs
                variant="segmented"
                fill
                label="Navigation"
                className="overlay_surface"
                items={slots.map((item: any) => ({
                    key: item.id,
                    label: item.id,
                    content:
                        isSlotActive(item) && item.activeNode
                            ? item.activeNode
                            : item.node,
                }))}
                activeKey={slots[activeIndex]?.id ?? null}
                onChange={(key: string) => {
                    slots.find((item: any) => item.id === key)?.onClick?.();
                }}
            />
        </nav>
    );
};

export default MobileNavigationBar;

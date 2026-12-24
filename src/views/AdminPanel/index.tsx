'use client';

import './AdminPanel.scss';

import PeoplesIcon from '../../assets/svg/peoples.svg';
import AdminsIcon from '../../assets/svg/protected-icon.svg';
import LogsIcon from '../../assets/svg/logs.svg';
import SupportIcon from '../../assets/svg/support.svg';
import ChartIcon from '../../assets/svg/chart.svg';
import BackupIcon from '../../assets/svg/backup.svg';

import { useNavigate, useSearchParams } from '@/navigation';
import { useContext, useEffect, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';
import { getAppInfo } from '../../api/analytics.api';
import { Pill } from '../../components/Ui';
import { SkeletonGate, SkeletonLines } from '../../components/Ui/Skeleton';

import { useAdminAttention } from '../../hooks/useAdminAttention';
import TabsPage from '../../components/TabsPage/index';

import LogsPage from './LogsPage';
import AdminsPage from './Admins';
import UsersPage from './Users';
import RequestsPage from './Requests';
import DashboardPage from './Dashboard';
import BackupsPage from './Backups';

const AdminPanel = () => {
    const navigate = useNavigate();
    const { profile, profileLoading } = useContext(AppContext);
    const adminAttention = useAdminAttention(profile);
    const [version, setVersion] = useState<string | null>(null);
    const isAdmin = ['admin', 'tech_admin'].includes(profile?.role);
    const isTechAdmin = profile?.role === 'tech_admin';

    // The role is not known yet on a direct link: keep the tab from the
    // address instead of showing the dashboard until the profile arrives.
    const [searchParams] = useSearchParams();
    const awaitingBackups =
        profileLoading && searchParams.get('tab') === 'backups';

    useEffect(() => {
        if (!isAdmin) {
            return;
        }

        let cancelled = false;

        getAppInfo().then((result: any) => {
            if (!cancelled && result?.status && result.data?.version) {
                setVersion(result.data.version);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [isAdmin]);

    useEffect(() => {
        if (
            !profileLoading &&
            !['admin', 'tech_admin'].includes(profile?.role)
        ) {
            navigate('/');
        }
    }, [profile, profileLoading, navigate]);

    const pages = [
        {
            title: 'Dashboard',
            key: 'dashboard',
            icon: <ChartIcon />,
            content: <DashboardPage />,
        },
        {
            title: 'Users',
            key: 'users',
            icon: <PeoplesIcon />,
            content: <UsersPage />,
        },
        {
            title: 'Administrators',
            key: 'admins',
            icon: <AdminsIcon />,
            content: <AdminsPage />,
        },
        {
            title: 'Support',
            key: 'support',
            aliases: ['requests'],
            icon: <SupportIcon />,
            dot: adminAttention.support,
            content: <RequestsPage />,
        },
        {
            title: 'Logs',
            key: 'logs',
            icon: <LogsIcon />,
            fill: true,
            content: <LogsPage />,
        },
        ...(isTechAdmin || awaitingBackups
            ? [
                  {
                      title: 'Backups',
                      key: 'backups',
                      icon: <BackupIcon />,
                      content: isTechAdmin ? (
                          <BackupsPage />
                      ) : (
                          <SkeletonGate>
                              <SkeletonLines
                                  count={6}
                                  height={36}
                                  lastWidth="100%"
                              />
                          </SkeletonGate>
                      ),
                  },
              ]
            : []),
    ];

    return (
        <div className="admin_panel_page">
            <TabsPage
                label="Admin panel"
                variant="segmented"
                pages={pages}
                aside={version ? <Pill tone="neutral">v{version}</Pill> : null}
            />
        </div>
    );
};

export default AdminPanel;

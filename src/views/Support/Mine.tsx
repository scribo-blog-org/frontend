'use client';

import { useContext, useEffect, useState } from 'react';
import { Navigate, useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { getMySupportRequests } from '../../api/support.api';
import { kindLabel, statusLabel, statusTone } from './constants';
import { format_back, format_date_time } from '../../utils/format';

import PageHeader from '../../components/PageHeader';
import DataTable from '../../components/Ui/DataTable';
import type { DataTableColumn } from '../../components/Ui/DataTable';
import EmptyState from '../../components/Ui/EmptyState';
import Loading from '../../components/Ui/Loading';
import Pagination from '../../components/Ui/Pagination';
import { Pill } from '../../components/Ui/Panel';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import Tooltip from '../../components/Ui/Tooltip';

import PlusIcon from '../../assets/svg/plus-icon.svg';
import SupportIcon from '../../assets/svg/support.svg';

import './Support.scss';

const PAGE_SIZE = 20;

const COLUMNS: DataTableColumn<any>[] = [
    {
        key: 'status',
        header: 'Status',
        width: '96px',
        render: (item) => (
            <Pill tone={statusTone(item.status)}>
                {statusLabel(item.status)}
            </Pill>
        ),
    },
    {
        key: 'message',
        header: 'Message',
        width: 'minmax(0, 1fr)',
        className: 'support_page_message',
        render: (item) => <span>{item.message_preview}</span>,
    },
    {
        key: 'kind',
        header: 'Topic',
        width: '96px',
        mobileWidth: null,
        render: (item) => kindLabel(item.kind),
    },
    {
        key: 'created',
        header: 'Sent',
        width: '104px',
        render: (item) => (
            <Tooltip text={format_date_time(item.created_date)}>
                <span>{format_back(item.created_date)}</span>
            </Tooltip>
        ),
    },
];

/** The requests of the signed-in person; a new one is written on /support. */
const SupportMine = () => {
    const navigate = useNavigate();
    const { showToast, profile, profileLoading } = useContext(AppContext);
    const profileId = profile?._id;
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [pagesCount, setPagesCount] = useState(0);

    useEffect(() => {
        if (!profileId) {
            return;
        }

        let cancelled = false;

        const load = async () => {
            setLoading(true);
            const result = await getMySupportRequests({
                page,
                limit: PAGE_SIZE,
            });

            if (cancelled) {
                return;
            }

            if (!result.status) {
                showToast({ type: 'error', message: result.message });
            }

            setItems(result.data?.items || []);
            setPagesCount(result.data?.pagination?.pages || 0);
            setLoading(false);
        };

        load();

        return () => {
            cancelled = true;
        };
    }, [page, profileId, showToast]);

    if (profileLoading) {
        return <Loading size={40} />;
    }

    if (!profile) {
        return <Navigate href="/auth/login" replace />;
    }

    const newRequest = (
        <PrimaryButton onClick={() => navigate('/support')}>
            <PlusIcon />
            New request
        </PrimaryButton>
    );

    if (!loading && !items.length) {
        return (
            <EmptyState
                fill
                icon={SupportIcon}
                title="No requests yet"
                hint="Requests you send will show up here with their status."
                action={newRequest}
            />
        );
    }

    return (
        <div className="support_page">
            <PageHeader
                description="Your requests to the Scribo team."
                actions={newRequest}
            />
            <Pagination
                scrollToTop
                content={items}
                page={page - 1}
                pagesCount={pagesCount}
                onPageChange={(index: any) => setPage(index + 1)}
            >
                {(visible: any) => (
                    <DataTable
                        ariaLabel="My requests"
                        columns={COLUMNS}
                        rows={visible}
                        rowKey={(item: any) => String(item._id)}
                        loading={loading}
                        onRowClick={(item: any) =>
                            navigate(`/support/${item.access_key}`)
                        }
                    />
                )}
            </Pagination>
        </div>
    );
};

export default SupportMine;

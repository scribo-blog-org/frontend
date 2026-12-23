'use client';

import { useContext, useEffect, useState } from 'react';
import { useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { getSupportRequests } from '../../api/support.api';
import {
    SUPPORT_KINDS,
    SUPPORT_STATUSES,
    kindLabel,
    statusLabel,
    statusTone,
} from '../Support/constants';
import { format_back } from '../../utils/format';
import { formatDateTime } from './DashboardParts/format';

import DropDown from '../../components/Ui/DropDown';
import Pagination from '../../components/Ui/Pagination';
import { PageToolbar } from '../../components/TabsPage/toolbar';
import DataTable from '../../components/Ui/DataTable';
import type { DataTableColumn } from '../../components/Ui/DataTable';
import Tooltip from '../../components/Ui/Tooltip';
import { Pill } from '../../components/Ui/Panel';

import './Requests.scss';

const STATUS_OPTIONS = [
    { value: 'all', name: 'All statuses' },
    ...SUPPORT_STATUSES,
];

const KIND_OPTIONS = [{ value: 'all', name: 'All types' }, ...SUPPORT_KINDS];

const SORT_OPTIONS = [
    { value: 'created_date:desc', name: 'Newest first' },
    { value: 'created_date:asc', name: 'Oldest first' },
    { value: 'updated_date:desc', name: 'Recently updated' },
];

const RequestsPage = () => {
    const navigate = useNavigate();
    const { showToast } = useContext(AppContext);
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState<any>(true);
    const [page, setPage] = useState<any>(1);
    const [pagesCount, setPagesCount] = useState<any>(0);
    const [status, setStatus] = useState<any>('all');
    const [kind, setKind] = useState<any>('all');
    const [sortValue, setSortValue] = useState<any>('created_date:desc');

    useEffect(() => {
        let cancelled = false;

        const fetchRequests = async () => {
            setLoading(true);
            const [sort, order] = sortValue.split(':');
            const result = await getSupportRequests({
                page,
                limit: 9,
                status: status === 'all' ? undefined : status,
                kind: kind === 'all' ? undefined : kind,
                sort,
                order,
            });

            if (cancelled) {
                return;
            }

            if (!result.status) {
                showToast({
                    type: 'error',
                    message: result.message,
                });
                setItems([]);
                setPagesCount(0);
                setLoading(false);
                return;
            }

            setItems(result.data?.items || []);
            setPagesCount(result.data?.pagination?.pages || 0);
            setLoading(false);
        };

        fetchRequests();

        return () => {
            cancelled = true;
        };
    }, [page, status, kind, sortValue, showToast]);

    const columns: DataTableColumn<any>[] = [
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
            key: 'kind',
            header: 'Type',
            width: '96px',
            mobileWidth: null,
            render: (item) => <Pill>{kindLabel(item.kind)}</Pill>,
        },
        {
            key: 'email',
            header: 'From',
            width: 'minmax(0, 1fr)',
            mobileWidth: null,
            className: 'admin_requests_cell_strong',
            render: (item) => (
                <span className="admin_requests_text">{item.email}</span>
            ),
        },
        {
            key: 'message',
            header: 'Message',
            width: 'minmax(0, 2fr)',
            mobileWidth: 'minmax(0, 1fr)',
            render: (item) => (
                <span className="admin_requests_text">
                    {item.message_preview}
                </span>
            ),
        },
        {
            key: 'created',
            header: 'Sent',
            width: '112px',
            align: 'end',
            render: (item) => (
                <Tooltip text={formatDateTime(item.created_date)}>
                    <span>{format_back(item.created_date)}</span>
                </Tooltip>
            ),
        },
    ];

    return (
        <div className="admin_requests">
            <PageToolbar>
                <div className="admin_requests_filters">
                    <DropDown
                        options={STATUS_OPTIONS}
                        value={status}
                        placeholder="Status"
                        onChange={(value: any) => {
                            setStatus(value);
                            setPage(1);
                        }}
                    />
                    <DropDown
                        options={KIND_OPTIONS}
                        value={kind}
                        placeholder="Type"
                        onChange={(value: any) => {
                            setKind(value);
                            setPage(1);
                        }}
                    />
                    <DropDown
                        options={SORT_OPTIONS}
                        value={sortValue}
                        placeholder="Sort"
                        onChange={(value: any) => {
                            setSortValue(value);
                            setPage(1);
                        }}
                    />
                </div>
            </PageToolbar>
            <Pagination
                scrollToTop
                content={items}
                page={page - 1}
                pagesCount={pagesCount}
                onPageChange={(index: any) => setPage(index + 1)}
            >
                {(visible: any) => (
                    <DataTable
                        ariaLabel="Support requests"
                        columns={columns}
                        rows={visible}
                        rowKey={(item: any) => String(item._id)}
                        loading={loading}
                        empty="No requests"
                        onRowClick={(item: any) =>
                            navigate(
                                item.access_key
                                    ? `/support/${item.access_key}`
                                    : `/admin-panel/requests/${item._id}`,
                            )
                        }
                    />
                )}
            </Pagination>
        </div>
    );
};

export default RequestsPage;

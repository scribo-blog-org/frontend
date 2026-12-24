'use client';

import { useContext, useEffect, useState } from 'react';
import { useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import {
    getSupportRequests,
    updateSupportRequestStatus,
} from '../../api/support.api';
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
import type {
    DataTableColumn,
    DataTableSort,
} from '../../components/Ui/DataTable';
import Tooltip from '../../components/Ui/Tooltip';
import { Pill } from '../../components/Ui/Panel';

import './Requests.scss';

const STATUS_OPTIONS = [
    { value: 'all', name: 'All statuses' },
    ...SUPPORT_STATUSES,
];

const KIND_OPTIONS = [{ value: 'all', name: 'All types' }, ...SUPPORT_KINDS];

const PAGE_SIZE = 20;

const StatusPill = ({ status }: { status: string }) => (
    <Pill tone={statusTone(status)}>{statusLabel(status)}</Pill>
);

const DateCell = ({ date }: { date: string }) => (
    <Tooltip text={formatDateTime(date)}>
        <span>{format_back(date)}</span>
    </Tooltip>
);

const RequestsPage = () => {
    const navigate = useNavigate();
    const { showToast } = useContext(AppContext);
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState<any>(true);
    const [page, setPage] = useState<any>(1);
    const [pagesCount, setPagesCount] = useState<any>(0);
    const [status, setStatus] = useState<any>('all');
    const [kind, setKind] = useState<any>('all');
    const [sort, setSort] = useState<DataTableSort>({
        key: 'created_date',
        order: 'desc',
    });
    const [savingId, setSavingId] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        const fetchRequests = async () => {
            setLoading(true);
            const result = await getSupportRequests({
                page,
                limit: PAGE_SIZE,
                status: status === 'all' ? undefined : status,
                kind: kind === 'all' ? undefined : kind,
                sort: sort.key,
                order: sort.order,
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
    }, [page, status, kind, sort, showToast]);

    const patchItem = (id: string, fields: any) =>
        setItems((previous) =>
            previous.map((item) =>
                item._id === id ? { ...item, ...fields } : item,
            ),
        );

    // The row stays where it is, even if the list is sorted or filtered by
    // status: it moves on the next load, not from under the cursor.
    const changeStatus = async (item: any, next: string) => {
        if (next === item.status || savingId) {
            return;
        }

        const undo = (message?: string) => {
            patchItem(item._id, { status: item.status });
            showToast({
                type: 'error',
                message: message || 'Could not update the status',
            });
        };

        patchItem(item._id, { status: next });
        setSavingId(item._id);
        try {
            const result = await updateSupportRequestStatus(item._id, next);

            if (!result.status) {
                undo(result.message);
                return;
            }

            patchItem(item._id, {
                status: result.data.status,
                updated_date: result.data.updated_date,
            });
            showToast({ type: 'success', message: 'Status updated' });
        } catch {
            undo();
        } finally {
            setSavingId(null);
        }
    };

    const columns: DataTableColumn<any>[] = [
        {
            key: 'status',
            header: 'Status',
            sortable: true,
            width: '124px',
            interactive: true,
            render: (item) => (
                <DropDown
                    floating
                    className="admin_requests_status"
                    options={SUPPORT_STATUSES}
                    value={item.status}
                    disabled={savingId === item._id}
                    onChange={(next: string) => changeStatus(item, next)}
                    renderOption={(option: any) => (
                        <StatusPill status={option.value} />
                    )}
                />
            ),
        },
        {
            key: 'kind',
            header: 'Type',
            sortable: true,
            width: '96px',
            mobileWidth: null,
            render: (item) => <Pill>{kindLabel(item.kind)}</Pill>,
        },
        {
            key: 'email',
            header: 'From',
            sortable: true,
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
            sortable: true,
            width: 'minmax(0, 2fr)',
            mobileWidth: 'minmax(0, 1fr)',
            render: (item) => (
                <span className="admin_requests_text">
                    {item.message_preview}
                </span>
            ),
        },
        {
            key: 'created_date',
            header: 'Sent',
            sortable: true,
            defaultOrder: 'desc',
            width: '104px',
            render: (item) => <DateCell date={item.created_date} />,
        },
        {
            key: 'updated_date',
            header: 'Updated',
            sortable: true,
            defaultOrder: 'desc',
            width: '104px',
            mobileWidth: null,
            render: (item) => <DateCell date={item.updated_date} />,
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
                        sort={sort}
                        onSort={(next) => {
                            setSort(next);
                            setPage(1);
                        }}
                        manualSort
                        loading={loading}
                        skeletonRows={PAGE_SIZE}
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

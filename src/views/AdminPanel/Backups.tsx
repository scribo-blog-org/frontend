'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';
import {
    downloadBackup,
    getBackups,
    restoreBackup,
    runBackup,
    uploadBackup,
} from '../../api/backups.api';
import { format_back } from '../../utils/format';
import { formatDateTime, formatNumber } from './DashboardParts/format';

import {
    Banner,
    MetaGrid,
    Panel,
    PanelRow,
    Pill,
} from '../../components/Ui/Panel';
import Pagination from '../../components/Ui/Pagination';
import { PageToolbar } from '../../components/TabsPage/toolbar';
import Loading from '../../components/Ui/Loading';
import Tooltip from '../../components/Ui/Tooltip';
import DataTable from '../../components/Ui/DataTable';
import type { DataTableColumn } from '../../components/Ui/DataTable';
import IconButton from '../../components/Ui/IconButton';
import BackupIcon from '../../assets/svg/backup.svg';
import DownloadIcon from '../../assets/svg/document-download.svg';
import UploadIcon from '../../assets/svg/document-upload.svg';
import RestoreIcon from '../../assets/svg/restore.svg';
import ClockIcon from '../../assets/svg/clock.svg';
import InfoIcon from '../../assets/svg/info.svg';
import WarningIcon from '../../assets/svg/warning-icon.svg';
import LoginIcon from '../../assets/svg/login.svg';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import ActionButton from '../../components/Ui/ActionButton';
import DropFile from '../../components/Ui/DropFile';
import Field from '../../components/Ui/Field';
import Drawer from '../../components/Ui/Drawer';
import ModalFooter from '../../components/Ui/ModalFooter';
import DangerButton from '../../components/Ui/DangerButton/index';
import InputField from '../../components/Ui/InputField/index';

import { formatSize } from './logFormat';
import Detail from './Detail';

import './Backups.scss';

const TRIGGER_LABELS: Record<string, string> = {
    schedule: 'Scheduled',
    manual: 'Manual',
    upload: 'Uploaded manually',
};

const PHASE_LABELS: Record<string, string> = {
    verifying: 'Checking the archive',
    snapshot: 'Safety snapshot of the current state',
    database: 'Restoring the database',
    files: 'Restoring files',
    rollback: 'Rolling back to the state before the restore',
};

const CONFIRM_WORD = 'RESTORE';

const POLL_MS = 3000;
const POLL_RESTORE_MS = 2000;

const formatDuration = (item: any) => {
    if (!item.finished_at) {
        return '—';
    }

    const seconds = Math.round(
        (new Date(item.finished_at).getTime() -
            new Date(item.started_at).getTime()) /
            1000,
    );

    return seconds < 60
        ? `${seconds} s`
        : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
};

const kindLabel = (item: any) =>
    item.kind === 'pre_restore'
        ? 'Before restore'
        : TRIGGER_LABELS[item.trigger] || item.trigger;

const describeContents = (contents: any) =>
    contents
        ? `database ${formatSize(contents.db_bytes)}, files ${contents.uploads_files} (${formatSize(contents.uploads_bytes)})`
        : null;

const SOURCE_TRIGGER_LABELS: Record<string, string> = {
    schedule: 'on schedule',
    manual: 'manually',
    restore: 'safety snapshot before restore',
};

const appVersionOf = (item: any) =>
    item.contents?.app_version ?? item.source?.app_version;

const dbVersionOf = (item: any) =>
    item.contents?.db_version ?? item.source?.db_version;

/** Database of the archive, and where it goes when the names differ. */
const databaseLabel = (item: any, info: any) => {
    const name = item.source?.db_name ?? item.contents?.db_name;
    return name && info?.db_name && name !== info.db_name
        ? `${name} → will be restored into ${info.db_name}`
        : name;
};

/** A version of the archive next to the one running now. */
const Version = ({ archive, now }: any) => (
    <span className="backup_details_value">
        {archive ?? 'unknown'}
        {archive && now ? (
            <Pill tone={archive === now ? 'success' : 'warning'}>
                {archive === now ? 'Matches current' : 'Differs'}
            </Pill>
        ) : null}
        {archive && now && archive !== now ? (
            <span className="backup_details_muted">current {now}</span>
        ) : null}
    </span>
);

const TypePills = ({ item, current }: any) => (
    <span className="backup_details_value">
        <Pill tone={item.kind === 'pre_restore' ? 'warning' : 'neutral'}>
            {kindLabel(item)}
        </Pill>
        {current ? (
            <Pill tone="success" dot>
                Current
            </Pill>
        ) : null}
    </span>
);

const BackupDetails = ({ item, info }: any) => {
    const source = item.source;
    const contents = item.contents;

    return (
        <MetaGrid
            items={[
                {
                    label: 'Taken',
                    icon: <ClockIcon />,
                    value: formatDateTime(
                        source?.created_at ?? item.started_at,
                    ),
                },
                {
                    label: 'How it was created',
                    icon: <BackupIcon />,
                    value: source
                        ? SOURCE_TRIGGER_LABELS[source.trigger] ||
                          source.trigger
                        : kindLabel(item),
                },
                {
                    label: 'App version',
                    value: (
                        <Version
                            archive={appVersionOf(item)}
                            now={info?.app_version}
                        />
                    ),
                },
                {
                    label: 'Data version',
                    value: (
                        <Version
                            archive={dbVersionOf(item)}
                            now={info?.db_version}
                        />
                    ),
                },
                {
                    label: 'Database',
                    value: databaseLabel(item, info),
                },
                {
                    label: 'Archive size',
                    value: formatSize(item.size_bytes),
                },
                { label: 'Contents', value: describeContents(contents) },
                { label: 'Collections', value: contents?.collections },
                {
                    label: 'File',
                    value: source?.original_name ?? item.file_name,
                },
            ]}
        />
    );
};

/** Everything about one backup, with its actions in the footer. */
const BackupDrawer = ({
    item,
    info,
    open,
    current,
    busy,
    downloading,
    onClose,
    onDownload,
    onRestore,
}: any) => {
    if (!item) {
        return null;
    }

    const { source, contents } = item;
    const canRestore = Boolean(info?.restore_enabled);

    return (
        <Drawer
            open={open}
            onClose={onClose}
            title="Backup"
            subtitle={formatDateTime(item.started_at)}
            footer={
                item.can_download || canRestore ? (
                    <>
                        {item.can_download ? (
                            <ActionButton
                                isLoading={downloading}
                                onClick={() => onDownload(item)}
                            >
                                <DownloadIcon />
                                Download
                            </ActionButton>
                        ) : null}
                        {canRestore ? (
                            <DangerButton
                                isActive={true}
                                disabled={!item.can_restore || busy}
                                onClick={() => onRestore(item)}
                            >
                                <RestoreIcon />
                                Restore…
                            </DangerButton>
                        ) : null}
                    </>
                ) : null
            }
        >
            {canRestore && !item.can_restore ? (
                <Banner tone="warning" icon={<WarningIcon />}>
                    {item.restore_blocked || 'This backup cannot be restored'}
                </Banner>
            ) : null}

            <div className="admin_details">
                <Detail label="Type">
                    <TypePills item={item} current={current} />
                </Detail>
                {source ? (
                    <Detail label="Taken">
                        {formatDateTime(source.created_at)},{' '}
                        {SOURCE_TRIGGER_LABELS[source.trigger] ||
                            source.trigger}
                    </Detail>
                ) : (
                    <Detail label="Took">{formatDuration(item)}</Detail>
                )}
                <Detail label="App version">
                    <Version
                        archive={appVersionOf(item)}
                        now={info?.app_version}
                    />
                </Detail>
                <Detail label="Data version">
                    <Version
                        archive={dbVersionOf(item)}
                        now={info?.db_version}
                    />
                </Detail>
            </div>

            <div className="admin_details backup_drawer_contents">
                <Detail label="Archive size">
                    {formatSize(item.size_bytes)}
                </Detail>
                {contents ? (
                    <>
                        <Detail label="Database">
                            {formatSize(contents.db_bytes)}
                            {contents.collections
                                ? `, ${contents.collections} collections`
                                : ''}
                        </Detail>
                        <Detail label="Files">
                            {formatNumber(contents.uploads_files)} (
                            {formatSize(contents.uploads_bytes)})
                        </Detail>
                    </>
                ) : null}
                <Detail label="Database name">
                    {databaseLabel(item, info)}
                </Detail>
                <Detail label="File name">
                    {source?.original_name ?? item.file_name}
                </Detail>
            </div>
        </Drawer>
    );
};

/** Choose an archive, then send it. `onUpload` answers with an error text. */
const UploadDialog = ({ maxBytes, onCancel, onUpload }: any) => {
    const [file, setFile] = useState<File | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // A file dropped past the zone would open instead of this page.
    useEffect(() => {
        const ignore = (event: DragEvent) => event.preventDefault();
        window.addEventListener('dragover', ignore);
        window.addEventListener('drop', ignore);
        return () => {
            window.removeEventListener('dragover', ignore);
            window.removeEventListener('drop', ignore);
        };
    }, []);

    const submit = async () => {
        if (!file || isUploading) return;
        setIsUploading(true);
        setError(null);
        try {
            setError(await onUpload(file));
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <>
            <Field error={error}>
                <DropFile
                    variant="file"
                    value={file}
                    fileNote={file ? formatSize(file.size) : ''}
                    onChange={(next: File | null) => {
                        setFile(next);
                        setError(null);
                    }}
                    fileTypes={
                        maxBytes
                            ? `Backup archive, up to ${formatSize(maxBytes)}`
                            : 'Backup archive'
                    }
                    maxSizeBytes={maxBytes || Infinity}
                    sizeError={`File is larger than ${formatSize(maxBytes)}`}
                    addNewErrors={(errors: string[]) => setError(errors[0])}
                    errors={Boolean(error)}
                    disabled={isUploading}
                />
            </Field>
            <ModalFooter hint="The current data stays untouched until you restore">
                <ActionButton disabled={isUploading} onClick={onCancel}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    onClick={submit}
                    disabled={!file}
                    isLoading={isUploading}
                >
                    <UploadIcon />
                    {isUploading ? 'Uploading and checking…' : 'Upload'}
                </PrimaryButton>
            </ModalFooter>
        </>
    );
};

const RunDialog = ({ info, onCancel, onRun }: any) => {
    const [isStarting, setIsStarting] = useState(false);

    const run = async () => {
        if (isStarting) return;
        setIsStarting(true);
        try {
            await onRun();
        } finally {
            setIsStarting(false);
        }
    };

    return (
        <>
            <MetaGrid
                items={[
                    { label: 'Database', value: info?.db_name },
                    { label: 'App version', value: info?.app_version },
                    { label: 'Data version', value: info?.db_version },
                    {
                        label: 'Next scheduled',
                        value: info?.schedule_at_utc
                            ? `${info.schedule_at_utc} UTC`
                            : null,
                    },
                ]}
            />
            <ModalFooter>
                <ActionButton disabled={isStarting} onClick={onCancel}>
                    Cancel
                </ActionButton>
                <PrimaryButton onClick={run} isLoading={isStarting}>
                    <BackupIcon />
                    Run
                </PrimaryButton>
            </ModalFooter>
        </>
    );
};

const UploadedDialog = ({ item, info, duplicate }: any) => (
    <>
        <Banner tone={duplicate ? 'info' : 'success'} icon={<InfoIcon />}>
            {duplicate
                ? 'This backup is already in the list, so it was not added again. You can restore it from here or with the button in the list.'
                : 'The archive was checked and added to the list. The versions match and nothing has been changed yet: you can restore it now or later with the button in the list.'}
        </Banner>
        <BackupDetails item={item} info={info} />
    </>
);

const RestoreDialog = ({ item, info, onCancel, onStarted, showToast }: any) => {
    const [word, setWord] = useState<any>('');
    const [isStarting, setIsStarting] = useState<any>(false);

    const start = async () => {
        if (isStarting) return;
        setIsStarting(true);
        try {
            const result = await restoreBackup(item._id);

            if (!result.status) {
                showToast({ type: 'error', message: result.message });
                return;
            }

            onStarted();
        } finally {
            setIsStarting(false);
        }
    };

    return (
        <>
            <Banner tone="danger" icon={<WarningIcon />}>
                The database and uploaded files will be replaced completely.
                Users, posts, comments, and images created after this backup
                will be gone.
            </Banner>
            <BackupDetails item={item} info={info} />
            <Panel title="What to expect">
                <PanelRow
                    icon={<BackupIcon />}
                    title="Safety snapshot"
                    description="A snapshot of the current state is taken automatically. If the restore fails, the system returns to it on its own. After a successful restore the snapshot is deleted."
                />
                <PanelRow
                    icon={<ClockIcon />}
                    title="Read-only site"
                    description="During a restore the site is read-only, usually for about a minute."
                />
                <PanelRow
                    icon={<LoginIcon />}
                    title="Sessions"
                    description="Sessions roll back with the database, so you and other users may need to log in again."
                />
            </Panel>
            <div className="backup_restore_dialog_confirm">
                <p className="backup_restore_dialog_label">
                    To confirm, type {CONFIRM_WORD}
                </p>
                <InputField
                    value={word}
                    placeholder={CONFIRM_WORD}
                    disabled={isStarting}
                    onChange={(event: any) => setWord(event.target.value)}
                />
            </div>
            <ModalFooter hint="This cannot be undone">
                <ActionButton disabled={isStarting} onClick={onCancel}>
                    Cancel
                </ActionButton>
                <DangerButton
                    onClick={start}
                    isActive={true}
                    isLoading={isStarting}
                    disabled={word.trim().toUpperCase() !== CONFIRM_WORD}
                >
                    <RestoreIcon />
                    Restore
                </DangerButton>
            </ModalFooter>
        </>
    );
};

const PAGE_SIZE = 50;

const BackupsPage = () => {
    const { showToast, showModalWindow, requestCloseModal } =
        useContext(AppContext);
    const [items, setItems] = useState<any[]>([]);
    const [info, setInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [page, setPage] = useState<any>(1);
    const [pagesCount, setPagesCount] = useState<any>(0);
    const [starting, setStarting] = useState<any>(false);
    const [downloadingId, setDownloadingId] = useState<any>(null);
    const [uploading, setUploading] = useState<any>(false);
    // The item stays while the drawer slides away.
    const [drawer, setDrawer] = useState<{ item: any; open: boolean }>({
        item: null,
        open: false,
    });
    const uploadingRef = useRef(false);
    const wasRestoring = useRef<any>(false);

    const load = useCallback(async () => {
        const result = await getBackups({ page, limit: PAGE_SIZE });

        if (!result.status) {
            showToast({ type: 'error', message: result.message });
            setItems([]);
            setPagesCount(0);
            setLoading(false);
            return;
        }

        const status = result.data?.status || null;

        if (wasRestoring.current && !status?.restoring) {
            const job = status?.restore_job;

            if (job?.status === 'success') {
                showToast({
                    type: 'success',
                    message: 'Backup restored. The page will reload.',
                });
                setTimeout(() => window.location.reload(), 1500);
            } else {
                showToast({
                    type: 'error',
                    message: job?.error
                        ? `Restore failed: ${job.error}`
                        : 'Restore failed',
                });
            }
        }
        wasRestoring.current = Boolean(status?.restoring);

        setItems(result.data?.items || []);
        setInfo(status);
        setPagesCount(result.data?.pagination?.pages || 0);
        setLoading(false);
    }, [page, showToast]);

    useEffect(() => {
        load();
    }, [load]);

    const running = Boolean(info?.running);
    const restoring = Boolean(info?.restoring);

    useEffect(() => {
        if (!running && !restoring) {
            return;
        }

        const timer = setInterval(load, restoring ? POLL_RESTORE_MS : POLL_MS);
        return () => clearInterval(timer);
    }, [running, restoring, load]);

    const start = async () => {
        if (starting || uploading) return;
        setStarting(true);
        let result;
        try {
            result = await runBackup();
        } finally {
            setStarting(false);
        }

        if (!result.status) {
            showToast({ type: 'error', message: result.message });
            return;
        }

        requestCloseModal();
        showToast({ type: 'success', message: 'Backup started' });
        setPage(1);
        await load();
    };

    const askRun = () =>
        showModalWindow({
            title: 'Run a backup?',
            subtitle:
                'Saves the database and uploaded files. The site keeps working meanwhile.',
            icon: <BackupIcon />,
            content: (
                <RunDialog
                    info={info}
                    onCancel={requestCloseModal}
                    onRun={start}
                />
            ),
            showCloseButton: false,
            closeFunc: () => {},
        });

    const askUpload = () =>
        showModalWindow({
            title: 'Upload a backup',
            subtitle: 'The archive is checked and added to the list.',
            icon: <UploadIcon />,
            content: (
                <UploadDialog
                    maxBytes={info?.upload_max_bytes}
                    onCancel={requestCloseModal}
                    onUpload={upload}
                />
            ),
            showCloseButton: false,
            // Closing would not stop the upload, only hide it.
            beforeClose: () => !uploadingRef.current,
            closeFunc: () => {},
        });

    const upload = async (file: File): Promise<string | null> => {
        uploadingRef.current = true;
        setUploading(true);
        let result;
        try {
            result = await uploadBackup(file);
        } finally {
            uploadingRef.current = false;
            setUploading(false);
        }

        if (!result.status) {
            return result.message || 'Could not upload the archive';
        }

        setPage(1);
        void load();
        showModalWindow({
            title: result.data?.already_listed
                ? 'This backup is already in the list'
                : 'Backup uploaded and checked',
            content: (
                <UploadedDialog
                    item={result.data}
                    info={info}
                    duplicate={Boolean(result.data?.already_listed)}
                />
            ),
            subtitle:
                'Nothing has been changed yet. Restore it now or later from the list.',
            icon: <UploadIcon />,
            footer: (
                <>
                    <span>
                        The current data stays untouched until you restore
                    </span>
                    <div className="modal_window_body_footer_actions">
                        <ActionButton onClick={requestCloseModal}>
                            Close
                        </ActionButton>
                        <DangerButton
                            onClick={() => askRestore(result.data)}
                            isActive={true}
                        >
                            <RestoreIcon />
                            Restore…
                        </DangerButton>
                    </div>
                </>
            ),
            showCloseButton: false,
            closeFunc: () => {},
        });
        return null;
    };

    const download = async (item: any) => {
        setDownloadingId(item._id);
        let result;
        try {
            result = await downloadBackup(item._id);
        } finally {
            setDownloadingId(null);
        }

        if (!result.status) {
            showToast({ type: 'error', message: result.message });
        }
    };

    const closeDrawer = () =>
        setDrawer((current) => ({ ...current, open: false }));

    const askRestore = (item: any) => {
        showModalWindow({
            title: 'Restore this backup?',
            type: 'window',
            subtitle: 'Replaces the current database and uploaded files.',
            icon: <RestoreIcon />,
            content: (
                <RestoreDialog
                    item={item}
                    info={info}
                    onCancel={requestCloseModal}
                    onStarted={() => {
                        requestCloseModal();
                        closeDrawer();
                        wasRestoring.current = true;
                        load();
                    }}
                    showToast={showToast}
                />
            ),
            showCloseButton: false,
            closeFunc: () => {},
        });
    };

    const last = info?.last_restore;
    // Newest first, so only the first page can hold the current backup.
    const newestId =
        page === 1
            ? items.reduce(
                  (newest: any, item: any) =>
                      !newest ||
                      new Date(item.started_at).getTime() >
                          new Date(newest.started_at).getTime()
                          ? item
                          : newest,
                  null,
              )?._id
            : undefined;
    const job = info?.restore_job;
    const busy = running || restoring || starting || uploading;

    const columns: DataTableColumn<any>[] = [
        {
            key: 'created',
            header: 'Created',
            width: 'minmax(0, 1fr)',
            className: 'admin_backups_cell_strong',
            render: (item) => (
                <Tooltip text={formatDateTime(item.started_at)}>
                    <span>{format_back(item.started_at)}</span>
                </Tooltip>
            ),
        },
        {
            key: 'type',
            header: 'Type',
            width: 'minmax(0, 1.5fr)',
            mobileWidth: 'minmax(0, 1.2fr)',
            render: (item) => (
                <TypePills item={item} current={item._id === newestId} />
            ),
        },
        {
            key: 'version',
            header: 'App version',
            width: 'minmax(0, 0.8fr)',
            mobileWidth: null,
            render: (item) => appVersionOf(item) ?? '—',
        },
        {
            key: 'size',
            header: 'Size',
            width: 'minmax(0, 0.7fr)',
            mobileWidth: null,
            className: 'admin_backups_cell_strong',
            render: (item) => formatSize(item.size_bytes),
        },
        {
            key: 'duration',
            header: 'Took',
            width: 'minmax(0, 0.7fr)',
            mobileWidth: null,
            render: (item) =>
                item.source ? (
                    <Tooltip
                        text={`Uploaded. Taken ${formatDateTime(item.source.created_at)}`}
                    >
                        <span>—</span>
                    </Tooltip>
                ) : (
                    formatDuration(item)
                ),
        },
        {
            key: 'actions',
            ariaLabel: 'Actions',
            width: '60px',
            align: 'end',
            className: 'admin_backups_cell_actions',
            interactive: true,
            render: (item) => (
                <>
                    {item.can_download ? (
                        <Tooltip text="Download">
                            <IconButton
                                size="sm"
                                label="Download"
                                disabled={downloadingId === item._id}
                                onClick={() => download(item)}
                            >
                                {downloadingId === item._id ? (
                                    <Loading size={14} />
                                ) : (
                                    <DownloadIcon />
                                )}
                            </IconButton>
                        </Tooltip>
                    ) : null}
                    {info?.restore_enabled ? (
                        <Tooltip
                            text={
                                item.can_restore
                                    ? 'Restore'
                                    : item.restore_blocked ||
                                      'This backup cannot be restored'
                            }
                        >
                            <span className="admin_backups_restore">
                                <IconButton
                                    size="sm"
                                    label="Restore"
                                    disabled={!item.can_restore || busy}
                                    onClick={() => askRestore(item)}
                                >
                                    <RestoreIcon />
                                </IconButton>
                            </span>
                        </Tooltip>
                    ) : null}
                </>
            ),
        },
    ];

    return (
        <div className="admin_backups">
            <PageToolbar>
                <div className="admin_toolbar_actions">
                    {info?.upload_enabled ? (
                        <ActionButton
                            size="sm"
                            onClick={askUpload}
                            disabled={busy}
                        >
                            <UploadIcon />
                            Upload a backup
                        </ActionButton>
                    ) : null}
                    <PrimaryButton
                        size="sm"
                        onClick={askRun}
                        disabled={!info?.enabled || busy}
                    >
                        <BackupIcon />
                        {running ? 'Backup in progress…' : 'Run a backup'}
                    </PrimaryButton>
                </div>
            </PageToolbar>

            {info && !info.enabled ? (
                <p className="admin_section_subtitle">
                    Backups are disabled in this environment.
                </p>
            ) : null}

            {restoring ? (
                <Banner tone="warning" icon={<WarningIcon />}>
                    <b>Restore in progress.</b>{' '}
                    {PHASE_LABELS[job?.phase] || 'Preparing'}… The site is
                    read-only right now. Do not close the page; it will refresh
                    on its own.
                </Banner>
            ) : null}

            {!restoring &&
            last &&
            (last.status === 'failed' || last.status === 'interrupted') ? (
                <Banner tone="danger" icon={<WarningIcon />}>
                    <b>
                        {last.status === 'interrupted'
                            ? 'The last restore was interrupted.'
                            : 'The last restore failed.'}
                    </b>{' '}
                    {last.rolled_back
                        ? 'The system was returned to the state before the restore.'
                        : last.status === 'interrupted'
                          ? 'The database and files may have been restored only halfway. Restore the “Before restore” safety snapshot from the list below.'
                          : 'Check the data and, if needed, restore the safety snapshot from the list below.'}
                    {last.error ? (
                        <span className="backup_notice_details">
                            {last.error}
                        </span>
                    ) : null}
                </Banner>
            ) : null}

            <Pagination
                scrollToTop
                content={items}
                page={page - 1}
                pagesCount={pagesCount}
                onPageChange={(index: any) => setPage(index + 1)}
            >
                {(visible: any) => (
                    <DataTable
                        ariaLabel="Backups"
                        columns={columns}
                        rows={visible}
                        rowKey={(item: any) => String(item._id)}
                        loading={loading}
                        empty="No backups yet"
                        onRowClick={(item: any) =>
                            setDrawer({ item, open: true })
                        }
                    />
                )}
            </Pagination>

            <BackupDrawer
                item={
                    items.find((item) => item._id === drawer.item?._id) ??
                    drawer.item
                }
                info={info}
                open={drawer.open}
                current={Boolean(drawer.item) && drawer.item._id === newestId}
                busy={busy}
                downloading={
                    Boolean(drawer.item) && downloadingId === drawer.item._id
                }
                onClose={closeDrawer}
                onDownload={download}
                onRestore={askRestore}
            />
        </div>
    );
};

export default BackupsPage;

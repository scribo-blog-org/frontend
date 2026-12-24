'use client';

import { HighlightProvider } from '../../components/Ui/Highlight';

import EventLogs from './Logs';
import LogsBar from './LogsBar';
import RuntimeLogs from './RuntimeLogs';
import { LogsToolbarProvider, useLogsToolbarState } from './logsToolbar';

import './Logs.scss';
import './RuntimeLogs.scss';

const LogsPage = () => {
    const toolbar = useLogsToolbarState();

    return (
        <LogsToolbarProvider value={toolbar}>
            <LogsBar />
            <HighlightProvider value={toolbar.search}>
                <div className="logs_page">
                    {toolbar.view === 'events' ? (
                        <EventLogs />
                    ) : (
                        <RuntimeLogs />
                    )}
                </div>
            </HighlightProvider>
        </LogsToolbarProvider>
    );
};

export default LogsPage;

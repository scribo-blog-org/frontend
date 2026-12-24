import { apiUrl } from '../config';
import { apiFetch } from './http';

const getAllLogs = async (query: any = {}) => {
    const params = new URLSearchParams();

    Object.entries(query).forEach(([key, value]: any) => {
        if (value !== undefined && value !== null && value !== '') {
            params.append(key, value);
        }
    });

    const search = params.toString();
    const response = await apiFetch(
        `${apiUrl()}/api/logs${search ? `?${search}` : ''}`,
        {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        },
    );

    return await response.json();
};

const getRuntimeLogs = async (query: any = {}) => {
    const params = new URLSearchParams();

    Object.entries(query).forEach(([key, value]: any) => {
        if (value !== undefined && value !== null && value !== '') {
            params.append(key, value);
        }
    });

    const response = await apiFetch(
        `${apiUrl()}/api/logs/runtime?${params.toString()}`,
        {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        },
    );

    return await response.json();
};

/** Users, posts and chats that appear in the log, by part of their name. */
const getLogEntities = async (search: string, limit = 8) => {
    const params = new URLSearchParams({ search, limit: String(limit) });
    const response = await apiFetch(
        `${apiUrl()}/api/logs/entities?${params.toString()}`,
        {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        },
    );

    return await response.json();
};

/** Latest events that involve one user, for previews. Never throws. */
const getUserLogs = async (userId: string, limit = 5) => {
    try {
        return await getAllLogs({ user: userId, limit });
    } catch (err: any) {
        console.error(err);
        return { status: false, message: err.message };
    }
};

export { getAllLogs, getLogEntities, getRuntimeLogs, getUserLogs };

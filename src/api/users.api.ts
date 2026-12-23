import { apiUrl } from '../config';
import { apiFetch } from './http';
import { decodeRouteParam } from '../utils/routeParam';

const getUsers = async (query: any = []) => {
    const params = new URLSearchParams();

    query.forEach((item: any) => {
        Object.entries(item).forEach(([key, value]: any) => {
            if (value !== undefined && value !== null) {
                params.append(
                    key,
                    key === 'nick_name' ? decodeRouteParam(value) : value,
                );
            }
        });
    });

    try {
        const response = await apiFetch(
            `${apiUrl()}/api/users/?${params.toString()}`,
        );
        const result = await response.json();

        return result;
    } catch (err: any) {
        console.error(err);

        return {
            status: false,
            message: err.message,
        };
    }
};

const updateRole = async (user_id: any, new_role: any) => {
    try {
        const response = await apiFetch(
            `${apiUrl()}/api/users/${user_id}/role`,
            {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userRole: new_role }),
            },
        );
        const result = await response.json();
        return result;
    } catch (err: any) {
        console.error(err);
        return {
            status: false,
            message: err.message,
        };
    }
};

const getAdminUsers = async ({
    page = 1,
    limit = 20,
    search = '',
    sort = 'activity',
    order = '',
    roles = '',
    verified = '',
    active = '',
    registered = '',
}: any = {}) => {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sort,
    });
    if (order) params.set('order', order);
    if (search) params.set('search', search);
    if (roles) params.set('roles', roles);
    if (verified) params.set('verified', verified);
    if (active) params.set('active', active);
    if (registered) params.set('registered', registered);

    try {
        const response = await apiFetch(
            `${apiUrl()}/api/users/admin/list?${params.toString()}`,
        );
        return await response.json();
    } catch (err: any) {
        console.error(err);
        return { status: false, message: err.message };
    }
};

const setVerified = async (user_id: any, verified: boolean) => {
    try {
        const response = await apiFetch(
            `${apiUrl()}/api/users/${user_id}/verified`,
            {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ verified }),
            },
        );
        return await response.json();
    } catch (err: any) {
        console.error(err);
        return { status: false, message: err.message };
    }
};

const read_notifications = async () => {
    const result = await apiFetch(`${apiUrl()}/api/profile/notifications`, {
        method: 'PATCH',
    });
    return await result.json();
};

const follow = async ({ method = 'POST', user_id }: any) => {
    try {
        const response = await apiFetch(
            `${apiUrl()}/api/users/${user_id}/follow`,
            { method: method },
        );

        const status = response.status;
        const result = await response.json();

        return {
            statusCode: status,
            ...result,
        };
    } catch (e) {
        console.log(e);
    }
};

const getUsersByIds = async (ids: any = []) => {
    const unique = [...new Set((ids || []).map(String).filter(Boolean))];
    if (!unique.length) {
        return [];
    }

    const result = await getUsers(unique.map((_id) => ({ _id })));
    return result?.status && Array.isArray(result.data) ? result.data : [];
};

export {
    getUsers,
    getUsersByIds,
    getAdminUsers,
    updateRole,
    setVerified,
    read_notifications,
    follow,
};

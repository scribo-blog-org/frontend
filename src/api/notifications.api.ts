import { apiUrl } from '../config';
import { apiFetch } from './http';

/**
 * Notifications with actors, post excerpts and comment snippets:
 * `{ items, follows, users: {id: user}, posts: {id: {excerpt}}, comments: {id: {text}} }`.
 */
const getNotificationsFeed = async () => {
    try {
        const response = await apiFetch(`${apiUrl()}/api/notifications`);
        const result = await response.json();

        return result?.status ? result.data : null;
    } catch {
        return null;
    }
};

export { getNotificationsFeed };

'use client';

import StickyBar from '../Ui/StickyBar';
import Tabs from '../Ui/Tabs';

/** `inBar`: the tabs already sit in the phone top bar, which is the sticky one. */
const PostsFilters = ({ filters, onSelect, inBar = false }: any) => {
    if (filters.length < 2) {
        return null;
    }

    const active = filters.find((filter: any) => filter.isActive);

    const tabs = (
        <Tabs
            variant="segmented"
            label="Feed"
            items={filters.map((filter: any) => ({
                key: filter._id,
                title: filter.name,
            }))}
            activeKey={active?._id}
            onChange={onSelect}
        />
    );

    return inBar ? tabs : <StickyBar>{tabs}</StickyBar>;
};

export default PostsFilters;

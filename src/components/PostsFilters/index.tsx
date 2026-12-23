'use client';

import StickyBar from '../Ui/StickyBar';
import Tabs from '../Ui/Tabs';

import './PostsFilters.scss';

/**
 * `inBar`: the tabs already sit in the phone top bar, which is the sticky one.
 * `end`: what stands at the right of the tabs in the feed's own bar.
 */
const PostsFilters = ({
    filters,
    onSelect,
    inBar = false,
    end = null,
}: any) => {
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

    return inBar ? (
        tabs
    ) : (
        <StickyBar className="posts_filters">
            {tabs}
            {end}
        </StickyBar>
    );
};

export default PostsFilters;

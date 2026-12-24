'use client';

import { Link } from '@/navigation';

import { profilePathFromNick } from '../../content/plainRichText';
import UserHoverCard from '../UserHoverCard';

import './Mention.scss';

/**
 * The one way to show an @mention in posts, comments, messages and support
 * requests: a link to the profile with the profile card on hover.
 */
const Mention = ({ nick }: { nick: string }) => (
    <UserHoverCard user={{ nick_name: nick }}>
        <Link className="mention" href={profilePathFromNick(nick)}>
            @{nick}
        </Link>
    </UserHoverCard>
);

export default Mention;

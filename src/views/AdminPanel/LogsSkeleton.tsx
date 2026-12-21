import { Skeleton } from '../../components/Ui/Skeleton';

const WIDTHS = [180, 240, 140, 210, 160, 260, 190, 150, 230, 170];

/** Rows of the logs list before the first answer. */
const LogsSkeleton = () => (
    <div className="logs_skeleton" role="status" aria-label="Loading">
        {WIDTHS.map((width, index) => (
            <div key={index} className="logs_skeleton_row">
                <Skeleton width={8} height={8} circle />
                <Skeleton width={96} height={12} />
                <Skeleton width={width} height={12} />
                <Skeleton
                    width={64}
                    height={12}
                    className="logs_skeleton_time"
                />
            </div>
        ))}
    </div>
);

export default LogsSkeleton;

'use client';

import Highlight from '../../components/Ui/Highlight';
import { Step, Steps } from '../../components/Ui/Steps';
import { Pill, type PillTone } from '../../components/Ui/Panel';

import { describeDetails, statusTone } from './logFormat';
import { LogCard, RawData } from './LogSteps';
import { TimingBreakdown } from './LogTiming';
import { LEVELS, levelOf, typeOf, type LogTone } from './logTypes';
import { formatMoment } from './DashboardParts/format';

/** Names of the people and the post of an event, when they still exist. */
export const namesOf = (log: any, users: any[], posts: any[]) => {
    const data = log.data ?? {};
    const nickOf = (id: any) =>
        users.find((user) => user._id === String(id))?.nick_name;

    return {
        user: nickOf(data.user),
        target: nickOf(data.target_user ?? data.updated_user),
        post: posts.find((post) => post._id === data.post)?.title,
    };
};

const TYPE_TONES: Partial<Record<LogTone, PillTone>> = {
    create: 'success',
    register: 'success',
    delete: 'danger',
    error: 'danger',
};

const LogDetails = ({ log, names, setFilter }: any) => {
    const details = describeDetails(log, formatMoment, names);
    const level = levelOf(log);
    const type = typeOf(log);
    const status = log.data?.status;
    // The level is stricter than the type: a warning is not red.
    const typeTone =
        level === 'error'
            ? 'danger'
            : level === 'warn'
              ? 'warning'
              : TYPE_TONES[type.tone];

    return (
        <div className="log_details">
            {details.route || level !== 'info' || status ? (
                <div className="log_details_header">
                    {details.route ? (
                        <>
                            <Pill mono>{details.route.method}</Pill>
                            <span className="log_details_path">
                                <Highlight>{details.route.path}</Highlight>
                            </span>
                        </>
                    ) : null}
                    {level !== 'info' ? (
                        <Pill tone={level === 'error' ? 'danger' : 'warning'}>
                            {LEVELS[level]}
                        </Pill>
                    ) : null}
                    {status ? (
                        <Pill tone={statusTone(status)}>{status}</Pill>
                    ) : null}
                </div>
            ) : null}

            <Steps>
                {details.request.length ? (
                    <Step title="Request received" meta={details.time}>
                        <LogCard rows={details.request} />
                    </Step>
                ) : null}

                <Step
                    title="Event"
                    meta={
                        <Pill
                            tone={typeTone}
                            className={typeTone ? '' : 'log_type_regular'}
                        >
                            {type.title}
                        </Pill>
                    }
                >
                    <LogCard rows={details.facts} setFilter={setFilter} />
                </Step>

                {details.timing ? (
                    <Step
                        title="Timing"
                        meta={
                            details.requestId
                                ? `request ${details.requestId}`
                                : undefined
                        }
                    >
                        <TimingBreakdown timing={details.timing} />
                    </Step>
                ) : null}

                {details.changes.length ? (
                    <Step title="What changed">
                        <LogCard
                            rows={details.changes.map((change: any) => ({
                                label: change.label,
                                value: '',
                                change: {
                                    kind: 'text',
                                    from: change.from,
                                    to: change.to,
                                },
                            }))}
                        />
                    </Step>
                ) : null}

                {details.error.length || details.stack ? (
                    <Step title="Error" tone="error">
                        <LogCard rows={details.error}>
                            {details.stack ? (
                                <pre className="log_pre log_pre_error">
                                    <Highlight>{details.stack}</Highlight>
                                </pre>
                            ) : null}
                        </LogCard>
                    </Step>
                ) : null}
            </Steps>

            <RawData value={log} />
        </div>
    );
};

export default LogDetails;

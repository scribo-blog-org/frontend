'use client';

import { useContext, useEffect, useState } from 'react';
import { Navigate, useParams } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import {
    getPublicSupportRequest,
    replyPublicSupportRequest,
    updateSupportRequestStatus,
} from '../../api/support.api';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import {
    SUPPORT_STATUSES,
    kindLabel,
    statusLabel,
    statusTone,
} from './constants';
import { format_date_time } from '../../utils/format';

import { useGoBack } from '../../hooks/useGoBack';
import { Pill } from '../../components/Ui/Panel';
import Field from '../../components/Ui/Field/index';
import RichInputField from '../../components/RichInputField';
import RichText from '../../components/RichText';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import ActionButton from '../../components/Ui/ActionButton';
import DropDown from '../../components/Ui/DropDown';
import { Step, Steps, type StepTone } from '../../components/Ui/Steps';
import Loading from '../../components/Ui/Loading';
import UserBadge from '../../components/UserBadge/index';

import ArrowLeftIcon from '../../assets/svg/arrow-left.svg';

import { requestSteps } from './requestSteps';

import '../AdminPanel/RequestDetail.scss';
import './Support.scss';

const canManageSupport = (profile: any) =>
    ['admin', 'tech_admin'].includes(profile?.role);

const StatusBadge = ({ status }: any) => (
    <Pill tone={statusTone(status)}>{statusLabel(status)}</Pill>
);

// The point of a status step has the color of the new status.
const STATUS_NODES: Record<string, StepTone> = {
    in_review: 'warning',
    reviewed: 'success',
};

const StaffName = ({ admin }: any) =>
    admin ? (
        <UserBadge data={admin} />
    ) : (
        <span className="support_request_detail_author">Scribo team</span>
    );

const RequesterName = ({ item, showEmail }: any) => {
    if (item.requester) {
        return <UserBadge data={item.requester} />;
    }

    return (
        <span className="support_request_detail_author">
            {showEmail && item.email ? item.email : 'Request author'}
        </span>
    );
};

const SupportRequestPage = () => {
    const { key } = useParams();
    const { profile, showToast } = useContext(AppContext);
    const [item, setItem] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [reply, setReply] = useState<any>('');
    const [error, setError] = useState<any>(null);
    const [sending, setSending] = useState<any>(false);
    const [statusSaving, setStatusSaving] = useState<any>(false);

    const isStaff = canManageSupport(profile);
    const canReply = Boolean(item?.can_reply);
    const showStatus = item?.status != null;
    const goBack = useGoBack(
        isStaff
            ? '/admin-panel?tab=support'
            : item?.is_owner
              ? '/support/mine'
              : '/support',
    );

    useEffect(() => {
        let cancelled = false;

        const fetchItem = async () => {
            const result = await getPublicSupportRequest(key);

            if (cancelled) {
                return;
            }

            if (!result.status) {
                showToast({ type: 'error', message: result.message });
                setItem(null);
                setLoading(false);
                return;
            }

            setItem(result.data);
            setLoading(false);
        };

        fetchItem();

        return () => {
            cancelled = true;
        };
    }, [key, showToast, profile?.role]);

    const handleReply = async () => {
        if (sending) {
            return;
        }
        if (!reply.trim()) {
            setError('Write a message');
            return;
        }
        if (reply.length > FIELD_LIMITS.supportReply.max) {
            setError(
                `Message must be at most ${FIELD_LIMITS.supportReply.max} characters`,
            );
            return;
        }

        setSending(true);
        try {
            const result = await replyPublicSupportRequest(key, reply.trim());

            if (!result.status) {
                showToast({
                    type: 'error',
                    message: result.message || 'Could not send the message',
                });
                if (result?.errors?.body?.replyText?.message) {
                    setError(result.errors.body.replyText.message);
                }
                return;
            }

            setItem(result.data);
            setReply('');
            setError(null);
            showToast({
                type: 'success',
                message: isStaff ? 'Reply sent' : 'Message added',
            });
        } catch {
            showToast({
                type: 'error',
                message: 'Could not send the message',
            });
        } finally {
            setSending(false);
        }
    };

    const handleStatus = async (status: any) => {
        if (!item?._id || status === item.status || statusSaving) {
            return;
        }

        const previous = item;
        setItem({ ...item, status });
        setStatusSaving(true);
        try {
            const result = await updateSupportRequestStatus(item._id, status);

            if (!result.status) {
                setItem(previous);
                showToast({
                    type: 'error',
                    message: result.message || 'Could not update the status',
                });
                return;
            }

            setItem(result.data);
            showToast({ type: 'success', message: 'Status updated' });
        } catch {
            setItem(previous);
            showToast({
                type: 'error',
                message: 'Could not update the status',
            });
        } finally {
            setStatusSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="support_request_detail">
                <Loading size={40} />
            </div>
        );
    }

    if (!item) {
        return <Navigate href="/404" replace />;
    }

    const requesterName = <RequesterName item={item} showEmail={isStaff} />;

    return (
        <div className="support_request_detail">
            <div className="support_request_detail_top">
                <ActionButton
                    disabled={sending || statusSaving}
                    onClick={goBack}
                >
                    <ArrowLeftIcon aria-hidden="true" />
                    Back
                </ActionButton>
                <div className="support_request_detail_tags">
                    {item._id ? (
                        <span className="support_request_detail_reference">
                            #{String(item._id).slice(-6).toUpperCase()}
                        </span>
                    ) : null}
                    {showStatus && isStaff ? (
                        <DropDown
                            className="support_request_detail_status"
                            options={SUPPORT_STATUSES}
                            value={item.status}
                            onChange={handleStatus}
                            disabled={sending || statusSaving}
                            renderOption={(option: any) => (
                                <StatusBadge status={option.value} />
                            )}
                        />
                    ) : showStatus ? (
                        <StatusBadge status={item.status} />
                    ) : null}
                </div>
            </div>

            <Steps>
                <Step
                    title="Request created"
                    meta={format_date_time(item.created_date)}
                >
                    <div className="support_request_detail_card">
                        <dl className="support_request_detail_facts">
                            <dt>From</dt>
                            <dd>{requesterName}</dd>
                            <dt>Kind</dt>
                            <dd>{kindLabel(item.kind)}</dd>
                            {isStaff && item.requester && item.email ? (
                                <>
                                    <dt>Email</dt>
                                    <dd>{item.email}</dd>
                                </>
                            ) : null}
                        </dl>
                        <RichText
                            className="support_request_detail_text"
                            text={item.message}
                        />
                    </div>
                </Step>

                {requestSteps(item).map(({ kind, date, entry }, index) =>
                    kind === 'status' ? (
                        <Step
                            key={`${kind}-${date}-${index}`}
                            title="Status changed"
                            tone={STATUS_NODES[entry.to]}
                            meta={format_date_time(date)}
                        >
                            <div className="support_request_detail_change">
                                <StatusBadge status={entry.from} />
                                <ArrowLeftIcon aria-label="to" />
                                <StatusBadge status={entry.to} />
                                <span className="support_request_detail_by">
                                    by <StaffName admin={entry.admin} />
                                </span>
                            </div>
                        </Step>
                    ) : (
                        <Step
                            key={`${kind}-${date}-${index}`}
                            title={
                                entry.author_type === 'staff' ? (
                                    <>
                                        <StaffName admin={entry.admin} />
                                        <Pill tone="info">Staff</Pill>
                                    </>
                                ) : (
                                    requesterName
                                )
                            }
                            meta={format_date_time(date)}
                        >
                            <div className="support_request_detail_card">
                                <RichText
                                    className="support_request_detail_text"
                                    text={entry.text}
                                />
                            </div>
                        </Step>
                    ),
                )}
            </Steps>

            {canReply ? (
                <form
                    className="support_request_detail_form"
                    onSubmit={(event: any) => {
                        event.preventDefault();
                        handleReply();
                    }}
                >
                    <Field title={isStaff ? 'Reply' : 'Message'} error={error}>
                        <RichInputField
                            preset="plain"
                            isMultiline={true}
                            multilineRows={5}
                            length={FIELD_LIMITS.supportReply.max}
                            value={reply}
                            placeholder={
                                isStaff ? 'Reply text' : 'Add to the request'
                            }
                            onChange={(event: any) =>
                                setReply(event.target.value)
                            }
                            onFocus={() => setError(null)}
                            error={error}
                            disabled={sending}
                        />
                    </Field>
                    <PrimaryButton
                        type="submit"
                        isLoading={sending}
                        disabled={statusSaving}
                    >
                        Send
                    </PrimaryButton>
                </form>
            ) : (
                <p className="support_request_detail_empty">
                    {item.closed
                        ? 'The request is reviewed and new replies are closed.'
                        : 'Only administrators can reply. To write in the thread, send a request from your account.'}
                </p>
            )}
        </div>
    );
};

export default SupportRequestPage;

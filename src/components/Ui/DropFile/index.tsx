'use client';

import { useEffect, useState, useRef } from 'react';

import './DropFile.scss';

import { mediaUrl } from '../../../utils/image';
import { useOverlayPresence } from '../useOverlayEnter';
import DeleteIcon from '../../../assets/svg/delete.svg';
import WarningIcon from '../../../assets/svg/warning-icon.svg';
import UploadFileIcon from '../../../assets/svg/upload-file-icon.svg';

// --dur plus the frames before the fade starts.
const PREVIEW_FADE_MS = 360;

const DropFile = ({
    value,
    previewUrl = null,
    setValue,
    onChange,
    background = null,
    dropFileType,
    errors,
    fileTypes,
    addNewErrors,
    clearErrors,
    onRemove,
    maxSizeBytes = 4 * 1024 * 1024,
    typeError = 'Incorrect type of file!',
    sizeError = 'Max size of image must be 4 mb!',
    disabled = false,
}: any) => {
    const setFile = onChange ?? setValue;
    const [preview, setPreview] = useState<any>(null);
    // The picture on screen: outlives `preview` by its fade out, and fades in
    // only once it has loaded.
    const [shown, setShown] = useState<{ src: string; name: string } | null>(
        null,
    );
    const [isLoaded, setIsLoaded] = useState(false);
    const [isPreviewHidden, setIsPreviewHidden] = useState<any>(false);
    const [isDragged, setIsDragged] = useState<any>(false);
    const fileRef = useRef<any>(null);
    const inputRef = useRef<any>(null);
    const lastPreviewUrlRef = useRef(previewUrl);
    const disabledRef = useRef(disabled);
    disabledRef.current = disabled;

    useEffect(() => {
        if (lastPreviewUrlRef.current !== previewUrl) {
            lastPreviewUrlRef.current = previewUrl;
            setIsPreviewHidden(false);
        }
    }, [previewUrl]);

    useEffect(() => {
        if (value instanceof File) {
            const url = URL.createObjectURL(value);
            setIsPreviewHidden(false);
            setPreview(url);

            return () => URL.revokeObjectURL(url);
        }

        if (previewUrl && !isPreviewHidden) {
            setPreview(mediaUrl(previewUrl));
            return;
        }

        setPreview(null);
    }, [value, previewUrl, isPreviewHidden]);

    const fileName =
        value instanceof File
            ? value.name
            : typeof value === 'string'
              ? value.split('/').pop() || ''
              : 'Selected file';

    if (preview && shown?.src !== preview) {
        setShown({ src: preview, name: fileName });
    }

    useEffect(() => {
        if (preview) {
            return;
        }
        const timer = setTimeout(() => {
            setShown(null);
            setIsLoaded(false);
        }, PREVIEW_FADE_MS);
        return () => clearTimeout(timer);
    }, [preview]);

    // Waits for a painted frame: a local file can load before the first one,
    // and then there would be nothing to fade from.
    const { visible: isPreviewVisible } = useOverlayPresence(
        Boolean(preview) && isLoaded,
    );

    const validateImage = (file: any) => {
        const errors: any[] = [];

        if (
            dropFileType &&
            dropFileType.trim() !== '' &&
            !new RegExp(dropFileType).test(file.type)
        ) {
            errors.push(typeError);
        }

        if (file.size > maxSizeBytes) {
            errors.push(sizeError);
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    };

    const setFileHandler = (e: any) => {
        const file = e.currentTarget.files[0];
        if (!file) return;

        const validation = validateImage(file);

        if (validation.isValid) {
            setFile(file);
            clearErrors?.();
        } else {
            addNewErrors?.(validation.errors);
        }
    };

    useEffect(() => {
        if (!fileRef.current) return;

        const el = fileRef.current;

        const handleDragIn = (e: any) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragged(true);
        };

        const handleDragOut = (e: any) => {
            e.preventDefault();
            e.stopPropagation();
            // Moving over a child is not leaving the field.
            if (!el.contains(e.relatedTarget)) {
                setIsDragged(false);
            }
        };

        const handleDrag = (e: any) => {
            e.preventDefault();
            e.stopPropagation();
        };

        const handleDrop = (e: any) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragged(false);

            if (!disabledRef.current && e.dataTransfer.files.length > 0) {
                setFile(e.dataTransfer.files[0]);
            }
        };

        el.addEventListener('dragenter', handleDragIn);
        el.addEventListener('dragleave', handleDragOut);
        el.addEventListener('dragover', handleDrag);
        el.addEventListener('drop', handleDrop);

        return () => {
            el.removeEventListener('dragenter', handleDragIn);
            el.removeEventListener('dragleave', handleDragOut);
            el.removeEventListener('dragover', handleDrag);
            el.removeEventListener('drop', handleDrop);
        };
    }, [setFile]);

    return (
        <>
            <div
                ref={fileRef}
                className={`drop_file app-transition${isDragged ? ' drop_file_dragged' : ''}${disabled ? ' drop_file_disabled' : ''}${isPreviewVisible ? ' drop_file_filled' : ''} ${
                    errors ? 'drop_file_incorrect_field' : ''
                }`}
            >
                <div className="drop_file_info">
                    {background ?? (
                        <>
                            <UploadFileIcon className="drop_file_info_upload_icon app-transition" />
                            <p className="drop_file_info_main_text">
                                Choose a file or drop it here
                            </p>
                            <p className="drop_file_info_help_text">
                                {fileTypes}
                            </p>
                            <div className="drop_file_info_select app-transition">
                                Choose
                            </div>
                        </>
                    )}
                </div>
                {preview ? null : (
                    <input
                        className="image_input"
                        type="file"
                        accept={dropFileType}
                        onChange={setFileHandler}
                        disabled={disabled}
                        ref={inputRef}
                    />
                )}
                {shown ? (
                    <div className="drop_file_preview" inert={!preview}>
                        <img
                            src={shown.src}
                            alt=""
                            onLoad={() => setIsLoaded(true)}
                            // Still shown, so a broken picture can be removed.
                            onError={() => setIsLoaded(true)}
                        />
                        <div className="remove_image app-transition blurred">
                            <p>{shown.name}</p>
                            <button
                                type="button"
                                disabled={disabled}
                                className="remove_image_button"
                                aria-label="Remove the picture"
                                onClick={(e: any) => {
                                    e.preventDefault();
                                    inputRef.current &&
                                        (inputRef.current.value = '');
                                    setIsPreviewHidden(true);
                                    setPreview(null);
                                    setFile(null);
                                    onRemove?.();
                                }}
                            >
                                <DeleteIcon />
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>

            {Array.isArray(errors) && (
                <div
                    className={`drop_file_error_messages ${errors.length ? 'show' : ''}`}
                >
                    {errors.map((error: any, index: any) => (
                        <div key={index} className="drop_file_error_message">
                            <WarningIcon className="drop_file_error_message_logo" />
                            <p>{error}</p>
                        </div>
                    ))}
                </div>
            )}
        </>
    );
};

export default DropFile;

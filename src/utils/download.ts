/** Hands a file made or fetched in the page to the browser's downloads. */
export const saveFile = (file: Blob, name: string) => {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');

    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};

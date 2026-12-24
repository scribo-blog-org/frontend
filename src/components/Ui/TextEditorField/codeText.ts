/** Text of a code block or inline code: no mentions, hashtags or suggestions. */
export const $isCodeText = (node: any) =>
    node.getParent()?.getType() === 'code' || node.hasFormat('code');

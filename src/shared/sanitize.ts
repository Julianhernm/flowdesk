import sanitizeHTML from "sanitize-html";

export function sanitizeUserInput(input: string): string {
    return sanitizeHTML(input, {
        allowedTags: [], // remove all HTML tags
        allowedAttributes: {}
    })
}
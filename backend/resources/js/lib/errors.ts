/** Read a server error key that is not a form field (e.g. "form" for business-rule refusals). */
export const formErr = (f: { errors: object }, key = 'form'): string | undefined => (f.errors as Record<string, string | undefined>)[key];

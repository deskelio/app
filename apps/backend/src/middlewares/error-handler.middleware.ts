import type { ErrorRequestHandler } from 'express'
import { HttpError } from '../utils/http-errors'
import { clearSessionCookie } from '../utils/session'

export const errorMiddleware: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof HttpError && error.statusCode >= 400 && error.statusCode < 500) {
        if (error.message === 'USER_DISABLED') {
            clearSessionCookie(res);
        }
        
        return res.status(error.statusCode).json({ code: error.message });
    }

    if (error?.type === 'entity.parse.failed' && error instanceof SyntaxError) {
        return res.status(400).json({ code: 'INVALID_JSON' });
    }

    if (error?.type === 'entity.too.large' && error.status === 413) {
        return res.status(413).json({ code: 'PAYLOAD_TOO_LARGE' });
    }

    console.error('Unhandled request error:', error);

    return res.status(500).json({ code: 'SERVER_ERROR' });
};

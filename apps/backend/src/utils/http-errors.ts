export class HttpError extends Error {
    statusCode: number;

    constructor(statusCode: number, message: string, name = 'HttpError') {
        super(message);
        this.name = name;
        this.statusCode = statusCode;
    }
}

export class HttpNotFoundError extends HttpError {
    constructor(message = 'NOT_FOUND') {
        super(404, message, 'NOT_FOUND');
    }
}

export class HttpConflictError extends HttpError {
    constructor(message = 'CONFLICT') {
        super(409, message, 'CONFLICT');
    }
}

export class HttpUnauthorizedError extends HttpError {
    constructor(message = 'UNAUTHORIZED') {
        super(401, message, 'UNAUTHORIZED');
    }
}

export class HttpForbiddenError extends HttpError {
    constructor(message = 'FORBIDDEN') {
        super(403, message, 'FORBIDDEN');
    }
}

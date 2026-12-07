import { createServer as createHttpServer } from 'http'
import cookieParser from 'cookie-parser'
import express from 'express'
import cors from 'cors'
import { apiRateLimiter } from './middlewares/rate-limit.middleware'
import { errorMiddleware } from './middlewares/error-handler.middleware'
import { allowedOrigins, csrfMiddleware } from './middlewares/csrf.middleware'
import { AppDataSource } from './db'
import { config } from './config'
import routes from './routes'
import { imageDirectory } from './utils/image'
import { maintenanceMiddleware } from './middlewares/maintenance.middleware'

export const createServer = () => {
    const app = express();
    app.disable('x-powered-by');

    const trustedProxies = config.TRUST_PROXY;
    if (trustedProxies.length) {
        app.set('trust proxy', trustedProxies);
    }

    app.get('/health', (_req, res) => {
        res.status(AppDataSource.isInitialized ? 200 : 503).json({
            status: AppDataSource.isInitialized ? 'ok' : 'unavailable'
        });
    });

    app.use(cors({
        origin: allowedOrigins,
        credentials: true
    }));

    app.use('/public/images', express.static(imageDirectory, {
        dotfiles: 'deny',
        index: false,
        maxAge: '1y',
        immutable: true,
        setHeaders: (res) => {
            res.setHeader('X-Content-Type-Options', 'nosniff');
        }
    }));

    app.use(cookieParser());
    app.use('/api', apiRateLimiter, csrfMiddleware, maintenanceMiddleware);

    app.use(express.json());
    app.use(routes);
    app.use(errorMiddleware);

    return createHttpServer(app);
};

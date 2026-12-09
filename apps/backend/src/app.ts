import { createServer } from './server'
import { AppDataSource } from './db'
import { Gateway } from './wss/gateway'
import { printBanner } from './utils/banner'
import { config } from './config'
import { AuthService } from './services/auth.service'
import { SiteStatusService } from './services/site-status.service'

printBanner();

try {
    await SiteStatusService.load();
    await AppDataSource.initialize();
    console.log('Database: 🫡');

    await AuthService.removeExpiredSessions();
    setInterval(() => {
        void AuthService.removeExpiredSessions().catch((error) => console.error('Session cleanup:', error));
    }, 60 * 60 * 1000).unref();

    const port = config.PORT;
    const server = createServer();
    server.once('close', () => SiteStatusService.dispose());
    new Gateway(server);

    server.on('error', (error) => {
        console.error('HTTP:', error);
        process.exit(1);
    });

    server.listen(port, () => {
        console.log(`API: http://localhost:${port}`);
        console.log('━'.repeat(35));
    });
} catch (err) {
    console.error('Startup:', err);
    process.exit(1);
}

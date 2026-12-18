import { createServer } from './server'
import { AppDataSource } from './db'
import { Gateway } from './wss/gateway'
import { printBanner } from './utils/banner'
import { config } from './config'
import { MaintenanceService } from './services/maintenance.service'
import { startCrons, stopCrons } from './cron'

printBanner();

try {
    await MaintenanceService.load();
    await AppDataSource.initialize();
    console.log('Database: 🫡');

    const port = config.PORT;
    const server = createServer();
    
    server.once('close', () => {
        MaintenanceService.dispose();
        stopCrons();
    });

    new Gateway(server);

    server.on('error', (error) => {
        console.error('HTTP:', error);
        process.exit(1);
    });

    server.listen(port, () => {
        console.log(`API: http://localhost:${port}`);
        console.log('━'.repeat(35));
        startCrons();
    });
} catch (err) {
    console.error('Startup:', err);
    process.exit(1);
}

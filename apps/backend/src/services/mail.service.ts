import nodemailer from 'nodemailer'
import { config } from '../config'

export class MailService {
    static async sendAccountToken(email: string, purpose: 'reset' | 'verify', token: string) {
        const link = `${config.APP_URL}/account/${purpose}?token=${encodeURIComponent(token)}`;
        const message = {
            from: config.SMTP_FROM,
            to: email,
            subject: purpose === 'reset'
                ? 'Deskelio - Réinitialisation du mot de passe'
                : 'Deskelio - Vérification de votre adresse e-mail',
            text: `${purpose === 'reset' ? 'Pour réinitialiser votre mot de passe' : 'Pour vérifier votre adresse e-mail'}, ouvrez ce lien :\n\n${link}\n\nCe lien est à usage unique et expire dans ${purpose === 'reset' ? '30 minutes' : '24 heures'}. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.`
        };

        if (config.MAIL_TYPE === 'LOG') {
            return console.log('[MAIL:LOG]', message);
        }

        const transport = nodemailer.createTransport({
            host: config.SMTP_HOST,
            port: config.SMTP_PORT,
            secure: config.SMTP_SECURE,
            auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } : undefined,
            requireTLS: !config.SMTP_SECURE
        });
        await transport.sendMail(message);
    }
}

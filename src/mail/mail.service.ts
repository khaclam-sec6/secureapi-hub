import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? 'localhost',
    port: Number(process.env.SMTP_PORT ?? 1025),
    secure: false,
  });

  // Mail delivery must never break auth flows (e.g. SMTP down in CI):
  // failures are logged, the token itself remains valid in the database.
  private async send(to: string, subject: string, text: string) {
    try {
      await this.transporter.sendMail({
        from: process.env.MAIL_FROM ?? 'no-reply@secureapi.dev',
        to,
        subject,
        text,
      });
      this.logger.log(`Email sent to ${to}: ${subject}`);
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}: ${(error as Error).message}`);
    }
  }

  sendPasswordReset(email: string, token: string) {
    return this.send(
      email,
      'SecureAPI Hub — password reset',
      `Use this token within 30 minutes to reset your password: ${token}`,
    );
  }

  sendEmailVerification(email: string, token: string) {
    return this.send(
      email,
      'SecureAPI Hub — verify your email',
      `Use this token within 24 hours to verify your email: ${token}`,
    );
  }
}

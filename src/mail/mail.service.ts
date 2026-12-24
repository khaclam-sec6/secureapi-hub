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

  async sendPasswordReset(email: string, token: string) {
    await this.transporter.sendMail({
      from: process.env.MAIL_FROM ?? 'no-reply@secureapi.dev',
      to: email,
      subject: 'SecureAPI Hub — password reset',
      text: `Use this token within 30 minutes to reset your password: ${token}`,
    });
    this.logger.log(`Password reset email sent to ${email}`);
  }

  async sendEmailVerification(email: string, token: string) {
    await this.transporter.sendMail({
      from: process.env.MAIL_FROM ?? 'no-reply@secureapi.dev',
      to: email,
      subject: 'SecureAPI Hub — verify your email',
      text: `Use this token within 24 hours to verify your email: ${token}`,
    });
    this.logger.log(`Verification email sent to ${email}`);
  }
}

import * as dotenv from 'dotenv';
dotenv.config();

export default () => ({
  port: parseInt(process.env.PORT, 10) || 3000,
  dbUrl: process.env.DB_URL,
  environment: process.env.NODE_ENV,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtAcessExpirationMinutes: 60,
  jwtRefreshExpirationDays: 90,
  otpExpirationMinutes: 10,
  mail: {
    smtpHost: process.env.MAIL_SMTP_HOST,
    smtpUsername: process.env.MAIL_SMTP_USERNAME,
    smtpPassword: process.env.MAIL_SMTP_PASSWORD,
  },
  onesignal: {
    appId: process.env.ONESIGNAL_APP_ID,
    restApiKey: process.env.ONESIGNAL_REST_API_KEY
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  }
});

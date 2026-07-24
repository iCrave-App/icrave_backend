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
  },
  agora: {
    orgName: process.env.AGORA_ORG_NAME,
    baseUrl: process.env.AGORA_BASE_URL,
    appName: process.env.AGORA_APP_NAME,
    appID: process.env.AGORA_APP_ID,
    appKey: process.env.AGORA_APP_KEY,
    appCertificate: process.env.AGORA_APP_CERTIFICATE,
    expirationTimeInSeconds: 3600
  },
  revenueCat: {
    apiKey: process.env.REVENUECAT_API_KEY,
    webhookSecret: process.env.REVENUECAT_WEBHOOK_SECRET,
    baseUrl: process.env.REVENUECAT_BASE_URL || 'https://api.revenuecat.com/v1',
    environment: process.env.REVENUECAT_ENVIRONMENT || 'production',
  },
  googlePlaces: {
    apiKey: process.env.GOOGLE_PLACES_API_KEY,
  },
});

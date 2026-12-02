import * as dotenv from 'dotenv';
dotenv.config();

export default () => ({
  port: parseInt(process.env.PORT, 10) || 3000,
  dbUrl: process.env.DB_URL,
  redisUrl: process.env.REDIS_URL,
  environment: process.env.NODE_ENV || 'development',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtAcessExpirationMinutes: parseInt(process.env.JWT_ACCESS_EXPIRATION_MINUTES, 10) || 60,
  jwtRefreshExpirationDays: parseInt(process.env.JWT_REFRESH_EXPIRATION_DAYS, 10) || 90,
  otpExpirationMinutes: parseInt(process.env.OTP_EXPIRATION_MINUTES, 10) || 10,
  security: {
    allowedOrigins: process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
      : [],
    bullBoardUser: process.env.BULL_BOARD_USER || '',
    bullBoardPass: process.env.BULL_BOARD_PASS || '',
    demoTestPhone: process.env.DEMO_TEST_PHONE || '',
    demoTestOtp: process.env.DEMO_TEST_OTP || '',
  },
  mail: {
    smtpHost: process.env.MAIL_SMTP_HOST,
    smtpPort: parseInt(process.env.MAIL_SMTP_PORT, 10) || 587,
    smtpSecure: process.env.MAIL_SMTP_SECURE === 'true',
    smtpUsername: process.env.MAIL_SMTP_USERNAME,
    smtpPassword: process.env.MAIL_SMTP_PASSWORD,
    fromName: process.env.MAIL_FROM_NAME || 'iCrave',
    fromAddress: process.env.MAIL_FROM_ADDRESS || 'no-reply@icraveapp.com',
  },
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    verifyServiceSid: process.env.TWILIO_VERIFY_SERVICE_SID || '',
    fromNumber: process.env.TWILIO_PHONE_NUMBER || '',
    senderId: process.env.TWILIO_SENDER_ID || 'iCrave',
    preferWhatsAppForCountries: process.env.TWILIO_WHATSAPP_COUNTRIES
      ? process.env.TWILIO_WHATSAPP_COUNTRIES.split(',').map((c) => c.trim()).filter(Boolean)
      : [],
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    webAppUrl: process.env.WEB_APP_URL || 'https://icraveapp.com',
    priceIds: {
      gold_monthly: process.env.STRIPE_PRICE_GOLD_MONTHLY || '',
      gold_yearly: process.env.STRIPE_PRICE_GOLD_YEARLY || '',
      vip_monthly: process.env.STRIPE_PRICE_VIP_MONTHLY || '',
      vip_yearly: process.env.STRIPE_PRICE_VIP_YEARLY || '',
    },
  },
  apple: {
    clientId: process.env.APPLE_CLIENT_ID || '',
    webServiceId: process.env.APPLE_WEB_SERVICE_ID || '',
  },
  onesignal: {
    appId: process.env.ONESIGNAL_APP_ID,
    restApiKey: process.env.ONESIGNAL_REST_API_KEY,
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
    expirationTimeInSeconds: 3600,
  },
  revenueCat: {
    apiKey: process.env.REVENUECAT_PRIVATE_KEY || process.env.REVENUECAT_API_KEY,
    projectId: process.env.REVENUECAT_PROJECT_ID,
    webhookSecret: process.env.REVENUECAT_WEBHOOK_SECRET,
    baseUrl: process.env.REVENUECAT_BASE_URL || 'https://api.revenuecat.com/v2',
    environment: process.env.REVENUECAT_ENVIRONMENT || 'production',
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  },
  googlePlaces: {
    apiKey: process.env.GOOGLE_PLACES_API_KEY,
  },
});

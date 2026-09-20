const mongoose = require('mongoose');
const argon2 = require('argon2');

const DB_URL_NEW  = 'mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/new?retryWrites=true' + String.fromCharCode(38) + 'w=majority' + String.fromCharCode(38) + 'appName=icravedb';
const DB_URL_TEST = 'mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/test?retryWrites=true' + String.fromCharCode(38) + 'w=majority' + String.fromCharCode(38) + 'appName=icravedb';

const ADMIN_EMAIL    = 'admin@icrave.com';
const ADMIN_PASSWORD = 'Admin@iCrave2025!';

async function checkOrSeedAdmin(dbUrl, dbLabel) {
  console.log('[' + dbLabel + '] Connecting...');
  const conn = await mongoose.createConnection(dbUrl).asPromise();
  const UserColl = conn.collection('users');
  const existingAdmin = await UserColl.findOne({ accountType: 'admin' });
  if (existingAdmin) {
    console.log('[' + dbLabel + '] Admin EXISTS:');
    console.log('  ID:      ' + existingAdmin._id);
    console.log('  Name:    ' + (existingAdmin.firstName || '') + ' ' + (existingAdmin.lastName || ''));
    console.log('  Email:   ' + existingAdmin.email);
    console.log('  Status:  ' + existingAdmin.accountStatus);
    console.log('  Note: password is argon2-hashed, not recoverable from DB.');
  } else {
    console.log('[' + dbLabel + '] No admin found. Seeding...');
    const hashedPassword = await argon2.hash(ADMIN_PASSWORD);
    await UserColl.insertOne({
      firstName: 'iCrave',
      lastName: 'Admin',
      email: ADMIN_EMAIL,
      password: hashedPassword,
      accountType: 'admin',
      accountStatus: 'active',
      isEmailVerified: true,
      isPhoneVerified: true,
      isVerified: true,
      verificationStatus: 'approved',
      verificationRejectionCount: 0,
      hasCompletedProfile: true,
      deleted: false,
      pictures: [],
      interests: [],
      physicalAppearance: [],
      onboardingResponses: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('[' + dbLabel + '] Admin seeded!');
    console.log('  Email:    ' + ADMIN_EMAIL);
    console.log('  Password: ' + ADMIN_PASSWORD);
    console.log('  ** IMPORTANT: Change this password after first login! **');
  }
  await conn.close();
}

async function run() {
  try {
    await checkOrSeedAdmin(DB_URL_NEW,  'new  DB');
    await checkOrSeedAdmin(DB_URL_TEST, 'test DB');
    console.log('Done.');
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message || err);
    process.exit(1);
  }
}

run();

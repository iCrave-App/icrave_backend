import * as mongoose from 'mongoose';
import * as argon2 from 'argon2';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load env variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

const dbUrl = process.env.DB_URL;
if (!dbUrl) {
  console.error('❌ DB_URL not found in .env file!');
  process.exit(1);
}

async function seedAdmin() {
  console.log('🔄 Connecting to MongoDB...');
  try {
    await mongoose.connect(dbUrl);
    console.log('✅ Connected to MongoDB.');

    // Define simple schema matching your user collections
    const UserSchema = new mongoose.Schema({
      firstName: String,
      lastName: String,
      email: { type: String, unique: true },
      password: { type: String, select: true },
      isEmailVerified: Boolean,
      isPhoneVerified: Boolean,
      accountType: String,
      accountStatus: String,
      deleted: { type: Boolean, default: false }
    }, { collection: 'users' });

    const UserModel = mongoose.model('User', UserSchema);

    // Check if any admin user exists
    const adminEmail = 'admin@icrave.com';
    const existingAdmin = await UserModel.findOne({ email: adminEmail });

    if (existingAdmin) {
      console.log(`ℹ️ Admin user with email "${adminEmail}" already exists. No action taken.`);
    } else {
      console.log('🔄 Seeding default Admin user...');
      const hashedPassword = await argon2.hash('AdminPassword123!');
      
      await UserModel.create({
        firstName: 'Admin',
        lastName: 'Charles',
        email: adminEmail,
        password: hashedPassword,
        isEmailVerified: true,
        isPhoneVerified: true,
        accountType: 'admin',
        accountStatus: 'active',
        deleted: false
      });
      
      console.log('🎉 Default Admin user seeded successfully!');
      console.log(`📧 Email: ${adminEmail}`);
      console.log('🔑 Password: AdminPassword123!');
    }
  } catch (error) {
    console.error('❌ Seeding failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB.');
  }
}

seedAdmin();

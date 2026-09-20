const mongoose = require('mongoose');
const argon2 = require('argon2');

const DB_NEW  = 'mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/new?retryWrites=true&w=majority&appName=icravedb';
const DB_TEST = 'mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/test?retryWrites=true&w=majority&appName=icravedb';
const NEW_PASSWORD = 'Admin@iCrave2025!';

async function reset(dbUrl, label) {
  console.log(label + ' connecting...');
  const conn = await mongoose.createConnection(dbUrl).asPromise();
  const hash = await argon2.hash(NEW_PASSWORD);
  const upd = { password: hash, updatedAt: new Date() };
  const r = await conn.collection('users').updateOne({ accountType: 'admin' }, { $set: upd });
  console.log(label + ' modified: ' + r.modifiedCount);
  await conn.close();
}

(async () => {
  try {
    await reset(DB_NEW,  '[new  DB]');
    await reset(DB_TEST, '[test DB]');
    console.log('');
    console.log('Done! Credentials:');
    console.log('  Email:    icraveadmin@mailinator.com');
    console.log('  Password: ' + NEW_PASSWORD);
    process.exit(0);
  } catch(e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
})();

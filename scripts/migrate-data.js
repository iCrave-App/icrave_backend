const { MongoClient } = require('mongodb');

// Configuration
const SOURCE_DB_URL = 'mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/?retryWrites=true&w=majority&appName=icravedb';
const TARGET_DB_URL = 'mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/new?retryWrites=true&w=majority&appName=icravedb';

// Collections to migrate
const COLLECTIONS = [
  'users',
  'conversations',
  'messages',
  'matches',
  'notifications',
  'settings'
];

async function migrateData() {
  let sourceClient, targetClient;

  try {
    // Connect to both databases
    console.log('Connecting to source database...');
    sourceClient = new MongoClient(SOURCE_DB_URL);
    await sourceClient.connect();
    const sourceDb = sourceClient.db();

    console.log('Connecting to target database...');
    targetClient = new MongoClient(TARGET_DB_URL);
    await targetClient.connect();
    const targetDb = targetClient.db();

    // Migrate each collection
    for (const collectionName of COLLECTIONS) {
      console.log(`\nMigrating collection: ${collectionName}`);

      const sourceCollection = sourceDb.collection(collectionName);
      const targetCollection = targetDb.collection(collectionName);

      // Get total count
      const totalCount = await sourceCollection.countDocuments();
      console.log(`Total documents: ${totalCount}`);

      if (totalCount === 0) {
        console.log(`Skipping empty collection: ${collectionName}`);
        continue;
      }

      // Clear target collection (optional - comment out to preserve existing data)
      // await targetCollection.deleteMany({});
      // console.log('Cleared target collection');

      // Migrate in batches
      const batchSize = 1000;
      let processed = 0;

      const cursor = sourceCollection.find({}).batchSize(batchSize);

      while (await cursor.hasNext()) {
        const batch = [];

        // Collect batch
        for (let i = 0; i < batchSize && await cursor.hasNext(); i++) {
          const doc = await cursor.next();
          batch.push(doc);
        }

        // Insert batch
        if (batch.length > 0) {
          await targetCollection.insertMany(batch, { ordered: false });
          processed += batch.length;
          console.log(`Processed: ${processed}/${totalCount} (${Math.round(processed/totalCount*100)}%)`);
        }
      }

      console.log(`✅ Completed migration of ${collectionName}: ${processed} documents`);
    }

    console.log('\n🎉 Migration completed successfully!');

  } catch (error) {
    console.error('❌ Migration failed:', error);
  } finally {
    // Close connections
    if (sourceClient) await sourceClient.close();
    if (targetClient) await targetClient.close();
  }
}

// Run migration
migrateData();
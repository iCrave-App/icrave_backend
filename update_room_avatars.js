const mongoose = require('mongoose');

const DB_URL_NEW = "mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/new?retryWrites=true&w=majority&appName=icravedb";
const DB_URL_TEST = "mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/test?retryWrites=true&w=majority&appName=icravedb";

const avatarMap = {
  // Locations & Regions
  "New York Lounge": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=300&h=300&fit=crop",
  "London Social": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=300&h=300&fit=crop",
  "Lagos Hub": "https://images.unsplash.com/photo-1596487591605-728b7d9039a7?w=300&h=300&fit=crop",
  "Tokyo Corner": "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=300&h=300&fit=crop",
  "Paris Café": "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=300&h=300&fit=crop",
  "Toronto Connect": "https://images.unsplash.com/photo-1507608869274-d3177c8bb4c7?w=300&h=300&fit=crop",
  // Age Groups
  "Gen-Z Mixer": "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=300&h=300&fit=crop",
  "Millennials Hangout": "https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?w=300&h=300&fit=crop",
  "Thriving 30s": "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=300&h=300&fit=crop",
  "Fab 40s": "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=300&h=300&fit=crop",
  // Interests & Hobbies
  "Bookworms Club": "https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?w=300&h=300&fit=crop",
  "Fitness Fanatics": "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=300&h=300&fit=crop",
  "Foodies & Chefs": "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=300&h=300&fit=crop",
  "Tech & Startups": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=300&h=300&fit=crop",
  "Movie Buffs": "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=300&h=300&fit=crop",
  "Travel Explorers": "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=300&h=300&fit=crop",
  "Games": "https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=300&h=300&fit=crop",
  "Trending": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&h=300&fit=crop",
  // Relationships & Vibes
  "Friendship Zone": "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=300&h=300&fit=crop",
  "Casual Chat": "https://images.unsplash.com/photo-1543807535-eceef0bc6599?w=300&h=300&fit=crop",
  "Deep Conversations": "https://images.unsplash.com/photo-1521791136064-7986c2920216?w=300&h=300&fit=crop",
  "LGBTQ+ Space": "https://images.unsplash.com/photo-1579202673506-ca3ce28943ef?w=300&h=300&fit=crop",
  "Night Owls": "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=300&h=300&fit=crop",
  "Flirts": "https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=300&h=300&fit=crop",
  "Party": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=300&h=300&fit=crop",
  "Hangout": "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=300&h=300&fit=crop",
  // Sports
  "Soccer": "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=300&h=300&fit=crop",
  "EPL": "https://images.unsplash.com/photo-1540747737956-37872584451a?w=300&h=300&fit=crop",
  "Laliga": "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=300&h=300&fit=crop",
  // Faith & Religion
  "Christianity": "https://images.unsplash.com/photo-1544427928-c49cd1e4b3c6?w=300&h=300&fit=crop",
  "Islam": "https://images.unsplash.com/photo-1542838132-92c53300491e?w=300&h=300&fit=crop",
  // Language & Culture
  "Hindi": "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=300&h=300&fit=crop",
  // News & Politics
  "Politics": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=300&h=300&fit=crop",
  "News": "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=300&h=300&fit=crop",
  "Foreign news": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=300&h=300&fit=crop",
  // Business & Finance
  "Business": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=300&h=300&fit=crop",
  "Forex": "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=300&h=300&fit=crop"
};

async function updateDatabaseAvatars(url, dbName) {
  console.log(`\nUpdating Avatars in Database: "${dbName}"...`);
  const conn = await mongoose.createConnection(url).asPromise();
  const RoomColl = conn.collection('chatrooms');

  let updatedCount = 0;

  for (const [roomName, avatarUrl] of Object.entries(avatarMap)) {
    const res = await RoomColl.updateOne(
      { roomName: roomName },
      { $set: { avatar: avatarUrl, updatedAt: new Date() } }
    );
    if (res.modifiedCount > 0) {
      console.log(`  -> Updated "${roomName}" with unique avatar`);
      updatedCount++;
    }
  }

  await conn.close();
  console.log(`✅ Completed "${dbName}": ${updatedCount} avatars updated.`);
}

async function run() {
  try {
    await updateDatabaseAvatars(DB_URL_NEW, 'new');
    await updateDatabaseAvatars(DB_URL_TEST, 'test');
    console.log("\n🎉 All room avatars have been updated to unique Unsplash photos!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Error updating avatars:", err);
    process.exit(1);
  }
}

run();

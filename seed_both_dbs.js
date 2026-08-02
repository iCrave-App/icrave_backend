const mongoose = require('mongoose');

const DB_URL_NEW = "mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/new?retryWrites=true&w=majority&appName=icravedb";
const DB_URL_TEST = "mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/test?retryWrites=true&w=majority&appName=icravedb";

const avatarMap = {
  "New York Lounge": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=300&h=300&fit=crop",
  "London Social": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=300&h=300&fit=crop",
  "Lagos Hub": "https://images.unsplash.com/photo-1596487591605-728b7d9039a7?w=300&h=300&fit=crop",
  "Tokyo Corner": "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=300&h=300&fit=crop",
  "Paris Café": "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=300&h=300&fit=crop",
  "Toronto Connect": "https://images.unsplash.com/photo-1507608869274-d3177c8bb4c7?w=300&h=300&fit=crop",
  "Gen-Z Mixer": "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=300&h=300&fit=crop",
  "Millennials Hangout": "https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?w=300&h=300&fit=crop",
  "Thriving 30s": "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=300&h=300&fit=crop",
  "Fab 40s": "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=300&h=300&fit=crop",
  "Bookworms Club": "https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?w=300&h=300&fit=crop",
  "Fitness Fanatics": "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=300&h=300&fit=crop",
  "Foodies & Chefs": "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=300&h=300&fit=crop",
  "Tech & Startups": "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=300&h=300&fit=crop",
  "Movie Buffs": "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=300&h=300&fit=crop",
  "Travel Explorers": "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=300&h=300&fit=crop",
  "Games": "https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=300&h=300&fit=crop",
  "Trending": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&h=300&fit=crop",
  "Friendship Zone": "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=300&h=300&fit=crop",
  "Casual Chat": "https://images.unsplash.com/photo-1543807535-eceef0bc6599?w=300&h=300&fit=crop",
  "Deep Conversations": "https://images.unsplash.com/photo-1521791136064-7986c2920216?w=300&h=300&fit=crop",
  "LGBTQ+ Space": "https://images.unsplash.com/photo-1579202673506-ca3ce28943ef?w=300&h=300&fit=crop",
  "Night Owls": "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=300&h=300&fit=crop",
  "Flirts": "https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=300&h=300&fit=crop",
  "Party": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=300&h=300&fit=crop",
  "Hangout": "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=300&h=300&fit=crop",
  "Soccer": "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=300&h=300&fit=crop",
  "EPL": "https://images.unsplash.com/photo-1540747737956-37872584451a?w=300&h=300&fit=crop",
  "Laliga": "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=300&h=300&fit=crop",
  "Christianity": "https://images.unsplash.com/photo-1544427928-c49cd1e4b3c6?w=300&h=300&fit=crop",
  "Islam": "https://images.unsplash.com/photo-1542838132-92c53300491e?w=300&h=300&fit=crop",
  "Hindi": "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=300&h=300&fit=crop",
  "Politics": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=300&h=300&fit=crop",
  "News": "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=300&h=300&fit=crop",
  "Foreign news": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=300&h=300&fit=crop",
  "Business": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=300&h=300&fit=crop",
  "Forex": "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=300&h=300&fit=crop"
};

const categoriesToSeed = [
  {
    name: "Locations & Regions",
    description: "Connect with people in your city or region",
    rooms: [
      { name: "New York Lounge", description: "The city that never sleeps. Connect here!" },
      { name: "London Social", description: "Pip pip! Chat with Londoners here." },
      { name: "Lagos Hub", description: "Eko o ni baje! The heartbeat of Africa connects here." },
      { name: "Tokyo Corner", description: "Neon lights and deep conversations. Konnichiwa!" },
      { name: "Paris Café", description: "Romance, art, and French coffee chats." },
      { name: "Toronto Connect", description: "From the 6ix with love. Meet up here!" }
    ]
  },
  {
    name: "Age Groups",
    description: "Rooms for peers of similar generations",
    rooms: [
      { name: "Gen-Z Mixer", description: "No cap, this room is bussin. Vibes only!" },
      { name: "Millennials Hangout", description: "Avocado toast, nostalgic chat, and connections." },
      { name: "Thriving 30s", description: "Balancing life, career, and premium social discovery." },
      { name: "Fab 40s", description: "Life begins at 40. Classy chats and connections." }
    ]
  },
  {
    name: "Interests & Hobbies",
    description: "Find your tribe based on what you love doing",
    rooms: [
      { name: "Bookworms Club", description: "For the love of literature, fiction, and deep ideas." },
      { name: "Fitness Fanatics", description: "Gym buffs, runners, yoga lovers - share your progress!" },
      { name: "Foodies & Chefs", description: "Recipes, restaurant recs, and food adventures." },
      { name: "Tech & Startups", description: "Coders, founders, and tech enthusiasts talking future." },
      { name: "Movie Buffs", description: "From Hollywood blockbusters to indie cinema." },
      { name: "Travel Explorers", description: "Wanderlust stories and tips for your next trip." },
      { name: "Games", description: "Discuss, play, and connect over video games, board games, and esports." },
      { name: "Trending", description: "What's hot right now? Viral topics, internet trends, and pop culture." }
    ]
  },
  {
    name: "Relationships & Vibes",
    description: "Define your vibe and what you are looking for",
    rooms: [
      { name: "Friendship Zone", description: "Just looking for wholesome, platonic connections." },
      { name: "Casual Chat", description: "Easygoing chats with no pressure." },
      { name: "Deep Conversations", description: "Skip the small talk. Let's discuss life's big questions." },
      { name: "LGBTQ+ Space", description: "Safe, inclusive, and pride-filled lounge." },
      { name: "Night Owls", description: "Late-night chats for those who stay up till dawn." },
      { name: "Flirts", description: "Playful banter, dating chats, and romantic connections." },
      { name: "Party", description: "Celebrate, host, and talk about parties, events, and nightlife." },
      { name: "Hangout", description: "A casual space to chill, meet friends, and have relaxed conversations." }
    ]
  },
  {
    name: "Sports",
    description: "All things athletics, football, leagues, and tournaments",
    rooms: [
      { name: "Soccer", description: "The beautiful game! Discuss leagues, tournaments, and world football." },
      { name: "EPL", description: "English Premier League matches, banter, scores, and table updates." },
      { name: "Laliga", description: "Spanish football action, Real Madrid, Barcelona, and more." }
    ]
  },
  {
    name: "Faith & Religion",
    description: "Spiritual discussions, faith, and religious fellowships",
    rooms: [
      { name: "Christianity", description: "Fellowship, bible study, faith sharing, and encouragement." },
      { name: "Islam", description: "Faith, teachings, community discussions, and reflection." }
    ]
  },
  {
    name: "Language & Culture",
    description: "Connect through languages, traditions, and cultural heritage",
    rooms: [
      { name: "Hindi", description: "Connect, chat, and learn in Hindi language and culture." }
    ]
  },
  {
    name: "News & Politics",
    description: "Discuss news, current affairs, politics, and world events",
    rooms: [
      { name: "Politics", description: "Debate and discuss local and international politics, policies, and governance." },
      { name: "News", description: "Stay updated on global breaking news, headlines, and general events." },
      { name: "Foreign news", description: "Global news, foreign affairs, international relations, and world updates." }
    ]
  },
  {
    name: "Business & Finance",
    description: "Entrepreneurship, investing, forex trading, and career advice",
    rooms: [
      { name: "Business", description: "Professional networking, business ideas, entrepreneurship, and strategy." },
      { name: "Forex", description: "FX trading, analysis, currency charts, and financial markets." }
    ]
  }
];

async function seedDatabase(url, dbName) {
  console.log(`\n--- Seeding Database: "${dbName}" ---`);
  const conn = await mongoose.createConnection(url).asPromise();
  const CategoryColl = conn.collection('chatroomcategories');
  const RoomColl = conn.collection('chatrooms');

  const systemUserObjectId = new mongoose.Types.ObjectId("678cded3d18824246f503600");

  let catCount = 0;
  let roomCount = 0;

  for (const catData of categoriesToSeed) {
    let category = await CategoryColl.findOne({ name: catData.name });
    if (!category) {
      const catRes = await CategoryColl.insertOne({
        name: catData.name,
        description: catData.description,
        createdBy: systemUserObjectId,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      category = { _id: catRes.insertedId, name: catData.name };
      console.log(`[${dbName}] Created Category: "${catData.name}"`);
    } else {
      await CategoryColl.updateOne(
        { _id: category._id },
        { $set: { isActive: true, updatedAt: new Date() } }
      );
      console.log(`[${dbName}] Category active: "${catData.name}"`);
    }
    catCount++;

    for (const roomData of catData.rooms) {
      const existingRoom = await RoomColl.findOne({ roomName: roomData.name });
      const groupId = `mock_agora_${roomData.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      const avatarUrl = avatarMap[roomData.name] || `https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&h=150&fit=crop`;

      if (!existingRoom) {
        const themes = ['Sunset', 'Midnight', 'Neon', 'Gold'];
        const vibeTheme = themes[roomCount % themes.length];
        await RoomColl.insertOne({
          roomName: roomData.name,
          description: roomData.description,
          groupId: groupId,
          agoraRoomId: groupId,
          agoraChatGroupId: groupId,
          avatar: avatarUrl,
          roomType: "FREE",
          createdBy: systemUserObjectId,
          category: category._id,
          memberCount: 0,
          isActive: true,
          vibeTheme: vibeTheme,
          createdAt: new Date(),
          updatedAt: new Date()
        });
        console.log(`  -> [${dbName}] Created Room: "${roomData.name}" with theme "${vibeTheme}"`);
      } else {
        await RoomColl.updateOne(
          { _id: existingRoom._id },
          { $set: { category: category._id, isActive: true, agoraRoomId: groupId, agoraChatGroupId: groupId, updatedAt: new Date() } }
        );
        console.log(`  -> [${dbName}] Room updated: "${roomData.name}"`);
      }
      roomCount++;
    }
  }

  await conn.close();
  console.log(`✅ Completed "${dbName}": ${catCount} Categories, ${roomCount} Rooms.`);
}

async function run() {
  try {
    await seedDatabase(DB_URL_NEW, 'new');
    await seedDatabase(DB_URL_TEST, 'test');
    console.log("\n🎉 Both 'new' and 'test' databases have been fully seeded!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Error seeding databases:", err);
    process.exit(1);
  }
}

run();

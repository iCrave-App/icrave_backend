const mongoose = require('mongoose');

const DB_URL_NEW = "mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/new?retryWrites=true&w=majority&appName=icravedb";
const DB_URL_TEST = "mongodb+srv://icraveadmin:U4lDrYEvksMv321m@icravedb.rsmel.mongodb.net/test?retryWrites=true&w=majority&appName=icravedb";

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
      { name: "Travel Explorers", description: "Wanderlust stories and tips for your next trip." }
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
      { name: "Night Owls", description: "Late-night chats for those who stay up till dawn." }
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
      const avatarUrl = `https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&h=150&fit=crop`;

      if (!existingRoom) {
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
          createdAt: new Date(),
          updatedAt: new Date()
        });
        console.log(`  -> [${dbName}] Created Room: "${roomData.name}"`);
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

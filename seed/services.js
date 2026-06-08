/**
 * One-time seed for the 3 starter services shown on the homepage.
 * Run from the backend folder:  node seed/services.js
 * Idempotent — keyed by title, safe to run more than once.
 */
require("dotenv").config();
const { connectDB, getDB } = require("../config/db");

const SERVICES = [
  {
    title: "Premium Court Rental",
    description:
      "Book any of our pro-grade courts by the hour. Surfaces are resurfaced every season, the nets are match-ready, and the floodlights let you keep playing long after sunset.",
    image: "/services/service-1.jpg",
    category: "Rental",
    price: 25,
    showOnHome: true,
    order: 1,
  },
  {
    title: "Private Coaching Session",
    description:
      "One-on-one time with a certified coach who actually watches your game, fixes the small things first, and builds a plan around where you want to be a few months from now.",
    image: "/services/service-2.jpg",
    category: "Coaching",
    price: 40,
    showOnHome: true,
    order: 2,
  },
  {
    title: "Group Training Class",
    description:
      "Small-group sessions capped at eight players, so you still get real drills and honest feedback — plus a regular crew that pushes you to show up every week.",
    image: "/services/service-3.jpg",
    category: "Training",
    price: 18,
    showOnHome: true,
    order: 3,
  },
];

(async () => {
  try {
    await connectDB();
    const db = getDB();
    for (const s of SERVICES) {
      await db.collection("services").updateOne(
        { title: s.title },
        { $set: s, $setOnInsert: { created_at: new Date() } },
        { upsert: true }
      );
      console.log(`Seeded: ${s.title}`);
    }
    console.log("Done.");
    process.exit(0);
  } catch (err) {
    console.error("Seed failed:", err);
    process.exit(1);
  }
})();
